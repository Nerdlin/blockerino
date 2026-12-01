import React, { useEffect, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import CampScene from "../CampScene";
import { CAMP_GRID_W } from "@/constants/CampArt";
import { emptyCamp, type CampState } from "@/constants/Camp";
import { loadCamp } from "@/constants/CampStore";
import { threatOf } from "@/constants/CampLife";
import { movesBetweenNights } from "@/constants/Siege";
import { siegeEventAt } from "@/constants/SiegeEvent";
import { useLanguage } from "@/constants/Localization";
import { useReducedFx } from "../SkinFx";

const STRIP_ROWS = 28;

/**
 * Your camp above the board in Siege: it darkens and monsters gather at the wall as the night nears, and when a night falls
 * they storm the wall while the screen flashes. Hidden on short screens, where the board needs the room.
 */
export default function SiegeCampStrip({ nights, movesToNight, surge, width }: { nights: number; movesToNight: number; surge: number; width: number }) {
	const { t } = useLanguage();
	const { height } = useWindowDimensions();
	const reduced = useReducedFx();
	const [camp, setCamp] = useState<CampState>(emptyCamp());
	useEffect(() => {
		let alive = true;
		void loadCamp().then((loaded) => alive && setCamp(loaded));
		return () => {
			alive = false;
		};
	}, []);

	const threat = threatOf(movesToNight, Math.max(movesBetweenNights(nights, siegeEventAt().nightShift), movesToNight));
	const flash = useSharedValue(0);
	const shake = useSharedValue(0);
	const banner = useSharedValue(0);
	useEffect(() => {
		if (surge <= 0) return;
		// reduced motion: the banner still names the night, but nothing flashes or shakes
		if (reduced) {
			banner.value = withSequence(withTiming(1, { duration: 150 }), withTiming(1, { duration: 900 }), withTiming(0, { duration: 250 }));
			return;
		}
		flash.value = withSequence(withTiming(0.55, { duration: 120 }), withTiming(0, { duration: 700, easing: Easing.out(Easing.quad) }));
		shake.value = withSequence(withTiming(6, { duration: 50 }), withTiming(-6, { duration: 70 }), withTiming(4, { duration: 70 }), withTiming(-3, { duration: 70 }), withTiming(0, { duration: 80 }));
		banner.value = withSequence(withTiming(1, { duration: 220 }), withTiming(1, { duration: 900 }), withTiming(0, { duration: 380 }));
	}, [surge, reduced, flash, shake, banner]);
	const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));
	const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
	const bannerStyle = useAnimatedStyle(() => ({ opacity: banner.value, transform: [{ scale: 0.8 + banner.value * 0.25 }] }));

	if (height < 700) return null;
	const sceneWidth = CAMP_GRID_W * Math.max(3, Math.min(4, Math.floor(width / CAMP_GRID_W)));
	return (
		<Animated.View testID="siege-camp-strip" style={[styles.wrapper, { width: sceneWidth }, shakeStyle]} pointerEvents="none">
			<CampScene levels={camp.levels} earned={camp.earned} styles={camp.styles} width={sceneWidth} threat={threat} surge={surge} rows={STRIP_ROWS} />
			{/* the sky darkens as the night nears */}
			<View style={[StyleSheet.absoluteFill, { backgroundColor: "#02030F", opacity: threat * 0.45 }]} />
			<Animated.View style={[StyleSheet.absoluteFill, styles.flash, flashStyle]} />
			<Animated.Text style={[styles.banner, bannerStyle]}>{t("siege.nightFalls", { n: nights })}</Animated.Text>
		</Animated.View>
	);
}

const styles = StyleSheet.create({
	wrapper: { alignSelf: "center", borderRadius: 8, overflow: "hidden", marginBottom: 4, borderWidth: 2, borderColor: "rgba(124,140,248,0.35)" },
	flash: { backgroundColor: "#FF2D2D" },
	banner: { position: "absolute", left: 0, right: 0, top: "35%", textAlign: "center", fontFamily: "SilkscreenBold", fontSize: 20, color: "#FFFFFF", textShadowColor: "#000", textShadowRadius: 6 },
});
