import { campNow } from "./CampTime";
import { GUST_REST_MS, GUST_STAMINA, mountStats, type RideState } from "./CampWorld";
import type { Sweep } from "./CampFoes";
import type { Attacker } from "./CampFront";
import { emitFx } from "@/siege-engine/fx";

// What a mount can do besides carrying the rider. Three of them wait for the button (the wings of the griffin, the shield of
// the fire horse, the breath of the crocodile), two work by themselves: the wolf pounces at a gallop, the bone horse chills
// whoever comes near. The stag and the unicorn have theirs in camp/people.tsx.

export type Power = "gust" | "aegis" | "breath";
export const POWERS: Partial<Record<string, { kind: Power; /** ms before it can be used again */ rest: number; /** what it takes out of him */ stamina: number }>> = {
	griffin: { kind: "gust", rest: GUST_REST_MS, stamina: GUST_STAMINA },
	fire: { kind: "aegis", rest: 15000, stamina: .3 },
	crocodile: { kind: "breath", rest: 8000, stamina: .25 },
};
/** Is he rested enough for it? */
export const powerReady = (mount: string, used: number, ride: Pick<RideState, "stamina" | "tired">, now: number) => {
	const power = POWERS[mount];
	return !!power && now >= used + power.rest && ride.stamina >= power.stamina && !ride.tired;
};

// ---- the golden shield of the fire horse ----------------------------------------------------------------------------

/** How long it holds, and how near an ally has to be when it is raised. */
export const AEGIS_MS = 6000, AEGIS_REACH = 18;
export type Aegis = { id: number; x: number; until: number; /** the squad on the march was near: the shield goes with it */ squad: boolean };
/** Nothing can hurt a man who stands at `x` under it. */
export const covered = (aegis: Aegis | null | undefined, x: number, now: number) => !!aegis && now < aegis.until && Math.abs(x - aegis.x) <= AEGIS_REACH;

// ---- the breath of the crocodile ------------------------------------------------------------------------------------

/** How far the strip of fire runs, how long it takes to get there, how long the ground burns after that, and how often it bites. */
export const BREATH_REACH = 21, BREATH_MS = 520, BREATH_BURNS = 4200, BREATH_BITE_MS = 750;
/** Does the strip burn at `x`, so many ms after it was breathed out? */
export function burnsAt(sweep: Pick<Sweep, "x" | "to" | "ms">, x: number, since: number) {
	const along = (x - sweep.x) / (sweep.to - sweep.x);
	return since >= 0 && since < sweep.ms + BREATH_BURNS && along >= 0 && along <= Math.min(1, since / sweep.ms);
}

// ---- the pounce of the wolf -----------------------------------------------------------------------------------------

export const POUNCE_REACH = 4.2, POUNCE_REST_MS = 900, POUNCE_DAMAGE = 3;
/** hares he may bring down in a day; the deer is one a day as it is */
export const HARES_A_DAY = 2;
/** The big ones and those in the air he leaves alone, and the dark does not slow them. */
export const small = (kind: Attacker) => kind !== "brute" && kind !== "flyer";
let pounced = 0;
/** He leaps at somebody at `x`; false while he has not landed from the last leap. */
export function pounce(x: number, dir: 1 | -1, now = campNow()) {
	if (now - pounced < POUNCE_REST_MS && now >= pounced) return false;
	pounced = now;
	emitFx({ t: "pounce", x, dir });
	return true;
}

// ---- the dark of the bone horse -------------------------------------------------------------------------------------

/** How near he has to be, what is left of their speed, and how many cells a marcher may fall behind his own time. */
export const GLOOM_REACH = 9, GLOOM_PACE = .5, GLOOM_LAG = 7;
/** How he is ridden now: the night gives the bone horse his breath back three times as fast. */
export function rideStats(mount: string, night: boolean) {
	const stats = mountStats(mount);
	return mount === "bone" && night ? { ...stats, rest: stats.rest / 3 } : stats;
}
