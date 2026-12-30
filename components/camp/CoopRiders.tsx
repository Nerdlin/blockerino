import React, { useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, runOnJS, useAnimatedStyle, useFrameCallback, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { FoesContext } from "@/constants/CampFoes";
import { defaultHero, heroOf, heroSheets, type HeroWear } from "@/constants/CampHero";
import { PEOPLE } from "@/constants/CampPeople";
import { clearTimeout, setTimeout } from "@/constants/CampTime";
import { MONSTER_SIZE } from "@/constants/CampWorld";
import { useCoop, type Coop, type CoopGuest, type FoeSeen } from "@/constants/CoopLink";
import { GRID_CELL } from "@/constants/GridArt";
import { GREED_STRIDE, strideAt, TURNS } from "@/constants/Stride";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { CoinArt } from "./drops";
import { ACT, DEATH, FoeArt, foeBox, type FoeAct } from "./greed";
import { GridArt } from "./GridArt";
import { CROWN_H, CROWN_W, CrownArt, NOBODY, peersAt, setPeer } from "./HeroLoot";
import { GROUND, styles } from "./parts";
import { Rider } from "./rider";

// What a camp for two shows of the other side: the second rider in both scenes, and in the guest's the raiders and the coins of
// the host's road. Places come in beats (constants/CoopLink.ts); between two of them everything goes on evenly.

/** a little longer than a beat, so nobody stops between two of them */
const BETWEEN = { duration: 110, easing: Easing.linear };
/** farther than this in one beat he did not walk */
const LEAP = 9;
const glide = (to: SharedValue<number>, x: number) => { to.value = Math.abs(to.value - x) > LEAP ? x : withTiming(x, BETWEEN); };

/** Riders in the same clothes would be one and the same: the others are then seen in capes of other colours, `nth` of them each in his own. */
export function apart(wear: HeroWear, own?: HeroWear, nth = 0): HeroWear {
	if (!own || heroSheets(wear).join() !== heroSheets(own).join() || !["none", "silver"].includes(wear.legend)) return wear;
	const base = wear.legend === "silver" ? defaultHero() : wear;
	return { ...base, legend: "none", cape: ["blue", "green", "violet", "starry"].filter((it) => it !== own.cape)[nth] };
}
/** All the others who ride here. */
export function PeerRiders({ coop, ...rest }: { coop: Coop; own?: HeroWear; scale: number; quiet: boolean }) {
	const seats = useCoop(coop, (it) => [...it.peers.keys()].sort().join()) ?? "";
	return <>{seats.split(",").filter(Boolean).map(Number).map((seat) => <PeerRider key={seat} seat={seat} nth={seat > coop.seat ? seat - 1 : seat} coop={coop} {...rest} />)}</>;
}
function PeerRider({ coop, seat, nth, own, scale, quiet }: { coop: Coop; seat: number; /** his place among the others, the same for as long as he keeps his seat */ nth: number; own?: HeroWear; scale: number; quiet: boolean }) {
	const x = useSharedValue(NOBODY), gallop = useSharedValue(0);
	const looks = useSyncExternalStore(coop.subscribe, () => { const it = coop.peers.get(seat); return it ? JSON.stringify([it.wear, it.steed, it.e, it.u]) : ""; }, () => "");
	const swings = useRef<number | undefined>(undefined);
	useEffect(() => {
		const look = () => {
			const peer = coop.peers.get(seat);
			if (!peer) { setPeer(peersAt, seat, NOBODY); x.value = NOBODY; swings.current = undefined; return; }
			setPeer(peersAt, seat, peer.x);
			glide(x, peer.x);
			gallop.value = peer.g;
			if (swings.current !== undefined && swings.current !== peer.s) emitFx({ t: "clash", x: peer.x, by: "blade" });
			swings.current = peer.s;
		};
		look();
		const off = coop.subscribe(look);
		return () => { off(); setPeer(peersAt, seat, NOBODY); };
	}, [coop, seat, x, gallop]);
	const torch = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * scale }] }));
	if (!looks) return null;
	const [worn, steed, eating, bare] = JSON.parse(looks) as [unknown, string | 0, 0 | 1, 0 | 1];
	const wear = apart(heroOf(worn as never, null), own, nth);
	const sprite = heroSheets(steed && PEOPLE["hero_mount_" + steed] ? { ...wear, legend: "none", mount: steed as never } : wear);
	return <View testID="camp-peer" pointerEvents="none" style={StyleSheet.absoluteFill} {...siegeTag({ siege: "units" })}>
		<Rider peer key={sprite.join()} eating={!!eating} uncrowned={!!bare} sprite={sprite} scale={scale} x={x} gallop={gallop} fighting={false} quiet={quiet} />
		<Animated.View {...siegeTag({ siegeLight: "torch" })} style={[styles.actor, { top: (GROUND - 6) * scale, width: 1, height: 1 }, torch]} />
	</View>;
}

