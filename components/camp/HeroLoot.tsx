import { campNow, setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect, useRef, useState } from "react";
import { AppState, View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import Animated, { Easing, cancelAnimation, makeMutable, runOnJS, useAnimatedStyle, useFrameCallback, useSharedValue, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import { useSetAtom } from "jotai";
import { frontAtom } from "@/constants/CampFront";
import {
	FLEE_SPEED, FLIGHT_MS, SAFE_MS, canTake, grabAt, killThief, lootAt, pauseChase, replayChase, resumeChase, thiefAt, type Chase, type ThiefPose,
} from "@/constants/HeroHit";
import { MONSTER_SIZE } from "@/constants/CampWorld";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { GREED_STRIDE, strideAt, TURNS } from "@/constants/Stride";
import { AbyssCreature } from "../IslandArt";
import { Arrow } from "./arrow";
import { CoinArt } from "./drops";
import { GROUND, SheetView, styles } from "./parts";
import { GREED, IvoryMask } from "./greed";

// What the blow looks like on the rider (camp/rider.tsx reads these): until when he cannot be struck, his blink, his jolt in cells.
export const heroSafe = makeMutable(0);
export const heroBlink = makeMutable(1);
export const heroKnock = makeMutable(0);

/** an archer this close to where the coin fell shoots the man who picks it up */
const ARCHER_SAVES = 10;

// The crown, drawn coarse: the scene has about five of its pixels to a cell, and anything finer turns to mud.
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
const INK: Record<string, string> = { o: "#4A2410", g: "#F2B632", l: "#FFE68A", d: "#B8741C", r: "#D0204C", R: "#FF9AAE" };
export const CROWN_W = CROWN[0].length / 6.5;
export const CROWN_H = CROWN.length / 6.5;
/** what lies on the ground is lifted out of the grass in front of it */
const GRASS = .35;

export function CrownArt({ scale }: { scale: number }) {
	return <Svg width={CROWN_W * scale} height={CROWN_H * scale} viewBox={`0 0 ${CROWN[0].length} ${CROWN.length}`}>
		{CROWN.flatMap((row, y) => Array.from(row.matchAll(/([^.])\1*/g), m => <Rect key={y + ":" + m.index} x={m.index} y={y} width={m[0].length} height={1} fill={INK[m[1]]} />))}
	</Svg>;
}

/** The mark over a raider who is about to strike, and over a crown that is about to be taken. */
export function Bang({ scale }: { scale: number }) {
	const px = scale / 5;
	return <Svg width={3 * px} height={7 * px} viewBox="0 0 3 7">
		<Rect x={0} y={0} width={3} height={4} fill="#3A0E12" /><Rect x={0} y={5} width={3} height={2} fill="#3A0E12" />
		<Rect x={1} y={0} width={1} height={3} fill="#FFDF5C" /><Rect x={1} y={5} width={1} height={1} fill="#FFDF5C" />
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
		heroBlink.value = withSequence(withRepeat(withSequence(withTiming(.5, { duration: 140 }), withTiming(1, { duration: 140 })), 10), withTiming(1, { duration: 1 }));
		emitFx({ t: "shake", px: 3 });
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
		if (!chase || !live || chase.crown || chase.slain || chase.paused !== undefined) return;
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

function Figure({ kind, phase, frame, scale }: { kind?: Chase["kind"]; phase: ThiefPose["phase"]; frame: SharedValue<number>; scale: number }) {
	const dead = phase === "dead";
	if (kind === "brute" || kind === "hunter" || kind === "flyer") return <AbyssCreature kind={kind} scale={scale} frame={frame} attack={phase === "stagger"} dying={dead} />;
	const sheet = dead ? GREED.die : phase === "stagger" ? GREED.attack : GREED.walk;
	return <>
		<SheetView full sheet={sheet} scale={scale} frame={frame} />
		{kind === "mask" && <IvoryMask frame={frame} stage={dead ? "die" : phase === "stagger" ? "attack" : "walk"} unit={scale / (sheet.ppc ?? 6)} />}
	</>;
}

/** The coins of one blow lie in a small heap: cells to the side and up. */
const HANDFUL = [[0, 0], [-.75, 0], [.75, 0], [-.38, .6], [.38, .6]] as const;
const HALF = MONSTER_SIZE / 2;
const figureBox = (scale: number) => {
	const ppc = GREED.walk.ppc ?? 6;
	return { top: (GROUND - GREED.walk.h / ppc) * scale, width: GREED.walk.w / ppc * scale, height: GREED.walk.h / ppc * scale, transformOrigin: "50% 100%" };
};

/** One state of the chase: it is drawn anew whenever the thief dies or the game is paused. */
function Theft({ chase, scale, quiet, heroX, manual, take }: { chase: Chase; scale: number; quiet: boolean; heroX: SharedValue<number>; manual?: SharedValue<number>; take: () => void }) {
	const clock = () => (chase.paused ?? campNow()) - chase.start;
	const ms = useSharedValue(clock());
	const frame = useSharedValue(0);
	const shown = useSharedValue<ThiefPose["phase"]>(thiefAt(chase, clock()).phase);
	const [phase, setPhase] = useState(shown.value);
	const [urgent, setUrgent] = useState(chase.crown && !chase.slain && clock() < grabAt(chase));
	const mark = useSharedValue(urgent);
	const grab = grabAt(chase);
	/** he bends down for it: the coin is heard as it leaves the ground */
	const snatched = () => { if (!quiet) emitFx(chase.crown ? { t: "crownFall", x: lootAt(chase, grab).x } : { t: "coinPick", x: lootAt(chase, grab).x }); };
	const tick = () => {
		"worklet";
		const t = (chase.paused ?? campNow()) - chase.start;
		ms.value = t;
		const pose = thiefAt(chase, t);
		const dead = pose.phase === "dead" ? t - chase.slain!.ms : 0;
		frame.value = pose.phase === "dead" ? Math.min(GREED.die.frames - 1, Math.floor(dead / 110))
			: quiet || pose.phase === "wait" ? 0 : pose.phase === "stagger" ? 6 : Math.floor(Math.abs(pose.x - chase.x) / strideAt(GREED_STRIDE, FLEE_SPEED, TURNS.greed) % 1 * GREED.walk.frames);
		if (pose.phase !== shown.value) {
			if (pose.phase === "run") runOnJS(snatched)();
			shown.value = pose.phase;
			runOnJS(setPhase)(pose.phase);
		}
		if (mark.value && t >= grab) {
			mark.value = false;
			runOnJS(setUrgent)(false);
		}
		if (manual && manual.value && canTake(chase, t, heroX.value)) runOnJS(take)();
	};
	useFrameCallback(tick);
	const thief = useAnimatedStyle(() => {
		const pose = thiefAt(chase, ms.value);
		const gone = chase.slain ? Math.max(0, ms.value - chase.slain.ms - 1200) / 400 : 0;
		return { opacity: Math.max(0, 1 - gone), transform: [{ translateX: (pose.x - HALF) * scale }, { scaleX: pose.face < 0 ? -1 : 1 }] };
	});
	const w = chase.crown ? CROWN_W : .8, h = chase.crown ? CROWN_H : .8;
	const loot = useAnimatedStyle(() => {
		// reduced motion: no flight, it lies where it will lie
		const at = lootAt(chase, quiet ? Math.max(ms.value, FLIGHT_MS) : ms.value);
		return { transform: [{ translateX: (at.x - w / 2) * scale }, { translateY: -at.h * scale }] };
	});
	// the wink of every coin on the ground (camp/drops.tsx)
	const glint = useAnimatedStyle(() => ({ opacity: (ms.value + Math.abs(chase.x) * 137) % 900 < 90 ? 1 : 0 }));
	// how long is left to take the crown back
	const left = useAnimatedStyle(() => ({ width: Math.max(0, 1 - ms.value / grab) * 1.6 * scale }));
	return <>
		<Animated.View testID="camp-thief" {...siegeTag({ siege: "units" })} style={[styles.actor, figureBox(scale), thief]}>
			<Figure kind={chase.kind} phase={phase} frame={frame} scale={scale} />
		</Animated.View>
		<Animated.View testID={chase.crown ? "camp-lost-crown" : "camp-lost-coin"} style={[styles.actor, { top: (GROUND - h - GRASS) * scale, width: w * scale, height: h * scale }, loot]}>
			{chase.crown ? <CrownArt scale={scale} /> : HANDFUL.slice(0, chase.coins ?? 1).map(([dx, dy], i) => <View key={i} style={{ position: "absolute", left: dx * scale, top: -dy * scale }}><CoinArt size={.8 * scale} /></View>)}
			{!quiet && <Animated.View style={[{ position: "absolute", left: w * .55 * scale, top: h * .15 * scale, width: .17 * scale, height: .17 * scale, backgroundColor: "#FFFFFF" }, glint]} />}
			{urgent && <Animated.View testID="crown-warning" style={{ position: "absolute", left: (w / 2 - .3) * scale, top: -1.9 * scale }}><Bang scale={scale} /></Animated.View>}
			{urgent && <Animated.View style={[{ position: "absolute", left: (w / 2 - .8) * scale, top: -.3 * scale, height: .16 * scale, backgroundColor: "#FFDF5C" }, left]} />}
		</Animated.View>
	</>;
}

/** The loot was snatched from under his nose (or from beside his body): he makes for the portal and is gone. */
function Leaving({ ghost, scale, done }: { ghost: Ghost; scale: number; done: () => void }) {
	const t = useSharedValue(0);
	const frame = useSharedValue(ghost.dead ? GREED.die.frames - 1 : 0);
	const dir = ghost.to < ghost.x ? -1 : 1;
	useEffect(() => {
		t.value = withTiming(1, { duration: 1500, easing: Easing.linear });
		if (!ghost.dead) frame.value = withRepeat(withTiming(GREED.walk.frames - .51, { duration: 1000 / TURNS.greed, easing: Easing.linear }), -1, false);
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
