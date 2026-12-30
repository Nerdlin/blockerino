import { setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { runOnJS, useAnimatedStyle, useDerivedValue, useFrameCallback, useSharedValue, type SharedValue } from "react-native-reanimated";
import { PEOPLE } from "@/constants/CampPeople";
import { deerPhase, deerPicture, freshDeer, stepHunted, type Deer as DeerState } from "@/constants/Deer";
import { GRID_CELL } from "@/constants/GridArt";
import { DEER_STRIDE, strideOf } from "@/constants/Stride";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { Arrow } from "./arrow";
import { type Drops, Litter } from "./drops";
import { GROUND, PIXELATED, styles } from "./parts";
import { type Prowl, useProwl } from "./people";

// One deer of the wood as he is seen (constants/Deer.ts has his mind). He is the beast that the rider of the second island can win, in
// the same drawing: standing and walking, at a run, and with his head in the grass.

type Deer = DeerState & { phase?: number };
const SHEETS = [PEOPLE.hero_mount_stag, PEOPLE.hero_mount_stag_run, PEOPLE.hero_graze_stag] as const;
const { walk: WALK, run: RUN } = strideOf("hero_mount_stag");

function Layer({ at, picture, scale }: { at: number; picture: SharedValue<ReturnType<typeof deerPicture>>; scale: number }) {
	const sheet = SHEETS[at], k = scale / (sheet.ppc ?? GRID_CELL);
	const seen = useAnimatedStyle(() => ({ opacity: picture.value.sheet === at ? 1 : 0 }));
	const roll = useAnimatedStyle(() => ({ transform: [{ translateX: -(picture.value.sheet === at ? picture.value.frame : 0) * sheet.w * k }] }));
	return <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: sheet.w * k, height: sheet.h * k, overflow: "hidden" }, seen]}>
		<Animated.Image source={sheet.src} resizeMode="stretch" style={[{ width: sheet.w * sheet.frames * k, height: sheet.h * k }, PIXELATED, roll]} />
	</Animated.View>;
}
function Body({ deer, scale, testID }: { deer: SharedValue<Deer>; scale: number; testID: string }) {
	const { w, h, ppc } = SHEETS[0], k = scale / (ppc ?? GRID_CELL);
	const picture = useDerivedValue(() => deerPicture(deer.value, WALK, RUN, deer.value.phase));
	const place = useAnimatedStyle(() => ({ transform: [{ translateX: deer.value.x * scale - w * k / 2 }, { scaleX: deer.value.way }] }));
	return <Animated.View testID={testID} {...siegeTag({ siege: "units" })} style={[styles.actor, { top: GROUND * scale - h * k, width: w * k, height: h * k }, place]}>
		{SHEETS.map((_, i) => <Layer key={i} at={i} picture={picture} scale={scale} />)}
	</Animated.View>;
}

/** One more of them that runs in the track of the first. */
function Follower({ lead, gap, start, scale }: { lead: SharedValue<Deer>; gap: number; start: number; scale: number }) {
	const deer = useSharedValue<Deer>(freshDeer(start));
	useFrameCallback((frame) => {
		const d = deer.value, off = lead.value.x - d.x, ms = Math.min(64, frame.timeSincePreviousFrame ?? 16);
		const step = Math.max(0, Math.min(ms * .013, Math.abs(off) - gap));
		deer.value = step ? { ...d, x: d.x + Math.sign(off) * step, way: off > 0 ? 1 : -1, mode: "run", t: 0, pace: 13, gone: d.gone + step, phase: deerPhase(d.phase ?? gap % 1, step, true, 13, WALK, RUN) } : d.mode === "run" ? { ...d, mode: "look", t: 0, pace: 0 } : { ...d, t: d.t + ms };
	});
	return <Body testID="forest-herd" deer={deer} scale={scale} />;
}

