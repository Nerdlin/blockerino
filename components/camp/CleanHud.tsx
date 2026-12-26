import { setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming, withRepeat, cancelAnimation } from "react-native-reanimated";
import { PixelIcon } from "./PixelHud";

/** The purse comes down when there is something to do with money, and goes up again a few seconds after the last of it. */
const LINGER = 4500;
export function PurseSlide({ wanted, stamp, children }: { /** something can be bought here, or coins are on their way */ wanted: boolean; /** changes with every coin */ stamp: string; children: React.ReactNode }) {
	const [out, show] = useState(true);
	const y = useSharedValue(0);
	useEffect(() => {
		show(true);
		if (wanted) return;
		const away = setTimeout(() => show(false), LINGER);
		return () => clearTimeout(away);
	}, [wanted, stamp]);
	useEffect(() => { y.value = withTiming(out ? 0 : 1, { duration: out ? 260 : 700, easing: out ? Easing.out(Easing.quad) : Easing.in(Easing.quad) }); }, [out, y]);
	const style = useAnimatedStyle(() => ({ opacity: 1 - y.value, transform: [{ translateY: -46 * y.value }] }));
	return <Animated.View testID="purse-slide" pointerEvents="none" style={style}>{children}</Animated.View>;
}

/** A small crown in the corner while the game is being written down; `mark` changes with every save that is worth telling of. */
export function SavingCrown({ mark, text }: { mark: string | number; text: string }) {
	const [on, show] = useState(false), first = useRef(mark);
	const beat = useSharedValue(0);
	useEffect(() => {
		if (first.current === mark) return;
		first.current = mark;
		show(true);
		beat.value = 0;
		beat.value = withRepeat(withSequence(withTiming(1, { duration: 420 }), withTiming(0, { duration: 420 })), -1, false);
		const off = setTimeout(() => show(false), 2400);
		return () => { clearTimeout(off); cancelAnimation(beat); };
	}, [mark, beat]);
	const style = useAnimatedStyle(() => ({ transform: [{ translateY: Math.round(-2 * beat.value) }] }));
	if (!on) return null;
	return <View testID="saving-crown" pointerEvents="none" style={{ position: "absolute", right: 18, bottom: 12, alignItems: "center", opacity: .85 }}>
		<Animated.View style={style}><PixelIcon name="crown" size={27} /></Animated.View>
		<Text style={{ marginTop: 2, color: "#D9B45A", fontFamily: "Silkscreen", fontSize: 9 }}>{text}</Text>
	</View>;
}
