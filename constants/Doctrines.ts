import type { Front } from "./CampFront";
import type { Skill } from "./HeroSkill";

// The doctrines of the realm: when the hall of an island reaches its third and its fifth level, the king chooses one of two ways,
// for good on this island. A new island asks him anew. Pure rules; the card is components/camp/ChoiceCards.tsx.

export type Doctrine = "flash" | "thorns" | "rhythm" | "runes";
export const DOCTRINE_TIERS = [3, 5] as const;
export const DOCTRINES: Readonly<Record<3 | 5, readonly [Doctrine, Doctrine]>> = { 3: ["flash", "thorns"], 5: ["rhythm", "runes"] };
type Told = Pick<Front, "doctrines">;
export const holds = (front: Told, id: Doctrine) => !!front.doctrines?.includes(id);
/** The choice that is due with a hall of this level, the earlier one first; null when both are made or not reached. */
export const doctrineDue = (front: Told, tier: number): 3 | 5 | null => DOCTRINE_TIERS.find((at) => tier >= at && !DOCTRINES[at].some((id) => holds(front, id))) ?? null;
export function chooseDoctrine(front: Front, id: Doctrine): Front {
	const at = DOCTRINE_TIERS.find((tier) => DOCTRINES[tier].includes(id))!;
	return DOCTRINES[at].some((it) => holds(front, it)) ? front : { ...front, doctrines: [...(front.doctrines ?? []), id] };
}

/** Flash: below so much of its strength a wall blinds everybody at its gate, once a night each. */
export const FLASH = { below: .4, ms: 2500, reach: 10 } as const;
/** `wear`: 0 whole, 1 broken. A wall that is down has no light left. */
export const flashes = (was: number, wear: number) => was < 1 - FLASH.below && wear >= 1 - FLASH.below && wear < 1;
/** Thorns: whoever strikes the wall is pricked, once in so long. */
export const THORNS = { ms: 3000, blow: 1, reach: 6 } as const;
/** Rhythm: what is left of the wait for the skill, and of an archer's pause near the rider. */
export const RHYTHM = { rest: .7, bow: .8, reach: 14 } as const;
/** Runes: a quarter more coins from the farms and the hunters, and more rune blocks in a sortie (RuneBlocks.ts). */
export const MASTER_YIELD = 1.25;
/** What that adds to `n` coins a day, in whole coins: over four days it is exactly a quarter. */
export const masterExtra = (front: Told, n: number, day: number) => holds(front, "runes") ? Math.floor((day + 1) * n * (MASTER_YIELD - 1)) - Math.floor(day * n * (MASTER_YIELD - 1)) : 0;
export const rhythmSkill = (front: Told, skill: Skill): Skill => holds(front, "rhythm") ? { ...skill, rest: Math.round(skill.rest * RHYTHM.rest) } : skill;

export const doctrinesValid = (list: Doctrine[] | undefined) => list === undefined || (Array.isArray(list) && list.length <= 2 && new Set(list).size === list.length
	&& DOCTRINE_TIERS.every((at) => list.filter((id) => DOCTRINES[at].includes(id)).length <= 1) && list.every((id) => DOCTRINE_TIERS.some((at) => DOCTRINES[at].includes(id))));
