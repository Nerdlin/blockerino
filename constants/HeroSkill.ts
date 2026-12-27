import type { Attacker, Front } from "./CampFront";

// What the rider himself can do for his camp at the press of one button: the king has his war cry, and every Legend a deed of its
// own (Legends.ts). It helps those who defend and never does their work: a whole night of arrows lies between two of them. It
// comes back with time, and faster after a good sortie over the board (SortieGift.ts). Pure rules, all in cells and ms.

export type SkillKind = "cry" | "blaze" | "frost" | "venom" | "shade" | "dawn";
export type Skill = {
	kind: SkillKind;
	/** ms before it can be used again */ rest: number;
	/** ms it goes on working */ lasts: number;
	/** how far to either side of the place it was used at, cells; of the dash how far he rides */ reach: number;
};
export const SKILLS: Readonly<Record<string, Skill>> = {
	/** archers near him shoot faster, builders mend faster, and whoever stands before him is thrown back */
	silver: { kind: "cry", rest: 42000, lasts: 5500, reach: 40 },
	/** a wall of flame runs along the road to both sides, once */
	fire: { kind: "blaze", rest: 50000, lasts: 1500, reach: 14 },
	/** the wave wades through frost, those beside him stand frozen */
	frost: { kind: "frost", rest: 50000, lasts: 5000, reach: 16 },
	/** a cloud stays where he was and eats at whoever walks through it */
	toxic: { kind: "venom", rest: 54000, lasts: 7000, reach: 7 },
	/** he rides through them as a shadow, and leaves them dazed */
	void: { kind: "shade", rest: 36000, lasts: 2600, reach: 13 },
	/** a light like the morning: it blinds them and mends the walls */
	sun: { kind: "dawn", rest: 58000, lasts: 4000, reach: 14 },
};
/** Whoever is ridden as, on whatever beast; a Legend of a later game has the king's own. */
export const skillOf = (legend?: string): Skill => SKILLS[legend ?? "silver"] ?? SKILLS.silver;

/** One use of it, as the world sees it. */
export type Spell = { id: number; kind: SkillKind; x: number; /** where the dash ends */ to: number; until: number };
export const castSpell = (skill: Skill, x: number, to: number, now: number): Spell => ({ id: now, kind: skill.kind, x, to, until: now + skill.lasts });

// ---- the charge --------------------------------------------------------------------------------------------------------

/** `at`: when it would be ready again; `zeal`: ms that sorties have taken off that wait. */
export type Charge = { at: number; zeal?: number };
/** At most so much of the next wait can be saved in advance, and so many ms in all. */
export const ZEAL_SHARE = .7, ZEAL_MOST = 60000;
/** ms he still has to wait. A clock that was set back never locks it for longer than one wait. */
const waits = (charge: Charge, skill: Skill, now: number) => Math.max(0, Math.min(skill.rest, charge.at - now));
/** How full the button is, 0..1. */
export function chargeAt(charge: Charge | undefined, skill: Skill, now: number): number {
	if (!charge) return 1;
	return Math.min(1, 1 - Math.max(0, waits(charge, skill, now) - (charge.zeal ?? 0)) / skill.rest);
}
export const skillReady = (charge: Charge | undefined, skill: Skill, now: number) => chargeAt(charge, skill, now) >= 1;
export function spendSkill(front: Front, skill: Skill, now: number): Front {
	if (!skillReady(front.skill, skill, now)) return front;
	// what this wait did not need of it goes on to the next one
	const zeal = front.skill ? Math.round(Math.min(skill.rest * ZEAL_SHARE, Math.max(0, (front.skill.zeal ?? 0) - waits(front.skill, skill, now)))) : 0;
	return { ...front, skill: { at: Math.round(now + skill.rest), ...(zeal ? { zeal } : {}) } };
}
/** So many ms sooner, this time or the next. */
export function hastenSkill(front: Front, ms: number): Front {
	return ms > 0 ? { ...front, skill: { at: front.skill?.at ?? 0, zeal: Math.min(ZEAL_MOST, Math.round((front.skill?.zeal ?? 0) + ms)) } } : front;
}
export const chargeValid = (charge: Charge | undefined) => charge === undefined || (Number.isSafeInteger(charge.at) && charge.at >= 0 && Number.isSafeInteger(charge.zeal ?? 0) && (charge.zeal ?? 0) >= 0);

// ---- what it does ------------------------------------------------------------------------------------------------------

/** The cry throws them back: how near they have to be, and how far they fly. A beat of the griffin's wings does twice as much. */
export const PUSH = { reach: 9, cells: 6 } as const;
/** What is left of an archer's wait between two arrows, and how much more a swing of the hammer mends. */
export const RALLY = { bow: .55, hammer: 2.2 } as const;
/** An archer at `x` hears him. */
export const rallied = (spell: Spell | null | undefined, x: number, now: number) => !!spell && spell.kind === "cry" && now < spell.until && Math.abs(x - spell.x) <= SKILLS.silver.reach;
/** The light mends this share of what a wall has suffered. */
export const DAWN_MENDS = .3;
/** How long the shadow cannot be struck. */
export const SHADE_SAFE_MS = 900, SHADE_MS = 260;
/** ms the flame takes to the end of its way */
export const BLAZE_MS = 900;
const FROZEN = { reach: 6, ms: 2200 }, BLINDED_MS = 1400, VENOM_BITE_MS = 1500, WAKE = 2.5;

/** Does the dash pass over `x`? */
const inWake = (spell: Pick<Spell, "x" | "to">, x: number) => {
	"worklet";
	return x >= Math.min(spell.x, spell.to) - WAKE && x <= Math.max(spell.x, spell.to) + WAKE;
};
/** What is left of the pace of a raider at `x`: 1 is his own, 0 and he stands still. The great ones shrug most of it off; what flies feels nothing. */
export function spellPace(spell: Spell | null | undefined, kind: Attacker, x: number, now: number): number {
	"worklet";
	if (!spell || now < spell.id || now >= spell.until || kind === "flyer") return 1;
	const far = Math.abs(x - spell.x), big = kind === "brute" || kind === "colossus", age = now - spell.id;
	if (spell.kind === "frost") return far > 16 ? 1 : far <= FROZEN.reach && age < FROZEN.ms && !big ? 0 : big ? .65 : .4;
	if (spell.kind === "venom") return far > 7 || big ? 1 : .75;
	if (spell.kind === "shade") return !inWake(spell, x) ? 1 : big ? (age < 1000 ? .5 : 1) : 0;
	if (spell.kind === "dawn") return far > 14 ? 1 : big ? .7 : age < BLINDED_MS ? 0 : .6;
	return 1;
}
/** The blows it deals to a raider at `x` just now; `last` is when it last hurt him. */
export function spellBite(spell: Spell, kind: Attacker, x: number, now: number, last: number | undefined): number {
	if (now < spell.id || now >= spell.until) return 0;
	const far = Math.abs(x - spell.x), big = kind === "brute";
	// he has a measure of his own for it (Colossus.ts)
	if (kind === "colossus") return 0;
	switch (spell.kind) {
		case "blaze": return last === undefined && far <= SKILLS.fire.reach && now - spell.id >= far / SKILLS.fire.reach * BLAZE_MS ? (big ? 3 : 2) : 0;
		case "venom": return far <= SKILLS.toxic.reach && now - spell.id >= 400 && (last === undefined || now - last >= VENOM_BITE_MS) ? 1 : 0;
		case "shade": return last === undefined && inWake(spell, x) ? 1 : 0;
		case "dawn": return last === undefined && far <= SKILLS.sun.reach ? 1 : 0;
		default: return 0;
	}
}
