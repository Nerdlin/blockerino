import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { mountStats } from "@/constants/CampWorld";
import HeroPreview from "./HeroPreview";
import { useTheme } from "@/constants/Theme";
import { useLanguage } from "@/constants/Localization";
import { fitFontSize } from "@/constants/FitName";
import { HERO_ITEMS, HERO_SLOTS, type HeroSlot, heroCost, heroKey } from "@/constants/CampHero";
import type { CampState } from "@/constants/Camp";
import { PixelFrame } from "./camp/PixelHud";
import { ShopPlate } from "./camp/ShopPlate";

const COLOR = "#E3B341";
const RIDER = { x: 6, y: 1, w: 28, h: 28 };

/**
 * The hero's wardrobe: four slots (mount, cape, outfit, weapon), each a row of items shown on the hero himself.
 * An item is bought once with stones and worn from then on; the first of a slot is free.
 */
export default function CampHeroShop({ camp, width, onChoose }: { camp: CampState; width: number; onChoose: (slot: HeroSlot, item: string) => void }) {
	const { t } = useLanguage();
	const { currentTheme } = useTheme();
	const perRow = width < 390 ? 2 : 3;
	const cardWidth = Math.floor((width - 24 - 8 * (perRow - 1)) / perRow);
	const pixel = Math.min(3, (cardWidth - 10) / 42);
	// the rider alone, larger, for the slots that dress him; the mount shows whole
	const riderPixel = Math.min(3.5, (cardWidth - 10) / RIDER.w);
	return (
		<View testID="camp-hero" style={styles.wrapper}>
			<PixelFrame style={styles.stage}>
				<HeroPreview wear={camp.hero} pixel={Math.max(3, Math.min(6, Math.floor((width - 24) / 40)))} />
			</PixelFrame>
			{HERO_SLOTS.map((slot) => (
				<ShopPlate key={slot} testID={`camp-hero-${slot}`} style={styles.card}>
					<Text style={[styles.title, { color: COLOR }]}>{t(`camp.hero.slot.${slot}`)}</Text>
					<View style={styles.row}>
						{HERO_ITEMS[slot].map((item) => {
							const stats = slot === "mount" ? mountStats(item) : null;
							const owned = heroCost(slot, item) === 0 || camp.ownedHero.includes(heroKey(slot, item));
							const worn = (slot==="legend" || camp.hero.legend==="none") && camp.hero[slot] === item;
							const stateText = worn ? t("camp.worn") : owned ? t("camp.wear") : t("camp.lookPrice", { n: heroCost(slot, item) });
							return (
								<Pressable
									key={item}
									testID={`camp-hero-${slot}-${item}`}
									accessibilityRole="button"
									accessibilityLabel={`${t(`camp.hero.slot.${slot}`)}, ${t(`camp.hero.item.${slot}.${item}`)}, ${stateText}`}
									accessibilityState={{ selected: worn }}
									onPress={() => onChoose(slot, item)}
									style={[styles.item, { width: perRow === 2 ? "47%" : "31%", borderColor: worn ? "#FFD469" : "#5A4636" }]}
								>
									{slot === "mount" || slot === "legend" ? <View style={{height:42*pixel,justifyContent:"flex-end"}}><HeroPreview wear={{ ...camp.hero, ...(slot === "legend" ? {} : { legend: "none" }), [slot]: item }} pixel={pixel} /></View> : <HeroPreview wear={{ ...camp.hero, legend: "none", [slot]: item }} pixel={riderPixel} crop={RIDER} />}
									<Text style={[styles.name, { color: currentTheme.textPrimary, fontSize: fitFontSize(t(`camp.hero.item.${slot}.${item}`), cardWidth - 8, 10) }]} numberOfLines={1}>{t(`camp.hero.item.${slot}.${item}`)}</Text>
									{stats && <Text style={[styles.note, { color: currentTheme.textSecondary, textAlign: "center" }]}>{t("camp.hero.stats", { speed: stats.speed, sprint: stats.sprint, rest: stats.rest })}</Text>}
									{stats && <Text testID={`camp-hero-power-${item}`} style={[styles.note, styles.power]}>{t(`camp.hero.power.${item}`)}</Text>}
									<View style={[styles.chip, { backgroundColor: worn ? "#FFD469" : owned ? "#3B3654" : "#8A5A20" }]}>
										<Text style={[styles.state, { color: worn ? "#0B0B14" : "#FFFFFF" }]} numberOfLines={1}>{stateText}</Text>
									</View>
								</Pressable>
							);
						})}
					</View>
					{slot === "legend" && <Text style={[styles.note, { color: currentTheme.textSecondary ?? "#9CA3AF" }]}>{t("camp.hero.partsNote")}</Text>}
				</ShopPlate>
			))}
		</View>
	);
}

const styles = StyleSheet.create({
	wrapper: { width: "100%", gap: 8 },
	stage: { width: "100%", alignItems: "center", padding: 12 },
	card: { gap: 6 },
	note: { fontFamily: "Silkscreen", fontSize: 11 },
	power: { color: "#F0CF86", textAlign: "center", lineHeight: 15, paddingHorizontal: 4 },
	title: { fontFamily: "SilkscreenBold", fontSize: 14 },
	row: { justifyContent: "center", flexDirection: "row", flexWrap: "wrap", gap: 8 },
	item: { alignItems: "center", gap: 4, paddingVertical: 6, borderWidth: 2, backgroundColor: "#14121F" },
	name: { textAlign: "center", minHeight: 15, paddingHorizontal: 2, fontFamily: "Silkscreen", fontSize: 10 },
	chip: { paddingHorizontal: 6, paddingVertical: 3 },
	state: { fontFamily: "SilkscreenBold", fontSize: 11 },
});
