import React from "react";
import { StyleSheet, Text } from "react-native";
import { ARCHER_ROWS, type SortieAid } from "@/constants/Camp";
import { useLanguage } from "@/constants/Localization";

export type Aid = SortieAid & { /** moves the wall adds before the first night */ firstNight: number };

/** What the camp gives this sortie, each thing with the building it comes from. Nothing for a camp that is still bare. */
export function aidParts(aid: Aid, t: (key: string, params?: Record<string, string | number>) => string, brief = false): string[] {
	const as = brief ? ".brief" : "";
	return [
		...(aid.firstNight > 0 ? [t("siege.aid.wall" + as, { n: aid.firstNight })] : []),
		...(aid.sturdyShield ? [t("siege.aid.shield" + as)] : []),
		...(aid.longerDays > 0 ? [t("siege.aid.castle" + as, { n: aid.longerDays })] : []),
		...(aid.archerRows > ARCHER_ROWS ? [t("siege.aid.archers" + as, { n: aid.archers, r: aid.archerRows })] : []),
	];
}

export default function SortieAidLine({ aid, lines = 1 }: { aid?: Aid; lines?: number }) {
	const { t } = useLanguage();
	const parts = aid ? aidParts(aid, t, lines === 1) : [];
	if (!parts.length) return null;
	return <Text testID="siege-aid" numberOfLines={lines} adjustsFontSizeToFit={lines === 1} style={[styles.text, lines > 1 && styles.block]}>{lines === 1 ? parts.join(" · ") : t("siege.aid", { list: parts.join(" · ") })}</Text>;
}

const styles = StyleSheet.create({
	text: { fontFamily: "Silkscreen", fontSize: 9, lineHeight: 12, color: "#8EDBD2" },
	block: { fontSize: 11, lineHeight: 15, textAlign: "center" },
});
