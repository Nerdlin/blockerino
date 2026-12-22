import { useEffect, useRef } from "react";
import { subscribeToOutcomes } from "@/constants/GameStats";
import { useShopState } from "@/constants/Shop";
import { loadCamp } from "@/constants/CampStore";
import { caveWinCoins } from "@/constants/Camp";

// Mini-games and Versus report outcomes instead of going through GameOverModal.
// This is a flat victory award. Stakes and server-owned prizes never enter the calculation.
export default function CaveRewardsHost() {
	const { awardCoins } = useShopState();
	const queue = useRef(Promise.resolve());
	useEffect(() => subscribeToOutcomes((_, outcome) => {
		if (outcome !== "win") return;
		queue.current = queue.current.then(async () => {
			const coins = caveWinCoins(await loadCamp(), outcome);
			if (coins) await awardCoins(0, coins);
		}).catch(() => undefined);
	}), [awardCoins]);
	return null;
}
