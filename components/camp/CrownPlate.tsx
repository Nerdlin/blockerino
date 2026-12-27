import React, { useEffect, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { LOSS_PLATE_MS } from "@/constants/HeroHit";
import { INK, numeralCells, numeralWidth, roman } from "@/constants/DawnCounter";
import { setTimeout, clearTimeout } from "@/constants/CampTime";
import { PIXELATED } from "./parts";
import { PixelButton, PixelFrame } from "./PixelHud";

const LAUREL = { src: require("../../assets/camp/laurel.png"), w: 72, h: 44 };
/** the picture goes black over the last of the plate: what is reset then is not seen going */
const DARK_MS = 1200, MOTTO_MS = 4000, VEIL = "#0C0A14";

/**
 * The end of a reign: a laurel with the days it lasted and the words of the end over the camp, then black. There, one after
 * the other, what was lost and the way to begin again. It stands from before the loss is written down until the new reign.
 */
export function CrownPlate({ lost, held, motto, told, retry, width, still, busy, restart }: {
	/** the loss is settled: the screen is black and there is a way on */ lost: boolean;
	/** how many days he kept the crown */ held: number; motto: string; /** what was lost and what stays */ told?: string; retry?: string;
	width: number; still: boolean; busy: boolean; restart: () => void;
}) {
	// opened on a crown already lost: black from the start
	const [opened] = useState(lost);
	const veil = useSharedValue(opened ? 1 : 0), rise = useSharedValue(opened || still ? 1 : 0);
	const [after, setAfter] = useState(false);
	useEffect(() => {
		if (opened) return;
		rise.value = withTiming(1, { duration: still ? 0 : 900 });
		veil.value = withDelay(LOSS_PLATE_MS - DARK_MS, withTiming(1, { duration: still ? 0 : DARK_MS - 100 }));
		return () => { cancelAnimation(rise); cancelAnimation(veil); };
	}, [opened, still, rise, veil]);
	useEffect(() => {
		if (!lost) return;
		veil.value = 1;
		const next = setTimeout(() => setAfter(true), MOTTO_MS);
		return () => clearTimeout(next);
	}, [lost, veil]);
	const dark = useAnimatedStyle(() => ({ opacity: veil.value }));
	const up = useAnimatedStyle(() => ({ opacity: rise.value, transform: [{ translateY: Math.round((1 - rise.value) * 24) }] }));
	const k = Math.max(2, Math.min(4, Math.floor(width / 280)));
	const number = roman(Math.max(1, Math.min(3999, held)));
	// two art pixels to a square of the figures, one where a long number would not go between the boughs
	const square = numeralWidth(number) * 2 > 40 ? 1 : 2;
	return <View testID={lost ? "camp-defeated" : "camp-crown-plate"} pointerEvents={lost ? "auto" : "none"} style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", padding: 14, zIndex: 9 }]}>
		<Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: VEIL }, dark]} />
		<Animated.View style={[{ alignItems: "center" }, up]}>
			<PixelFrame px={k > 2 ? 3 : 2} style={{ alignItems: "center", paddingHorizontal: 8 * k, paddingVertical: 3 * k }}>
				<View testID="camp-held" accessibilityLabel={String(held)} style={{ width: LAUREL.w * k, height: LAUREL.h * k }}>
					<Image source={LAUREL.src} resizeMode="stretch" style={[{ position: "absolute", left: 0, top: 0, width: LAUREL.w * k, height: LAUREL.h * k }, PIXELATED]} />
					<View style={{ position: "absolute", left: LAUREL.w / 2 * k, top: (LAUREL.h / 2 - 5 * square) * k }}>
						{numeralCells(number).map(({ x, y }) => <React.Fragment key={x + ":" + y}>
							<View style={{ position: "absolute", left: x * square * k, top: y * square * k + k, width: square * k, height: square * k, backgroundColor: "#" + INK.toString(16).padStart(6, "0") }} />
							<View style={{ position: "absolute", left: x * square * k, top: y * square * k, width: square * k, height: square * k, backgroundColor: "#FFE68A", zIndex: 1 }} />
						</React.Fragment>)}
					</View>
				</View>
			</PixelFrame>
			{!after ? <Text accessibilityRole="header" style={{ color: "#FFD46D", textAlign: "center", fontFamily: "SilkscreenBold", fontSize: 7 * k, lineHeight: 10 * k, marginTop: 4 * k, textShadowColor: "#2A160C", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 }}>{motto}</Text>
				: <Text style={{ color: "#D9CFE6", textAlign: "center", fontFamily: "Silkscreen", fontSize: 13, lineHeight: 20, maxWidth: 560, marginTop: 4 * k }}>{told}</Text>}
			{lost && <PixelButton disabled={busy} testID="camp-restart" tone="danger" size={48} label={retry ?? ""} text={retry} style={{ marginTop: 6 * k }} onPress={restart} />}
		</Animated.View>
	</View>;
}
