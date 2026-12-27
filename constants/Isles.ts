import { islandNumber, spentSquad, wears, type Attacker, type Front } from "./CampFront";
import type { Flank } from "./CampWorld";
import type { Skill } from "./HeroSkill";
import { addShards, shardCount, spendAnyShard } from "./Runes";

// What makes each of the five islands its own, beside its length and its portals: 2 lies in fog and builds in good stone, over 3
// the storms help the rider, on 4 stands the monolith of the runes, 5 is the end of the road (Colossus.ts). From the second on the
// altar of two idols waits in the wood, and on the last three a cursed crypt. Pure rules, in cells.

export type Isle = 1 | 2 | 3 | 4 | 5;
/** The fog of the second island: how far the rider's lantern reaches in it at night, cells. */
export const FOG = { reach: 17, fire: 13 } as const;
export const foggy = (front: Pick<Front, "island">) => islandNumber(front.island) === 2;
export const stormy = (front: Pick<Front, "island">) => islandNumber(front.island) === 3;
/** The stone of the cliffs: a wall of the second island bears a fifth more. */
export const cliffStone = (front: Pick<Front, "island">) => (foggy(front) ? 1.2 : 1);
/** The wait for the skill under the storms of the third island. */
export const STORM_REST = .75;
export const isleSkill = (front: Pick<Front, "island">, skill: Skill): Skill => stormy(front) ? { ...skill, rest: Math.round(skill.rest * STORM_REST) } : skill;

// ---- the monolith of the fourth island -------------------------------------------------------------------------------------------

/** Three signs to fill, each by one shard of any element or by so many coins. */
export const SIGNS = 3, SIGN_COINS = 6;
export const monolithHere = (front: Pick<Front, "island">) => islandNumber(front.island) === 4;
export const charged = (front: Pick<Front, "island" | "monolith">) => monolithHere(front) && (front.monolith ?? 0) >= SIGNS;
export const wantsSign = (front: Front) => monolithHere(front) && (front.monolith ?? 0) < SIGNS;
/** `by` a shard, or by coins that somebody has already taken out of the purse. */
export function fillSign(front: Front, by: "shard" | "coins"): Front {
	if (!wantsSign(front) || (by === "shard" && !shardCount(front))) return front;
	return { ...(by === "shard" ? spendAnyShard(front) : front), monolith: (front.monolith ?? 0) + 1 };
}
/** Its volley: so many strokes in a night, so long after the wave has reached the wall and between two of them; each falls on so many of them. */
export const VOLLEY = { strokes: 3, first: 3500, gap: 6500, most: 4, blow: 2 } as const;
/** What is left of the strength of the cave once the stone is awake. */
export const CAVE_WEAK = .7;
export const caveStrength = (front: Pick<Front, "island" | "monolith">) => (charged(front) ? CAVE_WEAK : 1);

// ---- the altar of two idols ------------------------------------------------------------------------------------------------------

export type Pact = "dark" | "light";
export const DARK = { coins: 10, wall: .25, nights: 2, bows: 1.4, shards: 2 } as const, LIGHT = { coins: 3, days: 2, ripens: .6 } as const;
/** After a gift the idols sleep for so many days. */
export const IDOLS_REST = 3;
export const altarHere = (front: Pick<Front, "island">) => islandNumber(front.island) >= 2;
export const altarAwake = (front: Pick<Front, "island" | "altar" | "days">) => altarHere(front) && (front.altar === undefined || (front.days ?? 0) >= front.altar + IDOLS_REST);
/** What the dark idol takes: the coins while there are enough of them, or else the blood of the outer wall. Null when he has neither. */
export const darkPrice = (coins: number, wall: boolean): "coins" | "wall" | null => (coins >= DARK.coins ? "coins" : wall ? "wall" : null);
/** The gift itself; the price has been paid by whoever calls. `side` and `bears`: which wall bleeds, and what it bears whole (gateHealth). */
export function acceptPact(front: Front, pact: Pact, blood?: { side: Flank; bears: number }): Front {
	if (!altarAwake(front)) return front;
	const next: Front = { ...front, altar: front.days ?? 0 };
	if (pact === "dark") {
		// one of fire and one of lightning: what he gives is for war
		const armed = addShards({ ...next, dark: DARK.nights }, ["fire", "bolt"]);
		return blood ? { ...armed, wounds: { ...armed.wounds, [blood.side]: Math.min(blood.bears * .95, (armed.wounds?.[blood.side] ?? 0) + blood.bears * DARK.wall) } } : armed;
	}
	return heal({ ...next, light: LIGHT.days, renewed: front.days ?? 0 }, 9);
}
/** The arrows of a kingdom that has taken the dark gift: blows of a hit. The part over one goes by chance. */
export const darkBlow = (front: Pick<Front, "dark">, blow: number, rng: () => number = Math.random) => {
	if (!front.dark) return blow;
	const whole = blow * DARK.bows, least = Math.floor(whole + 1e-9);
	return least + Number(rng() < whole - least);
};
/** The crops of the light ripen in this share of their time. */
export const ripening = (front: Pick<Front, "light">) => (front.light ? LIGHT.ripens : 1);