/** The coins he is worth, and those of the two who follow a stag. */
const COINS = [-1.5, 0, 1.5], HERD = [-4.5, -3, 3, 4.5];
/**
 * A deer between `west` and `east`. Driven to `mark` he is before the bows: `onMarked` is told, and with `loose` an arrow comes from
 * `bow` and brings him down. Without one he does not wait for ever: he turns for the wood, and `onFled` is told.
 */
export function ForestDeer({ start = 171, west, east, mark, bow, loose, onMarked, onFled, lure = false, prey, ...drops }: Drops & {
	start?: number; west: number; east: number; mark: number; bow: number; loose: boolean; onMarked: () => void; onFled?: () => void; /** under a wolf: he brings it down himself */ prey?: Prowl; /** the rider sits on a stag: the deer of the wood run after him instead of away */ lure?: boolean;
}) {
	const { scale, quiet, heroX, manual } = drops;
	const deer = useSharedValue<Deer>(freshDeer(start, start < mark ? 1 : -1));
	const [kill, setKill] = React.useState(false), [bitten, bite] = React.useState<number>();
	const marked = useSharedValue(false), before = useSharedValue<number | undefined>(undefined), bound = useSharedValue(0);
	// two more come out of the wood once he has called them, and stay with the first
	const [herd, gather] = React.useState(false);
	if (lure && !herd) gather(true);
	const tell = React.useRef(onMarked);
	tell.current = onMarked;
	const told = React.useCallback(() => tell.current(), []);
	const lose = React.useRef(onFled);
	lose.current = onFled;
	const fled = React.useCallback(() => lose.current?.(), []);
	const drawn = useSharedValue(loose);
	useEffect(() => { drawn.value = loose; }, [loose, drawn]);
	const beat = React.useCallback((at: number) => { if (!quiet) emitFx({ t: "bolting", x: at }); }, [quiet]);
	const hunter = React.useMemo(() => prey && { ...prey, caught: (at: number, key: number) => { marked.value = true; bite(at); prey.caught(at, key); } }, [prey, marked]);
	useProwl(bitten === undefined ? hunter : undefined, () => deer.value.x, start, 3.6);
	useFrameCallback((frame) => {
		if (marked.value || quiet) return;
		const ms = Math.min(64, frame.timeSincePreviousFrame ?? 16), rider = manual?.value && heroX ? heroX.value : null;
		const speed = rider === null || before.value === undefined ? 0 : Math.abs(rider - before.value) / Math.max(1, ms) * 1000;
		before.value = rider ?? undefined;
		const was = deer.value, { deer: next, event } = stepHunted(was, ms, { rider, speed, lure, west: Math.min(west, mark), east: Math.max(east, mark), mark, start, loose: drawn.value });
		deer.value = { ...next, phase: deerPhase(was.phase ?? 0, next.gone - was.gone, next.mode === "run", next.pace, WALK, RUN) };
		// two beats to a bound, for as long as he runs for his life
		if (next.mode === "run") { bound.value += next.gone - was.gone; if (bound.value > DEER_STRIDE) { bound.value = 0; runOnJS(beat)(next.x); } }
		if (event === "marked") runOnJS(told)();
		else if (event === "fled") runOnJS(fled)();
	});
	useEffect(() => {
		if (!loose) return;
		const land = setTimeout(() => setKill(true), 660);
		return () => clearTimeout(land);
	}, [loose]);
	if (bitten !== undefined) return <>{COINS.map((dx) => <Litter {...drops} key={dx} x={bitten + dx} />)}</>;
	if (kill) return <>{(herd ? [...COINS, ...HERD] : COINS).map((dx) => <Litter {...drops} key={dx} x={mark + dx} />)}</>;
	return <View style={styles.actor}>
		{herd && !quiet && [4.4, 8.2].map((gap) => <Follower key={gap} lead={deer} gap={gap} start={start - gap - 6} scale={scale} />)}
		<Body testID="forest-deer" deer={deer} scale={scale} />
		{loose && !quiet && <Arrow fromX={bow} target={mark - Math.sign(bow - mark)} row={GROUND - 2} dir={bow > mark ? -1 : 1} delay={0} scale={scale} />}
	</View>;
}
