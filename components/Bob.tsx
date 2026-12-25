import { useEffect, type ReactNode } from "react";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { useStillMotion } from "./PixelLoop";

/** A picture that hops a little now and then, so that an empty screen is not a dead one. Still with reduced motion. */
export default function Bob({ children, height = 5 }: { children: ReactNode; height?: number }) {
	const still = useStillMotion();
	const y = useSharedValue(0);
	useEffect(() => {
		if (still) return;
		y.value = withRepeat(withDelay(1400, withSequence(
			withTiming(-height, { duration: 180, easing: Easing.out(Easing.quad) }),
			withTiming(0, { duration: 160, easing: Easing.in(Easing.quad) }),
			withTiming(-height * 0.4, { duration: 110, easing: Easing.out(Easing.quad) }),
			withTiming(0, { duration: 100, easing: Easing.in(Easing.quad) }),
		)), -1);
		return () => { cancelAnimation(y); y.value = 0; };
	}, [still, height, y]);
	const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
	return <Animated.View style={style}>{children}</Animated.View>;
}
