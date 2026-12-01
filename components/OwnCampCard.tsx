import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import CampSummary from "./CampSummary";
import { MenuStateType, useSetAppState } from "@/hooks/useAppState";
import { useLanguage } from "@/constants/Localization";
import { useTheme } from "@/constants/Theme";
import { useCamp } from "@/constants/CampStore";
import { loadBestNights } from "@/constants/SiegeRecord";

/** Your own camp on your profile; a tap opens the camp itself, where the buildings and looks are bought. */
export default function OwnCampCard() {
	const { t } = useLanguage();
	const { currentTheme } = useTheme();
	const { camp } = useCamp();
	const [, appendAppState] = useSetAppState();
	const [best, setBest] = useState(0);
	useEffect(() => {
		let alive = true;
		void loadBestNights().then((nights) => alive && setBest(nights));
		return () => {
			alive = false;
		};
	}, []);
	if (!camp) return null;
	return (
		<Pressable
			testID="own-camp-card"
			accessibilityRole="button"
			accessibilityLabel={t("camp.open")}
			onPress={() => appendAppState(MenuStateType.SIEGE_CAMP)}
			style={[styles.card, { borderColor: currentTheme.gridBorder }]}
		>
			<Text style={[styles.title, { color: currentTheme.textPrimary }]}>{t("camp.my")}</Text>
			<CampSummary levels={camp.levels} earned={camp.earned} looks={camp.styles} bestNights={best} owned={camp.ownedStyles.length} width={256} />
			<Text style={[styles.open, { color: "#7C8CF8" }]}>{t("camp.open")} ›</Text>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	card: { width: "100%", alignItems: "center", gap: 8, borderWidth: 2, borderRadius: 14, padding: 10, marginVertical: 8, backgroundColor: "rgba(0,0,0,0.2)" },
	title: { fontFamily: "SilkscreenBold", fontSize: 14 },
	open: { fontFamily: "SilkscreenBold", fontSize: 12 },
});
