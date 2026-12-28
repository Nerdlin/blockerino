import { DEN } from "./Axe";

// The hare of the meadows. He never slides: every step is one hop, crouch, arc, landing, and then he sits. scripts/hare-art.py paints him.

/** the frames of assets/camp/hare.png */
export const HARE = { sits: 0, earsBack: 1, nibbles: 2, crouches: 3, pushes: 4, flies: 5, falls: 6, lands: 7, frames: 8, w: 20, h: 16 } as const;
export type Hop = { from: number; to: number; /** the top of the arc, cells */ high: number };
/** One hop from the crouch to the landing, ms, and how far one carries him, cells. A frightened one is long, low and quick. */
export const HOP_MS = 480, FLIGHT_MS = 280, HOP_CELLS = 1.8, FLIGHT_CELLS = 2.7, HOP_HIGH = 1, FLIGHT_HIGH = .8;
/** He sits this long between two hops, ms. */
export const SIT_MS = [800, 2200] as const;
/** A rider at a gallop nearer than this sends him home, and he stays in the tuft for so long after it. */
export const SCARE = 9, HIDE_MS = [3500, 6500] as const;
/** share of a hop that he crouches, and that he gives in his knees after it: his feet do not move then */
const CROUCH = .16, LAND = .84;

/** Where he is at `t` (0..1) of a hop, how high, and in which pose. */
export function hopAt({ from, to, high }: Hop, t: number): { x: number; up: number; frame: number } {
	"worklet";
	const air = Math.max(0, Math.min(1, (t - CROUCH) / (LAND - CROUCH)));
	return {
		x: from + (to - from) * air, up: 4 * high * air * (1 - air),
		frame: t >= 1 ? 0 : t < CROUCH ? 3 : t >= LAND ? 7 : air < .3 ? 4 : air < .68 ? 5 : 6,
	};
}
/** The way from `x` to `goal` in hops of about `step`, the last of them ending right there. */
export function hopsTo(x: number, goal: number, step: number): number[] {
	const n = Math.max(1, Math.ceil(Math.abs(goal - x) / step - .15));
	return Math.abs(goal - x) < .05 ? [] : Array.from({ length: n }, (_, i) => x + (goal - x) * (i + 1) / n);
}
/** An outing from the tuft at `den` into the clearing on the side `way`: one to three hops, and the places he lands on. */
export const outing = (den: number, way: 1 | -1, chance: number) => Array.from({ length: 1 + Math.min(2, Math.floor(chance * 3)) }, (_, i) => den + way * HOP_CELLS * (i + 1.2));
export const between = ([least, most]: readonly [number, number], chance: number) => least + (most - least) * chance;
/** The hunted one comes out of the tuft in three hops, and sits before the archer. */
export const HUNT_FROM = DEN, HUNT_HOPS = 3, HUNT_REST_MS = 850, /** whoever lived here is home by then */ HUNT_WAIT_MS = 460, HUNT_IN_MS = HUNT_WAIT_MS + HUNT_HOPS * HOP_MS + (HUNT_HOPS - 1) * HUNT_REST_MS;
