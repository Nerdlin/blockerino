import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { GRID, GRID_CELL, SHIP_LANTERNS } from "@/constants/GridArt";
import { siegeTag } from "@/siege-engine/tag";
import { GridArt } from "./GridArt";
import { PIXELATED } from "./parts";

// The ship on the water, in layers of one canvas (scripts/grid_art.py): her far side with the bare mast and the tower, the sail over it
// (rolled up under the yard, falling, or whole), the side that is turned to us, the white water at her foot. Whoever is aboard stands
// between the two sides: the near one is drawn over his legs. Everything moves from picture to picture, nothing is stretched or turned.

/** ms the canvas takes to fall from the yard, and to be taken in again */
export const SAIL_MS = 250;
/** pictures before the wind takes her: furled and two of the fall; the rest of the sheet is the whole sail in it */
const FALL = 4, SWELL_MS = 380, FOAM_MS = 95;

/** Which picture of the sail shows, `open` 0 furled .. FALL whole. */
export function sailFrame(open: number, wind: number): number {
	"worklet";
	return open < FALL ? Math.max(0, Math.floor(open)) : FALL + Math.floor(wind) % FALL;
}

/** `ashore`: she stands on dry land, whoever comes by passes before her; `set`: the sail is down and full; `under`: she is making way. Her foot is the lower edge of the box, `x` its middle, cells. */
export function Ship({ ashore, x, floor, water, set, under, quiet, scale }: { ashore?: boolean; x: number; floor: number; /** the row of the waterline in the same box */ water: number; set: boolean; under: boolean; quiet: boolean; scale: number }) {
	const hull = GRID["ship-hull"]!, sail = GRID["ship-sail"]!, foam = GRID["ship-foam"]!, k = scale / GRID_CELL;
	const open = useSharedValue(set ? FALL : 0), wind = useSharedValue(0);
	const first = useRef(true);
	useEffect(() => {
		// whoever comes to a ship that is already under sail does not see it fall
		if (first.current || quiet) open.value = set ? FALL : 0;
		else open.value = withTiming(set ? FALL : 0, { duration: SAIL_MS, easing: Easing.linear });
		first.current = false;
		return () => cancelAnimation(open);
	}, [set, quiet, open]);
	useEffect(() => {
		wind.value = 0;
		if (set && !quiet) wind.value = withRepeat(withTiming(FALL - .001, { duration: FALL * SWELL_MS, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(wind);
	}, [set, quiet, wind]);
	const canvas = useAnimatedStyle(() => {
		return { transform: [{ translateX: -sailFrame(open.value, wind.value) * sail.w * k }] };
	});
	const left = Math.round(x * GRID_CELL - hull.w / 2) * k, top = Math.round(floor * GRID_CELL - hull.h) * k;
	return <>
		<View testID="boat-hull" style={{ position: "absolute", left, top }}><GridArt name="ship-hull" k={k} /></View>
		<View testID="boat-sail" style={{ position: "absolute", left, top, width: sail.w * k, height: sail.h * k, overflow: "hidden" }}>
			<Animated.Image source={sail.src} resizeMode="stretch" style={[{ position: "absolute", left: 0, top: 0, width: sail.w * sail.frames * k, height: sail.h * k }, PIXELATED, canvas]} />
		</View>
		<View testID="boat-side" {...(ashore ? null : siegeTag({ siege: "front", siegeLike: "build" }))} style={{ position: "absolute", left, top }}><GridArt name="ship-side" k={k} /></View>
		{SHIP_LANTERNS.map(([dx, dy], i) => <View key={i} testID="boat-lantern" {...siegeTag({ siegeLight: "lantern" })} style={{ position: "absolute", left: left + (dx - 1) * k, top: top + (dy - 1) * k, width: 3 * k, height: 3 * k }} />)}
		{under && !quiet && <View testID="boat-foam" {...siegeTag({ siege: "front", siegeLike: "build" })} style={{ position: "absolute", left, top: Math.round(water * GRID_CELL - foam.h + 1) * k }}><GridArt name="ship-foam" ms={FOAM_MS} k={k} /></View>}
	</>;
}
