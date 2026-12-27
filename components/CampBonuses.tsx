import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { bonusAtLevel, BUILDING_IDS, CAMP_MAX_LEVEL, coinBonusAtLevel, dailyBonusAtLevel, firstGameCoinsAtLevel, medalBonusAtLevel, stonePriceAtLevel, DISTRICTS, type BuildingId, type CampState, type Districts } from "@/constants/Camp";
import type { Front } from "@/constants/CampFront";
import { kindState } from "@/constants/Works";
import { useLanguage } from "@/constants/Localization";
import { ShopPlate } from "./camp/ShopPlate";
import { BuildingThumb } from "./CampScene";

export const BUILDING_COLORS: Record<BuildingId, string> = { wall: "#D79A57", tower: "#8F9CFF", fire: "#FF9A55", flag: "#4ADE80" };
const OK = "#6EE79A", WAIT = "#FFB45E", NONE = "#9C93AB";

export type BonusState = { id: BuildingId; best: number; active: number; count: number; behind: number };
/** How the bonus of every building stands: of the walls and the towers it is the lowest one that counts. */
export function bonusStates(front: Pick<Front, "land" | "heights">, levels: CampState["levels"]): BonusState[] {
	return BUILDING_IDS.map((id) => id === "wall" || id === "tower" ? { id, ...kindState(front, levels, id) } : { id, best: levels[id], active: levels[id], count: Number(levels[id] > 0), behind: 0 });
}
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
	const everywhere = (id: BuildingId, level: number) => id === "wall" ? t("camp.global.wall", { n: firstGameCoinsAtLevel(level) }) : id === "tower" ? t("camp.global.tower", { p: medalBonusAtLevel(level) })
		: id === "fire" ? t("camp.global.fire", { p: coinBonusAtLevel(level) }) : t("camp.global.flag", { n: stonePriceAtLevel(level), d: dailyBonusAtLevel(level) });
	const lines = (id: BuildingId, level: number) => [...(id === "flag" ? [] : [t(`camp.effect.${id}`, { n: bonusAtLevel(id, level) })]), everywhere(id, level)];
	return <ShopPlate testID="camp-bonuses" style={styles.plate}>
		<Text style={styles.rule}>{t("camp.memo.rule")}</Text>
		{states.map(({ id, best, active, count, behind }) => {
			const color = BUILDING_COLORS[id], tone = !count ? NONE : behind ? WAIT : OK;
			return <View key={id} testID={`camp-bonus-${id}`} style={styles.row}>
				<BuildingThumb id={id} level={Math.max(1, best)} size={48} />
				<View style={styles.main}>
					<View style={styles.line}>
						<Text style={[styles.name, { color }]} numberOfLines={1}>{t(`camp.memo.${id}`)}</Text>
						<View style={styles.pips}>{Array.from({ length: CAMP_MAX_LEVEL }, (_, i) => <View key={i} style={[styles.pip, { backgroundColor: i < active ? color : "transparent", borderColor: i < best ? color : "rgba(255,255,255,0.22)" }]} />)}</View>
					</View>
					<Text testID={`camp-bonus-${id}-state`} style={[styles.state, { color: tone }]}>
						{!count ? t("camp.memo.none") : behind ? t("camp.memo.lag", { n: behind, best, active }) : t("camp.memo.active", { n: active })}
					</Text>
					{active > 0 && lines(id, active).map((line) => <Text key={line} style={styles.effect}>{line}</Text>)}
					{behind > 0 && <Text style={styles.next}>{t("camp.memo.then", { n: best })} {lines(id, best).join(". ")}</Text>}
				</View>
			</View>;
		})}
		{DISTRICTS.some((id) => districts?.[id]) && <View style={styles.yards} testID="camp-bonus-yards">
			{DISTRICTS.filter((id) => districts?.[id]).map((id) => <Text key={id} style={styles.effect}><Text style={styles.yard}>{t(`camp.district.${id}`)} {districts![id]}/3. </Text>{t(`camp.district.${id}.effect`, { n: districts![id]! })}</Text>)}
		</View>}
		{!!doctrines?.length && <Text testID="camp-doctrines" style={styles.effect}>{t("camp.doctrine.line", { n: doctrines.map((id) => t("camp.doctrine." + id)).join(", ") })}</Text>}
		<Text style={styles.foot}>{t("camp.memo.price")}</Text>
	</ShopPlate>;
}

const styles = StyleSheet.create({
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
