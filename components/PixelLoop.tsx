import { memo, useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, Platform, View } from "react-native";
import Svg, { Path } from "react-native-svg";

export type Grid = (string | null)[][];

export function useStillMotion() {
	const [still, setStill] = useState(() =>
		Platform.OS === "web" && typeof window !== "undefined" && window.matchMedia
			? window.matchMedia("(prefers-reduced-motion: reduce)").matches
			: true
	);
	useEffect(() => {
		if (Platform.OS === "web" && typeof window !== "undefined" && window.matchMedia) {
			const media = window.matchMedia("(prefers-reduced-motion: reduce)");
			const sync = () => setStill(media.matches);
			sync();
			media.addEventListener?.("change", sync);
			return () => media.removeEventListener?.("change", sync);
		}
		let active = true;
		AccessibilityInfo.isReduceMotionEnabled().then(value => active && setStill(value)).catch(() => {});
		const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setStill);
		return () => { active = false; sub?.remove(); };
	}, []);
	return still;
}

// Merge adjacent pixels into runs so a portrait needs only one SVG path per ink.
const PixelFrame = memo(function PixelFrame({ grid, size, silhouette }: { grid: Grid; size: number; silhouette?: string }) {
	const paths = useMemo(() => {
		const layers: Record<string, string> = {};
		grid.forEach((row, y) => {
			for (let x = 0; x < row.length;) {
				let end = x + 1;
				while (end < row.length && row[end] === row[x]) end++;
				const ink = row[x] && (silhouette || row[x]);
				if (ink) layers[ink] = (layers[ink] || "") + `M${x} ${y}h${end-x}v1h-${end-x}z`;
				x = end;
			}
		});
		return Object.entries(layers);
	}, [grid, silhouette]);
	return <Svg width={size} height={size} viewBox={`0 0 ${grid.length} ${grid.length}`} {...(Platform.OS === "web" ? { shapeRendering: "crispEdges" } : {})}>
		{paths.map(([fill, d]) => <Path key={fill} fill={fill} d={d} />)}
	</Svg>;
});

export default function PixelLoop({ frames, size, timing, dimmed, silhouette }: {
	frames: Grid[]; size: number; timing: number | number[]; dimmed?: boolean; silhouette?: string;
}) {
	const reduced = useStillMotion();
	const paused = reduced || dimmed || !!silhouette;
	const [index, setIndex] = useState(0);
	useEffect(() => {
		if (paused) { setIndex(0); return; }
		const timer = setTimeout(() => setIndex((index + 1) % frames.length), typeof timing === "number" ? timing : timing[index]);
		return () => clearTimeout(timer);
	}, [paused, index, frames.length, timing]);
	return <View style={{ width: size, height: size, opacity: dimmed ? 0.35 : 1 }}>
		<PixelFrame grid={frames[paused ? 0 : index]} size={size} silhouette={silhouette} />
	</View>;
}
