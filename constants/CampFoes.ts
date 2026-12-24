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
