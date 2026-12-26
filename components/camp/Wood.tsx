import { setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect, useState } from "react";
import { Image, View, type ImageSourcePropType } from "react-native";
import { FOREST_SHEET, PLANT_CELL, PLANTS, type Plant } from "@/constants/ForestArt";
import { SIEGE_CONFIG } from "@/siege-engine/config";
import type { Season } from "@/siege-engine/scenery";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

/** The sheets of scripts/forest-art.py. Trees, undergrowth and the turf keep their places in every season. */
export const FOREST_ART: Record<Season, ImageSourcePropType> = {
	spring: require("../../assets/camp/forest-spring.png"), summer: require("../../assets/camp/forest-summer.png"),
	autumn: require("../../assets/camp/forest-autumn.png"), winter: require("../../assets/camp/forest-winter.png"),
};
export const LOAM: Record<Season, ImageSourcePropType> = {
	spring: require("../../assets/camp/loam-spring.png"), summer: require("../../assets/camp/loam-summer.png"),
	autumn: require("../../assets/camp/loam-autumn.png"), winter: require("../../assets/camp/loam-winter.png"),
};
const AFTER: Record<Season, Season> = { spring: "summer", summer: "autumn", autumn: "winter", winter: "spring" };
const TURN_MS = SIEGE_CONFIG.seasonSeconds * 1000;
/** A new season reaches every plant and roof at an hour of its own; any other change (a saved game was loaded) shows at once. */
export function useLateSeason(season: Season): Season {
	const [shown, show] = useState(season);
	const [wait] = useState(() => Math.random() * TURN_MS * .85);
	const turning = shown !== season && AFTER[shown] === season;
	useEffect(() => {
		if (shown === season) return;
		const timer = setTimeout(() => show(season), turning ? wait : 0);
		return () => clearTimeout(timer);
	}, [season, shown, turning, wait]);
	return turning ? shown : season;
}
function Fading({ children }: { children: React.ReactNode }) {
	const o = useSharedValue(0);
	useEffect(() => { o.value = withTiming(1, { duration: TURN_MS }); }, [o]);
	const style = useAnimatedStyle(() => ({ opacity: o.value }));
	return <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }, style]}>{children}</Animated.View>;
}
/** The earth itself: the new season comes up through the old one. */
export function SeasonTurn({ season, children }: { season: Season; children: (season: Season) => React.ReactNode }) {
	const [turn, set] = useState<{ was?: Season; now: Season }>({ now: season });
	if (turn.now !== season) set({ was: AFTER[turn.now] === season ? turn.now : undefined, now: season });
	const { was, now } = turn;
	useEffect(() => {
		if (!was) return;
		const timer = setTimeout(() => set({ now }), TURN_MS + 200);
		return () => clearTimeout(timer);
	}, [was, now]);
	return was ? <>{children(was)}<Fading key={now}>{children(now)}</Fading></> : <>{children(now)}</>;
}
const PIXELS = { imageRendering: "pixelated" } as object;

/** A plant with the middle of its foot at `x`, `floor`, PLANT_CELL of its pixels to a cell. */
export const Growing = React.memo(function Growing({ plant, season: hour, x = 0, floor, scale, flip }: { plant: Plant; season: Season; x?: number; floor: number; scale: number; flip?: boolean }) {
	const [u, v, w, h] = PLANTS[plant], k = scale / PLANT_CELL, season = useLateSeason(hour);
	return (
		<View style={{ position: "absolute", left: x * scale - (w * k) / 2, top: floor * scale - h * k, width: w * k, height: h * k, overflow: "hidden", transform: [{ scaleX: flip ? -1 : 1 }] }}>
			<Image source={FOREST_ART[season]} resizeMode="stretch" style={[{ position: "absolute", left: -u * k, top: -v * k, width: FOREST_SHEET[0] * k, height: FOREST_SHEET[1] * k }, PIXELS]} />
		</View>
	);
});