type Shape = { id: string; kind: FoeSeen[1]; act: FoeAct; tool: string | 0; dying?: boolean };
type Mover = (foe: FoeSeen) => void;

/** One raider of the host's night. He fights nobody here: whoever strikes him strikes there. */
function Puppet({ shape, first, movers, scale }: { shape: Shape; first: FoeSeen; movers: Map<string, Mover>; scale: number }) {
	const { id, kind, act, tool, dying } = shape;
	const x = useSharedValue(first[2]), h = useSharedValue(first[3]), way = useSharedValue<number>(first[4]), frame = useSharedValue(0), before = useSharedValue(first[2]), fade = useSharedValue(1);
	const foes = useContext(FoesContext), doing = useRef(act);
	doing.current = act;
	useEffect(() => {
		movers.set(id, ([, , at, high, face]) => { glide(x, at); h.value = withTiming(high, BETWEEN); way.value = face; });
		return () => void movers.delete(id);
	}, [id, movers, x, h, way]);
	useEffect(() => {
		if (dying || !foes) return;
		const low = () => h.value < 4;
		foes.set(id, { kind, at: () => low() ? x.value : null, ...(kind === "flyer" ? { air: () => ({ x: x.value, h: h.value }) } : {}), urgent: () => doing.current === "loot", left: () => 1, hurt: () => undefined });
		return () => void foes.delete(id);
	}, [foes, id, kind, dying, x, h]);
	useEffect(() => {
		frame.value = 0;
		if (!dying) return;
		h.value = withTiming(0, { duration: 60 + h.value * 45, easing: Easing.in(Easing.quad) });
		frame.value = withTiming(DEATH - .01, { duration: DEATH * 110, easing: Easing.linear });
		const over = setTimeout(() => { fade.value = withTiming(0, { duration: 450 }); }, DEATH * 100);
		return () => clearTimeout(over);
	}, [dying, act, frame, h, fade]);
	const stride = kind === "brute" ? 6 : kind === "hunter" ? 5 : GREED_STRIDE;
	useFrameCallback((now) => {
		const dt = Math.min(60, now.timeSincePreviousFrame ?? 16), gone = Math.abs(x.value - before.value);
		before.value = x.value;
		if (dying) return;
		if (act === "attack" || kind === "flyer") frame.value = act === "dive" ? 1 : (frame.value + dt / 100) % ACT;
		else if (gone < 2) frame.value = (frame.value + gone / strideAt(stride, gone * 1000 / dt, TURNS.greed) * ACT) % ACT;
	});
	const style = useAnimatedStyle(() => ({ opacity: fade.value, transform: [{ translateX: (x.value - MONSTER_SIZE / 2) * scale }, { translateY: -h.value * scale }, { scaleX: way.value < 0 ? -1 : 1 }] }));
	return <Animated.View testID="camp-puppet" style={[styles.actor, foeBox(scale), { top: (GROUND - MONSTER_SIZE) * scale }, style]}>
		<FoeArt kind={kind} act={dying ? "die" : act} frame={frame} scale={scale} />
		{!!tool && !dying && <View style={[styles.actor, { left: MONSTER_SIZE * .52 * scale, top: MONSTER_SIZE * .32 * scale }]}><GridArt name={"drop-" + tool} frame={0} k={scale / GRID_CELL} /></View>}
	</Animated.View>;
}

