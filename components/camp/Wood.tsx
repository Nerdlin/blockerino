import React from "react";
import { Image, View, type ImageSourcePropType } from "react-native";
import { FOREST_SHEET, PLANTS, type Plant } from "@/constants/ForestArt";
import type { Season } from "@/siege-engine/scenery";

/** The sheets of scripts/forest-art.py. Trees, undergrowth and the turf keep their places in every season. */
export const FOREST_ART: Record<Season, ImageSourcePropType> = {
	spring: require("../../assets/camp/forest-spring.png"), summer: require("../../assets/camp/forest-summer.png"),
	autumn: require("../../assets/camp/forest-autumn.png"), winter: require("../../assets/camp/forest-winter.png"),
};
export const LOAM: Record<Season, ImageSourcePropType> = {
	spring: require("../../assets/camp/loam-spring.png"), summer: require("../../assets/camp/loam-summer.png"),
	autumn: require("../../assets/camp/loam-autumn.png"), winter: require("../../assets/camp/loam-winter.png"),
};
const PIXELS = { imageRendering: "pixelated" } as object;

/** A plant with the middle of its foot at `x`, `floor`, one art pixel to a sixth of a cell. */
export const Growing = React.memo(function Growing({ plant, season, x = 0, floor, scale, flip }: { plant: Plant; season: Season; x?: number; floor: number; scale: number; flip?: boolean }) {
	const [u, v, w, h] = PLANTS[plant], k = scale / 6;
	return (
		<View style={{ position: "absolute", left: x * scale - (w * k) / 2, top: floor * scale - h * k, width: w * k, height: h * k, overflow: "hidden", transform: [{ scaleX: flip ? -1 : 1 }] }}>
			<Image source={FOREST_ART[season]} resizeMode="stretch" style={[{ position: "absolute", left: -u * k, top: -v * k, width: FOREST_SHEET[0] * k, height: FOREST_SHEET[1] * k }, PIXELS]} />
		</View>
	);
});
