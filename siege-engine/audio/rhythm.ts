// Where the hooves land and on what. Pure numbers, so the legs and the ears can be checked without a screen or a speaker.

import type { HoofGait, Surface } from "../fx";

/** Cells to one stride, where in the stride a hoof lands, and how hard. Walk and trot strides are the drawn ones. */
const GAITS: Record<HoofGait, { stride: number; falls: readonly (readonly [offset: number, gain: number])[] }> = {
	walk: { stride: 4.2, falls: [[0, 0.16], [0.25, 0.16], [0.5, 0.16], [0.75, 0.16]] },
	// a trot lands two hooves at once: one beat here, the synth makes it a double knock
	trot: { stride: 4.2, falls: [[0, 0.24], [0.5, 0.24]] },
	// four quick ones, then the horse is in the air
	gallop: { stride: 7, falls: [[0, 0.26], [0.14, 0.24], [0.28, 0.28], [0.44, 0.34]] },
};
/** More cells than this in one step is a teleport, not a ride (a gallop makes 0.3 a step). */
const JUMP = 3;

export type Beat = { /** where in the stride it fell, 0..1 */ offset: number; gain: number };

/** The footfalls crossed while the distance ridden went from `prevRidden` to `nextRidden`, in the order they fell. */
export function beats(prevRidden: number, nextRidden: number, gait: HoofGait): Beat[] {
	const moved = nextRidden - prevRidden;
	const g = GAITS[gait];
	if (!g || !(moved > 0) || moved > JUMP) return [];
	const found: (Beat & { at: number })[] = [];
	for (const [offset, gain] of g.falls) {
		// the little extra keeps a fall that float sums put a hair short, without counting any fall twice
		const from = Math.floor(prevRidden / g.stride - offset + 1e-9), to = Math.floor(nextRidden / g.stride - offset + 1e-9);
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
