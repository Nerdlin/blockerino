import { campNow, setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import { SIZE } from "@/constants/SceneScale";
import { squadPosition } from "@/constants/Frontier";
import React, { useContext, useEffect } from "react";
import { View } from "react-native";
import { FrontArt, MarchArt } from "../FrontArt";
import { SITE } from "@/constants/CampLayout";
import { useWalk, Walker } from "./people";
import { emitFx } from "@/siege-engine/fx";
import { canPayAt, BOMB_FROM, convoyStep, convoyWaits, SHIELDS, SMITH_MS, shopStands, type Front, type Station, type Assault, ASSAULT_MS } from "@/constants/CampFront";
import Svg, { Path } from "react-native-svg";
import Animated, { Easing, cancelAnimation, runOnJS, useAnimatedStyle, useDerivedValue, useFrameCallback, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import type { PeopleSheet } from "@/constants/CampPeople";
import { FOLK_RUN, KEEPS, KEEP_X, RIFT_WEST, RIFT_EAST } from "@/constants/CampWorld";
import { GROUND, SheetView, Perch, Guard, SQUAD_ARCHER, styles } from "./parts";
import type { Season } from "@/siege-engine/scenery";
import { siegeTag } from "@/siege-engine/tag";
import { Spot, SpotArt, spotSize } from "./Spot";
import { Arrow } from "./arrow";
import { CoinArt, type CoinDrop, Litter } from "./drops";

/** What the soldiers need from the world around them and the raid does not pass down: is it day, and where each squad is. */
export const CampDayContext = React.createContext<{ day: boolean; live: Map<string, SharedValue<number>> }>({ day: true, live: new Map() });

/** cells from the middle of the long hall to the posts of its front */
const HALL_POSTS = { west: [-5.2, -1.3], east: [2.7, 6.8] } as const;

/** A man with a spear or a sword: legs going while he walks, the guard's stance and thrust when he stands. `x` is his middle. */
function Soldier({ x, knight = false, squire = false, moving, facing = 1, west, attack, quiet, scale }: {
	x: number; knight?: boolean; squire?: boolean; moving: boolean; facing?: number; west: boolean; attack: boolean; quiet: boolean; scale: number;
}) {
	// a knight's march strip is the guard's own; a spearman's strip doubles as his thrust, so it is drawn without the lunge
	if (!moving || knight || squire || quiet) return <Guard x={x} knight={knight} squire={squire} walking={moving} west={moving ? facing < 0 : west} attack={attack && !moving} quiet={quiet} scale={scale} />;
	const h = SIZE.foot;
	return <View testID="camp-pike" style={[styles.actor, { left: (x - h * 56 / 44 / 2) * scale, top: (GROUND - h) * scale, transform: [{ scaleX: facing }] }]}>
		<MarchArt name="spear" height={h * scale} />
	</View>;
}

/** A spear lasts for so many uses: a fish, or two seconds of a fight. */
const SPEAR_USES = 6;
/** Fish that are worth a coin, on either shore. */
const CATCH = 2;
/** the line is in the water for so long before something bites, and the fish is in the air this long */
const BITE_MS = 5200, LAND_MS = 900;

/**
 * A pikeman. By day he stands at the water's edge before his gate with a line on his spear; at dusk he runs back and holds the wall
 * from inside, his spear through its gateway. A spear wears out: it breaks, and he runs to the stall for the next one.
 */
export function Pikeman({ side, gate, post, daylight, alert, ...drops }: Omit<React.ComponentProps<typeof CoinDrop>, "x"> & {
	side: "west" | "east"; gate: number; /** where he holds the line */ post: number; daylight: boolean; alert: boolean;
}) {
	const { scale, quiet } = drops;
	const out = side === "west" ? -1 : 1;
	// in the west the ship lies on her stocks a little further on: he keeps to the open bank before her
	const shore = gate + out * (out < 0 ? 8 : 16);
	const x = useSharedValue(quiet && daylight ? shore : post);
	const uses = React.useRef(side === "west" ? 0 : 2);
	const [errand, setErrand] = React.useState<"stall" | undefined>();
	const [broken, setBroken] = React.useState<{ id: number; x: number }>();
	const [there, setThere] = React.useState(false);
	const [fish, setFish] = React.useState<{ id: number; n: number }>();
	const to = errand ? SITE.pikes : daylight ? shore : post;
	const { moving, dir } = useWalk(x, { to, speed: errand ? FOLK_RUN : daylight ? 6 : FOLK_RUN, quiet, onArrive: () => {
		if (errand) {
			emitFx({ t: "spark", x: SITE.pikes });
			setErrand(undefined);
		} else setThere(daylight);
	} });
	const wear = React.useRef(() => {});
	wear.current = () => {
		if (quiet || errand || ++uses.current < SPEAR_USES) return;
		uses.current = 0;
		emitFx({ t: "spearBreak", x: x.value + out * 2 });
		setBroken({ id: campNow(), x: x.value + out * 2 });
		setThere(false);
		setErrand("stall");
	};
	useEffect(() => { if (!daylight) { setThere(false); setFish(undefined); } }, [daylight]);
	useEffect(() => {
		if (!alert || errand) return;
		const fight = setInterval(() => wear.current(), 2000);
		return () => clearInterval(fight);
	}, [alert, errand]);
	const caught = React.useRef(0);
	useEffect(() => { if (daylight) caught.current = 0; }, [daylight]);
	useEffect(() => {
		if (!there || !daylight || errand) return;
		let landed: number;
		const bite = setInterval(() => {
			if (caught.current >= CATCH) return;
			const n = ++caught.current;
			emitFx({ t: "splash", x: shore + out * 2.6 });
			setFish({ id: campNow(), n });
			landed = setTimeout(() => wear.current(), LAND_MS + 200);
		}, BITE_MS);
		return () => { clearInterval(bite); clearTimeout(landed); };
	}, [there, daylight, errand, shore, out]);
	const walk = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * scale }] }));
	const fishing = there && daylight && !errand && !moving;
	return <>
		<Animated.View testID={side === "west" ? "shore-pike" : "east-pike"} style={[styles.actor, walk]}>
			<Soldier x={0} west={side === "west"} moving={moving} facing={dir} attack={alert && !errand} quiet={quiet} scale={scale} />
			{fishing && !quiet && <View testID="fishing-line" style={{ position: "absolute", left: 0, top: 0, transform: [{ scaleX: out }] }}><Spot name="spearline" x={3} floor={GROUND + 2.6} scale={scale} ms={620} tag={siegeTag({ siege: "bank" })} /></View>}
		</Animated.View>
		{fish && daylight && <Catch key={fish.id} x={shore + out * 2.6} to={shore - out * 1.5} {...drops} />}
		{broken && !quiet && <Splinters key={broken.id} x={broken.x} scale={scale} />}
	</>;
}

