import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { HOUSE_ROW, HOUSE_SHEET, ON_HOUSES, SPOT_ROW, SPOT_SHEET, SPOTS, type Spot as Name } from "@/constants/SpotArt";
import type { Season } from "@/siege-engine/scenery";
import { GROUND, PIXELATED } from "./parts";
import { useLateSeason } from "./Wood";

const SHEET = { src: require("../../assets/camp/spots.png"), size: SPOT_SHEET, row: SPOT_ROW }, HOUSES = { src: require("../../assets/camp/houses.png"), size: HOUSE_SHEET, row: HOUSE_ROW };
/** the small pieces lie on one sheet, the painted houses on another */
const sheetOf = (name: Name) => ON_HOUSES.includes(name) ? HOUSES : SHEET;
const ROW: Record<Season, number> = { spring: 0, summer: 1, autumn: 2, winter: 3 };
/** the width and the height of a picture, in cells */
export const spotSize = (name: Name) => ({ w: SPOTS[name][2] / SPOTS[name][5], h: SPOTS[name][3] / SPOTS[name][5] });

/** One picture of scripts/spots-art.py (brought to the grid by scripts/grid_pass.py), `k` screen pixels to a sixth of a cell; with `ms` its frames run in a loop. */
export function SpotArt({ name, season: hour = "summer", frame = 0, ms = 0, k: sixth, flip, from = 0, to }: {
	name: Name; season?: Season; frame?: number; ms?: number; k: number; flip?: boolean; /** only these rows of it, counted from its top */ from?: number; to?: number;
}) {
	const [left, top, w, h, frames, cell] = SPOTS[name], end = to ?? h, season = useLateSeason(hour);
	const k = sixth * 6 / cell, sheet = sheetOf(name);
	const t = useSharedValue(0);
	const loops = ms > 0 && frames > 1;
	useEffect(() => {
		t.value = 0;
		if (loops) t.value = withRepeat(withTiming(frames - .001, { duration: frames * ms, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(t);
	}, [t, loops, frames, ms]);
	const roll = useAnimatedStyle(() => ({ transform: [{ translateX: -(left + (loops ? Math.floor(t.value) : frame) * (w + 2)) * k }] }));
	return <View style={{ width: w * k, height: (end - from) * k, overflow: "hidden", transform: [{ scaleX: flip ? -1 : 1 }] }}>
		<Animated.Image source={sheet.src} resizeMode="stretch" style={[{ position: "absolute", left: 0, top: -(top + ROW[season] * sheet.row + from) * k, width: sheet.size[0] * k, height: sheet.size[1] * k }, PIXELATED, roll]} />
	</View>;
}

/** The same picture set down in the world: the middle of its foot at `x`, on row `floor`. */
export function Spot({ x, floor = GROUND, scale, testID, tag, ...art }: Omit<React.ComponentProps<typeof SpotArt>, "k"> & { x: number; floor?: number; scale: number; testID?: string; tag?: object }) {
	const [, , w, whole, , cell] = SPOTS[art.name], h = (art.to ?? whole) - (art.from ?? 0), k = scale / cell;
	return <View testID={testID} pointerEvents="none" {...tag} style={{ position: "absolute", left: x * scale - w * k / 2, top: floor * scale - h * k, width: w * k, height: h * k }}>
		<SpotArt {...art} k={scale / 6} />
	</View>;
}
