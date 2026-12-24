import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { CAMPAIGN } from "@/constants/CampaignArt";
import { PIXELATED } from "./parts";

type Name = keyof typeof CAMPAIGN;

/** One frame of a campaign picture, `k` screen pixels to a pixel of the art. */
export function Sprite({ name, frame = 0, k, flip }: { name: Name; frame?: number; k: number; flip?: boolean }) {
	const { src, w, h, frames } = CAMPAIGN[name];
	return <View style={{ width: w * k, height: h * k, overflow: "hidden", transform: [{ scaleX: flip ? -1 : 1 }] }}>
		<Animated.Image source={src} resizeMode="stretch" style={[{ position: "absolute", left: -frame * w * k, top: 0, width: w * frames * k, height: h * k }, PIXELATED]} />
	</View>;
}

/** Frames `from`..`from + count - 1` in a loop. */
export function SpriteLoop({ name, from = 0, count, ms, k, flip, still }: { name: Name; from?: number; count: number; ms: number; k: number; flip?: boolean; still?: boolean }) {
	const { src, w, h, frames } = CAMPAIGN[name];
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = 0;
		if (!still) t.value = withRepeat(withTiming(count - .001, { duration: count * ms, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(t);
	}, [t, count, ms, still]);
	const roll = useAnimatedStyle(() => ({ transform: [{ translateX: -(from + Math.floor(t.value)) * w * k }] }));
	return <View style={{ width: w * k, height: h * k, overflow: "hidden", transform: [{ scaleX: flip ? -1 : 1 }] }}>
		<Animated.Image source={src} resizeMode="stretch" style={[{ width: w * frames * k, height: h * k }, PIXELATED, roll]} />
	</View>;
}
