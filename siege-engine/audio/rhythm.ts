// Where the hooves land and on what. Pure numbers, so the legs and the ears can be checked without a screen or a speaker.

import type { HoofGait, Surface } from "../fx";

/** Where in a turn of the legs a hoof lands, and how hard: the places are those of the sheets. */
const GAITS: Record<HoofGait, { falls: readonly (readonly [offset: number, gain: number])[] }> = {
	walk: { falls: [[0, 0.16], [0.25, 0.16], [0.5, 0.16], [0.75, 0.16]] },
	// a trot lands two hooves at once: one beat here, the synth makes it a double knock
	trot: { falls: [[0, 0.24], [0.5, 0.24]] },
	// the horse is in the air in the second picture of its five, and comes down on the third: four quick ones to the end of the strip
	gallop: { falls: [[0.42, 0.26], [0.56, 0.24], [0.7, 0.28], [0.86, 0.34]] },
};
/** More turns than this in one step is a jump, not a ride. */
const JUMP = 0.5;

export type Beat = { /** where in the stride it fell, 0..1 */ offset: number; gain: number };

/** The footfalls crossed while the legs turned from `prev` to `next` (sim.ts, HeroMotion.turns), in the order they fell. */
export function beats(prev: number, next: number, gait: HoofGait): Beat[] {
	const moved = next - prev;
	const g = GAITS[gait];
	if (!g || !(moved > 0) || moved > JUMP) return [];
	const found: (Beat & { at: number })[] = [];
	for (const [offset, gain] of g.falls) {
		// the little extra keeps a fall that float sums put a hair short, without counting any fall twice
		const from = Math.floor(prev - offset + 1e-9), to = Math.floor(next - offset + 1e-9);
		for (let n = from + 1; n <= to; n++) found.push({ offset, gain, at: n + offset });
	}
	return found.sort((a, b) => a.at - b.at).map(({ offset, gain }) => ({ offset, gain }));
}

/** What is under the hooves at cell `x`: the pier's planks, the paved village, or the open bank. */
export function surfaceAt(x: number, s: { village: readonly [number, number]; pier: number; season: string; cave: boolean }): Surface {
	if (s.cave) return "cave";
	// the ship and its jetty, up to where the turf begins
	if (x >= s.pier - 17 && x < s.pier + 16) return "wood";
	if (x >= s.village[0] - 2 && x <= s.village[1] + 2) return "stone";
	return s.season === "winter" ? "snow" : "grass";
}
