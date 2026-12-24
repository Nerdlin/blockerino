import React, { useEffect, useRef } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, cancelAnimation, type SharedValue, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { useReducedFx } from "./SkinFx";

// The pouch is drawn by scripts/purse-art.py on a sheet of 40x46 art pixels: the far rim, the coins, and the leather in front of them.
const ART_W = 40, ART_H = 46, COIN = 11;
const SHADOW = require("../assets/camp/purse-shadow.png");
const BACK = require("../assets/camp/purse-back.png");
const FRONT = [require("../assets/camp/purse-front-0.png"), require("../assets/camp/purse-front-1.png"), require("../assets/camp/purse-front-2.png")];
const COINS = require("../assets/camp/purse-coin.png"); // four turns of a coin side by side

/** Where each coin of the heap lies, in the order they come: the first ones low in the mouth, the last on top. */
const HEAP: readonly (readonly [number, number])[] = [[14, 9], [8, 8], [20, 8], [11, 5], [17, 5], [6, 4], [22, 4], [14, 2], [9, 1], [18, 0]];
const STEPS = [1, 2, 3, 4, 5, 6, 10, 20, 40, 80];

/** Coins to be seen in the mouth: one for one while they can be counted, then slower and slower. */
export const heapOf = (coins: number) => STEPS.filter((n) => coins >= n).length;
/** How far the leather is stretched: slack, half full, full. */
export const fullness = (coins: number) => (coins < 4 ? 0 : coins < 20 ? 1 : 2);

/** One turn of the coin out of its strip. */
function Face({ px, turn }: { px: number; turn?: SharedValue<number> }) {
	const spin = useAnimatedStyle(() => ({ transform: [{ translateX: -(Math.floor((turn?.value ?? 0) * 11.99) % 4) * COIN * px }] }));
	return (
		<View style={{ width: COIN * px, height: COIN * px, overflow: "hidden" }}>
			<Animated.Image source={COINS} resizeMode="stretch" style={[{ width: 4 * COIN * px, height: COIN * px }, spin]} />
		</View>
	);
}

/** A coin of the heap: it drops in from above and settles with a small bounce. */
function Lying({ index, px, still }: { index: number; px: number; still: boolean }) {
	const drop = useSharedValue(still ? 1 : 0);
	useEffect(() => {
		if (still) { drop.value = 1; return; }
		drop.value = withDelay(260 + (index % 3) * 60, withTiming(1, { duration: 300, easing: Easing.bounce }));
		return () => cancelAnimation(drop);
	}, [drop, index, still]);
	const [x, y] = HEAP[index];
	const style = useAnimatedStyle(() => ({ opacity: drop.value > 0 ? 1 : 0, transform: [{ translateY: (drop.value - 1) * 8 * px }] }));
	return <Animated.View testID="purse-coin" style={[styles.at, { left: x * px, top: y * px, zIndex: y }, style]}><Face px={px} /></Animated.View>;
}

/** A coin on its way: picked up it rises in an arc and drops into the mouth, spent it leaps out and falls away. */
function Flying({ index, px, count, direction, flight }: {
	index: number; px: number; count: SharedValue<number>; direction: SharedValue<number>; flight: SharedValue<number>;
}) {
	const phase = useSharedValue(0);
	const style = useAnimatedStyle(() => {
		const t = Math.min(1, Math.max(0, (flight.value - index * 0.14) / (1 - (count.value - 1) * 0.14)));
		phase.value = t;
		const out = direction.value === 1 ? 1 - t : t; // 0 in the mouth, 1 far away
		return {
			opacity: index < count.value && t > 0 && t < 1 ? Math.min(1, (1 - out) * 4) : 0,
			transform: [{ translateX: -px * (34 + index * 5) * out }, { translateY: px * (30 * out * out - Math.sin(out * Math.PI) * (20 + index * 3)) }],
		};
	});
	return <Animated.View style={[styles.at, { left: 14 * px, top: 5 * px }, style]}><Face px={px} turn={phase} /></Animated.View>;
}

