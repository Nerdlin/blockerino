import type { useStore } from "jotai";
import { campPayout } from "./Camp";
import { frontAtom } from "./CampFront";
import { claimFirstGameOfDay, loadCamp } from "./CampStore";
import type { GameModeType } from "@/hooks/useAppState";
import { getMedalForScore } from "./RunGoals";
import { calculateCoinsForScore } from "./Shop";
import { SIEGE_ENABLED } from "./SiegeFlag";
import { bonusCamp } from "./Works";

/**
 * The coins of a finished solo game; resolves to how many were paid. The run's medal pays on top of the score. The camp adds to
 * both: the campfire a share of the score coins, the tower a share of the medal coins, the wall a sum on the first game of the
 * day (the rating and the score are not touched).
 */
export async function payRun(award: (score: number, bonus?: number) => Promise<number>, gameMode: GameModeType, score: number, jotai: ReturnType<typeof useStore>): Promise<number> {
	const medalCoins = getMedalForScore(gameMode, score)?.coins ?? 0;
	if (!SIEGE_ENABLED) return award(score, medalCoins);
	const camp = await loadCamp();
	// a wall or a tower that lags behind the others holds its bonus down (constants/Works.ts)
	const payout = campPayout(bonusCamp(camp, jotai.get(frontAtom)), calculateCoinsForScore(score), medalCoins, score > 0 && (await claimFirstGameOfDay()));
	return award(score, medalCoins + payout.extra);
}
