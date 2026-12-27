import { SHIELDS, teamFor, type Front, type Squad } from "./CampFront";
import { KEEP_X, type Flank } from "./CampWorld";

// A squad changes flanks. On either side of the door of the hall, between it and the stalls of the shields, the king sends a free squad of
// the other side over to this one. Which side needs it he hears from the dog at dusk, or from the scout (Guests.ts).

export const SHIFT_COINS = 2;
/** Where he stops for it, and how near. */
export const SHIFT_X: Readonly<Record<Flank, number>> = { west: KEEP_X - 6, east: KEEP_X + 6 }, SHIFT_REACH = 2.8;
/** No more squads than this serve the king, wherever they stand. */
export const SQUADS_MOST = 2 * SHIELDS;
/** The strongest squad on the other side that is at home and has work for its hands: it goes to `to`. */
export function shiftIndex(front: Pick<Front, "squads" | "assault" | "forging" | "horn">, to: Flank): number {
	// the horn has called everybody to one wall already
	if (front.forging || front.horn) return -1;
	const strength = (s: Squad) => (s.knight ? 10 : 0) + s.archers + s.armour;
	let best = -1;
	front.squads?.forEach((s, i, all) => { if (s.side !== to && s !== front.assault?.squad && (best < 0 || strength(s) > strength(all[best]))) best = i; });
	return best;
}
export function shiftSquad(front: Front, to: Flank): Front {
	const at = shiftIndex(front, to);
	return at < 0 ? front : { ...front, squads: front.squads!.map((s, i) => (i === at ? { ...s, side: to } : s)) };
}
/** Which side he is on before the hall. */
export function shiftAt(x: number): Flank | null {
	"worklet";
	return Math.abs(x - KEEP_X + 6) < SHIFT_REACH ? "west" : Math.abs(x - KEEP_X - 6) < SHIFT_REACH ? "east" : null;
}
/** Shields that can still be taken from the stall of a side. */
export const shieldsLeft = (front: Front, side: Flank) => Math.max(0, Math.min(SHIELDS - teamFor(front, side).length, SQUADS_MOST - (front.squads?.length ?? 0)));
