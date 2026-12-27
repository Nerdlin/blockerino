import React, { useEffect } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming, ZoomIn } from "react-native-reanimated";
import { CARD_ART } from "@/constants/CardArt";
import type { Rune } from "@/constants/Runes";
import { useLanguage } from "@/constants/Localization";
import { useTheme } from "@/constants/Theme";
import { movesBetweenNights, rowsForNight, siegeSeason, farmIncome, type VillageOrders } from "@/constants/Siege";
import { useReducedFx } from "../SkinFx";
import SiegePurse from "../SiegePurse";
import { SIEGE_PANELS, SIEGE_STRIP_FROM } from "@/constants/Board";
import SortieAidLine, { type Aid } from "./SortieAidLine";

const NIGHT_COLOR = "#7C8CF8";
const WARN_COLOR = "#FF6B6B";

/** The line above the board in Siege: the night you are on and how many moves are left before the next one. */
export default function SiegeHud({ share, aid, nightShift = 0, orders = {}, relief = 0, nights, movesToNight, width, coins = 0, farms = 0, builders = 0, wall = false, shards }: { /** what the rune blocks have given so far (constants/RuneBlocks.ts) */ shards?: readonly Rune[]; /** what the camp gives this sortie: told on its first day */ aid?: Aid; /** moves the week and the castle add to a day */ nightShift?: number; share?: React.ReactNode; orders?: VillageOrders; relief?: number; nights: number; movesToNight: number; width: number; coins?: number; farms?: number; builders?: number; wall?: boolean }) {
	const { height } = useWindowDimensions();
	const { t } = useLanguage();
	const { currentTheme } = useTheme();
	const reduced = useReducedFx();
	const pulse = useSharedValue(1);
	const soon = movesToNight <= 2;
	useEffect(() => {
		if (reduced || !soon) pulse.value = 1;
		else pulse.value = withSequence(withTiming(1.12, { duration: 140 }), withTiming(1, { duration: 200 }));
	}, [movesToNight, soon, pulse, reduced]);
	const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
	const span = Math.max(movesBetweenNights(nights, nightShift), movesToNight, 1);
	const progress = Math.max(0, Math.min(1, movesToNight / span));
	const color = soon ? WARN_COLOR : NIGHT_COLOR;
	return (
		// always of one height: a line that comes or goes would push the board from under the finger
		<View style={[styles.wrapper, { width, height: SIEGE_PANELS.night - 2 }]} testID="siege-hud">
			<View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
			{share}
			{height < SIEGE_STRIP_FROM && <SiegePurse coins={coins} size={30} />}
			<View style={{ flex: 1 }}>
			<Animated.View style={[styles.row, pulseStyle]}>
				<Text style={[styles.text, { color: NIGHT_COLOR }]} numberOfLines={1}>{t("siege.night", { n: nights + 1 })} · {t(`siege.season.${siegeSeason(nights)}`)}</Text>
				<Text style={[styles.text, { color: soon ? WARN_COLOR : currentTheme.textSecondary }]} numberOfLines={1}>{t("siege.nextNight", { n: movesToNight })}</Text>
			</Animated.View>
			<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 3 }}>
				{shards?.map((rune, i) => <Animated.Image key={i} testID={"siege-shard-" + rune} entering={ZoomIn.duration(260)} source={CARD_ART[rune]} style={[{ width: 13, height: 13 }, { imageRendering: "pixelated" } as object]} />)}
				<Text style={[styles.rows, { flex: 1, color: soon ? WARN_COLOR : currentTheme.textSecondary }]} numberOfLines={1} testID="siege-rows">{t("siege.rowsIncoming", { n: rowsForNight(nights + 1) })}{relief > 0 ? t("siege.relief", { n: relief }) : ""}</Text>
			</View>
			</View>
			</View>
			{nights === 0 && <SortieAidLine aid={aid} />}
			{(farms > 0 || builders > 0 || wall) && (
				<Text style={[styles.rows, { color: "#D9A441" }]} numberOfLines={1} testID="siege-village">{t("siege.villageLine", { farms, builders, wall: wall ? 1 : 0, income: farms * farmIncome(nights) })}</Text>
			)}
			{(orders.deposit || orders.route !== undefined || orders.charge !== undefined) && (
				<Text testID="siege-orders" numberOfLines={1} adjustsFontSizeToFit style={[styles.rows, { color: "#8EDBD2" }]}>
					{[
						orders.deposit ? t("siege.deposit", { n: orders.deposit + 1 }) : null,
						orders.route !== undefined ? t(`siege.route.${orders.route}`) : null,
						orders.charge !== undefined ? t("siege.charge", { n: orders.charge }) : null,
					].filter(Boolean).join(" · ")}
				</Text>
			)}
			<View style={styles.track}>
				<View style={[styles.fill, { width: `${Math.round(progress * 100)}%`, backgroundColor: color }]} />
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	wrapper: { alignSelf: "center", marginBottom: 2, justifyContent: "center", pointerEvents: "box-none" },
	row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, height: 16 },
	text: { flexShrink: 1, fontFamily: "Silkscreen", fontSize: 11 },
	rows: { fontFamily: "Silkscreen", fontSize: 9, textAlign: "right", opacity: 0.85 },
	track: { width: "100%", height: 7, marginTop: 3, borderRadius: 4, borderWidth: 1, borderColor: "rgba(255,255,255,0.35)", backgroundColor: "rgba(0,0,0,0.35)", overflow: "hidden" },
	fill: { height: 5 },
});
