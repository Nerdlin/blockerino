import React, { useMemo } from "react";
import Svg, { Rect } from "react-native-svg";
import type { BuildingId } from "@/constants/Camp";
import { CAMP_GRID_H, CAMP_GRID_W, buildingRects, campRects, type PixelRect } from "@/constants/CampArt";

function Rects({ rects }: { rects: PixelRect[] }) {
	return (
		<>
			{rects.map(([x, y, w, h, color], i) => (
				<Rect key={i} x={x} y={y} width={w} height={h} fill={color} />
			))}
		</>
	);
}

/** The whole camp at night: the tent, the fire, the wall, the tower and the banner, each as built so far. */
export default function CampScene({ levels, earned, width }: { levels: Record<BuildingId, number>; earned: number; width: number }) {
	const rects = useMemo(() => campRects(levels, earned), [levels, earned]);
	return (
		<Svg testID="camp-scene" width={width} height={Math.round((width * CAMP_GRID_H) / CAMP_GRID_W)} viewBox={`0 0 ${CAMP_GRID_W} ${CAMP_GRID_H}`}>
			<Rects rects={rects} />
		</Svg>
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
export function BuildingThumb({ id, level, size }: { id: BuildingId; level: number; size: number }) {
	const rects = useMemo(() => buildingRects(id, level), [id, level]);
	const view = THUMB_VIEW[id];
	return (
		<Svg width={size} height={Math.round((size * view[3]) / view[2])} viewBox={`${view[0]} ${view[1]} ${view[2]} ${view[3]}`}>
			<Rect x={view[0]} y={view[1]} width={view[2]} height={view[3]} fill="#0B1030" />
			<Rect x={view[0]} y={24} width={view[2]} height={view[3]} fill="#1E2B22" />
			<Rects rects={rects} />
		</Svg>
	);
}
