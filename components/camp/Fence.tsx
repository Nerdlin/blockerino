import { setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect } from "react";
import { Image, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import type { Season } from "@/siege-engine/scenery";
import { emitFx } from "@/siege-engine/fx";
import { frontier } from "@/constants/Frontier";
import { GRID_CELL } from "@/constants/GridArt";
import { siegeTag } from "@/siege-engine/tag";
import { GROUND, PIXELATED, seeded, styles } from "./parts";
import { Spot } from "./Spot";

const STAKES = require("../../assets/camp/fence.png"), STONES = require("../../assets/camp/fence-stone.png");
/** both pictures are this long, in cells, and four cells high; a falling fence comes down in bays */
const TILE = 109, HIGH = 4, BAY = TILE / 10;
/** from the first bay to the last, and the fall of one */
const SPREAD_MS = 900, FALL_MS = 420;
const CHIPS = ["#43281f", "#6b4128", "#925f35", "#ba8548"];

/** Splinters thrown up where wood breaks: `w` cells wide, from the ground up. */
export function Splinters({ x, w, scale }: { x: number; w: number; scale: number }) {
	const t = useSharedValue(0);
	const [done, setDone] = React.useState(false);
	useEffect(() => {
		t.value = withTiming(1, { duration: 900, easing: Easing.linear });
		const end = setTimeout(() => setDone(true), 900);
		return () => { clearTimeout(end); cancelAnimation(t); };
	}, [t]);
	if (done) return null;
	return <View testID="splinters-fly" pointerEvents="none" {...siegeTag({ siege: "units" })} style={[styles.actor, { left: x * scale, top: GROUND * scale }]}>
		{Array.from({ length: 16 }, (_, i) => <Chip key={i} {...{ t, i, w, scale }} />)}
	</View>;
}
function Chip({ t, i, w, scale }: { t: SharedValue<number>; i: number; w: number; scale: number }) {
	const from = (seeded(i, 3) - .5) * w, up = 1 + seeded(i, 8) * 3.4, vx = (seeded(i, 11) - .5) * 11, vy = 8 + seeded(i, 5) * 9;
	const style = useAnimatedStyle(() => {
		const s = t.value * .9;
		return { opacity: t.value < .8 ? 1 : (1 - t.value) * 5, transform: [{ translateX: (from + vx * s) * scale }, { translateY: -Math.max(.2, up + vy * s - 24 * s * s) * scale }] };
	});
	return <Animated.View style={[styles.actor, { width: (i % 3 ? .5 : 1) * scale, height: (i % 4 ? .33 : .5) * scale, backgroundColor: CHIPS[i % 4] }, style]} />;
}

type Art = { source: number; scale: number };
const Boards = ({ from, to, source, scale }: Art & { from: number; to: number }) => <>
	{Array.from({ length: Math.ceil((to - from) / TILE) }, (_, i) => <Image key={i} source={source} resizeMode="stretch" style={[PIXELATED, { position: "absolute", left: Math.floor(i * TILE * scale), width: Math.ceil(TILE * scale), height: HIGH * scale }]} />)}
</>;

/** One bay leans over and goes down into the grass. */
function FallingBay({ x, w, offset, wait, way, source, scale }: Art & { x: number; w: number; offset: number; wait: number; way: 1 | -1 }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withDelay(wait, withTiming(1, { duration: FALL_MS, easing: Easing.in(Easing.quad) }));
		const dust = setTimeout(() => emitFx({ t: "raise", x: x + w / 2, w: w * .6 }), wait + FALL_MS * .7);
		return () => { clearTimeout(dust); cancelAnimation(t); };
	}, [t, wait, x, w]);
	// whole pixels of the art, so that the stakes keep their shape on the way down
	const fall = useAnimatedStyle(() => ({ opacity: t.value < 1 ? 1 : 0, transform: [{ translateX: Math.round(way * GRID_CELL / 2 * t.value) / GRID_CELL * scale }, { translateY: Math.round(HIGH * GRID_CELL * t.value * t.value) / GRID_CELL * scale }] }));
	return <View style={{ position: "absolute", left: x * scale, top: (GROUND - HIGH) * scale, width: w * scale, height: HIGH * scale, overflow: "hidden" }}>
		<Animated.View testID="fence-falls" style={[{ width: w * scale, height: HIGH * scale, overflow: "hidden" }, fall]}>
			<Image source={source} resizeMode="stretch" style={[PIXELATED, { position: "absolute", left: -offset * scale, width: TILE * scale, height: HIGH * scale }]} />
		</Animated.View>
	</View>;
}

