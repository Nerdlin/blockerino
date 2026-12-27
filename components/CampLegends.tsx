import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import HeroPreview from "./HeroPreview";
import AchievementIcon from "./AchievementIcon";
import { useLanguage } from "@/constants/Localization";
import { fitFontSize } from "@/constants/FitName";
import { heroAs, type LegendState } from "@/constants/Legends";
import { skillOf } from "@/constants/HeroSkill";
import { PixelFrame, PixelIcon } from "./camp/PixelHud";
import { SKILL_ICON } from "./camp/SkillButton";
import { ShopPlate } from "./camp/ShopPlate";

/** The Legends of the hero: the one who is ridden as, and what every other one asks for. A deed opens it, never a coin. */
export default function CampLegends({ legends, worn, width, onChoose }: { legends: readonly LegendState[]; worn: string; width: number; onChoose: (legend: LegendState) => void }) {
	const { t } = useLanguage();
	const card = Math.floor((width - 24 - 8) / 2), pixel = Math.min(3, (card - 14) / 42);
	return (
		<View testID="camp-hero" style={styles.wrapper}>
			<PixelFrame style={styles.stage}>
				<HeroPreview wear={heroAs(worn)} pixel={3} />
				<Text style={styles.wornName}>{t(`camp.hero.item.legend.${worn}`)}</Text>
			</PixelFrame>
			<ShopPlate testID="camp-hero-legend" style={styles.plate}>
				<Text style={styles.rule}>{t("camp.legends.rule")}</Text>
				<View style={styles.row}>
					{legends.map((it) => {
						const { id, open, current, target, deed } = it, on = worn === id, name = t(`camp.hero.item.legend.${id}`);
						const state = on ? t("camp.worn") : open ? t("camp.wear") : `${current}/${target}`;
						return (
							<Pressable key={id} testID={`camp-hero-legend-${id}`} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !open }}
								accessibilityLabel={`${name}, ${open ? state : t(`ach.${deed?.id}.unlock`) + " " + state}`} onPress={() => onChoose(it)}
								style={[styles.card, { width: card, borderColor: on ? "#FFD469" : open ? "#6EE79A" : "#5A4636" }]}>
								<View style={{ height: 42 * pixel, justifyContent: "flex-end", opacity: open ? 1 : 0.42 }}><HeroPreview wear={heroAs(id)} pixel={pixel} /></View>
								<Text style={[styles.name, { fontSize: fitFontSize(name, card - 10, 12) }]} numberOfLines={1}>{name}</Text>
								<View testID={`camp-legend-skill-${id}`} style={styles.skill}>
									<View style={styles.skillName}><PixelIcon name={SKILL_ICON[skillOf(id).kind]} size={18} /><Text style={styles.skillTitle} numberOfLines={2}>{t("camp.skill." + skillOf(id).kind)}</Text></View>
									<Text style={styles.skillText}>{t("camp.skill." + skillOf(id).kind + ".about")}</Text>
								</View>
								{deed ? <View style={styles.deed}>
									<AchievementIcon achievementId={deed.id} size={27} dimmed={!open} />
									<Text style={styles.deedText} numberOfLines={6}>{t(`ach.${deed.id}.unlock`)}</Text>
								</View> : <Text style={[styles.deedText, styles.free]}>{t("camp.legends.free")}</Text>}
								{!open && <View style={styles.track}><View testID={`camp-legend-progress-${id}`} style={[styles.fill, { width: `${Math.round((current / Math.max(1, target)) * 100)}%` as `${number}%` }]} /></View>}
								<View style={[styles.chip, { backgroundColor: on ? "#FFD469" : open ? "#2F6B45" : "#2A2438" }]}>
									<Text style={[styles.state, { color: on ? "#0B0B14" : "#FFFFFF" }]} numberOfLines={1}>{state}</Text>
								</View>
							</Pressable>
						);
					})}
				</View>
			</ShopPlate>
		</View>
	);
}

const styles = StyleSheet.create({
	wrapper: { width: "100%", gap: 8 },
	stage: { width: "100%", alignItems: "center", padding: 10, gap: 4 },
	wornName: { fontFamily: "SilkscreenBold", fontSize: 13, color: "#FFD469" },
	plate: { gap: 8 },
	rule: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 15, color: "#E4DAF0" },
	row: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
	card: { alignItems: "center", gap: 5, paddingTop: 6, paddingHorizontal: 4, borderWidth: 2, backgroundColor: "#14121F" },
	name: { fontFamily: "SilkscreenBold", color: "#FFFFFF", textAlign: "center" },
	skill: { alignSelf: "stretch", gap: 3, paddingHorizontal: 3 },
	skillName: { flexDirection: "row", alignItems: "center", gap: 5 },
	skillTitle: { flex: 1, fontFamily: "SilkscreenBold", fontSize: 11, lineHeight: 13, color: "#FFD469" },
	skillText: { fontFamily: "Silkscreen", fontSize: 10, lineHeight: 13, color: "#D9CFE6" },
	deed: { width: "100%", minHeight: 58, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 3 },
	deedText: { flex: 1, fontFamily: "Silkscreen", fontSize: 10, lineHeight: 13, color: "#D9CFE6" },
	free: { flex: 0, minHeight: 58, textAlign: "center", textAlignVertical: "center", paddingTop: 16 },
	track: { alignSelf: "stretch", height: 6, marginHorizontal: 3, backgroundColor: "rgba(255,255,255,0.14)" },
	fill: { height: 6, backgroundColor: "#FFD469" },
	chip: { marginTop: "auto", alignSelf: "stretch", marginHorizontal: -4, alignItems: "center", paddingVertical: 6 },
	state: { fontFamily: "SilkscreenBold", fontSize: 11 },
});
