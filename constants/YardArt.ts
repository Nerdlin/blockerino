import { FARM_X } from "./CampWorld";
import { shopStands, SHIELD_TIER } from "./CampFront";
import { SITE } from "./CampLayout";
import type { Clearing } from "./Frontier";

/** The small things of the yard, each on ground that is empty now: `x` is the middle, cells. What is built there later takes its place (CampLayout.test.ts). */
export function yardThings({ tier, land, walls, mill, forge }: { tier: number; land: Clearing; /** the inner ones */ walls: { west: number; east: number } | null; mill: boolean; /** the smithy of the yards stands */ forge: boolean }): { name: string; x: number }[] {
	const shields = tier >= SHIELD_TIER, smithy = forge || shopStands({ land }, "forge", tier);
	return [
		// where the shields will hang one day, on the eastern side of the hall: on the western the merchant unloads
		...(shields ? [] : [{ name: "yard-barrels", x: SITE.eastShield }]),
		...(smithy ? [] : [{ name: "yard-bench", x: 343.3 }]),
		...(walls ? [{ name: "yard-block", x: 361.2 }, { name: "yard-arrows", x: 378 }, { name: "yard-crates", x: 381.5 }] : []),
		...(mill ? [{ name: "yard-cart", x: FARM_X + 35 }] : []),
	];
}
