import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { CAMP_MAX_LEVEL, coinBonusAtLevel, DISTRICTS, farmExtra, siegeBonuses, towerPace, wallStrength, type BuildingId, type CampState, type Districts } from "@/constants/Camp";
import type { Front } from "@/constants/CampFront";
import { DISTRICT_ART } from "@/constants/DistrictArt";
import { MILL_ROW } from "@/constants/Siege";
import { farmState, kindState } from "@/constants/Works";
import { useLanguage } from "@/constants/Localization";
import { ShopPlate } from "./camp/ShopPlate";
import { BuildingThumb } from "./CampScene";

export const BUILDING_COLORS: Record<BuildingId, string> = { wall: "#D79A57", tower: "#8F9CFF", fire: "#FF9A55", flag: "#4ADE80" };
const OK = "#6EE79A", WAIT = "#FFB45E", NONE = "#9C93AB";

/** The four kinds of the memo. The banner is not one of them, and the farms are no building of the camp. */
export type BonusKind = "wall" | "tower" | "fire" | "farm";
const KIND_COLORS: Record<BonusKind, string> = { wall: BUILDING_COLORS.wall, tower: BUILDING_COLORS.tower, fire: BUILDING_COLORS.fire, farm: "#E0C94F" };
export type BonusState = { id: BonusKind; best: number; active: number; count: number; behind: number };
/** How the bonus of every kind stands: of the walls, the towers and the farms it is the lowest one that counts. `mill`: the farm by the castle. */
export function bonusStates(front: Pick<Front, "land" | "heights">, levels: CampState["levels"], mill = 0): BonusState[] {
	return [
		{ id: "wall", ...kindState(front, levels, "wall") },
		{ id: "tower", ...kindState(front, levels, "tower") },
		{ id: "fire", best: levels.fire, active: levels.fire, count: Number(levels.fire > 0), behind: 0 },
		{ id: "farm", ...farmState(front, mill) },
	];
}
const percent = (share: number) => Math.round(share * 100);
type T = ReturnType<typeof useLanguage>["t"];
/** One line for the shut shelf. */
export function bonusSummary(states: readonly BonusState[], t: T): { text: string; tone: string } {
	const lag = states.filter((it) => it.behind > 0);
	if (lag.length) return { text: lag.map((it) => t("camp.memo.lagShort", { name: t(`camp.memo.${it.id}`), n: it.behind })).join(" · "), tone: WAIT };
	return states.some((it) => it.active > 0) ? { text: t("camp.memo.allActive"), tone: OK } : { text: t("camp.memo.nothing"), tone: NONE };
}

