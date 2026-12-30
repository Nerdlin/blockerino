// How far a body goes in one turn of its walk. The numbers are read off the sheets: a foot that stands on the ground moves back in
// the picture by so many pixels a frame, and the ground has to go by just as fast, or the feet slide.

export type Stride = { /** cells to one turn of the walk sheet */ walk: number; /** and of the gallop sheet */ run: number };
// Source pixels of contact vary by costume. Keep cadence limits and world speed shared.
export const RUN_LENGTH = { poor: 6.4, villager: 6.4, farmer: 5.34, builder: 6.4, archer: 6.4 } as const;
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
/** Every legend gallops at the cadence of the Monarch: a sheet of a gallop is one leap, whatever the number of its pictures. */
const GALLOP = 6.6;
/** Their walks are read off the foot that is down: so many cells pass under it in one turn (scripts/legend_gaits.py). */
const LEGENDS: Record<string, Stride> = {
	silver: { walk: 3.05, run: GALLOP },
	frost: { walk: 4, run: GALLOP },
	fire: { walk: 4.4, run: GALLOP },
	sun: { walk: 4.6, run: GALLOP },
	void: { walk: 4.2, run: GALLOP },
	toxic: { walk: 4.2, run: GALLOP },
};
/** Of the sheet a rider is built on, in any of its poses: hero_mount_chestnut, hero_legend_silver, hero_mount_griffin_flap. */
export function strideOf(base: string): Stride {
	const name = base.replace(/^hero_(graze_)?(mount_|legend_)?/, "").replace(/_(run|idle|flap)$/, "");
	return (base.includes("legend_") ? LEGENDS[name] : MOUNTS[name]) ?? LEGENDS.silver;
}

/** Cells of one turn of the walk of a man, of a raider, of a deer. */
export const FOOT_STRIDE = 1.6, GREED_STRIDE = 1.19, DEER_STRIDE = 3.6;
/** Legs that turn over faster than this many times a second are a blur: beyond it the step grows longer instead. */
export const TURNS = { walk: 2.9, run: 3.2, foot: 1.5, greed: 3.4 } as const;
/** Cells to one turn of the legs at `speed` cells a second. */
export function strideAt(drawn: number, speed: number, turns: number): number {
	"worklet";
	return Math.max(drawn, Math.abs(speed) / turns);
}

/** Up to this pace, cells a second, a man walks; from it on he runs, on a sheet of its own (scripts/grid_folk.py). */
export const RUNS_AT = 4.5;
/** Everybody on foot runs at this pace, cells a second, whatever the hurry: well behind a horse at a gallop. */
export const FOLK_RUN = 8;
/** Cells of one turn of the run, as its feet cover them: at that pace whoever stands on the ground does not slide on it. */
export const RUN_STRIDE = 5.6;
/** The slowest and the fastest the legs of a run turn over in a second. Of eight pictures: ten to twelve a second. */
export const RUN_TURNS = [1.25, 1.5] as const;
/** Distance is authoritative. Blend cadence over 120 ms without changing arrival times. */
export type Leg = { start: number; phase: number; speed: number; previous: number; stride: number };
export function legPhase(leg: Leg, x: number) {
	"worklet";
	if (!leg.speed) return leg.phase;
	const distance = Math.abs(x - leg.start);
	const blend = Math.min(0.12, distance / leg.speed);
	const cadence = leg.speed / leg.stride;
	// Integral of a linear cadence ramp. The offset stays constant after the blend.
	const offset = (leg.previous - cadence) * blend * (1 - blend / 0.24);
	return (leg.phase + distance / leg.stride + offset) % 1;
}

export function runs(speed: number): boolean {
	"worklet";
	return Math.abs(speed) >= RUNS_AT;
}
/** Cells to one turn of the legs of a man on foot. `able`: there is a sheet of his run; without one he can only lengthen his step. */
export function footStride(speed: number, able = true, length: number = RUN_STRIDE): number {
	"worklet";
	const v = Math.abs(speed);
	if (!able || !runs(v)) return strideAt(FOOT_STRIDE, v, TURNS.foot);
	return v / Math.max(RUN_TURNS[0], Math.min(RUN_TURNS[1], v / length));
}
