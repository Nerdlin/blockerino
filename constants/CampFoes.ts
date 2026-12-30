import { createContext } from "react";
import { STRIKE_REACH } from "./HeroHit";
import type { Attacker } from "./CampFront";
import type { Spell } from "./HeroSkill";
import type { Flank } from "./CampWorld";
import { chillPace, rimePace } from "./Runes";

/**
 * The wall that the hunt of a raider goes by (components/camp/raiders.tsx lets him no farther than 30 cells behind it). A broken wall
 * no longer keeps anybody: its line moves to the doors of the hall, or he would be fenced off beside it, far from the keep.
 */
export const raidGate = (flank: Flank, wall: number, down: boolean, keep: number) => (!down ? wall : flank === "west" ? keep - 7 : keep + 7);

/** A raider on the field, for everybody who fights him: the sword, the archers, the wall. */
export type Foe = {
	kind: Attacker;
	/** where he stands; null when he is not on the field, or too high in the air for a sword */ at: () => number | null;
	/** a flyer: where he is and how high, whatever his height */ air?: () => { x: number; h: number } | null;
	/** he has somebody in his claws, or runs home with what he took: he is shot at first */ urgent?: () => boolean;
	/** how he looks now, for the other rider's scene: way, what he does, the tool he carries */ look?: () => [way: 1 | -1, act: string, tool: string | 0, lift: number];
	/** blows he still bears */ left: () => number;
	hurt: (damage: number) => void;
	/** he has the cold in him, by an arrow or by the rime before a wall */ cold?: () => boolean;
	/** an arrow of ice has hit him: he walks slower for a while (Runes.ts) */ chill?: () => void;
};
/** What the wall of a side does to whoever stands before it: rime on the ground, and until when its light has blinded them. */
export type Ward = { gate: number; /** the way out of the camp there */ out: 1 | -1; ice: boolean; stunned: number };
export const WardsContext = createContext<Record<Flank, Ward> | null>(null);
/** What is left of the pace of a raider at `x` by the walls and by the arrow of ice he has in him: 0 and he stands blinded. */
export function wardPace(ward: Ward | undefined, kind: Attacker, x: number, now: number, coldUntil: number): number {
	"worklet";
	const cold = now < coldUntil ? chillPace(kind) : 1;
	if (!ward) return cold;
	const out = (x - ward.gate) * ward.out;
	if (now < ward.stunned && kind !== "flyer" && out > -3 && out < 10) return kind === "brute" || kind === "colossus" ? .35 : 0;
	return cold * (ward.ice ? rimePace(kind, out) : 1);
}
export type Foes = Map<string, Foe>;
export const FoesContext = createContext<Foes | null>(null);
/** Where all of them stand. */
export const placesOf = (foes: Foes) => [...foes.values()].map((foe) => foe.at());
/** Whom one swing of the sword finds: the nearest, and one more beside him. */
export const SWEEP_MOST = 2;
export function swordFinds(foes: Foes, rider: number): Foe[] {
	return [...foes.values()].flatMap((foe) => { const x = foe.at(); return x !== null && Math.abs(x - rider) <= STRIKE_REACH ? [{ foe, d: Math.abs(x - rider) }] : []; })
		.sort((a, b) => a.d - b.d).slice(0, SWEEP_MOST).map(({ foe }) => foe);
}

/** Whether a blow would land. Once shown the button stays a step longer, so that it does not flicker at the edge of the reach. */
export function foeInReach(places: Iterable<number | null>, rider: number, was: boolean): boolean {
	const reach = STRIKE_REACH + (was ? 1.5 : 0);
	for (const x of places) if (x !== null && Math.abs(x - rider) <= reach) return true;
	return false;
}

/** One blow that sweeps the road from `x` to `to`: the heavy bolt of the ballista goes through everybody in its way, a beat of the griffin's wings throws them back, the breath of the crocodile leaves the ground burning, a stone of the catapult comes down on whoever stands there (constants/MountPowers.ts). */
export type Sweep = { id: number; kind: "bolt" | "gust" | "fire" | "stone"; x: number; to: number; /** the bolt and the fire: ms from end to end; the stone: ms until it is down at `x` */ ms: number; /** a gust weaker than the griffin's: how far it reaches and throws */ reach?: number; cells?: number };
/** How wide a stone of the catapult lands, cells to either side. */
export const STONE_REACH = 3.2;
export const SweepContext = createContext<Sweep | null>(null);
/** The skill of the rider that is at work now (HeroSkill.ts). */
export const SpellContext = createContext<Spell | null>(null);
/** The blows of one bolt; it goes on through so many cells after the first man it meets. */
export const BOLT_DAMAGE = 2, BOLT_THROUGH = 15;
/** When a bolt gets to somebody at `x`, or null when he is not in its way. */
export const boltReaches = (sweep: Sweep, x: number) => (x - sweep.x) * (x - sweep.to) > 0 || sweep.to === sweep.x ? null : Math.abs(x - sweep.x) / Math.abs(sweep.to - sweep.x) * sweep.ms;
/** Where to shoot from `x`: through the nearest of them and on, on the side where they stand thickest; null when nobody is in reach. */
export function boltAt(x: number, foes: number[], reach: number): number | null {
	const near = foes.filter((at) => Math.abs(at - x) <= reach && Math.abs(at - x) > 4);
	if (!near.length) return null;
	const east = near.filter((at) => at > x), way = east.length * 2 >= near.length ? 1 : -1;
	const first = Math.min(...(way > 0 ? east : near.filter((at) => at < x)).map((at) => Math.abs(at - x)));
	return x + way * (first + BOLT_THROUGH);
}
