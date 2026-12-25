import { createContext } from "react";
import { STRIKE_REACH } from "./HeroHit";

/** Every raider the sword could reach now tells where he stands (null: not on the field). The strike button asks them. */
export type Foes = Map<string, () => number | null>;
export const FoesContext = createContext<Foes | null>(null);

/** Whether a blow would land. Once shown the button stays a step longer, so that it does not flicker at the edge of the reach. */
export function foeInReach(places: Iterable<number | null>, rider: number, was: boolean): boolean {
	const reach = STRIKE_REACH + (was ? 1.5 : 0);
	for (const x of places) if (x !== null && Math.abs(x - rider) <= reach) return true;
	return false;
}

/** One blow that sweeps the road from `x` to `to`: the heavy bolt of the ballista goes through everybody in its way, a beat of the griffin's wings throws them back, the breath of the crocodile leaves the ground burning, a stone of the catapult comes down on whoever stands there (constants/MountPowers.ts). */
export type Sweep = { id: number; kind: "bolt" | "gust" | "fire" | "stone"; x: number; to: number; /** the bolt and the fire: ms from end to end; the stone: ms until it is down at `x` */ ms: number };
/** How wide a stone of the catapult lands, cells to either side. */
export const STONE_REACH = 3.2;
export const SweepContext = createContext<Sweep | null>(null);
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
