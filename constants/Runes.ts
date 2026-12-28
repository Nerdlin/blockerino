import type { Attacker, Front } from "./CampFront";
import type { Flank } from "./CampWorld";
import type { Clearing } from "./Frontier";
import type { Site } from "./Works";

// The runes of the blocks: a shard won over the board (RuneBlocks.ts) is set into one tower, one wall or one farm of the camp,
// and that one changes. Fire, ice and lightning stay for as long as it stands; gold runs out. Pure rules, in cells and ms.

export type Rune = "fire" | "ice" | "bolt" | "gold";
export const RUNES: readonly Rune[] = ["fire", "ice", "bolt", "gold"];
export type Shards = Partial<Record<Rune, number>>;
/** What a rune can be set into: every wall and tower (Works.ts), the mill by the castle and the farms on the plots. */
export type RuneSite = Site | "mill" | "p0" | "p3" | "p7" | "p11";
export const RUNE_SITES: readonly RuneSite[] = ["west", "east", "tower", "yard", "p1", "p2", "p4", "p5", "mill", "p0", "p3", "p6", "p7", "p8", "p9", "p10", "p11", "p12", "p13"];
/** `left`: mornings until it is used up; without it the rune stays. */
export type Setting = { kind: Rune; left?: number };
export type Settings = Partial<Record<RuneSite, Setting>>;
type Kind = "wall" | "tower" | "farm";
export const runeKind = (site: RuneSite): Kind => (site === "mill" || site === "p0" || site === "p3" || site === "p7" || site === "p11" ? "farm" : site === "tower" || site === "yard" || site === "p1" || site === "p4" || site === "p6" || site === "p9" || site === "p10" || site === "p13" ? "tower" : "wall");
const FITS: Readonly<Record<Kind, readonly Rune[]>> = { tower: ["fire", "ice", "bolt", "gold"], wall: ["fire", "ice", "bolt"], farm: ["gold"] };
export const fits = (site: RuneSite, rune: Rune) => FITS[runeKind(site)].includes(rune);

/** A purse for shards: so many of one kind. */
export const SHARDS_MOST = 9;
export const shardsOf = (front: Pick<Front, "shards">, rune: Rune) => front.shards?.[rune] ?? 0;
export const shardCount = (front: Pick<Front, "shards">) => RUNES.reduce((n, rune) => n + shardsOf(front, rune), 0);
export function addShards(front: Front, won: readonly Rune[]): Front {
	if (!won.length) return front;
	const shards = { ...front.shards };
	for (const rune of won) shards[rune] = Math.min(SHARDS_MOST, (shards[rune] ?? 0) + 1);
	return { ...front, shards };
}
export function takeShard(front: Front, rune: Rune): Front {
	const { [rune]: n = 0, ...rest } = front.shards ?? {};
	if (n < 1) return front;
	const shards = n > 1 ? { ...rest, [rune]: n - 1 } : rest;
	return { ...front, shards: Object.keys(shards).length ? shards : undefined };
}
/** One shard of whatever he has most of, for a place that takes any (the monolith). */
export function spendAnyShard(front: Front): Front {
	const [most] = RUNES.filter((rune) => shardsOf(front, rune)).sort((a, b) => shardsOf(front, b) - shardsOf(front, a));
	return most ? takeShard(front, most) : front;
}

