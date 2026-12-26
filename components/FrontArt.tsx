import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { DEER_STRIDE } from "@/constants/Stride";
import React from "react";
import { Image, View } from "react-native";

// Bounds of the sixteen original sprites in the 200 px expedition atlas.
const art = {
 "shield": [7, 9, 36, 35],
 "anvil": [56, 17, 38, 27],
 "barrel": [115, 7, 20, 36],
 "bomb": [159, 10, 32, 34],
 "knight": [10, 51, 31, 47],
 "spear": [57, 54, 43, 44],
 "sage": [110, 54, 35, 44],
 "banker": [160, 60, 33, 36],
 "stag": [9, 102, 37, 46],
 "berries": [60, 114, 32, 29],
 "chest": [109, 115, 33, 28],
 "statue": [157, 105, 36, 43],
} as const;
export type PropName = keyof typeof art;
export function FrontArt({ name, height, flip = false }: { name: PropName; height: number; flip?: boolean }) {
	const [x, y, w, h] = art[name];
	const unit = height / h;
	return <View style={{ width: w * unit, height, overflow: "hidden", transform: [{scaleX: flip ? -1 : 1}] }}>
		<Image resizeMode="stretch" source={require("../scripts/art/siege/expedition.png")}
			style={{ position: "absolute", top: -y * unit, left: -x * unit, width: 200 * unit, height: 200 * unit, imageRendering: "pixelated" } as object}/>
	</View>;
}

const strips = {
	squire: [require("../assets/camp/front-squire.png"), 56, 44, 710],
	// a march of ten cells a second: three turns of the legs, or he slides over the road
	knight: [require("../assets/camp/front-knight.png"), 56, 47, 340],
	spear: [require("../assets/camp/front-spear.png"), 56, 44, 710],
	stag: [require("../assets/camp/front-stag.png"), 54, 46, 580],
} as const;

export function MarchArt({ name, height, distance, still = false, thrust = false }: {
	/** the spear goes forward: the strips of the squire and the pikeman are this blow, they have none of a walk */ thrust?: boolean;
	name: keyof typeof strips; height: number; /** the first frame: he stands */ still?: boolean; distance?: SharedValue<number>;
}) {
	const [source, pixels, visible, duration] = strips[name];
	const size = pixels / visible * height;
	const phase = useSharedValue(0);
	// without a strip of their walk they march with the spear at the shoulder, a row up and a row down with every step
	const march = !still && !thrust && (name === "squire" || name === "spear");
	React.useEffect(() => {
		if (still) phase.value = 0;
		else if (march) phase.value = withRepeat(withTiming(7.999, {duration: 680, easing: Easing.linear}), -1, false);
		else if (!distance) phase.value = withRepeat(withTiming(7.999, {duration, easing: Easing.linear}), -1, false);
		return () => cancelAnimation(phase);
	}, [phase, distance, duration, still, march]);
	const track = useAnimatedStyle(() => {
		const i = march ? 0 : Math.floor(distance ? Math.abs(distance.value - 171) / DEER_STRIDE * 8 % 8 : phase.value);
		const offset = name === "knight" && i > 0 ? 1 : 0;
		return {transform: [{translateX: -size * i}, {translateY: size * offset / pixels}]};
	});
	const step = useAnimatedStyle(() => ({transform: [{scaleY: march && phase.value % 4 > 2 ? .965 : 1}]}));
	return <Animated.View style={[{width: size, height: size, marginTop: height - size, overflow: "hidden", transformOrigin: "50% 100%"}, step]}>
		<Animated.Image source={source} resizeMode="stretch" style={[{width: size * 8, height: size, imageRendering: "pixelated"} as object, track]}/>
	</Animated.View>;
}

/** Somebody who keeps one place still breathes: one row of pixels down and up again. */
export function Alive({ children, sway = false, ms = 2000 }: { children: React.ReactNode; sway?: boolean; ms?: number }) {
	const t = useSharedValue(0);
	React.useEffect(() => {
		t.value = withRepeat(withTiming(1, { duration: ms * 3, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(t);
	}, [t, ms]);
	const style = useAnimatedStyle(() => {
		// three breaths, and with `sway` a slower one: a drawn man is not tipped from side to side
		return { transform: [{ scaleY: Math.sin(t.value * Math.PI * (sway ? 4 : 6)) > 0 ? .965 : 1 }] };
	});
	return <Animated.View style={[{ transformOrigin: "50% 100%" }, style]}>{children}</Animated.View>;
}