/** A fish on the end of the line: out of the water in an arc, a few flaps on the grass, and a coin where it lay. */
function Catch({ x, to, ...drops }: Omit<React.ComponentProps<typeof CoinDrop>, "x"> & { x: number; to: number }) {
	const { scale, quiet } = drops;
	const t = useSharedValue(quiet ? 1 : 0);
	const [sold, setSold] = React.useState(false);
	useEffect(() => {
		if (!quiet) t.value = withTiming(1, { duration: LAND_MS, easing: Easing.linear });
		const coin = setTimeout(() => setSold(true), quiet ? 0 : LAND_MS + 700);
		return () => { clearTimeout(coin); cancelAnimation(t); };
	}, [t, quiet]);
	const leap = useAnimatedStyle(() => {
		const u = t.value;
		return { transform: [{ translateX: (x + (to - x) * u) * scale }, { translateY: (2 * (1 - u) - 22 * u * (1 - u)) * scale }, { rotate: Math.floor(u * 6) * 60 + "deg" }] };
	});
	return sold ? <Litter {...drops} x={to} /> : <Animated.View testID="caught-fish" style={[styles.actor, { width: 0, height: 0 }, leap]}><Spot name="fish" x={0} floor={GROUND} scale={scale} ms={quiet ? 0 : 110} tag={siegeTag({ siege: "bank" })} /></Animated.View>;
}