/** The memo of the bonuses: what the village gives now, what holds it back, and how the rule goes. */
export default function CampBonuses({ states, districts, doctrines }: { states: readonly BonusState[]; districts?: Districts; /** the ways chosen for this island (constants/Doctrines.ts) */ doctrines?: Front["doctrines"] }) {
	const { t } = useLanguage();
	// the sortie first, then what the level does in the camp
	const lines = (id: BonusKind, level: number): string[] => {
		const gives = siegeBonuses({ levels: { wall: level, tower: level, fire: level, flag: 0 } }, level);
		if (id === "wall") return [t("camp.effect.wall", { n: gives.firstNightExtra }), ...(gives.lighterRubble ? [t("camp.effect.wall.rubble", { n: gives.lighterRubble })] : []), t("camp.effect.wall.camp", { p: percent(wallStrength(level) - 1) })];
		if (id === "tower") return [t("camp.effect.tower", { p: gives.runeHaste }), t("camp.effect.tower.camp", { p: percent(1 - towerPace(level)) })];
		if (id === "fire") return [t("camp.effect.fire", { p: gives.skillHaste }), t("camp.effect.fire.hands", { n: gives.calmHands }), t("camp.global.fire", { p: coinBonusAtLevel(level) })];
		return [t("camp.effect.farm", { p: gives.farmCoins }), t("camp.effect.farm.camp", { n: farmExtra(level) })];
	};
	const mill = districts?.mill ?? 0, yards = DISTRICTS.filter((id) => id !== "mill" && districts?.[id]);
	return <ShopPlate testID="camp-bonuses" style={styles.plate}>
		<Text style={styles.rule}>{t("camp.memo.rule")}</Text>
		{states.map(({ id, best, active, count, behind }) => {
			const color = KIND_COLORS[id], most = id === "farm" ? 3 : CAMP_MAX_LEVEL, tone = !count ? NONE : behind ? WAIT : OK;
			return <View key={id} testID={`camp-bonus-${id}`} style={styles.row}>
				{id === "farm" ? <View testID="thumb-farm" style={styles.farm}><Image source={DISTRICT_ART.mill[Math.max(1, best) - 1]} resizeMode="contain" style={[styles.farmArt, PIXELATED]} /></View>
					: <BuildingThumb id={id} level={Math.max(1, best)} size={48} />}
				<View style={styles.main}>
					<View style={styles.line}>
						<Text style={[styles.name, { color }]} numberOfLines={1}>{t(`camp.memo.${id}`)}</Text>
						<View style={styles.pips}>{Array.from({ length: most }, (_, i) => <View key={i} style={[styles.pip, { backgroundColor: i < active ? color : "transparent", borderColor: i < best ? color : "rgba(255,255,255,0.22)" }]} />)}</View>
					</View>
					<Text testID={`camp-bonus-${id}-state`} style={[styles.state, { color: tone }]}>
						{!count ? t("camp.memo.none") : behind ? t("camp.memo.lag", { n: behind, best, active }) : t("camp.memo.active", { n: active })}
					</Text>
					{active > 0 && lines(id, active).map((line) => <Text key={line} style={styles.effect}>{line}</Text>)}
					{/* the farm by the castle pays for rows whatever the others are */}
					{id === "farm" && mill > 0 && <Text style={styles.effect}>{t("camp.district.mill.effect", { n: mill * MILL_ROW })}</Text>}
					{behind > 0 && <Text style={styles.next}>{t("camp.memo.then", { n: best })} {lines(id, best).join(". ")}</Text>}
				</View>
			</View>;
		})}
		{yards.length > 0 && <View style={styles.yards} testID="camp-bonus-yards">
			{yards.map((id) => <Text key={id} style={styles.effect}><Text style={styles.yard}>{t(`camp.district.${id}`)} {districts![id]}/3. </Text>{t(`camp.district.${id}.effect`, { n: districts![id]! })}</Text>)}
		</View>}
		{!!doctrines?.length && <Text testID="camp-doctrines" style={styles.effect}>{t("camp.doctrine.line", { n: doctrines.map((id) => t("camp.doctrine." + id)).join(", ") })}</Text>}
		<Text style={styles.foot}>{t("camp.memo.price")}</Text>
	</ShopPlate>;
}

const PIXELATED = { imageRendering: "pixelated" } as object;

const styles = StyleSheet.create({
	farm: { width: 48, height: 48, justifyContent: "flex-end", backgroundColor: "#0B1030" },
	farmArt: { width: 48, height: 40 },
	plate: { gap: 10 },
	rule: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 15, color: "#E4DAF0" },
	row: { flexDirection: "row", gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.12)" },
	main: { flex: 1, gap: 3 },
	line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
	name: { flexShrink: 1, fontFamily: "SilkscreenBold", fontSize: 13 },
	pips: { flexDirection: "row", gap: 3 },
	pip: { width: 9, height: 7, borderWidth: 1 },
	state: { fontFamily: "SilkscreenBold", fontSize: 11, lineHeight: 14 },
	effect: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 14, color: "#FFFFFF" },
	next: { fontFamily: "Silkscreen", fontSize: 10, lineHeight: 13, color: "#B9AFC6" },
	yards: { gap: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.12)" },
	yard: { fontFamily: "SilkscreenBold", color: "#79E6C6" },
	foot: { fontFamily: "Silkscreen", fontSize: 10, lineHeight: 14, color: "#B9AFC6", paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.12)" },
});