/** `n` coins of armour back on the shields of every squad at home, and its places filled. */
function heal(front: Front, n: number): Front {
	if (!front.squads?.some((s) => s !== front.assault?.squad && !spentSquad(s) && (s.armour < wears(s) || s.archers < (s.knight ? 4 : 2)))) return front;
	return { ...front, squads: front.squads.map((s) => (s === front.assault?.squad || spentSquad(s) ? s : { ...s, armour: Math.min(wears(s), s.armour + n), archers: Math.max(s.archers, Math.min(s.knight ? 4 : 2, s.archers + n)) })) };
}

// ---- the cursed crypt ------------------------------------------------------------------------------------------------------------

/** Nests at its door, and the blows each of them bears. */
export const NESTS = 3, NEST_HP = 3;
/** How much stronger the nights are while it lives, how much weaker they are after it has been cleared, and for how many nights. */
export const CURSE = 1.25, QUELLED = .65, QUELLED_NIGHTS = 3;
export const cryptHere = (front: Pick<Front, "island">) => islandNumber(front.island) >= 3;
/** `crypt`: blows its nests still bear in all; none left, and it is clean. */
export const cryptLeft = (front: Pick<Front, "island" | "crypt">) => (cryptHere(front) ? front.crypt ?? NESTS * NEST_HP : 0);
export const cursed = (front: Pick<Front, "island" | "crypt">) => cryptLeft(front) > 0;
export const cleansed = (front: Pick<Front, "island" | "crypt">) => cryptHere(front) && front.crypt === 0;
export const nestsLeft = (front: Pick<Front, "island" | "crypt">) => Math.ceil(cryptLeft(front) / NEST_HP);
export function strikeNest(front: Front, blow = 1): Front {
	const left = cryptLeft(front);
	if (!left) return front;
	const crypt = Math.max(0, left - blow);
	return { ...front, crypt, ...(crypt ? {} : { quelled: QUELLED_NIGHTS }) };
}
/** Those who come out of the crypt by day when its first nest is struck: a short fight for a rider with a squad behind him. */
export const ambush = (front: Pick<Front, "island">): Attacker[] => {
	const isle = islandNumber(front.island);
	return ["raider", "raider", "raider", ...(isle >= 4 ? ["raider" as const] : []), "mask", ...(isle >= 5 ? ["mask" as const] : [])];
};
/** What the crypt makes of the strength of a night. */
export const nightShare = (front: Pick<Front, "island" | "crypt" | "quelled">) => (cursed(front) ? CURSE : front.quelled ? QUELLED : 1);

/** The healer moves in once the forest is free of the curse: in the morning one more coin on every shield, one more man in his place. */
export const healerHere = cleansed;

// ---- the morning -----------------------------------------------------------------------------------------------------------------

const less = (n: number | undefined) => (n && n > 1 ? n - 1 : undefined);
/** The gifts are a night older, and the healer has done his work. */
export function isleDawn(front: Front): Front {
	let next = front;
	if (next.dark) next = { ...next, dark: less(next.dark) };
	if (next.light) next = { ...next, light: less(next.light) };
	if (next.quelled) next = { ...next, quelled: less(next.quelled) };
	return healerHere(next) ? heal(next, 1) : next;
}

const whole = (n: number | undefined, most: number) => n === undefined || (Number.isSafeInteger(n) && n >= 0 && n <= most);
/** What belongs to one island, and what goes along with the king. */
export const isleValid = (c: Pick<Front, "monolith" | "altar" | "crypt">) => whole(c.monolith, SIGNS) && whole(c.altar, Number.MAX_SAFE_INTEGER) && whole(c.crypt, NESTS * NEST_HP);
export const giftsValid = (f: Pick<Front, "dark" | "light" | "quelled" | "renewed">) => whole(f.dark, 9) && whole(f.light, 9) && whole(f.quelled, 9) && whole(f.renewed, Number.MAX_SAFE_INTEGER);