/** The two halves of his spear fly apart and lie there for a moment. */
function Splinters({ x, scale }: { x: number; scale: number }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withTiming(1, { duration: 2200, easing: Easing.linear });
		return () => cancelAnimation(t);
	}, [t]);
	const half = (way: 1 | -1) => () => {
		"worklet";
		const u = Math.min(1, t.value * 4);
		return { opacity: Math.min(1, (1 - t.value) * 4), transform: [{ translateX: (x + way * 2.6 * u) * scale }, { translateY: -(2 * (1 - u) + 9 * u * (1 - u)) * scale }, { rotate: way * u * 200 + "deg" }] };
	};
	const point = useAnimatedStyle(half(1)), butt = useAnimatedStyle(half(-1));
	return <View testID="broken-spear" style={styles.actor}>
		<Animated.View style={[styles.actor, { width: 0, height: 0 }, point]}><Spot name="spearbreak" frame={0} x={0} scale={scale} /></Animated.View>
		<Animated.View style={[styles.actor, { width: 0, height: 0 }, butt]}><Spot name="spearbreak" frame={1} x={0} scale={scale} /></Animated.View>
	</View>;
}

export type Convoy = { /** every few seconds, and whenever it stops or goes on: where it is */ stand?: (x: number, waiting: boolean) => void; /** it is at the cave, and the rider with it */ arrive?: () => void };
/**
 * The striped bomb on its cart: two builders push it along the road, the knights walk behind. They go only while the rider is close
 * by; when he is far ahead or far behind they stop and wait. `at` is where it stood when the scene opened, `stand` tells how far it is.
 */
