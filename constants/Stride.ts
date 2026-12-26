// How far a body goes in one turn of its walk. The numbers are read off the sheets: a foot that stands on the ground moves back in
// the picture by so many pixels a frame, and the ground has to go by just as fast, or the feet slide.

export type Stride = { /** cells to one turn of the walk sheet */ walk: number; /** and of the gallop sheet */ run: number };
const MOUNTS: Record<string, Stride> = {
	chestnut: { walk: 2.2, run: 3.4 },
	bone: { walk: 2.3, run: 4.2 },
	unicorn: { walk: 2.2, run: 4 },
	fire: { walk: 2.4, run: 3.7 },
	wolf: { walk: 2.4, run: 3.3 },
	crocodile: { walk: 1.7, run: 3 },
	stag: { walk: 2.9, run: 3.2 },
	griffin: { walk: 2.1, run: 4 },
};
/** The legends of the hero have a horse of their own, with longer legs and ten frames of gallop. */
const LEGEND: Stride = { walk: 3.4, run: 6.6 };
/** Of the sheet a rider is built on: hero_mount_chestnut, hero_legend_silver. */
export const strideOf = (base: string): Stride => MOUNTS[base.replace("hero_mount_", "")] ?? LEGEND;

/** Cells of one turn of the walk of a man, of a raider, of a deer. */
export const FOOT_STRIDE = 1.42, GREED_STRIDE = 1.19, DEER_STRIDE = 3.6;
/** Legs that turn over faster than this many times a second are a blur: beyond it the step grows longer instead. */
export const TURNS = { walk: 2.9, run: 3.2, foot: 3, greed: 3.4 } as const;
/** Cells to one turn of the legs at `speed` cells a second. */
export function strideAt(drawn: number, speed: number, turns: number): number {
	"worklet";
	return Math.max(drawn, Math.abs(speed) / turns);
}
