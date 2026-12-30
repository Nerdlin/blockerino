import { campNow, setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect, useRef, useState } from "react";
import { AppState, View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import Animated, { Easing, cancelAnimation, makeMutable, runOnJS, useAnimatedStyle, useFrameCallback, useSharedValue, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import { useSetAtom } from "jotai";
import { frontAtom } from "@/constants/CampFront";
import {
	CROWN_FLIGHT_MS, FLEE_SPEED, FLIGHT_MS, SAFE_MS, canTake, gazeAt, grabAt, killThief, lootAt, pauseChase, replayChase, resumeChase, thiefAt, type Chase, type ThiefPose,
} from "@/constants/HeroHit";
import { MONSTER_SIZE } from "@/constants/CampWorld";
import { CELL } from "@/siege-engine/grid";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { GREED_STRIDE, strideAt, TURNS } from "@/constants/Stride";
import { Arrow } from "./arrow";
import { CoinArt } from "./drops";
import { GROUND, SheetView, styles } from "./parts";
import { ACT, DEATH, FoeArt, HEAD_AT, foeBox } from "./greed";

// What the blow looks like on the rider (camp/rider.tsx reads these): until when he cannot be struck, his blink, his jolt in cells.
export const heroSafe = makeMutable(0);
export const heroBlink = makeMutable(1);
export const heroKnock = makeMutable(0);
/** The other riders of a common village (constants/CoopLink.ts), each at the number of his seat: the cell he is at, far off when there is none, and until when he cannot be struck. */
export const NOBODY = -9999;
export const peersAt = makeMutable<number[]>([NOBODY, NOBODY, NOBODY, NOBODY]);
export const peersSafe = makeMutable<number[]>([0, 0, 0, 0]);
export function setPeer(of: SharedValue<number[]>, seat: number, value: number) {
	"worklet";
	if (of.value[seat] !== value) of.value = of.value.map((was, i) => (i === seat ? value : was));
}
/** The seat of the other rider who is nearest to `x`, when he is nearer than this scene's own; -1 for his own. */
export function nearerPeer(x: number, own: number): number {
	"worklet";
	let seat = -1, away = Math.abs(own - x);
	const at = peersAt.value;
	for (let i = 0; i < at.length; i++) { const d = Math.abs(at[i] - x); if (d < away) { away = d; seat = i; } }
	return seat;
}
/** The jolt and the blink of a rider who was struck from the other side of `away`. */
export function jolt(away: 1 | -1) {
	heroKnock.value = withSequence(withTiming(away * .9, { duration: 70 }), withTiming(-away * .25, { duration: 130 }), withTiming(0, { duration: 160 }));
	heroBlink.value = withSequence(withRepeat(withSequence(withTiming(.5, { duration: 140 }), withTiming(1, { duration: 140 })), 5), withTiming(1, { duration: 1 }));
}
/** the cell the camera looks at instead of the rider while the crown is away from him, or -1 (constants/HeroHit.ts, gazeAt) */
export const lootGaze = makeMutable(-1);
/** the next look is a cut and not a pan; the renderer takes it back once it has jumped */
export const eyeJumps = makeMutable(false);

/** an archer this close to where the coin fell shoots the man who picks it up */
const ARCHER_SAVES = 10;

// The crown, one of its pixels to one of the picture. Lying and in the air it is the king's; on a raider's head it sits
// narrower, or it would cover the whole of him.
const CROWN = [
	".o...o...o.",
	"olo.olo.olo",
	"ogdoogdoogo",
	"oggggggggdo",
	"olggrRrggdo",
	"olgggrgggdo",
	"odddddddddo",
	".ooooooooo.",
];
const WORN = [
	"o..o..o",
	"ol.lo.o",
	"ogogogo",
	"ogggrgo",
	"oddddgo",
	".ooooo.",
];
const INK: Record<string, string> = { o: "#4A2410", g: "#F2B632", l: "#FFE68A", d: "#B8741C", r: "#D0204C", R: "#FF9AAE" };
export const CROWN_W = CROWN[0].length / CELL;
export const CROWN_H = CROWN.length / CELL;
/** what lies on the ground is lifted out of the grass in front of it */
const GRASS = .35;
/** where the top of a raider's head is over the road, cells; those of the small ones go up and down with their stride */
const HEADS: Partial<Record<NonNullable<Chase["kind"]>, readonly number[]>> = {
	raider: [3, 2.75, 3, 2.75, 2.75, 2.875, 2.875, 2.875], mask: [3.125, 3, 3.125, 3.125, 3.125, 3.125, 3, 3.125], brute: [5.75], flyer: [4.5],
};
/** so long one spark is left behind the flying crown */
const SPARK_MS = 60;

export function CrownArt({ scale, worn = false }: { scale: number; worn?: boolean }) {
	const art = worn ? WORN : CROWN, k = scale / CELL;
	return <Svg width={art[0].length * k} height={art.length * k} viewBox={`0 0 ${art[0].length} ${art.length}`}>
		{art.flatMap((row, y) => Array.from(row.matchAll(/([^.])\1*/g), m => <Rect key={y + ":" + m.index} x={m.index} y={y} width={m[0].length} height={1} fill={INK[m[1]]} />))}
	</Svg>;
}

type Ghost = { key: number; x: number; to: number; dead: boolean; kind?: Chase["kind"] };
type Props = {
	chase?: Chase; heroX: SharedValue<number>; manual?: SharedValue<number>;
	/** only the scene that is played has it; that one drives the chase */ pickup?: (own?: boolean) => void;
	bows?: { x: number; row: number; side: "west" | "east" }[];
	scale: number; quiet: boolean;
};

/** The coin or the crown the rider has been relieved of, and the raider who is after it. */
export function HeroLoot({ chase, heroX, manual, pickup, bows = [], scale, quiet }: Props) {
	const set = useSetAtom(frontAtom);
	const live = !!pickup;
	const known = useRef(new Set<number>());
	const taken = useRef(0);
	const [ghost, setGhost] = useState<Ghost>();
	const [shot, setShot] = useState<{ from: number; row: number; at: number }>();
	const latest = useRef(chase);
	latest.current = chase;
	const change = (of: Chase, next: Chase) => set(front => front.chase === of ? { ...front, chase: next } : front);

	useEffect(() => {
		if (!chase || !live || chase.paused !== undefined || known.current.has(chase.start)) return;
		known.current.add(chase.start);
		const now = campNow();
		if (now - chase.start > 500) {
			// saved, or struck while nobody watched: the rider must see it from the start
			const again = replayChase(chase, now);
			known.current.add(again.start);
			change(chase, again);
			return;
		}
		heroSafe.value = chase.start + SAFE_MS;
		if (quiet) return;
		const away = chase.x >= (chase.from ?? chase.portal) ? 1 : -1;
		heroKnock.value = withSequence(withTiming(away * .9, { duration: 70 }), withTiming(-away * .25, { duration: 130 }), withTiming(0, { duration: 160 }));
		heroBlink.value = withSequence(withRepeat(withSequence(withTiming(.5, { duration: 140 }), withTiming(1, { duration: 140 })), 5), withTiming(1, { duration: 1 }));

		// what was knocked off him rings on the ground
		emitFx(chase.crown ? { t: "crownFall", x: chase.x } : { t: "coinBounce", x: chase.x, vel: 1 });
	}, [chase, live]);

	// a hidden tab or an app in the background stops the chase
	useEffect(() => {
		if (!live) return;
		const sub = AppState.addEventListener("change", state => {
			const of = latest.current;
			if (!of) return;
			const next = state === "active" ? resumeChase(of, campNow()) : pauseChase(of, campNow());
			if (next === of) return;
			known.current.add(next.start);
			change(of, next);
		});
		return () => sub?.remove();
	}, [live]);

	// the wall archers look after what falls close to them
	useEffect(() => {
		setShot(undefined);
		if (!chase || !live || chase.slain || chase.paused !== undefined) return;
		const flank = chase.portal < chase.x ? "west" : "east";
		const bow = bows.find(b => b.side === flank && Math.abs(b.x - (chase.land ?? chase.x)) <= ARCHER_SAVES);
		if (!bow) return;
		const grab = grabAt(chase), age = campNow() - chase.start;
		const loose = setTimeout(() => !quiet && setShot({ from: bow.x, row: bow.row, at: thiefAt(chase, grab + 750).x }), Math.max(0, grab + 300 - age));
		const land = setTimeout(() => { setShot(undefined); change(chase, killThief(chase, campNow() - chase.start)); }, Math.max(0, grab + 750 - age));
		return () => { clearTimeout(loose); clearTimeout(land); };
	}, [chase, live]);

	const take = () => {
		const of = latest.current;
		if (!of || !pickup || taken.current === of.start) return;
		const ms = campNow() - of.start;
		if (!canTake(of, ms, heroX.value)) return;
		taken.current = of.start;
		const thief = thiefAt(of, ms);
		setGhost({ key: of.start, x: thief.x, to: of.portal, dead: !!of.slain, kind: of.kind });
		set(front => front.chase === of ? { ...front, chase: undefined } : front);
		emitFx({ t: of.crown ? "crownUp" : "coinPick", x: heroX.value });
		// his own coin back: it does not come out of the island's pot
		if (!of.crown) for (let i = of.coins ?? 1; i > 0; i--) pickup(true);
	};

	return <>
		{chase && <Theft key={[chase.start, chase.slain?.ms, chase.paused].join()} chase={chase} scale={scale} quiet={quiet} heroX={heroX} manual={live ? manual : undefined} take={take} />}
		{ghost && !quiet && <Leaving key={ghost.key} ghost={ghost} scale={scale} done={() => setGhost(undefined)} />}
		{shot && <Arrow once flight={450} fromX={shot.from} target={shot.at} row={shot.row} dir={shot.at > shot.from ? 1 : -1} scale={scale} delay={0} />}
	</>;
}

/** Is there a sheet of him with this loot in his hands? Then it is not drawn beside him. */
const inHands = (kind: Chase["kind"] = "raider", crown: boolean | undefined) => crown ? kind === "hunter" : kind === "raider" || kind === "mask";
function Figure({ kind = "raider", phase, holds = false, frame, scale }: { kind?: Chase["kind"]; phase: ThiefPose["phase"]; /** what he runs off with is in his picture */ holds?: boolean; frame: SharedValue<number>; scale: number }) {
	return <FoeArt kind={kind} act={phase === "dead" ? "die" : phase === "stagger" ? "attack" : phase === "run" && holds ? "loot" : "walk"} frame={frame} scale={scale} />;
}

/** The coins of one blow lie in a small heap: cells to the side and up. */
const HANDFUL = [[0, 0], [-.75, 0], [.75, 0], [-.38, .6], [.38, .6]] as const;
const HALF = MONSTER_SIZE / 2;
const figureBox = (scale: number) => ({ ...foeBox(scale), top: (GROUND - MONSTER_SIZE) * scale });

/** One state of the chase: it is drawn anew whenever the thief dies or the game is paused. */
function Theft({ chase, scale, quiet, heroX, manual, take }: { chase: Chase; scale: number; quiet: boolean; heroX: SharedValue<number>; manual?: SharedValue<number>; take: () => void }) {
	const clock = () => (chase.paused ?? campNow()) - chase.start;
	const ms = useSharedValue(clock());
	const frame = useSharedValue(0);
	const shown = useSharedValue<ThiefPose["phase"]>(thiefAt(chase, clock()).phase);
	const [phase, setPhase] = useState(shown.value);
	const sparked = useSharedValue(0);
	const grab = grabAt(chase);
	const live = !!manual;
	// when he has stepped into the portal with the crown on his head
	const gone = grab + Math.abs(chase.portal - (chase.land ?? chase.x)) / FLEE_SPEED * 1000;
	useEffect(() => () => { if (live) lootGaze.value = -1; }, [live]);
	const spark = (t: number) => { const at = lootAt(chase, t); emitFx({ t: "crownSpark", x: at.x, h: at.h + CROWN_H / 2 }); };
	/** he bends down for it: the coin is heard as it leaves the ground */
	const snatched = () => { if (!quiet) emitFx(chase.crown ? { t: "crownFall", x: lootAt(chase, grab).x } : { t: "coinPick", x: lootAt(chase, grab).x }); };
	const tick = () => {
		"worklet";
		const t = (chase.paused ?? campNow()) - chase.start;
		ms.value = t;
		const pose = thiefAt(chase, t);
		const dead = pose.phase === "dead" ? t - chase.slain!.ms : 0;
		frame.value = pose.phase === "dead" ? Math.min(DEATH - 1, Math.floor(dead / 110))
			: quiet || pose.phase === "wait" ? 0 : pose.phase === "stagger" ? 6 : Math.floor(Math.abs(pose.x - chase.x) / strideAt(GREED_STRIDE, FLEE_SPEED, TURNS.greed) % 1 * ACT);
		if (pose.phase !== shown.value) {
			if (pose.phase === "run") runOnJS(snatched)();
			shown.value = pose.phase;
			runOnJS(setPhase)(pose.phase);
		}
		if (chase.crown && !quiet) {
			if (live) lootGaze.value = gazeAt(chase, t, heroX.value);
			if (t < CROWN_FLIGHT_MS && t - sparked.value >= SPARK_MS) {
				sparked.value = t;
				runOnJS(spark)(t);
			}
		}
		if (manual && manual.value && canTake(chase, t, heroX.value)) runOnJS(take)();
	};
	useFrameCallback(tick);
	const thief = useAnimatedStyle(() => {
		const pose = thiefAt(chase, ms.value);
		const faded = chase.slain ? Math.max(0, ms.value - chase.slain.ms - 1200) / 400 : chase.crown ? Math.max(0, ms.value - gone) / 400 : 0;
		return { opacity: Math.max(0, 1 - faded), transform: [{ translateX: (pose.x - HALF) * scale }, { scaleX: pose.face < 0 ? -1 : 1 }] };
	});
	const w = chase.crown ? CROWN_W : .8, h = chase.crown ? CROWN_H : .8;
	const held = inHands(chase.kind, chase.crown);
	// whoever has no picture with the crown in his grip puts it on
	const heads = chase.crown && !held ? HEADS[chase.kind ?? "raider"] : undefined;
	const worn = !!heads && phase === "run";
	const loot = useAnimatedStyle(() => {
		const faded = chase.crown ? Math.max(0, ms.value - gone) / 400 : 0;
		if (heads && !chase.slain && ms.value >= grab) {
			const pose = thiefAt(chase, ms.value);
			const top = heads[Math.floor(frame.value) % heads.length];
			// its band sits a pixel down over the brow
			return { opacity: Math.max(0, 1 - faded), transform: [{ translateX: (pose.x + pose.face * HEAD_AT[chase.kind ?? "raider"] - WORN[0].length / CELL / 2) * scale }, { translateY: -(top - GRASS - 1 / CELL + WORN.length / CELL - CROWN_H) * scale }] };
		}
		// reduced motion: no flight, it lies where it will lie
		const at = lootAt(chase, quiet ? Math.max(ms.value, chase.crown ? CROWN_FLIGHT_MS : FLIGHT_MS) : ms.value);
		return { opacity: held && !chase.slain && ms.value >= grab ? 0 : 1, transform: [{ translateX: (at.x - w / 2) * scale }, { translateY: -at.h * scale }] };
	});
	// the wink of every coin on the ground (camp/drops.tsx)
	const glint = useAnimatedStyle(() => ({ opacity: (ms.value + Math.abs(chase.x) * 137) % 900 < 90 ? 1 : 0 }));
	return <>
		<Animated.View testID="camp-thief" {...siegeTag({ siege: "units" })} style={[styles.actor, figureBox(scale), thief]}>
			<Figure kind={chase.kind} phase={phase} holds={held} frame={frame} scale={scale} />
		</Animated.View>
		{/* lying and in the air it shines: a soft yellow light round it (siege-engine/config.ts, "crown") */}
		<Animated.View testID={chase.crown ? "camp-lost-crown" : "camp-lost-coin"} {...(chase.crown && phase !== "run" ? siegeTag({ siegeLight: "crown" }) : {})} style={[styles.actor, { top: (GROUND - h - GRASS) * scale, width: (worn ? WORN[0].length / CELL : w) * scale, height: h * scale }, loot]}>
			{chase.crown ? <CrownArt scale={scale} worn={worn} /> : HANDFUL.slice(0, chase.coins ?? 1).map(([dx, dy], i) => <View key={i} style={{ position: "absolute", left: dx * scale, top: -dy * scale }}><CoinArt size={.8 * scale} /></View>)}
			{!quiet && !worn && <Animated.View style={[{ position: "absolute", left: w * .55 * scale, top: h * .15 * scale, width: .17 * scale, height: .17 * scale, backgroundColor: "#FFFFFF" }, glint]} />}
		</Animated.View>
	</>;
}

/** The loot was snatched from under his nose (or from beside his body): he makes for the portal and is gone. */
function Leaving({ ghost, scale, done }: { ghost: Ghost; scale: number; done: () => void }) {
	const t = useSharedValue(0);
	const frame = useSharedValue(ghost.dead ? DEATH - 1 : 0);
	const dir = ghost.to < ghost.x ? -1 : 1;
	useEffect(() => {
		t.value = withTiming(1, { duration: 1500, easing: Easing.linear });
		if (!ghost.dead) frame.value = withRepeat(withTiming(ACT - .01, { duration: 1000 / TURNS.greed, easing: Easing.linear }), -1, false);
		const end = setTimeout(done, 1500);
		return () => { clearTimeout(end); cancelAnimation(t); cancelAnimation(frame); };
	}, []);
	const style = useAnimatedStyle(() => ({
		opacity: Math.min(1, (1 - t.value) * 2.5),
		transform: [{ translateX: (ghost.x - HALF + (ghost.dead ? 0 : dir * t.value * 9)) * scale }, { scaleX: ghost.dead ? -dir : dir }],
	}));
	return <Animated.View testID="camp-thief-leaving" style={[styles.actor, figureBox(scale), style]}>
		<Figure kind={ghost.kind} phase={ghost.dead ? "dead" : "run"} frame={frame} scale={scale} />
	</Animated.View>;
}