/** how far the fence can reach: where the outer walls stand */
const OUTER = frontier(1, 36);

/** A stretch of the fence between two walls. When its outer wall is lost it comes down, from that wall inwards, and lies there. */
function Stretch({ side, from, to, up, wrecked, season, quiet, live, ...art }: Art & { side: "west" | "east"; from: number; to: number; up: boolean; wrecked: boolean; season: Season; quiet: boolean; live: boolean }) {
	const [was, setWas] = React.useState(up);
	const [falling, setFalling] = React.useState(false);
	if (was !== up) { setWas(up); setFalling(!up && wrecked && !quiet && live); }
	useEffect(() => {
		if (!falling) return;
		const end = setTimeout(() => setFalling(false), SPREAD_MS + FALL_MS + 60);
		return () => clearTimeout(end);
	}, [falling]);
	const west = side === "west", bays = Math.max(1, Math.ceil((to - from) / BAY));
	return <>
		{up && <View testID={"camp-fence-" + side} style={{ position: "absolute", left: from * art.scale, top: (GROUND - HIGH) * art.scale, width: (to - from) * art.scale, height: HIGH * art.scale, overflow: "hidden" }}><Boards {...{ from, to }} {...art} /></View>}
		{falling && Array.from({ length: bays }, (_, i) => {
			const x = from + i * BAY, order = west ? i : bays - 1 - i;
			return <FallingBay key={i} x={x} w={Math.min(BAY, to - x)} offset={i * BAY % TILE} wait={order / bays * SPREAD_MS} way={west ? 1 : -1} {...art} />;
		})}
		{falling && [0, 1, 2].map(i => <Splinters key={i} x={west ? from + 4 + i * 11 : to - 4 - i * 11} w={9} scale={art.scale} />)}
		{wrecked && !up && Array.from({ length: Math.floor((to - from) / 13) }, (_, i) => <Spot key={i} name="splinters" testID="fence-debris" frame={i % 3} x={Math.round((from + 7 + i * 13 + seeded(i, from) * 6) * GRID_CELL) / GRID_CELL} season={season} scale={art.scale} />)}
	</>;
}

/**
 * The fence behind the yard: from the castle out to the outermost whole wall of either side and not a step farther. What lies
 * inside the inner walls is of stone once the camp builds in stone; the outer stretches are always of stakes.
 */
export function Fence({ inner, line, fallen, stone, scale, season, quiet, live }: {
	/** the inner walls */ inner: { west: number; east: number }; /** the outermost whole ones */ line: { west: number; east: number }; /** the bits of the walls that were lost (Frontier.ts, RING) */ fallen: { west: boolean; east: boolean };
	stone: boolean; scale: number; season: Season; quiet: boolean; live: boolean;
}) {
	const common = { scale, season, quiet, live };
	return <View testID="camp-fence" pointerEvents="none" {...siegeTag({ siege: "back" })} style={{ position: "absolute", left: 0, top: 0 }}>
		<View testID="camp-fence-inner" style={{ position: "absolute", left: (inner.west + 3) * scale, top: (GROUND - HIGH) * scale, width: (inner.east - inner.west - 6) * scale, height: HIGH * scale, overflow: "hidden" }}>
			<Boards from={inner.west + 3} to={inner.east - 3} source={stone ? STONES : STAKES} scale={scale} />
		</View>
		<Stretch side="west" from={OUTER.west + 3} to={inner.west + 3} up={line.west < inner.west} wrecked={fallen.west} source={STAKES} {...common} />
		<Stretch side="east" from={inner.east - 3} to={OUTER.east - 3} up={line.east > inner.east} wrecked={fallen.east} source={STAKES} {...common} />
	</View>;
}
