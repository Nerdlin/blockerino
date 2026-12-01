import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { useLanguage } from "@/constants/Localization";
import { useTheme } from "@/constants/Theme";
import { movesBetweenNights, rowsForNight } from "@/constants/Siege";
import { siegeEventAt } from "@/constants/SiegeEvent";

const NIGHT_COLOR = "#7C8CF8";
const WARN_COLOR = "#FF6B6B";

/** The line above the board in Siege: the night you are on and how many moves are left before the next one. */
export default function SiegeHud({ nights, movesToNight, width }: { nights: number; movesToNight: number; width: number }) {
	const { t } = useLanguage();
	const { currentTheme } = useTheme();
	const pulse = useSharedValue(1);
	const soon = movesToNight <= 2;
	useEffect(() => {
		if (soon) pulse.value = withSequence(withTiming(1.12, { duration: 140 }), withTiming(1, { duration: 200 }));
	}, [movesToNight, soon, pulse]);
	const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
	const span = Math.max(movesBetweenNights(nights, siegeEventAt().nightShift), movesToNight, 1);
	const progress = Math.max(0, Math.min(1, movesToNight / span));
	const color = soon ? WARN_COLOR : NIGHT_COLOR;
	return (
		<View style={[styles.wrapper, { width }]} testID="siege-hud">
			<Animated.View style={[styles.row, pulseStyle]}>
				<Text style={[styles.text, { color: NIGHT_COLOR }]} numberOfLines={1}>{t("siege.night", { n: nights + 1 })}</Text>
				<Text style={[styles.text, { color: soon ? WARN_COLOR : currentTheme.textSecondary }]} numberOfLines={1}>{t("siege.nextNight", { n: movesToNight })}</Text>
			</Animated.View>
			<Text style={[styles.rows, { color: soon ? WARN_COLOR : currentTheme.textSecondary }]} numberOfLines={1} testID="siege-rows">{t("siege.rowsIncoming", { n: rowsForNight(nights + 1) })}</Text>
			<View style={styles.track}>
				<View style={[styles.fill, { width: `${Math.round(progress * 100)}%`, backgroundColor: color }]} />
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	wrapper: { alignSelf: "center", marginBottom: 4, pointerEvents: "none" },
	row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, height: 16 },
	text: { fontFamily: "Silkscreen", fontSize: 11 },
	rows: { fontFamily: "Silkscreen", fontSize: 9, textAlign: "right", opacity: 0.85 },
	track: { width: "100%", height: 7, marginTop: 3, borderRadius: 4, borderWidth: 1, borderColor: "rgba(255,255,255,0.35)", backgroundColor: "rgba(0,0,0,0.35)", overflow: "hidden" },
	fill: { height: 5 },
});
