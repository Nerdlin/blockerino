import type { Attacker, Front } from "./CampFront";
import type { Flank } from "./CampWorld";
import { frontSite, runeAt, type Rune } from "./Runes";
import type { Site } from "./Works";

// Two runes that answer one another: a different one in the wall the raiders stand at and in the tower nearest to it. It does not
// matter which of the two holds which. Pure rules, in cells and ms; the arrows are components/camp/Volleys.tsx.

export type Resonance = "shock" | "conductor" | "spark" | "alchemy";
export const RESONANCES: readonly Resonance[] = ["shock", "conductor", "spark", "alchemy"];
export function resonanceOf(a: Rune | undefined, b: Rune | undefined): Resonance | undefined {
	if (!a || !b || a === b) return undefined;
	if (a === "gold" || b === "gold") return "alchemy";
	const has = (rune: Rune) => a === rune || b === rune;
	return has("fire") ? (has("ice") ? "shock" : "spark") : "conductor";
}
/** The tower nearest to the wall that is stormed: the lookout on the plot behind an outer wall, or the great one of the castle. */
export function nearTower(land: Front["land"], side: Flank): Site {
	const built = land?.built ?? 0, [ring, tower, site] = side === "west" ? [4, 2, "p1" as const] : [32, 16, "p4" as const];
	if (side === "west" && built & 256 && built & 64) return "p6";
	if (side === "east" && built & 4096 && built & 1024) return "p10";
	return built & ring && built & tower ? site : "tower";
}
type Runed = Pick<Front, "runes" | "land">;
export const resonanceAt = (front: Runed, side: Flank) => resonanceOf(runeAt(front, frontSite(front.land, side)), runeAt(front, nearTower(front.land, side)));

/** Thermal shock breaks the hide of the great ones. */
export const SHOCKED = 1.3;
export const shockBlow = (kind: Attacker, resonance?: Resonance) => (resonance === "shock" && (kind === "brute" || kind === "colossus") ? SHOCKED : 1);
/** The superconductor: the lightning goes on to so many more of those who are cold, from farther off. */
export const CONDUCTOR = { more: 2, reach: 15 } as const;
export const coldFrom = <F extends { key: string; x: number; cold: boolean }>(field: readonly F[], struck: ReadonlySet<string>, x: number): F[] =>
	field.filter((foe) => foe.cold && !struck.has(foe.key) && Math.abs(foe.x - x) <= CONDUCTOR.reach).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)).slice(0, CONDUCTOR.more);
/** The storm spark: what burns bursts, and everybody close to it is hurt. */
export const SPARK = { reach: 3.2, blow: 1 } as const;
/** Alchemy: every third of them who falls on that side drops a coin for certain. */
export const ALCHEMY_EVERY = 3;
