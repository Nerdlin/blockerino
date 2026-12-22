import React, { useEffect } from "react";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { TREE_PLATES, type TreePlate } from "@/constants/CampTrees";

const PIXELATED = { imageRendering: "pixelated" } as object;

/** One plate of leaves: it drifts a little with the wind and tilts, each plate on its own phase so the crown ripples. */
function Plate({ plate, index, scale, wind, still }: { plate: TreePlate; index: number; scale: number; wind: SharedValue<number>; still: boolean }) {
	const phase = index * 0.9;
	const lift = plate.plate; // the higher plates move more
	const style = useAnimatedStyle(() => {
		const a = wind.value * Math.PI * 2 + phase;
		const gust = 0.6 + 0.4 * Math.sin(wind.value * Math.PI * 2 * 0.37 + plate.tree.charCodeAt(0));
		return {
			transform: [
				{ translateX: Math.sin(a) * gust * (0.25 + lift * 0.12) * scale },
				{ translateY: Math.sin(a * 2 + 1) * 0.06 * scale },
				{ rotate: `${Math.sin(a + 0.6) * gust * 0.9}deg` },
			],
		};
	});
	return (
		<Animated.Image
			source={plate.src}
			resizeMode="stretch"
			style={[{ position: "absolute", left: plate.x * scale, top: plate.y * scale, width: plate.w * scale, height: plate.h * scale }, PIXELATED, still ? null : style]}
		/>
	);
}

/** The crowns of the big trees, swaying in the wind (still when animations are off). */
export default function CampTreesSway({ scale, animate = true }: { scale: number; animate?: boolean }) {
	const wind = useSharedValue(0);
	useEffect(() => {
		if (!animate) return;
		wind.value = withRepeat(withTiming(1, { duration: 5200, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(wind);
	}, [animate, wind]);
	return (
		<>
			{TREE_PLATES.map((p, i) => (
				<Plate key={`${p.tree}${p.plate}`} plate={p} index={i} scale={scale} wind={wind} still={!animate} />
			))}
		</>
	);
}
