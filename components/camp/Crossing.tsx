import { campNow, setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from "react-native-reanimated";
import { VOYAGE_MS } from "@/constants/CampLayout";
import { PixelFrame, PixelIcon } from "./PixelHud";

const DARK_MS = 700, LIGHT_MS = 1300, WORDS_MS = 6200;

/** The sea between two islands: the picture goes dark at the end of one crossing and comes back with the name of the new shore. */
export function Crossing({ sailing, landed, title, detail, big, quiet, hidden = false, told = false }: { /** a scene of the new shore is shown first: neither the dark nor the name may lie over it */ hidden?: boolean; /** and it has said the name */ told?: boolean; sailing?: number; landed?: number; title: string; detail: string; big: boolean; quiet: boolean }) {
	const veil = useSharedValue(0), words = useSharedValue(0);
	const [named, setNamed] = useState(false);
	useEffect(() => {
		if (!sailing) return;
		const left = Math.max(0, sailing + VOYAGE_MS - DARK_MS - campNow());
		veil.value = withDelay(left, withTiming(1, { duration: quiet ? 0 : DARK_MS - 60 }));
		return () => cancelAnimation(veil);
	}, [sailing, veil, quiet]);
	useEffect(() => {
		const left = landed ? landed + WORDS_MS - campNow() : 0;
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
	if (hidden) return null;
	return <>
		<Animated.View testID="sea-veil" pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#080A14" }, dark]} />
		{named && !told && <Animated.View testID="island-name" pointerEvents="none" style={[{ position: "absolute", top: big ? "17%" : "22%", alignSelf: "center" }, text]}>
			<PixelFrame style={{ alignItems: "center", paddingHorizontal: 18, paddingVertical: 9 }}>
				<Text style={{ color: "#FFE08A", fontFamily: "SilkscreenBold", fontSize: big ? 26 : 14, textAlign: "center" }}>{title}</Text>
				<View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginVertical: 3 }}>
					<View style={{ height: 2, width: 36, backgroundColor: "#B39062" }} />
					<PixelIcon name="star" size={9} />
					<View style={{ height: 2, width: 36, backgroundColor: "#B39062" }} />
				</View>
				<Text style={{ color: "#E8E0F2", fontFamily: "Silkscreen", fontSize: big ? 12 : 9, textAlign: "center", maxWidth: big ? 520 : 260 }}>{detail}</Text>
			</PixelFrame>
		</Animated.View>}
	</>;
}
