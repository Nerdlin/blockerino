import { campNow, setInterval, clearInterval } from "@/constants/CampTime";
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { dawnFrame, dawnLength, type DawnMoment } from "@/constants/DawnCounter";

/** The morning number for the scene without WebGL (phones): the same frames, drawn about twenty times a second. */
export function DawnCounter({ moment, width, top, pixel, still }: { moment: DawnMoment; width: number; top: number; pixel: number; still: boolean }) {
	const [now, setNow] = useState(() => campNow());
	useEffect(() => {
		if (still) return;
		const timer = setInterval(() => {
			setNow(campNow());
			if (campNow() - moment.start > dawnLength(moment, still)) clearInterval(timer);
		}, 50);
		return () => clearInterval(timer);
	}, [moment, still]);
	const across = Math.floor(width / pixel), tall = 48, over = 14;
	const { alpha, dots } = dawnFrame(moment, still ? 0 : Math.max(0, now - moment.start), across * 0.7, still);
	// neighbours of one colour and strength go into one path; the order of the layers stays
	const paths: { key: string; color: number; alpha: number; d: string }[] = [];
	for (const dot of dots) {
		const key = `${dot.color}/${dot.alpha.toFixed(2)}`, last = paths[paths.length - 1];
		const d = `M${dot.x} ${dot.y}h${dot.w}v${dot.h}h${-dot.w}z`;
		if (last?.key === key) last.d += d;
		else paths.push({ key, color: dot.color, alpha: dot.alpha, d });
	}
	return (
		<View testID="dawn-counter" pointerEvents="none" style={{ position: "absolute", left: 0, top: top - over * pixel }}>
			<Svg width={across * pixel} height={tall * pixel} viewBox={`${-Math.floor(across / 2)} ${-over} ${across} ${tall}`}>
				<G opacity={alpha}>
					{paths.map((p, i) => <Path key={i} d={p.d} fill={`#${p.color.toString(16).padStart(6, "0")}`} fillOpacity={p.alpha} />)}
				</G>
			</Svg>
		</View>
	);
}
