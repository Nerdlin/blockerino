import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import HeroPreview from "./HeroPreview";
import AchievementIcon from "./AchievementIcon";
import { useLanguage } from "@/constants/Localization";
import { fitFontSize } from "@/constants/FitName";
import { heroAs, type LegendState } from "@/constants/Legends";
import { skillOf } from "@/constants/HeroSkill";
import UiIcon from "./UiIcon";
import { PixelFrame, PixelIcon } from "./camp/PixelHud";
import { Meter } from "./camp/ShopPlate";
import { SKILL_ICON } from "./camp/SkillButton";

/** The Legends of the hero: the one who is ridden as, and what every other one asks for. A deed opens it, never a coin. */
export default function CampLegends({ legends, worn, width, onChoose }: { legends: readonly LegendState[]; worn: string; width: number; onChoose: (legend: LegendState) => void }) {
	const { t } = useLanguage();
	const card = Math.floor((width - 24 - 8) / 2), pixel = Math.min(3, (card - 14) / 42);
	return (
		<View testID="camp-hero" style={styles.wrapper}>
			<PixelFrame tone="gold" style={styles.stage}>
				<HeroPreview wear={heroAs(worn)} pixel={3} />
				<Text style={styles.wornName}>{t(`camp.hero.item.legend.${worn}`)}</Text>
			</PixelFrame>
			<View testID="camp-hero-legend" style={styles.plate}>
				<Text style={styles.rule}>{t("camp.legends.rule")}</Text>
				<View style={styles.row}>
					{legends.map((it) => {
						const { id, open, current, target, deed } = it, on = worn === id, name = t(`camp.hero.item.legend.${id}`);
						const state = on ? t("camp.worn") : open ? t("camp.wear") : `${current}/${target}`;
						return (
							<Pressable key={id} testID={`camp-hero-legend-${id}`} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !open }}
								accessibilityLabel={`${name}, ${open ? state : t(`ach.${deed?.id}.unlock`) + " " + state}`} onPress={() => onChoose(it)}
								style={{ width: card }}>
								{/* gold: ridden now; teal: opened and waiting; bronze: still to be earned */}
								<PixelFrame tone={on ? "gold" : open ? "find" : "slate"} style={styles.card}>
									<View style={styles.well}>
										<View style={{ height: 42 * pixel, justifyContent: "flex-end", opacity: open ? 1 : 0.42 }}><HeroPreview wear={heroAs(id)} pixel={pixel} /></View>
										{!open && <View style={styles.lock}><UiIcon name="lock" /></View>}
									</View>
									<Text style={[styles.name, { fontSize: fitFontSize(name, card - 16, 12), color: on ? "#FFE08A" : "#FFFFFF" }]} numberOfLines={1}>{name}</Text>
									<View testID={`camp-legend-skill-${id}`} style={styles.skill}>
										<View style={styles.skillName}><PixelIcon name={SKILL_ICON[skillOf(id).kind]} size={18} /><Text style={styles.skillTitle}>{t("camp.skill." + skillOf(id).kind)}</Text></View>
										<Text style={styles.skillText}>{t("camp.skill." + skillOf(id).kind + ".about")}</Text>
									</View>
									<View style={styles.deed}>
										{deed && <AchievementIcon achievementId={deed.id} size={27} dimmed={!open} />}
										<Text style={[styles.deedText, !deed && styles.free]}>{t(deed ? `ach.${deed.id}.unlock` : "camp.legends.free")}</Text>
									</View>
									<View style={styles.foot}>
										{!open && <Meter testID={`camp-legend-progress-${id}`} share={current / Math.max(1, target)} />}
										<View style={[styles.chip, on ? styles.chipOn : open ? styles.chipOpen : styles.chipShut]}>
											<Text style={[styles.state, { color: on ? "#1B1208" : open ? "#D4FFF2" : "#B9AFC6" }]} numberOfLines={1}>{state}</Text>
										</View>
									</View>
								</PixelFrame>
							</Pressable>
						);
					})}
				</View>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	wrapper: { width: "100%", gap: 8 },
	stage: { width: "100%", alignItems: "center", padding: 12, gap: 6 },
	wornName: { fontFamily: "SilkscreenBold", fontSize: 14, color: "#FFE08A" },
	plate: { gap: 8 },
	rule: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 15, color: "#E4DAF0", textAlign: "center" },
	row: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
	card: { flexGrow: 1, width: "100%", alignItems: "center", gap: 6, padding: 7 },
	well: { alignSelf: "stretch", alignItems: "center", paddingVertical: 4, backgroundColor: "#0D0B1499" },
	lock: { position: "absolute", top: 4, right: 4 },
	name: { fontFamily: "SilkscreenBold", textAlign: "center" },
	skill: { alignSelf: "stretch", gap: 3, paddingTop: 6, borderTopWidth: 1, borderColor: "rgba(255,255,255,0.14)" },
	skillName: { flexDirection: "row", alignItems: "center", gap: 5 },
	skillTitle: { flex: 1, fontFamily: "SilkscreenBold", fontSize: 11, lineHeight: 13, color: "#FFD469" },
	skillText: { fontFamily: "Silkscreen", fontSize: 10, lineHeight: 13, color: "#D9CFE6" },
	deed: { alignSelf: "stretch", minHeight: 58, flexDirection: "row", alignItems: "center", gap: 7, paddingTop: 6, borderTopWidth: 1, borderColor: "rgba(255,255,255,0.14)" },
	deedText: { flex: 1, fontFamily: "Silkscreen", fontSize: 10, lineHeight: 13, color: "#D9CFE6" },
	free: { textAlign: "center" },
	foot: { marginTop: "auto", alignSelf: "stretch", gap: 5 },
	chip: { alignSelf: "stretch", minHeight: 28, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderWidth: 2 },
	chipOn: { backgroundColor: "#FFD469", borderColor: "#FFF0BC" },
	chipOpen: { backgroundColor: "#1F5A52", borderColor: "#83E6D9" },
	chipShut: { backgroundColor: "#0D0B14", borderColor: "#3B3654" },
	state: { fontFamily: "SilkscreenBold", fontSize: 11 },
});
