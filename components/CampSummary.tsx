import React from "react";
import { StyleSheet, Text, View } from "react-native";
import CampScene from "./CampScene";
import CampFullscreen from "./CampFullscreen";
import type { HeroWear } from "@/constants/CampHero";
import { useLanguage } from "@/constants/Localization";
import { useTheme } from "@/constants/Theme";
import { CAMP_GRID_W } from "@/constants/CampArt";
import { BUILDING_IDS, CAMP_MAX_LEVEL, type BuildingId, type CampStyles } from "@/constants/Camp";

const COLORS: Record<BuildingId, string> = { wall: "#B8793B", tower: "#7C8CF8", fire: "#FF8A3D", flag: "#4ADE80" };

/**
 * A camp as a profile shows it: the scene as built, the level of each building, the look worn and the best run.
 * One piece for both your own profile and someone else's, so the two read the same.
 */
export default function CampSummary({
	levels,
	earned,
	looks,
	hero,
	bestNights,
	width = CAMP_GRID_W * 4,
}: {
	levels: Record<BuildingId, number>;
	earned: number;
	looks: CampStyles;
	hero?: HeroWear;
	bestNights: number;
	width?: number;
}) {
	const { t } = useLanguage();
	const { currentTheme } = useTheme();
	const total = BUILDING_IDS.reduce((sum, id) => sum + levels[id], 0);
	const dressed = BUILDING_IDS.filter((id) => looks[id] !== "classic").length;
	return (
		<View testID="camp-summary" style={styles.wrapper}>
			<View style={[styles.scene, { width: width + 4 }]}>
				<CampScene levels={levels} earned={earned} styles={looks} width={width} lively={false} wide />
				<CampFullscreen levels={levels} earned={earned} styles={looks} hero={hero} />
			</View>
			<View style={[styles.chips, { width: width + 4 }]}>
				{BUILDING_IDS.map((id) => (
					<View key={id} style={[styles.chip, { borderColor: COLORS[id] }]}>
						<Text style={[styles.chipName, { color: COLORS[id] }]} numberOfLines={1}>{t(`camp.building.${id}`)}</Text>
						<Text style={[styles.chipLevel, { color: currentTheme.textPrimary }]}>{levels[id]}/{CAMP_MAX_LEVEL}</Text>
					</View>
				))}
			</View>
			<View style={styles.facts}>
				<Text style={[styles.fact, { color: "#7C8CF8" }]}>{bestNights > 0 ? t("pp.campNights", { n: bestNights }) : t("pp.campNoRuns")}</Text>
				<Text style={[styles.fact, { color: currentTheme.textSecondary }]}>{t("pp.campLevels", { n: total, max: BUILDING_IDS.length * CAMP_MAX_LEVEL })}</Text>
				<Text style={[styles.fact, { color: "#B57CFF" }]}>{t("pp.campLook", { n: dressed, max: BUILDING_IDS.length })}</Text>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	wrapper: { alignItems: "center", gap: 8 },
	scene: { borderRadius: 10, overflow: "hidden", borderWidth: 2, borderColor: "rgba(255,255,255,0.18)" },
	chips: { flexDirection: "row", gap: 6 },
	chip: { flex: 1, borderWidth: 1.5, borderRadius: 8, paddingVertical: 4, alignItems: "center", gap: 1, backgroundColor: "rgba(0,0,0,0.26)" },
	chipName: { fontFamily: "Silkscreen", fontSize: 8 },
	chipLevel: { fontFamily: "SilkscreenBold", fontSize: 12 },
	facts: { alignItems: "center", gap: 3 },
	fact: { fontFamily: "Silkscreen", fontSize: 10, textAlign: "center" },
});
