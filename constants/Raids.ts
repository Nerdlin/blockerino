import { besieged, islandNumber, nightsHere, type Attacker, type Front } from "./CampFront";
import type { Flank } from "./CampWorld";
import { COLOSSUS_HP } from "./Colossus";
import { nightShare } from "./Isles";

// Who comes out of the dark tonight, from which side and how strong. Everything goes by one number, how seasoned the dark is
// (`menace`): it grows with every night spent on an island and starts higher on each next one. The first three nights of a
// campaign are for learning: a few raiders, from one side only. Then both gates are stormed, masks come, flyers, brutes and
// the hunter of crowns. A red moon and the revenge for a broken portal are raids of their own.

export type Moon = "ordinary" | "blood" | "rest" | "wrath";
export type Party = Record<Flank, Attacker[]> & { /** how seasoned they are: what they bear goes by it */ level: number };

/** Arrows a raider takes. The mask is armour: it falls with the last arrow but one. */
export const HP: Readonly<Record<Attacker, number>> = { raider: 1, mask: 3, flyer: 2, hunter: 3, brute: 14, colossus: COLOSSUS_HP };
/**
 * The same for a raid of so much `menace`. A field holds only so many of them at once, so from the middle of the campaign on
 * they come tougher instead of thicker: heavier masks, brutes that take a whole night of arrows.
 */
export function hpOf(kind: Attacker, level = 1): number {
	if (kind === "colossus") return COLOSSUS_HP;
	const over = (from: number, step: number, most: number) => Math.min(most, Math.max(0, Math.floor((level - from) / step)));
	return HP[kind] + (kind === "raider" ? over(12, 6, 2) : kind === "mask" ? over(7, 4, 5) : kind === "flyer" ? over(11, 6, 2) : kind === "hunter" ? over(15, 4, 4) : over(12, 1, 18) * 2);
}
/** What each takes out of a raid's strength. */
const WORTH: Readonly<Record<Attacker, number>> = { raider: 1, mask: 1.7, flyer: 2, hunter: 3, brute: 5, colossus: 0 };
/** What one of them does to the wall he stands at, a second. A brute throws stones instead, a hunter leaps over it. */
export const WALL_BLOW: Readonly<Record<Attacker, number>> = { raider: .7, mask: .8, flyer: 0, hunter: 0, brute: 0, colossus: 0 };
/** A stone of the brute on the wall. */
export const STONE_BLOW = 4;
/** The nights on which each of them is met for the first time, by `menace`. */
export const FIRST_SEEN: Readonly<Record<Attacker, number>> = { raider: 1, mask: 5, flyer: 11, brute: 12, hunter: 16, colossus: 99 };

/** An archer: between two arrows, the share of them that hit, and how far beyond his wall he shoots, cells. */
export const BOW_RELOAD_MS = 1700, BOW_AIM = .62, BOW_REACH = 22;
/** The sword of a man at a breach: how far it reaches and between two blows. */
export const BLADE_REACH = 7, BLADE_MS = 900;
/** The longest a raid can last once it is at the walls: then the morning comes, whoever is left. */
export const RAID_MS: Readonly<Record<Moon, number>> = { ordinary: 24000, blood: 36000, wrath: 34000, rest: 1500 };
/** Nobody is left to fight: so long until the sky pales. */
export const CALM_MS = 1800;
/** After a portal breaks the ground shakes for so long before they pour out: time to ride home. */
export const WRATH_WAKES_MS = 9000;

const SEASONED = [0, 3, 6, 9, 12] as const;
/** The Endless Siege: every round of the five islands begins so much higher, and the days of the reign weigh without an end. */
export const ROUND_MENACE = 9, ENDLESS_DAYS = 6;
export const menace = (front: Pick<Front, "here" | "days" | "island" | "coasts" | "endless">) =>
	SEASONED[islandNumber(front.island) - 1] + nightsHere(front) + 1
	+ (front.endless ? 1 + front.endless.round * ROUND_MENACE + Math.floor((front.days ?? 0) / ENDLESS_DAYS) : Math.min(4, Math.floor((front.days ?? 0) / 12)));
/** Nights on a new shore when only one gate is stormed. */
export const quietNights = (island?: number) => (islandNumber(island) === 1 ? 3 : 1);

/** Where they come from: the portals, in the west the one by the pier too, and in the east the cave as well, for as long as it stands. */
export const lairs = (front: Pick<Front, "hp" | "detonated" | "dock" | "beacon" | "boat">): Flank[] =>
	[...(besieged(front, "west") ? ["west" as const] : []), ...(front.hp.east || !front.detonated ? ["east" as const] : [])];
/** The gate the raid falls on hardest tonight, from one side to the other in turns; the only one in the first nights. */
export function leadFlank(front: Front): Flank {
	if (front.wrath) return front.wrath;
	const from = lairs(front);
	return from.length === 2 ? (nightsHere(front) % 2 ? "east" : "west") : from[0] ?? "west";
}