/** The leather pouch with the player's coins, afloat over the scene; the number stands beside it. */
export default function SiegePurse({ coins, size = 36, denied = 0 }: { coins: number; /** its width */ size?: number; /** goes up with every press that could not be paid */ denied?: number }) {
	const reduced = useReducedFx();
	const px = size / ART_W;
	const previous = useRef(coins);
	const settled = useRef(false);
	const flight = useSharedValue(1);
	const count = useSharedValue(1);
	const direction = useSharedValue(1);
	const hop = useSharedValue(0);
	useEffect(() => {
		if (previous.current !== coins && !reduced) {
			const gain = coins > previous.current;
			count.value = Math.min(3, Math.abs(coins - previous.current));
			direction.value = gain ? 1 : -1;
			flight.value = 0;
			flight.value = withTiming(1, { duration: gain ? 560 : 640, easing: Easing.linear });
			// it jumps as the coin lands in it, and gives a start as one leaves
			hop.value = 0;
			hop.value = withDelay(gain ? 380 : 0, withSequence(withTiming(1, { duration: 90, easing: Easing.out(Easing.quad) }), withTiming(-0.35, { duration: 120 }), withTiming(0, { duration: 140 })));
		} else flight.value = 1;
		previous.current = coins;
		settled.current = true;
	}, [coins, reduced, direction, count, flight, hop]);
	const shake = useSharedValue(0);
	const refused = useRef(denied);
	useEffect(() => {
		if (refused.current !== denied && !reduced) {
			shake.value = withSequence(withTiming(-3, { duration: 40 }), withTiming(3, { duration: 60 }), withTiming(-3, { duration: 60 }), withTiming(0, { duration: 40 }));
		}
		refused.current = denied;
	}, [denied, reduced, shake]);
	// now and then the light catches the top coin
	const heap = heapOf(coins);
	const gleam = useSharedValue(0);
	const shines = heap > 0 && !reduced;
	useEffect(() => {
		if (!shines) { gleam.value = 0; return; }
		gleam.value = withRepeat(withDelay(3600, withSequence(withTiming(1, { duration: 160 }), withTiming(0, { duration: 260 }))), -1, false);
		return () => cancelAnimation(gleam);
	}, [gleam, shines]);
	const glint = useAnimatedStyle(() => ({ opacity: gleam.value, transform: [{ scale: 0.4 + gleam.value * 0.6 }] }));
	// it hangs from its cord: stretched on the way up, squat as it comes down
	const style = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }, { translateY: -hop.value * 5 * px }, { scaleX: 1 - hop.value * 0.05 }, { scaleY: 1 + hop.value * 0.07 }] }));
	const whole = { width: ART_W * px, height: ART_H * px };
	const [gx, gy] = HEAP[Math.max(0, heap - 1)];
	const digits = Math.max(12, Math.round(size * 0.36));
	return (
		<View pointerEvents="none" testID="siege-purse" style={styles.row}>
			<View>
				<Text style={[styles.number, styles.under, { fontSize: digits }]} accessible={false} aria-hidden>{coins}</Text>
				<Text testID="purse-number" style={[styles.number, { fontSize: digits }]}>{coins}</Text>
			</View>
			<View style={whole}>
				<Image source={SHADOW} resizeMode="stretch" style={[styles.at, whole]} />
				<Animated.View style={[whole, { transformOrigin: "50% 100%" }, style]}>
					<Image source={BACK} resizeMode="stretch" style={[styles.at, whole]} />
					{Array.from({ length: heap }, (_, i) => <Lying key={i} index={i} px={px} still={reduced || !settled.current} />)}
					<Image testID="purse-leather" source={FRONT[fullness(coins)]} resizeMode="stretch" style={[styles.at, whole, { zIndex: 20 }]} />
					{shines && <Animated.View style={[styles.at, { left: (gx + 1) * px, top: (gy + 1) * px, width: 6 * px, height: 6 * px, zIndex: 21 }, glint]}>
						<View style={[styles.ray, { left: 2.5 * px, top: 0, width: px, height: 6 * px }]} />
						<View style={[styles.ray, { left: 0, top: 2.5 * px, width: 6 * px, height: px }]} />
					</Animated.View>}
				</Animated.View>
				{!reduced && [0, 1, 2].map((index) => <Flying key={index} index={index} px={px} count={count} direction={direction} flight={flight} />)}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	row: { flexDirection: "row", alignItems: "center", gap: 3 },
	at: { position: "absolute", left: 0, top: 0 },
	ray: { position: "absolute", backgroundColor: "#FFFFFF" },
	number: { fontFamily: "SilkscreenBold", color: "#FFE089", textShadowColor: "#1B0F1C", textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 4 },
	under: { position: "absolute", left: 1.5, top: 1.5, color: "#2A1420" },
});
