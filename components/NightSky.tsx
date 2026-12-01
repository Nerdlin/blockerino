import { useEffect, useMemo } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { useAtomValue } from "jotai";
import { nightDepthAtom } from "@/hooks/useAppState";
import { nightOverlayOpacity, starCount } from "@/constants/NightSky";

// The night of a long run: a dark veil over the background that deepens with the score, with stars that come out one by
// one and twinkle. It sits behind the board and the pieces and never takes a touch.

const MAX_STARS = 22;

function seeded(i: number, salt: number): number {
	const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
	return v - Math.floor(v);
}

function Star({ i, w, h }: { i: number; w: number; h: number }) {
	const twinkle = useSharedValue(0.4);
	useEffect(() => {
		twinkle.value = withDelay(
			seeded(i, 3) * 2500,
			withRepeat(withSequence(withTiming(1, { duration: 900 + seeded(i, 4) * 1400, easing: Easing.inOut(Easing.ease) }), withTiming(0.25, { duration: 900 + seeded(i, 5) * 1400, easing: Easing.inOut(Easing.ease) })), -1, false)
		);
		return () => cancelAnimation(twinkle);
	}, [i, twinkle]);
	const size = i % 5 === 0 ? 4 : 2;
	const style = useAnimatedStyle(() => ({ opacity: twinkle.value }));
	return <Animated.View style={[styles.star, { left: seeded(i, 1) * w, top: seeded(i, 2) * h * 0.75, width: size, height: size }, style]} />;
}

export default function NightSky({ light }: { light: boolean }) {
	const depth = useAtomValue(nightDepthAtom);
	const { width: w, height: h } = useWindowDimensions();
	const veil = useSharedValue(0);
	useEffect(() => {
		veil.value = withTiming(nightOverlayOpacity(depth), { duration: 900, easing: Easing.out(Easing.quad) });
	}, [depth, veil]);
	const veilStyle = useAnimatedStyle(() => ({ opacity: veil.value }));
	const stars = Math.min(MAX_STARS, starCount(depth, light));
	const ids = useMemo(() => Array.from({ length: stars }, (_, i) => i), [stars]);
	if (depth <= 0) return null;
	return (
		<View style={styles.layer} pointerEvents="none" testID="night-sky">
			<Animated.View style={[StyleSheet.absoluteFill, styles.veil, veilStyle]} />
			{ids.map((i) => <Star key={i} i={i} w={w} h={h} />)}
		</View>
	);
}

const styles = StyleSheet.create({
	layer: {
		...StyleSheet.absoluteFillObject,
		overflow: "hidden",
		zIndex: 0,
	},
	veil: {
		backgroundColor: "#02030F",
	},
	star: {
		position: "absolute",
		backgroundColor: "#FFFFFF",
		borderRadius: 2,
	},
});
