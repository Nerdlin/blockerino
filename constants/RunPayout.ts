import type { useStore } from "jotai";
import { campPayout } from "./Camp";
import { frontAtom } from "./CampFront";
import { loadCamp } from "./CampStore";
import type { GameModeType } from "@/hooks/useAppState";
import { getMedalForScore } from "./RunGoals";
import { calculateCoinsForScore } from "./Shop";
import { SIEGE_ENABLED } from "./SiegeFlag";
import { bonusCamp } from "./Works";

/**
 * The coins of a finished solo game; resolves to how many were paid. The run's medal pays on top of the score. The camp adds a
 * share of the score coins, from the campfire (the rating and the score are not touched).
 */
export async function payRun(award: (score: number, bonus?: number) => Promise<number>, gameMode: GameModeType, score: number, jotai: ReturnType<typeof useStore>): Promise<number> {
	const medalCoins = getMedalForScore(gameMode, score)?.coins ?? 0;
	if (!SIEGE_ENABLED) return award(score, medalCoins);
	const camp = await loadCamp();
	const payout = campPayout(bonusCamp(camp, jotai.get(frontAtom)), calculateCoinsForScore(score), medalCoins);
	return award(score, medalCoins + payout.extra);
}