/** Gold lasts two mornings. */
export const GOLD_DAYS = 2;
/** The runes he has that would change this place, the one in it already left out. */
export const runesFor = (front: Pick<Front, "shards" | "runes">, site: RuneSite): Rune[] => RUNES.filter((rune) => shardsOf(front, rune) > 0 && fits(site, rune) && front.runes?.[site]?.kind !== rune);
/** A new rune takes the place of the old. */
export function setRune(front: Front, site: RuneSite, rune: Rune): Front {
	if (!runesFor(front, site).includes(rune)) return front;
	return { ...takeShard(front, rune), runes: { ...front.runes, [site]: rune === "gold" ? { kind: rune, left: GOLD_DAYS } : { kind: rune } } };
}
export const runeAt = (front: Pick<Front, "runes">, site: RuneSite): Rune | undefined => front.runes?.[site]?.kind;
/** Gold is a morning older; what has run out is gone. */
export function ageRunes(front: Front): Front {
	if (!Object.values(front.runes ?? {}).some((it) => it.left)) return front;
	const runes = Object.fromEntries(Object.entries(front.runes!).flatMap(([site, it]) => (it.left === undefined ? [[site, it]] : it.left > 1 ? [[site, { ...it, left: it.left - 1 }]] : [])));
	return { ...front, runes: Object.keys(runes).length ? runes : undefined };
}
/** An outer wall that is lost takes its rune along. */
export function dropRune(front: Front, site: RuneSite): Front {
	if (!front.runes?.[site]) return front;
	const { [site]: _, ...runes } = front.runes;
	return { ...front, runes: Object.keys(runes).length ? runes : undefined };
}
/** The wall the raiders of a side stand at: the outer one while it stands. */
export const frontSite = (land: Clearing | undefined, side: Flank): Site => (side === "west" ? ((land?.built ?? 0) & 256 ? "p8" : (land?.built ?? 0) & 4 ? "p2" : "west") : (land?.built ?? 0) & 4096 ? "p12" : (land?.built ?? 0) & 32 ? "p5" : "east");
export const frontRune = (front: Pick<Front, "runes" | "land">, side: Flank) => runeAt(front, frontSite(front.land, side));

// ---- a tower ---------------------------------------------------------------------------------------------------------------

/** The fire of an arrow goes on burning whoever it has hit: one more blow after so long. */
export const BURN_MS = 1300, BURN_BLOW = 1;
/** An arrow of ice: what is left of his pace, the great ones feel half of it, and for how long. */
export const CHILL = { pace: .5, big: .75, ms: 2600 } as const;
/** Every so many shots of a tower the lightning goes on from the one it hits to others near him. */
export const CHAIN = { every: 4, reach: 9, most: 2, blow: 1 } as const;
/** Coins a gilded tower earns for those it brings down, and no more in one night. */
export const BOUNTY = { coin: 1, most: 4 } as const;
/** Whom the lightning jumps to from `x`: the nearest, never the one it has hit. */
export const chainFrom = <F extends { key: string; x: number }>(field: readonly F[], hit: string, x: number): F[] =>
	field.filter((foe) => foe.key !== hit && Math.abs(foe.x - x) <= CHAIN.reach).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)).slice(0, CHAIN.most);
export const chillPace = (kind: Attacker) => {
	"worklet";
	return kind === "brute" || kind === "colossus" ? CHILL.big : CHILL.pace;
};

// ---- a wall ----------------------------------------------------------------------------------------------------------------

/** The burning stakes bite whoever stands at the wall, once in so long. */
export const STAKES = { ms: 2400, blow: 1, reach: 8 } as const;
/** Rime on the ground before the gate: how far out it lies, and what it leaves of their pace and of their blows. */
export const RIME = { reach: 13, pace: .6, big: .8 } as const;
/** The wall strikes back each time so much of it is gone: how far, how many cells they fly, what it does to them. */
export const SHOCK = { at: [.25, .5, .75], reach: 11, cells: 7, blow: 1 } as const;
/** Has the wear of the wall gone past one of the marks? */
export const shocks = (was: number, wear: number) => SHOCK.at.some((mark) => was < mark && wear >= mark);
/** What is left of the pace of a raider before a wall of ice: `out` cells from its face. */
export const rimePace = (kind: Attacker, out: number) => {
	"worklet";
	return kind === "flyer" || out < -2 || out > 13 ? 1 : kind === "brute" || kind === "colossus" ? .8 : .6;
};

// ---- a farm ----------------------------------------------------------------------------------------------------------------

/** A gilded farm gives twice as much; the coins of `n` ripe strips. */
export const farmYield = (front: Pick<Front, "runes">, site: RuneSite, n: number) => (runeAt(front, site) === "gold" ? n * 2 : n);

export const runesValid = (front: { shards?: Shards; runes?: Settings }) =>
	Object.entries(front.shards ?? {}).every(([rune, n]) => (RUNES as readonly string[]).includes(rune) && Number.isSafeInteger(n) && n! >= 0 && n! <= SHARDS_MOST)
	&& Object.entries(front.runes ?? {}).every(([site, it]) => (RUNE_SITES as readonly string[]).includes(site) && !!it && RUNES.includes(it.kind) && fits(site as RuneSite, it.kind)
		&& (it.left === undefined || (Number.isSafeInteger(it.left) && it.left > 0 && it.left <= 9)));
