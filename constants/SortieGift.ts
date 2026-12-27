import type { Front } from "./CampFront";
import { hastenSkill } from "./HeroSkill";

// What a sortie over the board brings into the camp besides coins. Every big clear and every long combo is a feat: feats bring the
// rider's skill back sooner, and a sortie with enough of them sends one supply along, which serves in the next night and is gone.

export type Supply = "arrows" | "walls" | "volley";
export const SUPPLIES: readonly Supply[] = ["arrows", "walls", "volley"];
/** Big clears and long combos of one sortie, told apart: they decide which supply it is. */
export type Feats = { clears: number; combos: number };
export const NO_FEATS: Feats = { clears: 0, combos: 0 };

/** A combo counts from so many lines in a row on. */
export const BIG_COMBO = 4;
/** One move of the board: two lines at once are one feat, three and more are three; a line in a long combo is one more. */
export function countFeats(was: Feats, lines: number, combo: number): Feats {
	const clears = lines >= 3 ? 3 : lines === 2 ? 1 : 0, combos = lines > 0 && combo >= BIG_COMBO ? 1 : 0;
	return clears || combos ? { clears: was.clears + clears, combos: was.combos + combos } : was;
}
export const featsOf = ({ clears, combos }: Feats) => clears + combos;

/** ms off the wait for the skill for every feat, and no more than this for one sortie. */
export const HASTE_MS = 3000, HASTE_MOST = 45000;
/** So many feats make a strong sortie. */
export const STRONG = 8;

export type Gift = { haste: number; supply?: Supply };
/** `engine`: a catapult stands in the camp with somebody to serve it. */
export function giftOf(feats: Feats, engine: boolean): Gift {
	const n = featsOf(feats), haste = Math.min(HASTE_MOST, n * HASTE_MS);
	if (n < STRONG) return { haste };
	// great clears are stones for the wall, long combos are fire for the bows; whoever has shown both loads the engine
	const both = Math.min(feats.clears, feats.combos) * 3 >= n;
	return { haste, supply: engine && both ? "volley" : feats.clears >= feats.combos ? "walls" : "arrows" };
}
/** Laid down in the camp. There is room for one supply: a new one takes the place of the old. */
export function bringGift(front: Front, gift: Gift): Front {
	const next = hastenSkill(front, gift.haste);
	return gift.supply ? { ...next, supply: gift.supply } : next;
}

/** The same in words, for the end of the sortie and for the screen of the camp. */
export const giftWords = (gift: Gift, t: (key: string, values?: Record<string, string | number>) => string): string[] =>
	[...(gift.supply ? [t("camp.supply." + gift.supply)] : []), t("siege.haste", { n: Math.round(gift.haste / 1000) })];

// ---- in the night ------------------------------------------------------------------------------------------------------

/** What an arrow of fire does. */
export const FIRE_ARROW = 2;
/** What is left of a blow on a wall that was made ready for it. */
export const BRACED = .5;
/** So many barrels are thrown that nobody has paid for. */
export const FREE_BARRELS = 2;
/** It served in the night that is over. A night nobody comes in does not use it up. */
export const spendSupply = (front: Front, quiet: boolean): Front => front.supply && !quiet ? { ...front, supply: undefined } : front;