export function BombTrain({ escorts, at, target, heroX, scale, quiet, sheet, stand, arrive, near }: Convoy & {
	escorts: number; at: number; target: number; heroX?: SharedValue<number>; scale: number; quiet: boolean; sheet: PeopleSheet; /** it is close to the cave */ near?: () => void;
}) {
	const x = useSharedValue(at);
	const frame = useSharedValue(0);
	const rolling = useSharedValue(false);
	const since = useSharedValue(0);
	const told = useSharedValue(0);
	const [waits, setWaits] = React.useState(true);
	const tell = React.useRef({ stand, arrive, near });
	tell.current = { stand, arrive, near };
	const report = React.useCallback((where: number, waiting: boolean) => { setWaits(waiting); tell.current.stand?.(where, waiting); }, []);
	const close = React.useCallback(() => tell.current.near?.(), []);
	const done = React.useCallback(() => tell.current.arrive?.(), []);
	useFrameCallback(({ timeSincePreviousFrame }) => {
		if (!heroX) return;
		const ms = Math.min(100, timeSincePreviousFrame ?? 16);
		const next = convoyStep(x.value, target, heroX.value, ms);
		const going = next !== x.value;
		x.value = next;
		if (going) frame.value += ms / 95;
		since.value += ms;
		if (going !== rolling.value || since.value > 4000) {
			rolling.value = going;
			since.value = 0;
			runOnJS(report)(next, !going && next < target);
		}
		if (told.value < 1 && next > target - 40) { told.value = 1; runOnJS(close)(); }
		if (told.value < 2 && next >= target && !convoyWaits(next, heroX.value)) { told.value = 2; runOnJS(done)(); }
	});
	useEffect(() => {
		if (waits || quiet) return;
		const roll = () => emitFx({ t: "wheels", x: x.value });
		roll();
		const on = setInterval(roll, 640);
		return () => clearInterval(on);
	}, [waits, quiet, x]);
	// where a scene without frames of its own stands still
	useEffect(() => { if (at > x.value) x.value = at; }, [at, x]);
	const legs = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * scale }] }));
	const step = useDerivedValue(() => rolling.value ? frame.value % (sheet.frames - .01) : 0);
	// one turn of the wheel to its girth of road
	const wheel = useAnimatedStyle(() => ({ transform: [{ rotate: (x.value - BOMB_FROM) / .8 + "rad" }] }));
	const suspension = useAnimatedStyle(() => ({ transform: [{ translateY: quiet || !rolling.value ? 0 : -scale * .14 * Math.abs(Math.sin(x.value * 1.9)) }] }));
	return <Animated.View testID="camp-bomb-train" style={[styles.actor, legs]}>
		{[-8.6, -5.6].map(dx => <View key={dx} testID="bomb-pusher" style={[styles.actor, { left: dx * scale, top: (GROUND - sheet.h / (sheet.ppc ?? 6)) * scale, width: sheet.w / (sheet.ppc ?? 6) * scale }]}>
			<SheetView sheet={sheet} scale={scale} frame={step} />
		</View>)}
		{Array.from({ length: escorts }, (_, i) => <View key={i} style={[styles.actor, { left: (i ? -16 : -12) * scale, width: 0 }]}>
			<Guard scale={scale} x={0} knight walking={!waits} quiet={quiet} attack={false} />
		</View>)}
		<Animated.View style={[styles.actor, { top: (GROUND - 4) * scale }]}>
			<Animated.View testID="bomb-cart" {...siegeTag({ siegeGlow: "yes" })} style={suspension}>
				<FrontArt name="bomb" height={4 * scale}/>
				<Animated.View style={[styles.actor, {top: 2.37 * scale, left: .08 * scale, width: 1.6 * scale, height: 1.6 * scale}, wheel]}>
					<Svg width={1.6 * scale} height={1.6 * scale} viewBox="0 0 16 16">
						<Path fill="#241620" stroke="#ac7146" strokeWidth="1.5" d="M5 1h6l4 4v6l-4 4H5l-4-4V5z"/>
						<Path fill="#905330" d="M7 1h2v14H7zM1 7h14v2H1z"/>
						<Path fill="#f4bc69" d="M6 6h4v4H6zM10 1h2v2h-2z"/>
					</Svg>
				</Animated.View>
			</Animated.View>
		</Animated.View>
		{waits && !quiet && <Waiting scale={scale} />}
	</Animated.View>;
}
/** Three dots over the cart: the crew waits for its rider. */
function Waiting({ scale }: { scale: number }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withRepeat(withTiming(3.99, { duration: 1800, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(t);
	}, [t]);
	return <View testID="convoy-waits" style={[styles.actor, { left: .5 * scale, top: (GROUND - 6.6) * scale }]}>{[0, 1, 2].map(i => <Dot key={i} i={i} t={t} scale={scale} />)}</View>;
}
function Dot({ i, t, scale }: { i: number; t: SharedValue<number>; scale: number }) {
	const on = useAnimatedStyle(() => ({ opacity: Math.floor(t.value) > i ? 1 : 0 }));
	return <Animated.View style={[{ position: "absolute", left: i * scale, width: scale / 2, height: scale / 2, backgroundColor: "#FFE9B0", borderWidth: scale / 12, borderColor: "#3A2130" }, on]} />;
}

/** The sword on the rack by the anvil: bought, and waiting for the squire who comes for it. */
function Blade({ forge, start, scale, quiet }: { forge: number; start: number; scale: number; quiet: boolean }) {
	const p = useSharedValue(0);
	useEffect(() => {
		const age = Math.max(0, campNow() - start);
		p.value = quiet ? 1 : Math.min(1, age / SMITH_MS);
		if (!quiet) p.value = withTiming(1, {duration: Math.max(1, SMITH_MS - age), easing: Easing.linear});
		return () => cancelAnimation(p);
	}, [start, quiet, p]);
	const blade = useAnimatedStyle(() => ({transform: [{translateY: -.5 * scale * Math.sin(p.value * Math.PI)}]}));
	return <Animated.View testID="forged-sword" style={[styles.actor, {left: (forge - spotSize("sword").w / 2) * scale, top: (GROUND - 1.7 - spotSize("sword").h) * scale}, blade]}>
		<SpotArt name="sword" k={scale / 6} />
	</Animated.View>;
}

/** Where squad `index` keeps watch: the middle of its knight. The paid assault sets out from here. */
export function squadPostX(front: Front, stations: Record<Station, number>, index: number) {
	const team = front.squads![index];
	const rank = front.horn ? index : front.squads!.slice(0, index).filter(other => other.side === team.side).length;
	const west = (front.horn ?? team.side) === "west";
	return (west ? stations.westCoin : stations.eastCoin) + (west ? 1 : -1) * 17 * rank;
}

/** Called by the horn a squad crosses the whole island in so many seconds: before the raiders are at the wall. */
const HORN_S = 11;
/** How far behind the man with the shield archer `j` stands: one behind another, a man's width between them, so that each is seen. */
export const fileX = (j: number) => 3.2 + j * 2.7;

/** The one who answers a bought shield: a villager runs to the keep, takes it off the wall and is a squire from then on. */
function Volunteer({ from, to, sheet, scale, taken }: { from: number; to: number; sheet: PeopleSheet; scale: number; taken: () => void }) {
	return <Walker testID="squire-to-be" sheet={sheet} scale={scale} from={from} to={to} speed={12} onArrive={() => { emitFx({ t: "spark", x: to }); taken(); }} />;
}

/** The man with the shield and his archers move as one: out from the keep, up and down their stretch by day, across the yard on the horn. */
function Squad({ hunter, fresh, post, from, west, knight, gone, armour, archers, forge, start, horn, alert, quiet, scale, sheet, lead }: {
	/** the archers of the village: they join a new squad one after another and change into its colours */ hunter: PeopleSheet; fresh: boolean;
	post: number; from?: number; west: boolean; knight: boolean; /** the knight is away with the bomb */ gone: boolean; armour: number; archers: number;
	/** where the anvil is, while this squire is being knighted */ forge?: number; start?: number; horn: boolean; alert: boolean; quiet: boolean; scale: number; sheet: PeopleSheet; /** the side he speaks for */ lead?: string;
}) {
	const { day, live } = useContext(CampDayContext);
	const x = useSharedValue(from ?? post);
	const [joined, setJoined] = React.useState(fresh && !quiet ? 0 : 4);
	const patrol = day && !alert && forge === undefined && joined >= archers;
	const { moving, dir: heading } = useWalk(x, { to: post, roam: patrol ? 5 : 0, speed: horn ? Math.max(FOLK_RUN, Math.abs(post - x.value) / HORN_S) : !day ? FOLK_RUN : 6, roamSpeed: 1.5, pause: 4000, quiet });
	const errand = useSharedValue(0);
	const away = forge === undefined ? 0 : forge - post;
	const smith = useWalk(errand, { to: away, speed: forge === undefined ? 8 : Math.max(8, Math.abs(away) / SMITH_MS * 1250), quiet });
	useEffect(() => {
		if (!lead) return;
		live.set(lead, x);
		return () => { live.delete(lead); };
	}, [lead, live, x]);
	const step = useSharedValue(0);
	useEffect(() => {
		if (moving && !quiet) step.value = withRepeat(withTiming(sheet.frames - .51, { duration: 760, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(step);
	}, [moving, quiet, sheet.frames, step]);
	const group = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * scale }] }));
	const own = useAnimatedStyle(() => ({ transform: [{ translateX: errand.value * scale }] }));
	const dir = west ? 1 : -1;
	// a sword from the forge, a coin for his shield: both show on him at once
	const worn = React.useRef({ knight, armour });
	useEffect(() => {
		const was = worn.current;
		worn.current = { knight, armour };
		if (!quiet && ((knight && !was.knight) || (forge === undefined && armour > was.armour))) emitFx({ t: "spark", x: x.value + errand.value });
	}, [knight, armour]);
	return <>
		{Array.from({ length: Math.max(0, archers - joined) }, (_, k) => joined + k).map(j => <Walker key={"join" + j} testID="archer-joins" sheet={hunter} scale={scale} speed={11}
			from={post - dir * (7 + j * 2)} to={post + dir * fileX(j)} onArrive={() => { emitFx({ t: "spark", x: post + dir * fileX(j) }); setJoined(n => n + 1); }} />)}
		<Animated.View testID="camp-squad" style={[styles.actor, group]}>
			<Animated.View testID={forge === undefined ? undefined : "squire-at-forge"} style={[styles.actor, own]}>
				{!gone && <Soldier x={0} knight={knight} squire moving={moving || smith.moving} facing={smith.moving ? smith.dir : heading}
					west={forge === undefined ? west : forge < post} attack={alert && forge === undefined} quiet={quiet} scale={scale} />}
			</Animated.View>
			{Array.from({ length: gone ? 0 : armour }, (_, j) => <View key={j} testID="squad-shield" style={[styles.actor, { top: (GROUND - 4.8) * scale, left: (.75 * j - armour * .375) * scale }]}><CoinArt size={.6 * scale} /></View>)}
			{!quiet && Array.from({ length: Math.min(joined, archers) }, (_, j) => moving
				? <View key={"walk" + j} style={[styles.actor, { left: (dir * fileX(j) - sheet.w / (sheet.ppc ?? 6) / 2) * scale, top: (GROUND - sheet.h / (sheet.ppc ?? 6)) * scale, transform: [{ scaleX: heading }] }]}>
					<SheetView sheet={sheet} frame={step} scale={scale} />
				</View>
				: <Perch key={"guard" + j} sheet={sheet} faceLeft={west} left={dir * fileX(j) - 1.5} row={GROUND} scale={scale} alert={alert} delay={j * 230} />)}
		</Animated.View>
		{forge !== undefined && <Blade forge={forge} start={start!} scale={scale} quiet={quiet} />}
	</>;
}

