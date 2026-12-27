import React from "react";
import { StyleSheet, Text } from "react-native";
import { ARCHER_ROWS, type SortieAid } from "@/constants/Camp";
import { useLanguage } from "@/constants/Localization";

export type Aid = SortieAid & {
	/** moves the wall adds before the first night */ firstNight: number;
	/** holes more in every row of rubble */ lighter?: number;
	/** percent: rune blocks sooner, the hero's skill sooner, coins for lines */ runes?: number; skill?: number; farm?: number;
};

/** What the camp gives this sortie, each thing with the building it comes from. Nothing for a camp that is still bare. */
export function aidParts(aid: Aid, t: (key: string, params?: Record<string, string | number>) => string): string[] {
	return [
		...(aid.firstNight > 0 ? [t("siege.aid.wall", { n: aid.firstNight })] : []),
		...(aid.lighter ? [t("siege.aid.rubble", { n: aid.lighter })] : []),
		...(aid.sturdyShield ? [t("siege.aid.shield")] : []),
		...(aid.longerDays > 0 ? [t("siege.aid.castle", { n: aid.longerDays })] : []),
		...(aid.archerRows > ARCHER_ROWS ? [t("siege.aid.archers", { r: aid.archerRows })] : []),
		...(aid.runes ? [t("siege.aid.runes", { p: aid.runes })] : []),
		...(aid.skill ? [t("siege.aid.skill", { p: aid.skill })] : []),
		...(aid.farm ? [t("siege.aid.farm", { p: aid.farm })] : []),
	];
}

export default function SortieAidLine({ aid }: { aid?: Aid }) {
	const { t } = useLanguage();
	const parts = aid ? aidParts(aid, t) : [];
	if (!parts.length) return null;
	// two lines: on the first day nothing of the village stands under them yet
	return <Text testID="siege-aid" numberOfLines={2} adjustsFontSizeToFit style={styles.text}>{parts.join(" · ")}</Text>;
}

const styles = StyleSheet.create({
	text: { fontFamily: "Silkscreen", fontSize: 9, lineHeight: 11, color: "#8EDBD2" },
});
