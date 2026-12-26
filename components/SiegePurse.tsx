import { setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect, useRef, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, cancelAnimation, type SharedValue, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { emitFx } from "@/siege-engine/fx";
import { useReducedFx } from "./SkinFx";

// The pouch is drawn by scripts/purse-art.py on a sheet of 40x46 art pixels: the far wall, the coins, and the thin leather in
// front of them, through which the money is seen lying at the bottom.
const ART_W = 40, ART_H = 46, COIN = 7;
const SHADOW = require("../assets/camp/purse-shadow.png");
const BACK = [require("../assets/camp/purse-back-0.png"), require("../assets/camp/purse-back-1.png"), require("../assets/camp/purse-back-2.png")];
const FRONT = [require("../assets/camp/purse-front-0.png"), require("../assets/camp/purse-front-1.png"), require("../assets/camp/purse-front-2.png")];
const COINS = require("../assets/camp/purse-small.png"); // four turns of a coin side by side
const GEMS = require("../assets/camp/purse-gem.png"); // a blue one and a violet one

/** The middle of each coin of the pile, in the order they come: along the bottom first, the last ones up by the neck. */
const PILE: readonly (readonly [number, number])[] = [
	[19, 40], [14.5, 39.4], [24.5, 39.4], [11.5, 36], [17, 36.4], [22, 36.2], [27.3, 35.8], [14.5, 32.8], [9.5, 32.4], [19.5, 32.6], [24.5, 32.7], [29.3, 32.2],
	[17, 29.2], [12, 29], [22, 29], [27, 29], [19.5, 25.8], [14.5, 25.6], [24.5, 25.6],
];
const STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 20, 26, 34, 45, 60, 80];
/** Where the gems lie, right on the bottom and in front of the gold. */
const CASKET: readonly (readonly [number, number])[] = [[17, 40.5], [23, 40.8], [12, 38.6], [28, 38.4]];
/** a coin falls from here into the neck, ms */
const FALL = 360, GAP = 95;

/** Coins to be seen in the pouch: one for one while they can be counted, then slower and slower. */
export const heapOf = (coins: number) => STEPS.filter((n) => coins >= n).length;
/** How far the leather is stretched: slack, half full, full. */
export const fullness = (coins: number) => (coins < 4 ? 0 : coins < 20 ? 1 : 2);

/** One turn of the coin out of its strip. */
function Face({ px, turn }: { px: number; turn?: SharedValue<number> }) {
	const spin = useAnimatedStyle(() => ({ transform: [{ translateX: -(Math.floor((turn?.value ?? 0) * 7.99) % 4) * COIN * px }] }));
	return (
		<View style={{ width: COIN * px, height: COIN * px, overflow: "hidden" }}>
			<Animated.Image source={COINS} resizeMode="stretch" style={[{ width: 4 * COIN * px, height: COIN * px }, spin]} />
		</View>
	);
}

/** A coin inside: it falls from above into the open neck, slides to its place on the pile and settles with a hop and a chink. */
function Lying({ at: [x, y], order, px, still, passing = false }: { at: readonly [number, number]; order: number; px: number; still: boolean; /** it joins a pile that is counted no more */ passing?: boolean }) {
	const fall = useSharedValue(still ? 1 : 0);
	useEffect(() => {
		if (still) { fall.value = 1; return; }
		fall.value = withDelay(order * GAP, withTiming(1, { duration: FALL + 240, easing: Easing.linear }));
		const ring = setTimeout(() => emitFx({ t: "purse", n: order }), order * GAP + FALL);
		return () => { clearTimeout(ring); cancelAnimation(fall); };
	}, [fall, order, still]);
	const turn = useSharedValue(0);
	const style = useAnimatedStyle(() => {
		const ms = fall.value * (FALL + 240), u = Math.min(1, ms / FALL), hop = Math.max(0, ms - FALL) / 240;
		turn.value = u < 1 ? u : 0;
		// straight down as far as the cord, then aside to its place
		const row = -20 + (y + 20) * u * u, aside = Math.max(0, Math.min(1, (row - 20) / Math.max(1, y - 20)));
		return {
			opacity: fall.value <= 0 || (passing && fall.value >= 1) ? 0 : 1,
			transform: [{ translateX: (19.5 + (x - 19.5) * aside - 3.5) * px }, { translateY: (row - 3.5 - 14 * hop * (1 - hop)) * px }],
		};
	});
	return <Animated.View testID={passing ? "purse-passing" : "purse-coin"} style={[styles.at, { zIndex: Math.round(y) }, style]}><Face px={px} turn={turn} /></Animated.View>;
}

