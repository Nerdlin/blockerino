import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import Animated, { Easing, cancelAnimation, runOnJS, useAnimatedStyle, useFrameCallback, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { coinHeight, canCollectDrop } from "@/constants/CampWorld";
import { emitFx } from "@/siege-engine/fx";
import { GROUND, styles } from "./parts";

/** The hare stops to graze before the archer looses a single shot. */
export type Drops=Omit<React.ComponentProps<typeof CoinDrop>,"x">;

/** The pixel coin that lies on the ground, flies to a stall and drops off a knight. */
export function CoinArt({ size }: { size: number }) {
	return <Svg width={size} height={size} viewBox="0 0 4 4">
		<Rect x={0} y={1} width={4} height={2} fill="#F5B82E" />
		<Rect x={1} y={0} width={2} height={4} fill="#F5B82E" />
		<Rect x={1} y={1} width={1} height={1} fill="#FFF0A8" />
	</Svg>;
}

/** When the coin of coinHeight meets the ground, and how hard each time. */
export const COIN_BOUNCES: readonly (readonly [number, number])[] = [[450, 1], [675, .55], [788, .3]];

/** Only a player steering in the foreground hub can collect a drop. */
export function CoinDrop({ quiet, scale, x, heroX, manual, pickup }: { quiet: boolean; scale: number; x: number; heroX?: SharedValue<number>; manual?: SharedValue<number>; pickup?: () => void }) {
	const elapsed = useSharedValue(0);
	const taken = useSharedValue(false);
	const fly = useSharedValue(0);
	const gone = useRef(false);
	useEffect(() => {
		if (quiet) {
			// Reduced motion can complete withTiming immediately. Keep the pickup window real.
			elapsed.value = 450;
			const expire = setTimeout(() => { elapsed.value = 4200; }, 3750);
			return () => clearTimeout(expire);
		}
		elapsed.value = withTiming(4200, { duration: 4200, easing: Easing.linear });
		const bounces = COIN_BOUNCES.map(([ms, vel]) => setTimeout(() => { if (!gone.current) emitFx({ t: "coinBounce", x, vel }); }, ms));
		return () => { cancelAnimation(elapsed); bounces.forEach(clearTimeout); };
	}, [elapsed, quiet]);
	const collect = () => {
		gone.current = true;
		emitFx({ t: "coinPick", x });
		pickup?.();
	};
	// the flag given to useFrameCallback counts only on the first render: a drop that lay there before he took the reins must wake
	const reach = useFrameCallback(() => {
		if (!taken.value && pickup && manual && heroX && canCollectDrop(manual.value, heroX.value, x, elapsed.value)) {
			taken.value = true;
			// the purse has it at once; the coin only leaps after him
			if (!quiet) fly.value = withTiming(1, { duration: 220, easing: Easing.in(Easing.quad) });
			runOnJS(collect)();
		}
	}, !!pickup);
	useEffect(() => reach.setActive(!!pickup), [!!pickup, reach]);
	const style = useAnimatedStyle(() => {
		const ms = elapsed.value;
		const hop = coinHeight(ms);
		if (taken.value) {
			const u = fly.value;
			const to = heroX ? heroX.value : x;
			return { opacity: quiet || u >= 1 ? 0 : 1,
				transform: [{ translateX: (x + (to - x) * u - .4) * scale }, { translateY: -(hop + 4 * u + 2 * Math.sin(Math.PI * u)) * scale }] };
		}
		return { opacity: Math.min(1, (4200 - ms) / 350),
			transform: [{ translateX: (x - .4) * scale }, { translateY: -hop * scale }] };
	});
	// a wink now and then, each coin in its own time
	const glint = useAnimatedStyle(() => ({ opacity: !taken.value && (elapsed.value + Math.abs(x) * 137) % 900 < 90 ? 1 : 0 }));
	return (
		<Animated.View testID="camp-drop" style={[styles.actor, { top: (GROUND - 0.9) * scale, width: 0.8 * scale, height: 0.8 * scale }, style]}>
			<View style={{ position: "absolute", left: 0, top: 0 }}><CoinArt size={0.8 * scale} /></View>
			{!quiet && <Animated.View testID="coin-glint" style={[{ position: "absolute", left: .45 * scale, top: .12 * scale, width: .17 * scale, height: .17 * scale, backgroundColor: "#FFFFFF" }, glint]} />}
		</Animated.View>
	);
}
