import React, { useEffect } from "react";
import { Image, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import { siegeTag } from "@/siege-engine/tag";
import { GROUND, PIXELATED } from "./parts";

// Stones cut out of the first frame of the portal (80x72 art pixels): [from x, y, width, height], where its left lies, its turn,
// and how far above the ground its foot was while the arch stood.
const STONES: readonly { crop: readonly [number, number, number, number]; x: number; turn: number; high: number }[] = [
	{ crop: [10, 38, 15, 18], x: 17, turn: -8, high: 14 }, // the stump of the left pillar
	{ crop: [56, 37, 10, 18], x: 55, turn: 6, high: 15 }, // the right spike
	{ crop: [33, 7, 22, 10], x: 25, turn: 14, high: 54 }, // the capstone, fallen
	{ crop: [18, 20, 10, 20], x: 41, turn: 82, high: 32 }, // a length of pillar lying down
	{ crop: [5, 60, 11, 12], x: 5, turn: 0, high: 0 }, // the boulders of the foot stay where they are
	{ crop: [15, 55, 17, 17], x: 15, turn: 0, high: 0 },
	{ crop: [53, 56, 11, 16], x: 53, turn: 0, high: 0 },
	{ crop: [63, 62, 13, 10], x: 63, turn: 0, high: 0 },
];

function Stone({ source, stone, px, scale, animate, index }: { source: number | { uri: string }; stone: (typeof STONES)[number]; px: number; scale: number; animate: boolean; index: number }) {
	const [sx, sy, sw, sh] = stone.crop;
	const fall = useSharedValue(animate && stone.high ? 0 : 1);
	useEffect(() => {
		if (!animate || !stone.high) { fall.value = 1; return; }
		fall.value = 0;
		fall.value = withDelay(index * 60, withTiming(1, { duration: 650, easing: Easing.out(Easing.bounce) }));
		return () => cancelAnimation(fall);
	}, [animate, fall, index, stone.high]);
	// a turned stone rests on its long side
	const lift = Math.abs(stone.turn) > 45 ? (sh - sw) / 2 : 0;
	const style = useAnimatedStyle(() => ({ transform: [{ translateY: (lift - stone.high * (1 - fall.value)) * px }, { rotate: `${stone.turn * fall.value}deg` }] }));
	return (
		<Animated.View testID="rift-stone" style={[{ position: "absolute", left: stone.x * px, top: (72 - sh) * px, width: sw * px, height: sh * px, overflow: "hidden" }, style]}>
			<Image source={source as number} resizeMode="stretch" style={[PIXELATED, { position: "absolute", left: -sx * px, top: -sy * px, width: 12 * 80 * px, height: 2 * 72 * px }]} />
		</Animated.View>
	);
}

/** A closed portal: its own stones on the ground at their true proportions, and the last of its light dying between them. */
export function RiftRuins({ x, w, flip, source, scale, animate, testID }: {
	/** the portal's left edge and width in cells */ x: number; w: number; flip?: boolean;
	source: number | { uri: string }; scale: number; animate: boolean; testID?: string;
}) {
	const px = w * scale / 80, h = 72 * px;
	const glow = useSharedValue(.3);
	useEffect(() => {
		if (!animate) return;
		glow.value = withRepeat(withTiming(.6, { duration: 1900, easing: Easing.inOut(Easing.quad) }), -1, true);
		return () => cancelAnimation(glow);
	}, [animate, glow]);
	const dim = useAnimatedStyle(() => ({ opacity: glow.value }));
	return (
		<View testID={testID} {...siegeTag({ siege: "back" })} style={{ position: "absolute", left: x * scale, top: GROUND * scale - h, width: w * scale, height: h, transform: [{ scaleX: flip ? -1 : 1 }] }}>
			{[[34, 2, 14, "#6b1f66"], [38, 5, 6, "#c04bb4"]].map(([left, tall, wide, color], i) =>
				<Animated.View key={i} testID="rift-ember" style={[{ position: "absolute", left: Number(left) * px, top: h - Number(tall) * px, width: Number(wide) * px, height: Number(tall) * px, backgroundColor: String(color) }, dim]} />)}
			{STONES.map((stone, i) => <Stone key={i} index={i} source={source} stone={stone} px={px} scale={scale} animate={animate} />)}
		</View>
	);
}
