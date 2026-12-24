import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import SimplePopupView from "./SimplePopupView";
import StylizedButton from "./StylizedButton";
import CampMenu from "./CampMenu";
import SiegeBoard from "./SiegeBoard";
import { GameModeType, useAppState } from "@/hooks/useAppState";
import { useTheme } from "@/constants/Theme";
import { useLanguage } from "@/constants/Localization";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { cssColors } from "@/constants/Color";
import { loadBestNights } from "@/constants/SiegeRecord";
import { siegeEventAt } from "@/constants/SiegeEvent";
import { useRunReport } from "@/constants/CampStore";
import { track } from "@/constants/Analytics";

const SIEGE_COLOR = "#7C8CF8";

/** The Siege screen: the camp with its buildings, the best run so far and the way into a new run. */
export default function SiegeHub() {
	const { currentTheme } = useTheme();
	const { t } = useLanguage();
	const [, setAppState, , popAppState] = useAppState();
	const { width } = useWindowDimensions();
	// on a phone the scene is the screen: everything above it is kept to a few short lines
	const phone = width < 600;
	const [bestNights, setBestNights] = useState(0);

	useEffect(() => {
		let alive = true;
		void loadBestNights().then((nights) => alive && setBestNights(nights));
		return () => {
			alive = false;
		};
	}, []);

	const report = useRunReport();
	const back = useCallback(() => popAppState(), [popAppState]);
	useEscapeKey(back);
	const event = siegeEventAt();
	useEffect(() => {
		track("siege_hub_open", { event: event.id });
	}, [event.id]);
	const play = () => {
		track("siege_play_tap", { event: event.id });
		setAppState(GameModeType.Siege);
	};

	return (
		<SimplePopupView style={[
			{ justifyContent: "flex-start", backgroundColor: currentTheme.menuBackground },
			phone && { width: "97%", height: "93%" },
		]} contentStyle={phone ? styles.phone : undefined}>
			<Animated.View entering={FadeIn} style={styles.content} testID="siege-hub">
				<View style={styles.topRow}>
					<StylizedButton text={t("ch.back")} onClick={back} backgroundColor={cssColors.spaceGray} style={styles.backBtn} textStyle={styles.topBtnText} />
					<Text style={[styles.header, { color: currentTheme.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>{t("ch.title.siege")}</Text>
					<Text style={[styles.best, { color: bestNights > 0 ? SIEGE_COLOR : currentTheme.textSecondary }]} numberOfLines={2} testID="siege-hub-best">
						{bestNights > 0 ? t("siege.bestNights", { n: bestNights }) : t("siege.noNights")}
					</Text>
				</View>
				<View style={[styles.rules, styles.event]} testID="siege-event">
					<View style={styles.eventRow}>
						<Text style={[styles.rulesTitle, { color: "#FACC15", flex: 1 }]} numberOfLines={1} adjustsFontSizeToFit>{t(`siege.event.${event.id}.name`)} · {t("siege.event.title")}</Text>
						<Text style={[styles.rule, { color: currentTheme.textSecondary }]}>{t("siege.event.left", { n: event.daysLeft })}</Text>
					</View>
					<Text style={[styles.rule, { color: currentTheme.textPrimary }]}>{t(`siege.event.${event.id}.desc`)}</Text>
				</View>
				{/* a newcomer has nothing to lose yet: he reads what a run gives first */}
				{bestNights > 0 && <Text style={styles.risk} testID="siege-risk">{t("siege.risk")}</Text>}
				<StylizedButton text={t("camp.play")} onClick={play} backgroundColor={SIEGE_COLOR} style={styles.play} textStyle={styles.playText} />
				<Text style={styles.earn} testID="siege-earn">{report ? t("siege.report", { n: report.coins, p: report.pot }) : t("siege.earn")}</Text>
				<CampMenu footer={<SiegeBoard />} />
			</Animated.View>
		</SimplePopupView>
	);
}

const styles = StyleSheet.create({
	content: { width: "100%", alignItems: "center", flex: 1, gap: 6 },
	phone: { padding: 8 },
	topRow: { width: "100%", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
	backBtn: { width: 78, minWidth: 78, height: 34, minHeight: 34, margin: 0, paddingHorizontal: 8 },
	topBtnText: { fontSize: 12 },
	header: { flex: 1, textAlign: "center", fontFamily: "SilkscreenBold", fontSize: 20 },
	best: { width: 78, textAlign: "right", fontFamily: "Silkscreen", fontSize: 10, lineHeight: 13 },
	eventRow: { flexDirection: "row", alignItems: "center", gap: 8 },
	risk: { fontFamily: "Silkscreen", fontSize: 9, lineHeight: 12, color: "#FFBD84", textAlign: "center" },
	earn: { fontFamily: "Silkscreen", fontSize: 10, lineHeight: 13, color: "#FACC15", textAlign: "center" },
	event: { borderColor: "#FACC15" },
	rules: { width: "100%", borderWidth: 1, borderRadius: 8, paddingVertical: 5, paddingHorizontal: 8, gap: 1 },
	rulesTitle: { fontFamily: "SilkscreenBold", fontSize: 11 },
	rule: { fontFamily: "Silkscreen", fontSize: 10, lineHeight: 14 },
	play: { width: 240, height: 42, minHeight: 42, margin: 0 },
	playText: { fontSize: 16 },
});
