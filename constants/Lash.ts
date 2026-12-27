// The one tentacle of the portal by the pier (CampFront.ts, DOCK_HP): it hangs before the opening while nobody is near, rises like a
// whip over whoever comes within its reach, and comes down flat along the ground. It is quick: whoever sees it rise has half a second. A squad
// stands its ground and pays with a coin of its armour each time, for as long as the thing lives; the rider is thrown back.

/** cells from its middle to the tip of the tentacle on the ground; ms it is held up, lies on the ground, and rests before the next one */
export const LASH = { reach: 10, wind: 460, lies: 260, rests: 1500, throws: 13, throwMs: 340 } as const;
export type LashPose = "rest" | "wind" | "down";
/** Between two blows of a squad there is exactly one of the tentacle: it falls with the blow. */
export const SQUAD_BEAT = 2000;

/** One round of it, `t` ms after somebody came within reach. */
export function lashPose(t: number): LashPose {
	"worklet";
	const at = t % (LASH.wind + LASH.lies + LASH.rests);
	return t < 0 ? "rest" : at < LASH.wind ? "wind" : at < LASH.wind + LASH.lies ? "down" : "rest";
}
/** The same against a squad whose blows land at `first`, `first + 2000`, ... (`blows` of them); `t` on the same clock. */
export function squadPose(t: number, first: number, blows: number): LashPose {
	for (let i = 0; i < blows; i++) {
		const at = t - first - i * SQUAD_BEAT;
		if (at >= -LASH.wind && at < 0) return "wind";
		if (at >= 0 && at < LASH.lies) return "down";
	}
	return "rest";
}
export const within = (x: number, dock: number) => {
	"worklet";
	return Math.abs(x - dock) < LASH.reach;
};
/** Where the rider lands: always on the side of the village, on dry ground. */
export const thrownTo = (x: number, dock: number) => Math.max(x, dock + 4) + LASH.throws;

/** Its pictures, as scripts/signature_art.py lays them side by side. */
export const DOCK_FRAMES = { rest: 0, breathe: 1, wind: 2, down: 3, hurt: 4, torn: 5, sinks: 6, remains: 7, swell: 8, heave: 9, whip: 10 } as const;
/** The breath of it: the flesh swells, the arm swings out and back, the mouth pulses. One step after another, BREATH_MS each. */
export const BREATHS = ["rest", "swell", "breathe", "heave", "breathe", "swell"] as const;
export const BREATH_MS = 130;
/** ms the arm is half way down */
export const WHIP_MS = 60;
/** ms it flares after a blow, and ms it takes to sink into its remains */
export const FLARE_MS = 160, SINK_MS = 480;
/** Below half of its strength it is torn. */
export const isTorn = (left: number, most: number) => left > 0 && left * 2 <= most;
