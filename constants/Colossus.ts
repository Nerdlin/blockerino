import { ISLANDS, islandNumber, type Front } from "./CampFront";
import type { SkillKind } from "./HeroSkill";
import type { Rune } from "./Runes";

// The Siege Colossus of the Abyss: the last thing that stands between the king and the end of the war, a walking tower of blocks.
// He comes on the fifth island only, with the first red moon or with the revenge for a broken portal, whichever is first, and
// comes back with the next one until he is down. Everything the king has learned meets here: walls and towers with a rune in them
// hurt him twice as much, and the skill of the rider stops him. Pure rules, in cells and ms.

export const COLOSSUS_HP = 90;
/** He forgets half of what he has suffered until he comes back. */
export const MENDS = .5;
/** Below half of it the joints burn: he strikes sooner and calls for help. */
export const SECOND_PHASE = .5;
export type Phase = 1 | 2;
export const phaseOf = (left: number): Phase => (left <= COLOSSUS_HP * SECOND_PHASE ? 2 : 1);

export const colossusLeft = (front: Pick<Front, "colossus">) => front.colossus ?? COLOSSUS_HP;
export const colossusDown = (front: Pick<Front, "colossus">) => front.colossus === 0;
/** Does he come with this raid? Two quiet nights are left to whoever has just landed. */
export const colossusComes = (front: Pick<Front, "island" | "colossus" | "here">, moon: string) =>
	islandNumber(front.island) === ISLANDS.length && !colossusDown(front) && (moon === "blood" || moon === "wrath");

/** Between two blows of his fists on a wall, and what one of them does to it: a brute throws a stone of 4. */
export const FIST = { ms: { 1: 5200, 2: 3600 }, blow: { 1: 9, 2: 12 }, lands: 1250 } as const;
/** He calls them at the turn, and once more after so long. */
export const CALL = { guests: ["raider", "raider", "mask", "raider"] as const, again: 15000, calls: 2, ms: 1600 } as const;
/** Cells a second on the march, and how far before the wall he stops: an arm's length. */
export const COLOSSUS_PACE = 2.6, COLOSSUS_STANDS = 8;

/** Arrows from a tower with a rune, and whatever a wall with a rune does, go twice as deep; gold is no weapon. */
export const RUNE_DEEP = 2;
export const deepBlow = (blow: number, rune: Rune | undefined) => (rune && rune !== "gold" ? blow * RUNE_DEEP : blow);
/** The skill of the rider: blows of one use of it, however long it lasts, and how long it stops him. */
export const SKILL_BLOW: Readonly<Record<SkillKind, number>> = { cry: 5, blaze: 10, frost: 7, venom: 9, shade: 8, dawn: 10 };
export const SKILL_STUN_MS = 2400, SKILL_REACH = 18;

export function hurtColossus(front: Front, blow: number): Front {
	const left = colossusLeft(front);
	if (!left || blow <= 0) return front;
	return { ...front, colossus: Math.max(0, left - blow) };
}
/** The morning found him on his feet: he goes back into the dark and mends. */
export const colossusRests = (front: Front): Front => colossusDown(front) || front.colossus === undefined ? front
	: { ...front, colossus: Math.min(COLOSSUS_HP, Math.round(colossusLeft(front) + (COLOSSUS_HP - colossusLeft(front)) * MENDS)) };
export const colossusValid = (n: number | undefined) => n === undefined || (Number.isSafeInteger(n) && n >= 0 && n <= COLOSSUS_HP);

// ---- his way and his work: one step of it at a time ------------------------------------------------------------------------------

export type Giant = {
	x: number; mode: "walk" | "stand" | "blow" | "call"; /** ms in this mode */ t: number;
	/** how often he has called, and ms since then */ calls: number; since: number; /** cells he has walked: his legs go by them */ gone: number;
};
export const freshGiant = (x: number): Giant => ({ x, mode: "walk", t: 0, calls: 0, since: 0, gone: 0 });
/** What a step brings about: his fists come down, or his guests come out. */
export type Deed = "lands" | "calls";
/** after the blow he stands bent over it for a moment, ms */
const HEAVES = 650;
/**
 * `dt` ms later. `goal`: where he wants to stand; `pace`: 0 while a skill or the light of a wall holds him, less than 1 while he is
 * slowed; `speed`: cells a second. Without a wall before him (`idle`) he only stands there and is terrible.
 */
export function stepGiant(g: Giant, dt: number, { goal, left, pace = 1, speed = COLOSSUS_PACE, idle = false }: { goal: number; left: number; pace?: number; speed?: number; idle?: boolean }): { giant: Giant; deeds: Deed[] } {
	const ms = dt * pace, deeds: Deed[] = [], phase = phaseOf(left);
	if (!ms || left <= 0) return { giant: g, deeds };
	const next: Giant = { ...g, t: g.t + ms, since: g.since + ms };
	const turn = (mode: Giant["mode"]) => { next.mode = mode; next.t = 0; };
	if (g.mode === "blow") {
		if (g.t < FIST.lands && next.t >= FIST.lands) deeds.push("lands");
		if (next.t >= FIST.lands + HEAVES) turn("stand");
	} else if (g.mode === "call") {
		if (g.t < CALL.ms / 2 && next.t >= CALL.ms / 2) deeds.push("calls");
		if (next.t >= CALL.ms) turn("stand");
	} else if (phase === 2 && g.calls < CALL.calls && (!g.calls || next.since >= CALL.again)) {
		turn("call");
		next.calls++;
		next.since = 0;
	} else if (Math.abs(goal - g.x) > .3) {
		const by = Math.min(Math.abs(goal - g.x), speed * ms / 1000);
		next.x = g.x + Math.sign(goal - g.x) * by;
		next.gone += by;
		if (g.mode !== "walk") turn("walk");
	} else if (g.mode === "walk") turn("stand");
	else if (!idle && next.t >= FIST.ms[phase] - FIST.lands - HEAVES) turn("blow");
	return { giant: next, deeds };
}
/** cells to one of his four pictures of a step */
const STEP = 1.7;
/** Which picture of which sheet he is. */
export function giantPicture(g: Giant): { sheet: "stand" | "walk" | "hit"; frame: number } {
	if (g.mode === "walk") return { sheet: "walk", frame: Math.floor(g.gone / STEP) % 4 };
	if (g.mode === "call") return { sheet: "hit", frame: 1 };
	if (g.mode === "blow") return { sheet: "hit", frame: g.t < 420 ? 0 : g.t < FIST.lands - 170 ? 1 : g.t < FIST.lands ? 2 : 3 };
	return { sheet: "stand", frame: Math.floor(g.t / 260) % 4 };
}
