import type { Front } from "./CampFront";
import { hastenSkill, ZEAL_MOST } from "./HeroSkill";
import { addShards, RUNES, type Rune } from "./Runes";

// What a sortie over the board brings into the camp besides coins. Every big clear and every long combo is a feat: feats bring the
// rider's skill back sooner, and after a sortie with enough of them the player picks one of three cards: a shard of a rune, or a
// supply, which serves in the next night and is gone. The shards won over the board are his whatever he picks.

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

/** ms off the wait for the skill for every feat, and no more than this for one sortie; the hall of the camp adds 10% a level. */
export const HASTE_MS = 3000, HASTE_MOST = 45000;
export function hasteOf(feats: number, hall = 0) {
	const k = 10 + Math.max(0, Math.min(6, Math.floor(hall)));
	// never more than the rider can hold (HeroSkill.ts)
	return Math.min(ZEAL_MOST, HASTE_MOST * k / 10, feats * HASTE_MS * k / 10);
}
/** So many feats make a strong sortie. */
export const STRONG = 8;

export type Card = { t: "shard"; rune: Rune } | { t: "supply"; supply: Supply };
export type Gift = { haste: number; /** shards won over the board */ won?: Rune[]; /** one of these is still to be picked */ cards?: Card[] };
/** `engine`: a catapult stands in the camp with somebody to serve it; `hall`: the level of the hall by the fire. */
export function giftOf(feats: Feats, engine: boolean, won: readonly Rune[] = [], rng: () => number = Math.random, hall = 0): Gift {
	const n = featsOf(feats), haste = hasteOf(n, hall), gift: Gift = { haste, ...(won.length ? { won: [...won] } : {}) };
	if (n < STRONG) return gift;
	// great clears are stones for the wall, long combos are fire for the bows; whoever has shown both may load the engine as well
	const both = Math.min(feats.clears, feats.combos) * 3 >= n, own: Supply = feats.clears >= feats.combos ? "walls" : "arrows", other: Supply = own === "walls" ? "arrows" : "walls";
	const rune = won[won.length - 1] ?? RUNES[Math.min(RUNES.length - 1, Math.floor(rng() * RUNES.length))];
	return { ...gift, cards: [{ t: "shard", rune }, { t: "supply", supply: own }, { t: "supply", supply: engine && both ? "volley" : other }] };
}
/** Laid down in the camp. Cards that nobody has picked yet wait there; new ones take their place. */
export function bringGift(front: Front, gift: Gift): Front {
	const next = addShards(hastenSkill(front, gift.haste), gift.won ?? []);
	return gift.cards ? { ...next, cards: gift.cards } : next;
}
/** One tap: this card is his, the others are gone. There is room for one supply: a new one takes the place of the old. */
export function pickCard(front: Front, index: number): Front {
	const card = front.cards?.[index];
	if (!card) return front;
	const rest: Front = { ...front, cards: undefined };
	return card.t === "shard" ? addShards(rest, [card.rune]) : { ...rest, supply: card.supply };
}
export const cardsValid = (cards: Card[] | undefined) => cards === undefined || (Array.isArray(cards) && cards.length > 0 && cards.length <= 3
	&& cards.every((card) => (card?.t === "shard" ? RUNES.includes(card.rune) : card?.t === "supply" && SUPPLIES.includes(card.supply))));

/** The same in words, for the end of the sortie and for the screen of the camp. */
export const giftWords = (gift: Gift, t: (key: string, values?: Record<string, string | number>) => string): string[] =>
	[...(gift.won?.length ? [t("siege.shards", { n: gift.won.length })] : []), ...(gift.haste ? [t("siege.haste", { n: Math.round(gift.haste / 1000) })] : [])];

// ---- in the night ------------------------------------------------------------------------------------------------------

/** What an arrow of fire does. */
export const FIRE_ARROW = 2;
/** What is left of a blow on a wall that was made ready for it. */
export const BRACED = .5;
/** So many barrels are thrown that nobody has paid for. */
export const FREE_BARRELS = 2;
/** Cost of ordering the Workshop "Temper for battle" 1-night buff, and incoming wall damage multiplier while tempered. */
export const TEMPER_COST = 5, TEMPER_BRACED = .78;
/** It served in the night that is over. A night nobody comes in does not use it up. */
export const spendSupply = (front: Front, quiet: boolean): Front =>
	!quiet && (front.supply || front.temper) ? { ...front, supply: undefined, temper: undefined } : front;
