import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { GRID, GRID_CELL } from "@/constants/GridArt";

const PIXELATED = { imageRendering: "pixelated" } as object, GROUND = 24;

/** One frame of a picture drawn one to one (scripts/grid_art.py), `k` screen pixels to a pixel of it; with `ms` its frames run in a loop. */
export function GridArt({ name, frame = 0, ms = 0, k, flip }: { name: string; frame?: number; ms?: number; k: number; flip?: boolean }) {
	const art = GRID[name]!, { w, h, frames } = art;
	const t = useSharedValue(0);
	const loops = ms > 0 && frames > 1;
	useEffect(() => {
		t.value = 0;
		if (loops) t.value = withRepeat(withTiming(frames - .001, { duration: frames * ms, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(t);
	}, [t, loops, frames, ms]);
	const roll = useAnimatedStyle(() => ({ transform: [{ translateX: -(loops ? Math.floor(t.value) : frame) * w * k }] }));
	return <View style={{ width: w * k, height: h * k, overflow: "hidden", transform: [{ scaleX: flip ? -1 : 1 }] }}>
		<Animated.Image source={art.src} resizeMode="stretch" style={[{ position: "absolute", left: 0, top: 0, width: w * frames * k, height: h * k }, PIXELATED, roll]} />
	</View>;
}

/** The same picture set down in the world: the middle of its foot at `x`, on row `floor`. */
export function GridThing({ x, floor = GROUND, scale, testID, tag, ...art }: Omit<React.ComponentProps<typeof GridArt>, "k"> & { x: number; floor?: number; scale: number; testID?: string; tag?: object }) {
	const { w, h } = GRID[art.name]!, k = scale / GRID_CELL;
	return <View testID={testID} pointerEvents="none" {...tag} style={{ position: "absolute", left: x * scale - w * k / 2, top: floor * scale - h * k, width: w * k, height: h * k }}>
		<GridArt {...art} k={k} />
	</View>;
}

/** A stall with its goods on the pegs. `left`: how many hang there: up to four tools that are paid for, or the shields that can be bought. */
export function Stall({ tool, left = 0, ...place }: Omit<React.ComponentProps<typeof GridThing>, "name" | "frame" | "ms"> & { tool: "bow" | "hammer" | "scythe" | "shield"; left?: number }) {
	const { frames } = GRID["stall-" + tool]!;
	return <GridThing name={"stall-" + tool} frame={Math.max(0, frames - 1 - Math.max(0, left))} {...place} />;
}