/** A spent coin leaps out of the neck and falls away. */
function Leaving({ index, px, count, flight }: { index: number; px: number; count: SharedValue<number>; flight: SharedValue<number> }) {
	const phase = useSharedValue(0);
	const style = useAnimatedStyle(() => {
		const t = Math.min(1, Math.max(0, (flight.value - index * 0.14) / (1 - (count.value - 1) * 0.14)));
		phase.value = t;
		return {
			opacity: index < count.value && t > 0 && t < 1 ? Math.min(1, (1 - t) * 4) : 0,
			transform: [{ translateX: -px * (34 + index * 5) * t }, { translateY: px * (30 * t * t - Math.sin(t * Math.PI) * (20 + index * 3)) }],
		};
	});
	return <Animated.View style={[styles.at, { left: 16 * px, top: 8 * px }, style]}><Face px={px} turn={phase} /></Animated.View>;
}

/** The leather pouch with the player's coins, afloat over the scene; the number stands beside it. */
export default function SiegePurse({ coins, gems = 0, size = 36, denied = 0 }: { coins: number; /** crystals of the campaign, at the very bottom */ gems?: number; /** its width */ size?: number; /** goes up with every press that could not be paid */ denied?: number }) {
	const reduced = useReducedFx();
	const px = size / ART_W;
	const previous = useRef(coins);
	const settled = useRef(false);
	const flight = useSharedValue(1);
	const count = useSharedValue(1);
	// coins that come when the pile is past counting: they fall in all the same
	const [passing, setPassing] = useState({ serial: 0, n: 0 });
	const heap = heapOf(coins);
	const lay = useRef(heap);
	const from = lay.current;
	useEffect(() => { lay.current = heap; }, [heap]);
	const hop = useSharedValue(0);
	useEffect(() => {
		if (previous.current !== coins && !reduced) {
			const gain = coins > previous.current;
			if (gain) {
				const over = Math.min(4, coins - previous.current) - Math.max(0, heap - heapOf(previous.current));
				if (over > 0) setPassing((was) => ({ serial: was.serial + over, n: over }));
			} else {
				count.value = Math.min(3, previous.current - coins);
				flight.value = 0;
				flight.value = withTiming(1, { duration: 640, easing: Easing.linear });
			}
			// it jumps as the coin lands in it, and gives a start as one leaves
			hop.value = 0;
			hop.value = withDelay(gain ? FALL : 0, withSequence(withTiming(1, { duration: 90, easing: Easing.out(Easing.quad) }), withTiming(-0.35, { duration: 120 }), withTiming(0, { duration: 140 })));
		} else flight.value = 1;
		previous.current = coins;
		settled.current = true;
	}, [coins, heap, reduced, count, flight, hop]);
	const shake = useSharedValue(0);
	const refused = useRef(denied);
	useEffect(() => {
		if (refused.current !== denied && !reduced) {
			shake.value = withSequence(withTiming(-3, { duration: 40 }), withTiming(3, { duration: 60 }), withTiming(-3, { duration: 60 }), withTiming(0, { duration: 40 }));
		}
		refused.current = denied;
	}, [denied, reduced, shake]);
	// now and then the light catches the top coin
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
	const [gx, gy] = PILE[Math.max(0, heap - 1)];
	const top = PILE[Math.min(PILE.length - 1, heap + 1)];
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
					<Image source={BACK[fullness(coins)]} resizeMode="stretch" style={[styles.at, whole]} />
					{Array.from({ length: heap }, (_, i) => <Lying key={i} at={PILE[i]} order={Math.max(0, i - from)} px={px} still={reduced || !settled.current} />)}
					{!reduced && Array.from({ length: Math.min(5, passing.serial) }, (_, i) => passing.serial - i).map((n) => <Lying key={"p" + n} at={top} passing order={Math.max(0, n - 1 - passing.serial + passing.n)} px={px} still={false} />)}
					{CASKET.slice(0, gems).map(([x, y], i) => <View key={"g" + i} testID="purse-gem" style={[styles.at, { left: (x - 3.5) * px, top: (y - 3) * px, width: 7 * px, height: 6 * px, overflow: "hidden", zIndex: 45 }]}>
						<Image source={GEMS} resizeMode="stretch" style={{ width: 14 * px, height: 6 * px, transform: [{ translateX: -(i % 2) * 7 * px }] }} />
					</View>)}
					<Image testID="purse-leather" source={FRONT[fullness(coins)]} resizeMode="stretch" style={[styles.at, whole, { zIndex: 50 }]} />
					{shines && <Animated.View style={[styles.at, { left: (gx - 4) * px, top: (gy - 4) * px, width: 6 * px, height: 6 * px, zIndex: 51 }, glint]}>
						<View style={[styles.ray, { left: 2.5 * px, top: 0, width: px, height: 6 * px }]} />
						<View style={[styles.ray, { left: 0, top: 2.5 * px, width: 6 * px, height: px }]} />
					</Animated.View>}
				</Animated.View>
				{!reduced && [0, 1, 2].map((index) => <Leaving key={index} index={index} px={px} count={count} flight={flight} />)}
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
