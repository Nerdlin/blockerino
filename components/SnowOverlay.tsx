import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, useWindowDimensions } from "react-native";

const FLAKES = 26;

function Flake({ index, width, height }: { index: number; width: number; height: number }) {
	const run = useRef(new Animated.Value(0)).current;
	const spec = useRef((() => {
		const seed = (index * 7919 + 104729) % 100000;
		const r = (k: number) => ((seed * (k + 5)) % 1000) / 1000;
		return { left: r(1) * width, size: 3 + Math.round(r(2) * 2), delay: Math.round(r(3) * 6000), duration: 7000 + Math.round(r(4) * 6000), sway: 8 + Math.round(r(5) * 16), alpha: 0.35 + r(6) * 0.45 };
	})()).current;
	useEffect(() => {
		const loop = Animated.loop(Animated.timing(run, { toValue: 1, duration: spec.duration, delay: spec.delay, easing: Easing.linear, useNativeDriver: true }));
		loop.start();
		return () => loop.stop();
	}, [run, spec]);
	return (
		<Animated.View
			style={{
				position: "absolute",
				top: -8,
				left: spec.left,
				width: spec.size,
				height: spec.size,
				backgroundColor: "#FFFFFF",
				opacity: spec.alpha,
				transform: [
					{ translateY: run.interpolate({ inputRange: [0, 1], outputRange: [0, height + 16] }) },
					{ translateX: run.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, spec.sway, 0] }) },
				],
			}}
		/>
	);
}

/** Pixel snow over a screen during the winter event. Off for players who asked the system for less motion. */
export default function SnowOverlay() {
	const { width, height } = useWindowDimensions();
	const [still, setStill] = useState(true);
	useEffect(() => {
		let active = true;
		AccessibilityInfo.isReduceMotionEnabled().then((reduced) => { if (active) setStill(reduced); }).catch(() => { if (active) setStill(false); });
		return () => { active = false; };
	}, []);
	if (still) return null;
	return (
		<View pointerEvents="none" style={StyleSheet.absoluteFill}>
			{Array.from({ length: FLAKES }, (_, i) => <Flake key={i} index={i} width={width} height={height} />)}
		</View>
	);
}