export function MilitaryPosts({ front, stations, scale, tier, keep, quiet, sheet, alert, season, villager }: {
	/** who comes for a bought shield */ villager: PeopleSheet; season: Season; front: Front; stations: Record<Station, number>; scale: number; tier: number; /** how high the hall stands, in cells: the arms hang under its roof */ keep?: number; quiet: boolean; sheet: PeopleSheet; alert: boolean;
}) {
	// squads that were here when the scene opened stand at their posts; one bought later walks out from the keep
	const [known] = React.useState(() => new Set(front.squads?.map((_, i) => i)));
	const [armed, setArmed] = React.useState(() => new Set(known));
	const enlisted = (i: number) => quiet || armed.has(i) || front.assault?.squad === front.squads?.[i];
	/** what hangs on hook `n` of a side: the shield, or the banner of the squad that has taken it */
	const taken = (side: string) => front.squads?.filter((s, i) => s.side === side && enlisted(i)).length ?? 0;
	if (tier < 2) return null;
	// a man is 3.2 cells: the anvil comes to his waist and a little over
	const rack = (slot: "forge" | "bomb") =>
		<View testID={"post-" + slot} {...siegeTag({ siegeGlow: "yes" })} style={[styles.actor, { left: (stations[slot] - 3) * scale, top: (GROUND - 7) * scale }]}>
			<View style={{ width: scale * 6, height: scale * 7, alignItems: "center", justifyContent: "flex-end" }}>
				<FrontArt name={slot === "bomb" ? "bomb" : "anvil"} height={scale * (slot === "bomb" ? 3.2 : 1.8)} />
			</View>
		</View>;
	// the border: a banner on a pole, a lantern under it and a board that points the way out
	const post = (slot: "westFlag" | "eastFlag") => {
		const west = slot === "westFlag", { w, h } = spotSize("post"), pole = 3 / 6;
		return <View testID={"post-" + slot} {...siegeTag({ siege: "build", siegeLight: "lantern" })} style={[styles.actor, { left: (stations[slot] - (west ? w - pole : pole)) * scale, top: (GROUND - h) * scale }]}>
			<SpotArt name="post" season={season} k={scale / 6} flip={west} ms={quiet ? 0 : 190} />
		</View>;
	};
	return <>
		{(["west","east"] as const).map(side=>{
			const slot=side==="west"?"westShield":"eastShield";
			// on the front wall of the keep: over a man's head, clear of the gate below the middle
			return <View key={side} testID={"post-"+slot} {...siegeTag({ siegeGlow: "yes" })} style={[styles.actor,{left:stations[slot]*scale,top:(GROUND-8)*scale}]}>
				{Array.from({length:SHIELDS},(_,n)=>{
					const art=n<taken(side)?"banner":"shield";
					// the first halls have a roof where the later ones have a wall: there they hang on the posts under its eaves
					const low=(keep??20)<KEEPS[2][0],at=low?KEEP_X+HALL_POSTS[side][n]-stations[slot]:(n-(SHIELDS-1)/2)*2.7;
					return <View key={n} testID={"keep-"+art} style={[styles.actor,{left:(at-spotSize(art).w/2)*scale,top:(low?3.6:0)*scale}]}><SpotArt name={art} k={scale/6}/></View>;
				})}
			</View>
		})}
		{post("westFlag")}{post("eastFlag")}
		{tier === 6 && !front.hp.east && !front.bomb && !front.detonated && rack("bomb")}
		{shopStands(front, "forge", tier) && rack("forge")}
		{/* what is for sale lies on the anvil; while the smith is at it, it is the blade of the squire (Blade) */}
		{canPayAt(front, "forge", tier, 0) && <View testID="sword-for-sale" {...siegeTag({ siegeGlow: "yes" })} style={[styles.actor, { left: (stations.forge - spotSize("sword").w / 2) * scale, top: (GROUND - 1.7 - spotSize("sword").h) * scale }]}><SpotArt name="sword" k={scale / 6} /></View>}
		{!front.sailing && front.squads?.map((team, i, all) => {
			if (front.assault?.squad === team) return null;
			const escort = !!front.bomb && team.knight && all.slice(0, i).filter(t => t.knight).length < 2;
			const smithing = front.forging?.index === i;
			const shield = stations[team.side === "west" ? "westShield" : "eastShield"];
			if (!enlisted(i)) return <Volunteer key={"new" + i} from={shield + (team.side === "west" ? -20 : 24)} to={shield} sheet={villager} scale={scale} taken={() => setArmed(set => new Set(set).add(i))} />;
			return <Squad key={i} post={squadPostX(front, stations, i)} hunter={sheet} fresh={!known.has(i)} from={known.has(i) ? undefined : shield}
				west={(front.horn ?? team.side) === "west"} horn={!!front.horn} knight={team.knight} gone={escort} armour={smithing ? 0 : team.armour} archers={team.archers}
				forge={smithing ? stations.forge : undefined} start={front.forging?.start} alert={alert} quiet={quiet} scale={scale} sheet={SQUAD_ARCHER}
				lead={all.findIndex(t => t.side === team.side) === i ? team.side : undefined} />;
		})}
	</>;
}