/** Raiders for so much strength: the great ones first, as many as the night knows, then masks, the rest are plain. */
export function party(level: number, strength: number, most: number, lead: boolean): Attacker[] {
	let left = Math.max(1, (level <= 3 ? level : 3 + (level - 3) * 1.2) * strength);
	const count: Record<Attacker, number> = { raider: 0, flyer: 0, mask: 0, hunter: 0, brute: 0, colossus: 0 };
	const take = (kind: Attacker, n: number) => {
		for (; n > 0 && left >= WORTH[kind] - .01; n--) { count[kind]++; left -= WORTH[kind]; }
	};
	if (level >= FIRST_SEEN.brute) take("brute", lead ? 1 + Math.floor((level - FIRST_SEEN.brute) / 8) : Number(level >= FIRST_SEEN.brute + 4));
	if (level >= FIRST_SEEN.hunter && lead) take("hunter", 1);
	if (level >= FIRST_SEEN.flyer) take("flyer", 1 + Math.floor((level - FIRST_SEEN.flyer) / 7));
	if (level >= FIRST_SEEN.mask) take("mask", Math.ceil(left / WORTH.mask * Math.min(.75, .35 + (level - FIRST_SEEN.mask) * .04)));
	take("raider", 99);
	for (let over = Object.values(count).reduce((a, b) => a + b, 0) - most; over > 0; over--) count[count.raider ? "raider" : count.mask ? "mask" : "flyer"]--;
	// the small ones run ahead, the brute comes last
	return (["raider", "flyer", "mask", "hunter", "brute"] as const).flatMap((kind) => Array.from({ length: count[kind] }, () => kind));
}

/** So many of one side are on the field at once. */
export const MOST = { lead: 10, second: 8 } as const;
/**
 * A common village (constants/DuoSession.ts): every rider beyond the first makes the raid two fifths stronger, lets a few more of
 * them on the field and makes each of them tougher. Two are met by about half as much again as one, four by two or three times as much
 * (whole games were played to find this: with less, four riders sat behind their walls with full purses). Late in
 * the campaign the field is full as it is, so there it is their toughness that grows, twice as fast.
 */
export const COMPANY = { strength: .4, lead: 2, second: 1.5, level: 2, late: 16 } as const;
const tougher = (level: number, more: number) => level + more * (level >= COMPANY.late ? 4 : COMPANY.level);
export const RIDERS_MOST = 4;
export function raidParty(front: Front, moon: Moon, riders = 1): Party {
	const more = Math.max(0, Math.min(RIDERS_MOST, Math.floor(riders)) - 1), company = 1 + COMPANY.strength * more;
	const most = { lead: MOST.lead + COMPANY.lead * more, second: MOST.second + Math.floor(COMPANY.second * more) };
	const out: Party = { west: [], east: [], level: menace(front) };
	if (moon === "rest") return out;
	const level = out.level, lead = leadFlank(front), isle = nightShare(front);
	if (moon === "wrath") {
		out.level = Math.max(8, level + 4);
		const elite = party(out.level, 1.3 * isle * company, most.lead, true);
		out.level = tougher(out.level, more);
		// from the second island on a brute always leads them
		if (islandNumber(front.island) > 1 && !elite.includes("brute")) elite.splice(0, Math.min(3, elite.length), "brute");
		out[lead] = elite.sort((a, b) => Number(a === "brute") - Number(b === "brute"));
		return out;
	}
	const blood = moon === "blood";
	if (blood) out.level += 3;
	// where nobody can get any tougher more of the great ones come
	const heavy = out.level >= COMPANY.late + 8 ? more * 5 : 0;
	for (const side of lairs(front)) {
		if (side !== lead && !blood && nightsHere(front) < quietNights(front.island)) continue;
		// with its portal gone the cave alone sends fewer
		const share = (side === lead ? 1 : .7) * (blood ? 1.6 : 1) * (front.hp[side] ? 1 : .6) * isle * company;
		out[side] = party((blood ? level + 5 : level) + heavy, share, side === lead ? most.lead : most.second, side === lead);
		// The first red moon of a campaign finds a wooden wall and a handful of archers: more masks come instead of flyers and brutes.
		// Both are met on the second one, when there are towers.
		if (blood && islandNumber(front.island) === 1 && nightsHere(front) < 10)
			out[side] = out[side].flatMap(k => k === "brute" ? ["mask", "mask"] as const : [k === "flyer" ? "mask" as const : k]).slice(-(side === lead ? most.lead : most.second));
	}
	// the first red moon finds wooden walls: they are only a little tougher then
	out.level = blood && islandNumber(front.island) === 1 && nightsHere(front) < 10 ? out.level + Math.ceil(more / 2) : tougher(out.level, more);
	return out;
}
/** Coins on the body of raider `i`: most of them carry nothing, a brute has swallowed a few. */
export const lootOf = (kind: Attacker, i: number) => (kind === "colossus" ? 9 : kind === "brute" ? 3 : kind === "hunter" ? 2 : kind === "flyer" ? 1 : i % 3 === 0 ? 1 : 0);
