import { chart, crossSea, freshFront, ISLANDS, islandNumber, type Front } from "./CampFront";
import { MARCH_MS } from "./CampClock";
import { remembered } from "./Cutscene";

// The Endless Siege: a campaign for whoever has brought down the Colossus and the cave of the fifth island. It begins from bare ground with
// the Legends, the looks and the chronicle he has, under one to three vows that make it harder and his score higher. When its last cave
// is gone the sea brings him to the first shore again, and everything that comes out of the dark has grown. Pure rules.

export type Vow = "swift" | "winter" | "purse";
export const VOWS: readonly Vow[] = ["swift", "winter", "purse"];
/** `round`: how many times the five islands lie behind him in this reign. */
export type Endless = { round: number; vows: Vow[] };
/** What a night counts for, by the number of vows. */
export const SCORE_BY_VOWS = [1, 1.25, 1.5, 2] as const;
export const scoreTimes = (vows: readonly Vow[]) => SCORE_BY_VOWS[Math.min(VOWS.length, vows.length)];
export const scoreOf = (nights: number, vows: readonly Vow[]) => Math.round(Math.max(0, Math.floor(nights)) * scoreTimes(vows));

type Sworn = Pick<Front, "endless">;
export const sworn = (front: Sworn, vow: Vow) => !!front.endless?.vows.includes(vow);
/** Swift shadows: they come a fifth faster. */
export const HASTE = 1.2;
export const marchOf = (front: Sworn) => (sworn(front, "swift") ? Math.round(MARCH_MS / HASTE) : MARCH_MS);
/** A scant purse: a new reign begins with so many coins fewer (what makes hands dearer is Edict.hirePrice). */
export const PURSE_LESS = 4;

/** The Colossus is down and the cave behind him is gone, now or in an earlier reign. */
export const endlessOpen = (front: Front) => !!front.crowned || !!front.endless || (front.colossus === 0 && chart(front)[ISLANDS.length - 1].cave);
export function beginEndless(front: Front, vows: readonly Vow[]): Front {
	if (!endlessOpen(front)) return front;
	// he has learned everything the old king could teach
	return { ...freshFront, ...remembered(front), taught: true, crowned: true, endless: { round: 0, vows: VOWS.filter((vow) => vows.includes(vow)) } };
}
/** The last cave of this round is gone: is it time for the next one? */
export const roundDone = (front: Front) => !!front.endless && islandNumber(front.island) === ISLANDS.length && !!front.detonated;
/** On to the first shore again. The castle, the squads, the beasts and the hermits come along; the islands are wild once more. */
export function nextRound(front: Front, now: number): Front {
	if (!roundDone(front)) return front;
	const { coasts: _, ...rest } = crossSea({ ...front, coasts: undefined, course: 1 });
	return { ...rest, colossus: undefined, hailed: undefined, landed: now, endless: { ...front.endless!, round: front.endless!.round + 1 } };
}
export const endlessValid = (front: Pick<Front, "endless" | "crowned">) => (front.crowned === undefined || front.crowned === true)
	&& (front.endless === undefined || (!!front.endless && Number.isSafeInteger(front.endless.round) && front.endless.round >= 0 && Array.isArray(front.endless.vows)
		&& new Set(front.endless.vows).size === front.endless.vows.length && front.endless.vows.every((vow) => VOWS.includes(vow))));
