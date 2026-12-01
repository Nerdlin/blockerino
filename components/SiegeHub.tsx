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

const SIEGE_COLOR = "#7C8CF8";

/** The Siege screen: the camp with its buildings, the best run so far and the way into a new run. */
export default function SiegeHub() {
	const { currentTheme } = useTheme();
	const { t } = useLanguage();
	const [, setAppState, , popAppState] = useAppState();
	const { width } = useWindowDimensions();
	const [bestNights, setBestNights] = useState(0);

	useEffect(() => {
		let alive = true;
		void loadBestNights().then((nights) => alive && setBestNights(nights));
		return () => {
			alive = false;
		};
	}, []);

	const back = useCallback(() => popAppState(), [popAppState]);
	useEscapeKey(back);
	const play = () => setAppState(GameModeType.Siege);

	return (
		<SimplePopupView style={[
			{ justifyContent: "flex-start", backgroundColor: currentTheme.menuBackground },
			width < 600 && { width: "92%", height: "90%", paddingHorizontal: 8 },
		]}>
			<Animated.View entering={FadeIn} style={styles.content} testID="siege-hub">
				<View style={styles.topRow}>
					<StylizedButton text={t("ch.back")} onClick={back} backgroundColor={cssColors.spaceGray} style={styles.backBtn} textStyle={styles.topBtnText} />
					<Text style={[styles.header, { color: currentTheme.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>{t("ch.title.siege")}</Text>
					<View style={styles.backBtn} />
				</View>
				<Text style={[styles.best, { color: bestNights > 0 ? SIEGE_COLOR : currentTheme.textSecondary }]} testID="siege-hub-best">
					{bestNights > 0 ? t("siege.bestNights", { n: bestNights }) : t("siege.noNights")}
				</Text>
				<View style={[styles.rules, { borderColor: SIEGE_COLOR }]} testID="siege-rules">
					<Text style={[styles.rulesTitle, { color: SIEGE_COLOR }]}>{t("siege.rules.title")}</Text>
					{["siege.rules.1", "siege.rules.2", "siege.rules.3"].map((key) => (
						<Text key={key} style={[styles.rule, { color: currentTheme.textSecondary }]}>{t(key)}</Text>
					))}
				</View>
				<StylizedButton text={t("camp.play")} onClick={play} backgroundColor={SIEGE_COLOR} style={styles.play} textStyle={styles.playText} />
				<CampMenu footer={<SiegeBoard />} />
			</Animated.View>
		</SimplePopupView>
	);
}

const styles = StyleSheet.create({
	content: { width: "100%", alignItems: "center", flex: 1, gap: 8 },
	topRow: { width: "100%", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
	backBtn: { width: 78, minWidth: 78, height: 38, minHeight: 38, margin: 0, paddingHorizontal: 8 },
	topBtnText: { fontSize: 12 },
	header: { flex: 1, textAlign: "center", fontFamily: "SilkscreenBold", fontSize: 20 },
	best: { fontFamily: "Silkscreen", fontSize: 12 },
	rules: { width: "100%", borderWidth: 1, borderRadius: 8, padding: 8, gap: 3 },
	rulesTitle: { fontFamily: "SilkscreenBold", fontSize: 11 },
	rule: { fontFamily: "Silkscreen", fontSize: 10, lineHeight: 14 },
	play: { width: 240, height: 50, minHeight: 50, margin: 0 },
	playText: { fontSize: 16 },
});
