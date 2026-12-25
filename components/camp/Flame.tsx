import React, { useEffect } from "react";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { siegeTag } from "@/siege-engine/tag";
import type { FlameSheet } from "@/constants/CampFlames";
import { PIXELATED } from "./parts";

/** The flame of a fire or a torch: eight frames of its dance, shown ten times a second. */
export function Flame({ sheet, scale, animate, dx = 0, torch = false, near = false }: { torch?: boolean; /** nearer than the road */ near?: boolean; sheet: FlameSheet; scale: number; animate: boolean; dx?: number }) {
	const t = useSharedValue(0);
	useEffect(() => {
		if (!animate) return;
		t.value = withRepeat(withTiming(1, { duration: 800, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(t);
	}, [animate, t]);
	const w = sheet.w * scale;
	const style = useAnimatedStyle(() => ({ transform: [{ translateX: -Math.min(sheet.frames - 1, Math.floor(t.value * sheet.frames)) * w }] }));
	return (
		<Animated.View {...siegeTag({ siege: near ? "front" : "fire", siegeLight: torch ? "torch" : "fire" })} style={{ position: "absolute", left: (sheet.x + dx) * scale, top: sheet.y * scale, width: w, height: sheet.h * scale, overflow: "hidden" }}>
			<Animated.Image source={sheet.src} resizeMode="stretch" style={[{ width: w * sheet.frames, height: sheet.h * scale }, PIXELATED, style]} />
		</Animated.View>
	);
}
