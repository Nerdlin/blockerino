import React, { useMemo } from "react";
import { View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import type { BuildingId, CampStyles, StyleId } from "@/constants/Camp";
import { CAMP_GRID_H, CAMP_GRID_W, buildingRects, campRects, type PixelRect } from "@/constants/CampArt";
import { useReducedFx } from "./SkinFx";
import CampLife from "./CampLife";

function Rects({ rects }: { rects: PixelRect[] }) {
	return (
		<>
			{rects.map(([x, y, w, h, color], i) => (
				<Rect key={i} x={x} y={y} width={w} height={h} fill={color} />
			))}
		</>
	);
}

/**
 * The whole camp at night: the tent, the fire, the wall, the tower and the banner, each as built so far, with its
 * villagers, guards and archers moving about (and the monsters, when `threat` says the night is near). `width` should
 * be a whole multiple of the grid so every pixel is the same size. `rows` crops the scene to a strip (from the top row
 * `top`), as the game does above the board.
 */
export default function CampScene({
	levels,
	earned,
	styles,
	width,
	threat = 0,
	surge = 0,
	lively,
	top = 0,
	rows = CAMP_GRID_H,
}: {
	levels: Record<BuildingId, number>;
	earned: number;
	/** The look of each building (constants/Camp.STYLE_IDS); classic by default. */
	styles?: CampStyles;
	width: number;
	threat?: number;
	surge?: number;
	/** Force the animation on or off; by default it is off on weak devices. */
	lively?: boolean;
	top?: number;
	rows?: number;
}) {
	// the light profile and the system's reduced-motion setting both keep the residents still
	const light = useReducedFx();
	const rects = useMemo(() => campRects(levels, earned, styles), [levels, earned, styles]);
	const scale = width / CAMP_GRID_W;
	const animate = lively ?? !light;
	return (
		<View testID="camp-scene" style={{ width, height: Math.round(rows * scale), overflow: "hidden" }}>
			<View style={{ position: "absolute", left: 0, top: -Math.round(top * scale), width, height: Math.round(CAMP_GRID_H * scale) }}>
				<Svg width={width} height={Math.round(CAMP_GRID_H * scale)} viewBox={`0 0 ${CAMP_GRID_W} ${CAMP_GRID_H}`}>
					<Rects rects={rects} />
				</Svg>
				<CampLife camp={{ earned, levels }} scale={scale} threat={threat} surge={surge} lively={animate} />
			</View>
		</View>
	);
}

// the part of the grid where each building stands: x, y, width, height
const THUMB_VIEW: Record<BuildingId, readonly [number, number, number, number]> = {
	wall: [0, 6, 26, 20],
	tower: [40, 0, 20, 26],
	fire: [33, 8, 18, 18],
	flag: [50, 6, 14, 20],
};

/** One building at one level, small, for its card. */
export function BuildingThumb({ id, level, size, style = "classic" }: { id: BuildingId; level: number; size: number; style?: StyleId }) {
	const rects = useMemo(() => buildingRects(id, level, style), [id, level, style]);
	const view = THUMB_VIEW[id];
	return (
		<Svg width={size} height={Math.round((size * view[3]) / view[2])} viewBox={`${view[0]} ${view[1]} ${view[2]} ${view[3]}`}>
			<Rect x={view[0]} y={view[1]} width={view[2]} height={view[3]} fill="#0B1030" />
			<Rect x={view[0]} y={24} width={view[2]} height={view[3]} fill="#1E2B22" />
			<Rects rects={rects} />
		</Svg>
	);
}