export function Sortie({ scale, order, quiet }: { scale: number; order: Assault; quiet: boolean }) {
	const sheet = SQUAD_ARCHER;
	const age = useSharedValue(0);
	const dir = order.side === "east" ? 1 : -1;
	
	const destination = (order.target ?? (dir === 1 ? RIFT_EAST : RIFT_WEST)) - dir * 7;
	const [march, setMarch] = React.useState(true);
	useEffect(() => {
		const elapsed = Math.max(0, campNow() - order.start);
		const end = 2 * ASSAULT_MS + 6000;
		age.value = elapsed;
		if (!quiet) age.value = withTiming(end, { duration: Math.max(0, end - elapsed), easing: Easing.linear });
		setMarch(elapsed < ASSAULT_MS);
		const stop = setTimeout(() => setMarch(false), Math.max(0, ASSAULT_MS - elapsed));
		return () => { clearTimeout(stop); cancelAnimation(age); };
	}, [order.start, age, quiet]);
	// it sets out from wherever the patrol had got to, and falls into step with its orders
	const { live } = useContext(CampDayContext);
	const ease = useSharedValue(0);
	useEffect(() => {
		const at = live.get(order.side);
		const off = at && !quiet && campNow() - order.start < 1500 ? at.value - (order.origin ?? at.value) : 0;
		if (Math.abs(off) > 8) return;
		ease.value = off;
		// even steps, slower than the march, so that closing the gap never carries them backwards
		ease.value = withTiming(0, { duration: 1500, easing: Easing.linear });
		return () => cancelAnimation(ease);
	}, [order.start]);
	const position = useAnimatedStyle(() => {
		return { transform: [{ translateX: (quiet ? destination : squadPosition(order, order.start + age.value) + ease.value) * scale }] };
	});
	// the coins on his armour are drawn, and lost, by ShieldCoins (Invaders.tsx)
	const strength = (order.squad?.archers ?? 0) + Number(order.squad?.knight ?? false);
	const before = React.useRef(strength);
	const [lost, setLost] = React.useState(0);
	useEffect(() => {
		const hurt = strength < before.current;
		before.current = strength;
		if (!hurt || quiet) return;
		setLost(n => n + 1);
	}, [strength, quiet]);
	const returning = order.hits >= 3;
	const firing = !march && !returning;
	const frame = useSharedValue(0);
	useEffect(() => {
		if (!quiet) frame.value = withRepeat(withTiming(sheet.frames - .51, { duration: 760, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(frame);
	}, [sheet.frames, quiet, frame]);
	return <Animated.View testID="camp-sortie" style={[styles.actor, position]}>
		<Guard walking={!firing} scale={scale} knight={order.squad?.knight ?? true} squire x={0} west={returning ? dir === 1 : dir === -1} attack={firing} quiet={quiet} />
		{lost > 0 && <LostCoin key={lost} scale={scale} />}
		{[0, 1, 2, 3].map(fileX).slice(0, order.squad?.archers ?? 2).map((d, i) => <React.Fragment key={d}>
			{firing && !quiet ? <>
				<Perch scale={scale} row={GROUND} left={-dir * d - 1.5} faceLeft={dir < 0} sheet={sheet} delay={i * 320} alert />
				<Arrow fromX={-dir * d} target={dir * 6} row={GROUND - 2.3} targetRow={GROUND - 4} dir={dir} scale={scale} delay={950 + i * 320} />
			</> : <View style={[styles.actor, { top: (GROUND - sheet.h / (sheet.ppc ?? 6)) * scale, left: (-dir * d - 2) * scale, transform: [{ scaleX: returning ? -dir : dir }] }]}>
				<SheetView sheet={sheet} frame={frame} scale={scale} />
			</View>}
		</React.Fragment>)}
	</Animated.View>;
}

/** A piece of armour knocked off: it drops and is gone, there is nothing to pick up. */
function LostCoin({ scale }: { scale: number }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withTiming(1, { duration: 700, easing: Easing.linear });
		return () => cancelAnimation(t);
	}, [t]);
	const fall = useAnimatedStyle(() => ({ opacity: 1 - t.value * t.value, transform: [{ translateX: t.value * 1.6 * scale }, { translateY: (t.value * t.value * 7 - t.value * 3) * scale }] }));
	return <Animated.View testID="lost-armour" style={[styles.actor, { top: (GROUND - SIZE.foot - .9) * scale }, fall]}><CoinArt size={.7 * scale} /></Animated.View>;
}
