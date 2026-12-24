import { PLANTS, type Plant } from "./ForestArt";

// Where the forest of the island grows. Trees stand in groves of two to four that share their crowns, with glades between
// them: birch and maple at the edge of the village, firs, old pines and dead wood in the deep. No tree has its own kind
// among the three before it, and most kinds come in two builds (constants/ForestArt.ts), either of them facing either way.

/** art pixels to a cell */
export const GROWN = 6;
/** Size of a plant, cells. */
export const plantSize = (plant: Plant) => ({ w: PLANTS[plant][2] / GROWN, h: PLANTS[plant][3] / GROWN });

export type Tree = { plant: Plant; /** the middle of the trunk's foot */ x: number; flip?: boolean };
const grove = (...trees: [Plant, number, boolean?][]): Tree[] => trees.map(([plant, x, flip]) => ({ plant, x, flip }));

/** The front row, west to east. The six plots a builder can clear keep a tree of their own (PLOT_TREES). */
export const GROVES: readonly (readonly Tree[])[] = [
	// the deep wood of the western portal
	grove(["fir-tall", 31.5], ["twin", 37], ["pine-high", 42.5, true], ["fir-broad", 46.5]),
	grove(["oak-broad", 55.5], ["fir-lean", 61], ["snag", 65.5]),
	grove(["pine-old", 76], ["fir-tall-b", 81.5, true], ["oak-gnarled", 87.5], ["fir-broad-b", 92.5]),
	grove(["birch-b", 102], ["twin", 107.5, true], ["fir-tall", 112]),
	// the edge of the wood, up to the farm
	grove(["maple", 127.5], ["birch-twin", 132.5], ["maple-slim", 137, true]),
	grove(["leaning", 158.5], ["birch", 164]),
	grove(["blossom", 184], ["maple-b", 188.5, true]),
	grove(["birch-b", 208.5, true]),
	grove(["fir-lean", 215.5, true], ["oak-gnarled-b", 222.5]),
	grove(["maple-slim", 241.5]),
	// past the east gate
	grove(["birch-b", 401.5], ["maple", 406]),
	grove(["oak-broad-b", 426, true], ["fir-tall-b", 424.4]),
	grove(["maple-b", 452]),
	// the deep wood round the camp of the vagrants and the eastern portal
	grove(["oak-gnarled", 471.5, true], ["birch-twin", 477], ["fir-lean", 481.5]),
	grove(["pine-high", 490.5], ["fir-broad", 495], ["twin", 502.5], ["fir-tall", 507.5, true]),
	grove(["snag", 517], ["oak-broad", 522, true], ["fir-tall-b", 527.5]),
	grove(["pine-old", 538.5, true], ["fir-lean", 544, true], ["maple", 548.5]),
	grove(["fir-broad", 558.5, true], ["birch", 563.5], ["oak-gnarled-b", 569, true]),
	grove(["fir-tall", 579.5], ["twin", 585], ["pine-old-b", 591.5], ["fir-broad-b", 595.5, true]),
	grove(["snag-b", 604], ["oak-broad-b", 608.5]),
	grove(["fir-tall-b", 634]),
];
export const WOOD: readonly Tree[] = GROVES.flat();
/** The tree on each plot of constants/Frontier.ts until it is cut down. */
export const PLOT_TREES: readonly Plant[] = ["willow", "oak-broad", "pine-old-b", "oak-gnarled", "leaning", "twin"];

/** The same tree on another island: its other build, looking the other way. */
export function kinOf(plant: Plant, island: number): Plant {
	if (!(island % 2)) return plant;
	const kin = (plant.endsWith("-b") ? plant.slice(0, -2) : plant + "-b") as Plant;
	return kin in PLANTS ? kin : plant;
}

/** The two thickets, cells: from the portal to the outer wall in the west, from the vagrants to the portal in the east. */
export const DEEP = { west: [10, 104], east: [478, 630], fade: 14 } as const;
const ease = (v: number) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };
const within = (x: number, [from, to]: readonly [number, number]) => ease((x - from + DEEP.fade) / DEEP.fade) * (1 - ease((x - to) / DEEP.fade));
/** How deep in the wood this place is: 0 in the open, 1 under a closed roof of boughs. */
export function thicket(x: number, inset = 0) {
	return Math.max(within(x, [DEEP.west[0] + inset, DEEP.west[1]]), within(x, [DEEP.east[0], DEEP.east[1]]));
}

export const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export type Backdrop = { plant: Plant; x: number; flip: boolean; /** how much light it gets, 0..1 */ dim: number; /** cells above the road: it stands further off */ lift: number };
const OPEN: readonly Plant[] = ["birch", "sapling-oak", "maple-b", "blossom", "birch-b", "maple-slim", "sapling-birch", "fir-broad-b", "sapling-fir", "maple"];
const DARK: readonly Plant[] = ["fir-tall", "pine-high", "fir-tall-b", "maple", "twin", "fir-lean", "pine-old", "snag", "oak-broad-b", "birch", "fir-broad", "pine-old-b", "oak-broad", "maple-slim"];
/** The middle layer drifts slower than the road (0.74 of the camera): this is the cell whose surroundings a tree of it is seen in. */
export const seenFrom = (x: number) => (x - 320 * 0.26) / 0.74;
/** Trunks of many heights behind the road: a dense stand in the deep wood, a tree here and there behind the village. */
export const BACKDROP: readonly Backdrop[] = (() => {
	const random = seeded(4211), last: Plant[] = [], out: Backdrop[] = [];
	for (let x = -6; x < 646;) {
		const deep = thicket(seenFrom(x));
		const kinds = deep > 0.4 ? DARK : OPEN;
		for (let n = Math.round(deep > 0.4 ? 3 + random() * 2.4 : 1 + random() * 2); n > 0; n--) {
			const free = kinds.filter((k) => !last.includes(k));
			const plant = free[Math.floor(random() * free.length)];
			last.push(plant);
			if (last.length > 5) last.shift();
			out.push({ plant, x, flip: random() < 0.5, dim: deep > 0.4 ? 0.3 + random() * 0.25 : 0.5 + random() * 0.25, lift: 0.3 + random() * 0.9 });
			x += deep > 0.4 ? 2.8 + random() * 2.4 : 4 + random() * 4;
		}
		x += deep > 0.4 ? 1 + random() * 4 : 10 + random() * 14;
	}
	return out;
})();