const shapeOf = ([id, kind, , , , act, tool]: FoeSeen): Shape => ({ id, kind, act: act as FoeAct, tool });
export function Puppets({ coop, scale }: { coop: CoopGuest; scale: number }) {
	const [movers] = useState(() => new Map<string, Mover>());
	const [shapes, setShapes] = useState<Shape[]>([]);
	const seen = useRef(new Map<string, FoeSeen>());
	useEffect(() => {
		let told = "";
		const timers = new Set<number>();
		const look = () => {
			const list = coop.foes.filter((it) => it[1] !== "colossus"), alive = new Set(list.map(([id]) => id));
			const down = [...coop.dead].filter((id) => seen.current.has(id) && !alive.has(id));
			coop.dead.clear();
			for (const foe of list) { seen.current.set(foe[0], foe); movers.get(foe[0])?.(foe); }
			const now = list.map(shapeOf), text = JSON.stringify(now);
			if (text === told && !down.length) return;
			told = text;
			setShapes((prev) => [...now, ...prev.filter((it) => !alive.has(it.id) && (it.dying || down.includes(it.id))).map((it) => ({ ...it, dying: true }))]);
			for (const id of down) {
				emitFx({ t: "foeDown", x: seen.current.get(id)![2], big: seen.current.get(id)![1] === "brute" });
				const over = setTimeout(() => { timers.delete(over); seen.current.delete(id); setShapes((prev) => prev.filter((it) => it.id !== id || !it.dying)); }, DEATH * 110 + 600);
				timers.add(over);
			}
		};
		look();
		const off = coop.subscribe(look);
		return () => { off(); timers.forEach(clearTimeout); };
	}, [coop, movers]);
	return <View testID="camp-puppets" pointerEvents="none" style={StyleSheet.absoluteFill} {...siegeTag({ siege: "units" })}>
		{shapes.map((it) => <Puppet key={it.id} shape={it} first={seen.current.get(it.id)!} {...{ movers, scale }} />)}
	</View>;
}

/** A coin of the host's road. The one who rides over it first has it: the host says who that was. */
function TheirCoin({ x, ripe, heroX, scale, take }: { x: number; ripe: boolean; heroX: SharedValue<number>; scale: number; take: () => void }) {
	const asked = useSharedValue(false);
	useFrameCallback(() => {
		if (asked.value || !ripe || Math.abs(heroX.value - x) > 2.2) return;
		asked.value = true;
		runOnJS(take)();
	});
	return <View testID="camp-their-coin" style={[styles.actor, { left: (x - 7 / 16) * scale, top: (GROUND - 7 / 8 + .05) * scale }]}><CoinArt size={7 / 8 * scale} /></View>;
}
export function TheirCoins({ coop, heroX, scale }: { coop: CoopGuest; heroX: SharedValue<number>; scale: number }) {
	const text = useSyncExternalStore(coop.subscribe, () => JSON.stringify(coop.coins), () => "[]");
	return <View pointerEvents="none" style={StyleSheet.absoluteFill} {...siegeTag({ siege: "units" })}>
		{(JSON.parse(text) as [number, number, 0 | 1][]).map(([id, x, ripe]) => <TheirCoin key={id} x={x} ripe={!!ripe} heroX={heroX} scale={scale} take={() => { emitFx({ t: "coinPick", x }); coop.take(id); }} />)}
	</View>;
}

/** Crowns that were knocked off: any of the riders puts one back by riding over it, or it is gone (constants/DuoSession.ts). */
export function FallenCrown({ coop, heroX, scale }: { coop: Coop; heroX: SharedValue<number>; scale: number }) {
	const lying = JSON.parse(useCoop(coop, (it) => JSON.stringify(it.village?.goods.lying ?? [])) ?? "[]") as { seat: number; x: number; since: number }[];
	return <>{lying.map(({ seat, x, since }) => <LyingCrown key={seat + ":" + since} {...{ coop, heroX, scale, x, seat }} />)}</>;
}
function LyingCrown({ coop, heroX, scale, x, seat }: { coop: Coop; heroX: SharedValue<number>; scale: number; x: number; seat: number }) {
	const asked = useSharedValue(false), age = useSharedValue(0);
	const raise = () => { emitFx({ t: "coinPick", x }); void coop.village?.ask("raise", String(seat)).then((ok) => { if (!ok) asked.value = false; }); };
	useFrameCallback((now) => {
		age.value += Math.min(60, now.timeSincePreviousFrame ?? 16);
		// not in the moment it falls, or it would never leave him
		if (asked.value || age.value < 900 || Math.abs(heroX.value - x) > 2.2) return;
		asked.value = true;
		runOnJS(raise)();
	});
	const style = useAnimatedStyle(() => {
		const u = Math.min(1, age.value / 420);
		return { opacity: asked.value ? 0 : age.value > 8500 && age.value % 500 < 180 ? .3 : 1, transform: [{ translateY: -(4 * (1 - u) + 7 * u * (1 - u)) * scale }] };
	});
	return <Animated.View testID="fallen-crown" pointerEvents="none" {...siegeTag({ siege: "units", siegeLight: "crown" })} style={[styles.actor, { left: (x - CROWN_W / 2) * scale, top: (GROUND - CROWN_H) * scale }, style]}><CrownArt scale={scale} /></Animated.View>;
}
