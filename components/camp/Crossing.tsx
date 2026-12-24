import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from "react-native-reanimated";
import { VOYAGE_MS } from "@/constants/CampLayout";

const DARK_MS = 700, LIGHT_MS = 1300, WORDS_MS = 6200;

/** The sea between two islands: the picture goes dark at the end of one crossing and comes back with the name of the new shore. */
export function Crossing({ sailing, landed, title, detail, big, quiet }: { sailing?: number; landed?: number; title: string; detail: string; big: boolean; quiet: boolean }) {
	const veil = useSharedValue(0), words = useSharedValue(0);
	const [named, setNamed] = useState(false);
	useEffect(() => {
		if (!sailing) return;
		const left = Math.max(0, sailing + VOYAGE_MS - DARK_MS - Date.now());
		veil.value = withDelay(left, withTiming(1, { duration: quiet ? 0 : DARK_MS - 60 }));
		return () => cancelAnimation(veil);
	}, [sailing, veil, quiet]);
	useEffect(() => {
		const left = landed ? landed + WORDS_MS - Date.now() : 0;
		if (sailing) return;
		if (left <= 0) { veil.value = 0; setNamed(false); return; }
		veil.value = quiet ? 0 : 1;
		veil.value = withTiming(0, { duration: quiet ? 0 : LIGHT_MS });
		setNamed(true);
		words.value = 0;
		words.value = withSequence(withTiming(1, { duration: 700 }), withDelay(Math.max(0, left - 1700), withTiming(0, { duration: 900 })));
		const over = setTimeout(() => setNamed(false), left);
		return () => { clearTimeout(over); cancelAnimation(veil); cancelAnimation(words); };
	}, [landed, sailing, veil, words, quiet]);
	const dark = useAnimatedStyle(() => ({ opacity: veil.value }));
	const text = useAnimatedStyle(() => ({ opacity: words.value, transform: [{ translateY: (1 - words.value) * 8 }] }));
	return <>
		<Animated.View testID="sea-veil" pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#080A14" }, dark]} />
		{named && <Animated.View testID="island-name" pointerEvents="none" style={[{ position: "absolute", top: big ? "17%" : "22%", alignSelf: "center", alignItems: "center", paddingHorizontal: 16, paddingVertical: 6, backgroundColor: "#141B34B0", borderRadius: 8 }, text]}>
			<Text style={{ color: "#FFE08A", fontFamily: "SilkscreenBold", fontSize: big ? 26 : 14, textAlign: "center" }}>{title}</Text>
			<View style={{ height: 1, width: 80, backgroundColor: "#FFE08A88", marginVertical: 3 }} />
			<Text style={{ color: "#E8E0F2", fontSize: big ? 13 : 10, textAlign: "center", maxWidth: big ? 520 : 260 }}>{detail}</Text>
		</Animated.View>}
	</>;
}
