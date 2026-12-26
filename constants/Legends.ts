import AsyncStorage from "@react-native-async-storage/async-storage";
import { atom, useAtom } from "jotai";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getAchievementStats, SIEGE_ACHIEVEMENTS, subscribeToAchievementProgress, type AchievementDefinition, type AchievementStats } from "./Achievements";
import { defaultHero, HERO_ITEMS, type HeroWear } from "./CampHero";

// The Legends: whole heroes to ride as. The Monarch is there from the first day; every other one is won by a deed of the
// Siege and by nothing else, never for coins. Deeds and the one who is worn are kept on the device, like all achievements.

export const LEGENDS = HERO_ITEMS.legend.filter((id) => id !== "none");
/** The free one. */
export const MONARCH = "silver";
export const legendDeed = (legend: string): AchievementDefinition | undefined => SIEGE_ACHIEVEMENTS.find((it) => it.legend === legend);

export type LegendState = { id: string; open: boolean; current: number; target: number; deed?: AchievementDefinition };
export function legendsOf(stats: AchievementStats): LegendState[] {
	return LEGENDS.map((id) => {
		const deed = legendDeed(id);
		if (!deed) return { id, open: id === MONARCH, current: 0, target: 0 };
		const current = Math.min(deed.target, Math.max(0, Math.floor(deed.getCurrent([], stats))));
		return { id, open: current >= deed.target, current, target: deed.target, deed };
	});
}
/** Who is ridden as: the chosen one while he is won, the Monarch otherwise. */
export const legendWorn = (chosen: string | null, legends: readonly LegendState[]) => legends.find((it) => it.id === chosen && it.open)?.id ?? MONARCH;
export const heroAs = (legend: string): HeroWear => ({ ...defaultHero(), legend });

const WORN_KEY = "CAMP_LEGEND_V1";
const chosenAtom = atom<string | null>(null);

/** The Legends as they stand, whom the hero is now, and the way to choose another one that is won. */
export function useLegends() {
	const [chosen, setChosen] = useAtom(chosenAtom);
	const [stats, setStats] = useState<AchievementStats | null>(null);
	useEffect(() => {
		let alive = true;
		const read = () => void getAchievementStats().then((now) => alive && setStats(now));
		read();
		void AsyncStorage.getItem(WORN_KEY).then((id) => alive && id && setChosen((now) => now ?? id)).catch(() => undefined);
		const stop = subscribeToAchievementProgress(read);
		return () => { alive = false; stop(); };
	}, [setChosen]);
	const legends = useMemo(() => (stats ? legendsOf(stats) : []), [stats]);
	const worn = legendWorn(chosen, legends);
	const hero = useMemo(() => heroAs(worn), [worn]);
	const wear = useCallback((id: string) => {
		if (!legends.some((it) => it.id === id && it.open)) return false;
		setChosen(id);
		void AsyncStorage.setItem(WORN_KEY, id).catch(() => undefined);
		return true;
	}, [legends, setChosen]);
	return { legends, worn, hero, wear };
}
