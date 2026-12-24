import React from "react";
import { StyleSheet, Text, View } from "react-native";
import SimplePopupView from "../SimplePopupView";
import StylizedButton from "../StylizedButton";
import { opaqueColor, useTheme } from "@/constants/Theme";
import { useLanguage } from "@/constants/Localization";

/** Before the first Siege run: how the mode works, in three lines. */
export default function SiegeIntroModal({ onDone }: { onDone: () => void }) {
	const { currentTheme } = useTheme();
	const { t } = useLanguage();
	return (
		<SimplePopupView style={[styles.popup, { backgroundColor: opaqueColor(currentTheme.menuBackground) }]}>
			<Text style={[styles.title, { color: "#7C8CF8" }]} testID="siege-intro">{t("siege.rules.title")}</Text>
			<View style={styles.lines}>
				{["siege.rules.1", "siege.rules.2", "siege.rules.3", "siege.rules.4"].map((key) => (
					<Text key={key} style={[styles.line, { color: currentTheme.textPrimary }]}>{t(key)}</Text>
				))}
			</View>
			<StylizedButton text={t("siege.intro.ok")} onClick={onDone} backgroundColor="#7C8CF8" style={styles.button} textStyle={styles.buttonText} />
		</SimplePopupView>
	);
}

const styles = StyleSheet.create({
	popup: { alignItems: "center", paddingHorizontal: 16, paddingVertical: 18, gap: 10 },
	title: { fontFamily: "SilkscreenBold", fontSize: 18, textAlign: "center" },
	lines: { gap: 8, width: "100%" },
	line: { fontFamily: "Silkscreen", fontSize: 12, lineHeight: 17 },
	button: { width: 180, height: 44, minHeight: 44, margin: 0, marginTop: 4 },
	buttonText: { fontSize: 14 },
});
