import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import SimplePopupView from "../SimplePopupView";
import { opaqueColor, useTheme } from "@/constants/Theme";
import { useLanguage } from "@/constants/Localization";
import type { SiegePerk } from "@/constants/Siege";

const PERK_COLORS: Record<SiegePerk, string> = {
	sweep: "#FF8A3D",
	slow: "#5AC8FA",
	calm: "#4ADE80",
	wide: "#B57CFF",
};

/** After a night: pick one of three perks for the rest of the run. */
export default function SiegePerkModal({ night, perks, onPick }: { night: number; perks: SiegePerk[]; onPick: (perk: SiegePerk) => void }) {
	const { currentTheme } = useTheme();
	const { t } = useLanguage();
	return (
		<SimplePopupView style={[styles.popup, { backgroundColor: opaqueColor(currentTheme.menuBackground) }]}>
			<Text style={[styles.title, { color: "#7C8CF8" }]}>{night === 0 ? t("siege.startTitle") : t("siege.chooseTitle", { n: night })}</Text>
			<Text style={[styles.hint, { color: currentTheme.textSecondary }]}>{t("siege.chooseHint")}</Text>
			<View style={styles.cards}>
				{perks.map((perk) => (
					<Pressable key={perk} testID={`siege-perk-${perk}`} accessibilityRole="button" accessibilityLabel={`${t(`siege.perk.${perk}`)}. ${t(`siege.perk.${perk}.desc`)}`} onPress={() => onPick(perk)} style={({ pressed }) => [styles.card, { borderColor: PERK_COLORS[perk], opacity: pressed ? 0.8 : 1 }]}>
						<Text style={[styles.cardTitle, { color: PERK_COLORS[perk] }]}>{t(`siege.perk.${perk}`)}</Text>
						<Text style={[styles.cardText, { color: currentTheme.textPrimary }]}>{t(`siege.perk.${perk}.desc`)}</Text>
					</Pressable>
				))}
			</View>
		</SimplePopupView>
	);
}

const styles = StyleSheet.create({
	popup: { alignItems: "center", paddingHorizontal: 16, paddingVertical: 18, gap: 8 },
	title: { fontFamily: "SilkscreenBold", fontSize: 18, textAlign: "center" },
	hint: { fontFamily: "Silkscreen", fontSize: 11, textAlign: "center", marginBottom: 6 },
	cards: { width: "100%", gap: 10 },
	card: { width: "100%", borderWidth: 2, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: "rgba(0,0,0,0.28)", gap: 4 },
	cardTitle: { fontFamily: "SilkscreenBold", fontSize: 14 },
	cardText: { fontFamily: "Silkscreen", fontSize: 11 },
});
