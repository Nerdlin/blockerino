import type { Front } from "./CampFront";
import { snowy } from "./CampCalendar";

// The edict of the winter: with the first snow the king chooses one of two, and it holds until the spring. Pure rules; the card is
// components/camp/ChoiceCards.tsx.

/** Night watch: the builders mend twice as fast by night, and a quarter of what the morning brings is gone. Sparing the treasury: all of it, and cheaper hands, but slower repairs by night. */
export type Edict = "watch" | "thrift";
export const EDICTS: readonly [Edict, Edict] = ["watch", "thrift"];
type Told = Pick<Front, "edict">;
type Year = Told & Pick<Front, "days" | "endless">;
export const edictDue = (front: Year) => snowy(front) && !front.edict;
export const decree = (front: Front, edict: Edict): Front => (edictDue(front) ? { ...front, edict } : front);
/** The snow is gone, and the edict with it. */
export const thaw = (front: Front): Front => (front.edict && !snowy(front) ? { ...front, edict: undefined } : front);

export const WATCH = { mend: 2, tax: .25 } as const, THRIFT = { mend: .6, cheaper: .3 } as const;
/** The hands of the builders by night, times. */
export const nightMend = (front: Told) => (front.edict === "watch" ? WATCH.mend : front.edict === "thrift" ? THRIFT.mend : 1);
/** What is left of `n` coins of a morning: harvest, hunt, the interest of the banker. A single coin is never taken. */
export const taxed = (front: Told, n: number) => (front.edict === "watch" && n > 1 ? n - Math.max(1, Math.round(n * WATCH.tax)) : n);
/** Under the vow of the scant purse every pair of hands is a third dearer. */
export const DEARER = .33;
/** What a man asks for: a vagrant, one with a tool, one with a shield. */
export function hirePrice(front: Told & Pick<Front, "endless">, coins: number) {
	const price = front.endless?.vows.includes("purse") ? coins + Math.ceil(coins * DEARER) : coins;
	return front.edict === "thrift" ? Math.max(1, price - Math.ceil(price * THRIFT.cheaper)) : price;
}
