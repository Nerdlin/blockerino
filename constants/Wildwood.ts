import { PLANT_CELL, PLANTS, type Plant } from "./ForestArt";

// Where the forest of the island grows. Trees stand in groves of two to four that share their crowns, with glades between
// them: birch and maple at the edge of the village, firs, old pines and dead wood in the deep. No tree has its own kind
// among the three before it, and most kinds come in two builds (constants/ForestArt.ts), either of them facing either way.

/** art pixels to a cell */
export const GROWN = PLANT_CELL;
/** Size of a plant, cells. */
export const plantSize = (plant: Plant) => ({ w: PLANTS[plant][2] / GROWN, h: PLANTS[plant][3] / GROWN });

export type Tree = { plant: Plant; /** the middle of the trunk's foot */ x: number; flip?: boolean };
const grove = (...trees: [Plant, number, boolean?][]): Tree[] => trees.map(([plant, x, flip]) => ({ plant, x, flip }));

/** The front row, west to east. The plots a builder can clear keep a tree of their own (PLOT_TREES). */
export const GROVES: readonly (readonly Tree[])[] = [
	// from the shore to the western portal
	grove(["fir-lean", -49], ["oak-gnarled", -42.5], ["pine-old", -36]),
	grove(["maple", -26.5], ["fir-broad-b", -21], ["snag-b", -15.5], ["oak-broad", -9.5]),
	// the deep wood of the western portal
	grove(["fir-tall", -2.5], ["twin", 3], ["pine-high", 8.5, true], ["fir-broad", 12.5]),
	grove(["oak-broad", 21.5], ["fir-lean", 27], ["snag", 31.5]),
	grove(["pine-old", 57.5], ["fir-tall-b", 63, true], ["oak-gnarled", 69], ["fir-broad-b", 74]),
	grove(["birch-b", 94.5], ["twin", 100, true], ["fir-tall", 104.5]),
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
	grove(["maple-b", 463.5]),
	// the deep wood round the camp of the vagrants and the eastern portal
	grove(["oak-gnarled", 485.5, true], ["birch-twin", 491], ["fir-lean", 495.5]),
	grove(["pine-high", 515.5], ["fir-broad", 520], ["twin", 527.5], ["fir-tall", 532.5, true]),
	grove(["snag", 562], ["oak-broad", 567, true], ["fir-tall-b", 572.5]),
	grove(["pine-old", 595, true], ["fir-lean", 600.5, true], ["maple", 605]),
	grove(["fir-broad", 617.5, true], ["birch", 622.5], ["oak-gnarled-b", 628, true]),
	grove(["fir-tall", 657.5], ["twin", 663], ["pine-old-b", 669.5], ["fir-broad-b", 673.5, true]),
	grove(["snag-b", 682], ["oak-broad-b", 686.5]),
	grove(["fir-tall-b", 712]),
	// between the last portal of the road and the rock of the cave
	grove(["pine-old", 719], ["snag", 724.5], ["fir-lean", 730]),
];
/**
 * The wood between the western portal and the shore. It is younger than the rest, and its trees are counted after all the others: a save
 * knows a felled tree by its number.
 */
export const SHORE_GROVES: readonly (readonly Tree[])[] = [
	grove(["fir-tall-b", -109], ["oak-gnarled", -102.5], ["pine-high", -97]),
	grove(["maple-b", -88], ["fir-tall-b", -82.5], ["pine-old", -76.5], ["oak-broad-b", -70]),
	grove(["snag", -63], ["oak-broad", -57.5]),
];
/** The longer wood, past what an old save knows: counted last for the same reason. Birches and dead wood stand near the gloomy places. */
export const FAR_GROVES: readonly (readonly Tree[])[] = [
	grove(["fir-tall", -116]),
	grove(["fir-broad-b", 37, true], ["snag", 42.5], ["birch", 49]),
	grove(["oak-gnarled-b", 79.5], ["pine-high", 85, true], ["fir-tall", 89.5, true]),
	grove(["twin", 501], ["oak-broad", 508, true]),
	grove(["fir-tall-b", 537.5], ["oak-broad-b", 543, true], ["oak-gnarled", 549.5], ["oak-broad", 555.5]),
	grove(["fir-broad-b", 578], ["oak-broad-b", 584.5], ["twin", 589.5]),
	grove(["birch-b", 611]),
	grove(["fir-broad-b", 633.5], ["birch", 639], ["fir-tall", 645.5], ["snag", 651]),
	grove(["fir-broad-b", 692], ["birch", 698.5], ["fir-tall", 705]),
	grove(["oak-gnarled", 736, true], ["maple-b", 742], ["pine-high", 748]),
];
/** The trees that hide the other camps of the vagrants (Camps.ts), two to a camp: each stands only on the islands that have its camp. */
const CAMP_GROVES: readonly (readonly Tree[])[] = [
	grove(["fir-tall", 46.6], ["oak-gnarled", 57.7]),
	grove(["fir-lean", -56.4], ["oak-broad-b", -45.3]),
	grove(["fir-tall-b", 26.1], ["pine-old", 37.2]),
	grove(["oak-gnarled-b", -61.4], ["fir-broad", -50.3]),
	grove(["pine-high", 624.6], ["oak-broad", 631.6]),
];
export const CAMP_TREES = CAMP_GROVES.flat().length;
export const WOOD: readonly Tree[] = [...GROVES, ...SHORE_GROVES, ...FAR_GROVES, ...CAMP_GROVES].flat();
/** The tree on each plot of constants/Frontier.ts until it is cut down. */
export const PLOT_TREES: readonly Plant[] = ["willow", "oak-broad", "pine-old-b", "oak-gnarled", "leaning", "twin",
	"pine-high", "birch", "fir-broad", "maple", "fir-lean", "maple-slim", "birch-twin", "pine-old"];

// Each island has its own wood: the quarry hills broadleaf, the pine ridge conifers, the iron thicket gnarled and dead
// trees, the last crown dark firs and dead wood. A tree is changed for one of about its size or smaller, so it does not grow
// into a building, and the tables are chosen so that neighbours of the front row still differ.
type Kin = Partial<Record<Plant, Plant>>;
const KIN: Record<number, Kin> = {
	2: {
		"fir-tall": "maple", "twin": "oak-broad-b", "pine-high": "maple-b", "fir-broad": "blossom", "oak-broad": "oak-gnarled-b", "fir-lean": "birch", "snag": "pine-old-b",
		"pine-old": "oak-broad-b", "fir-tall-b": "birch-b", "oak-gnarled": "blossom", "fir-broad-b": "sapling-birch", "birch-b": "maple-b", "maple": "birch-twin",
		"birch-twin": "pine-old-b", "birch": "birch-b", "blossom": "sapling-oak", "maple-b": "maple-slim", "oak-broad-b": "oak-broad", "pine-old-b": "maple-slim",
		"snag-b": "blossom", "willow": "sapling-birch", "sapling-fir": "sapling-oak",
	},
	3: {
		"twin": "pine-old", "fir-broad": "fir-broad-b", "oak-broad": "pine-old-b", "snag": "birch-b", "fir-tall-b": "birch", "oak-gnarled": "fir-tall-b",
		"maple": "pine-high", "birch-twin": "birch-b", "maple-slim": "fir-tall-b", "leaning": "fir-broad", "blossom": "sapling-fir", "maple-b": "fir-broad-b",
		"oak-gnarled-b": "fir-broad", "oak-broad-b": "fir-lean", "pine-old-b": "birch", "willow": "fir-broad-b", "sapling-oak": "sapling-fir",
	},
	4: {
		"fir-tall": "snag-b", "fir-broad": "snag", "oak-broad": "oak-gnarled", "fir-lean": "snag-b", "snag": "pine-old-b", "pine-old": "twin",
		"oak-gnarled": "oak-gnarled-b", "fir-broad-b": "snag", "birch-b": "fir-lean", "maple": "pine-high", "birch-twin": "fir-lean", "maple-slim": "fir-tall-b",
		"birch": "pine-high", "blossom": "sapling-fir", "maple-b": "snag", "oak-gnarled-b": "oak-gnarled", "oak-broad-b": "pine-old", "pine-old-b": "fir-lean",
		"snag-b": "sapling-birch", "willow": "sapling-birch", "sapling-oak": "sapling-fir",
	},
	5: {
		"fir-broad": "pine-old-b", "oak-broad": "fir-tall-b", "fir-lean": "fir-broad-b", "snag": "snag-b", "pine-old": "twin", "fir-tall-b": "fir-lean",
		"oak-gnarled": "oak-gnarled-b", "birch-b": "snag-b", "maple": "pine-high", "birch-twin": "snag", "maple-slim": "fir-tall-b", "leaning": "fir-broad-b",
		"birch": "fir-lean", "blossom": "sapling-fir", "maple-b": "fir-tall-b", "oak-broad-b": "pine-old-b", "pine-old-b": "fir-lean", "willow": "snag-b",
		"sapling-oak": "sapling-fir",
	},
};
/**
 * The great weeping blossoms of the last island, each alone: in a glade of either thicket, where the western wood gives way to the
 * meadow, and past the east wall of the camp, on ground where nothing is ever built. Cells; `look`: which of the two drawings.
 */
export const BLOSSOMS: readonly { x: number; look: 1 | 2; flip?: boolean }[] = [{ x: 46, look: 2 }, { x: 254, look: 1 }, { x: 391, look: 2, flip: true }, { x: 615, look: 1, flip: true }];
/** Where the trunk is, in sixths of a cell from the middle of the picture, for the trees that lean: the axe, the mark and the fall go by the trunk. */
const TRUNK: Partial<Record<Plant, number>> = { leaning: -13, birch: -3, "birch-b": 2.5, "maple-slim": -3, "pine-old-b": 5, "oak-gnarled": 2, "oak-gnarled-b": -3, "snag-b": 4, "fir-lean": -4, "fir-tall-b": 1, "sapling-birch": -2 };
/** how far to move a tree so that its trunk stands on its place, cells */
export const trunkShift = (plant: Plant) => -(TRUNK[plant] ?? 0) / 6;
/** The tree that grows on island `island` (1..5) where `plant` grows on the first. */
export const kinOf = (plant: Plant, island: number): Plant => KIN[island]?.[plant] ?? plant;

/** Bushes and flowers of the first island, and what lies or grows there on the others. */
const GROUND: Record<number, { every: number; plants: readonly Plant[] }> = {
	2: { every: 2, plants: ["boulder", "stones", "boulder-tall", "boulder", "stump"] },
	3: { every: 2, plants: ["juniper", "fern", "juniper", "boulder", "fern-small"] },
	4: { every: 2, plants: ["stump", "boulder-tall", "log", "grass-low", "stones"] },
	5: { every: 2, plants: ["stump", "mushrooms-pale", "stones", "log", "boulder-tall"] },
};
/** The `i`th thing of the undergrowth on an island: some of the green gives way. Reeds and what is not green stay. */
export function groundKin(plant: Plant, i: number, island: number): Plant {
	const to = GROUND[island];
	if (!to || i % to.every || !/^(bush|fern|flowers|grass|juniper)/.test(plant)) return plant;
	return to.plants[(i / to.every) % to.plants.length];
}

/** The two thickets, cells: from the portal to the outer wall in the west, from the vagrants to the portal in the east. */
export const DEEP = { west: [-98, 104], east: [492, 748], fade: 14 } as const;
const ease = (v: number) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };
const within = (x: number, [from, to]: readonly [number, number]) => ease((x - from + DEEP.fade) / DEEP.fade) * (1 - ease((x - to) / DEEP.fade));
/** How deep in the wood this place is: 0 in the open, 1 under a closed roof of boughs. */
export function thicket(x: number, inset = 0) {
	return Math.max(within(x, [DEEP.west[0] + inset, DEEP.west[1]]), within(x, [DEEP.east[0], DEEP.east[1]]));
}

/** An opening in the wood behind the road, through which the far land is seen: its middle, half its width, how open it is (0..1). */
export type Glade = { x: number; half: number; open: number };
/** A piece of closed wood: from, to, how dark it is under it, over how many cells it closes. */
export type Stand = { from: number; to: number; dark: number; fade: number };
// the camp of the first day, the statue, the fields, the road past the east gate, and a gap or two in the deep wood
const VILLAGE_GLADE = 318;
const OPENINGS: readonly (readonly [x: number, half: number, open: number])[] = [
	[36, 6, 0.85], [203, 9, 1], [240, 8, 1], [VILLAGE_GLADE, 27, 1], [370, 10, 1], [402, 10, 1], [547.7, 7, 0.9], [614, 8, 0.9],
];
/** Half the glade the axe makes on each plot, and half the wood that stands there before: farm, tower, wall and again. */
const CUT = [13, 10, 11, 13, 10, 11, 10, 13, 11, 10, 10, 13, 11, 10];
/** The glades of an island, the same eight in every one but a little elsewhere, then the plots, open once cleared. */
export function gladesOf(island: number, cleared: number, plotsAt: readonly { x: number }[], felled: readonly number[] = []): Glade[] {
	const random = seeded(311 + island * 97);
	return [
		...OPENINGS.map(([x, half, open]) => island === 1 || x === VILLAGE_GLADE ? { x, half, open } : { x: x + (random() - 0.5) * 9, half: half * (0.8 + random() * 0.45), open }),
		...plotsAt.map(({ x }, i) => ({ x, half: CUT[i], open: cleared & (1 << i) ? 1 : 0 })),
		// a tree of the edge leaves a gap as wide as its own crown
		...felled.map((x) => ({ x, half: 6.5, open: 1 })),
	];
}
/** The closed wood: the two thickets, and a dark stand of its own round the tree of every plot nobody has cleared. */
export function standsOf(inset: number, cleared: number, plotsAt: readonly { x: number }[], felled: readonly number[] = []): Stand[] {
	// the closed wood draws back before the axe
	const west = Math.min(DEEP.west[1], ...felled.filter((x) => x < VILLAGE_GLADE).map((x) => x - 4)), east = Math.max(DEEP.east[0], ...felled.filter((x) => x > VILLAGE_GLADE).map((x) => x + 4));
	return [
		{ from: DEEP.west[0] + inset, to: west, dark: 1, fade: DEEP.fade }, { from: east, to: DEEP.east[1], dark: 1, fade: DEEP.fade },
		...plotsAt.map(({ x }, i) => ({ from: x - CUT[i] * 0.75, to: x + CUT[i] * 0.75, dark: cleared & (1 << i) ? 0 : 0.8, fade: 8 })),
	];
}

export const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export type Backdrop = { plant: Plant; x: number; flip: boolean; /** how much light it gets, 0..1 */ dim: number; /** cells above the road: it stands further off */ lift: number };
const OPEN: readonly Plant[] = ["birch", "sapling-oak", "maple-b", "blossom", "birch-b", "maple-slim", "sapling-birch", "fir-broad-b", "sapling-fir", "maple"];
const DARK: readonly Plant[] = ["fir-tall", "pine-high", "fir-tall-b", "maple", "twin", "fir-lean", "pine-old", "snag", "oak-broad-b", "birch", "fir-broad", "pine-old-b", "oak-broad", "maple-slim"];
/** The middle layer drifts slower than the road (0.74 of the camera): this is the cell whose surroundings a tree of it is seen in. */
export const seenFrom = (x: number) => (x - 320 * 0.26) / 0.74;
/** Trunks of many heights behind the road: a dense stand in the deep wood, a tree here and there behind the village. */
/** the wood at the shore: tall dark trees only */
const COAST: readonly Plant[] = ["fir-tall", "pine-high", "fir-lean", "twin", "pine-old", "fir-broad", "fir-tall-b", "oak-broad"];
const rowOf = (seed: number, from: number, to: number, only?: readonly Plant[], last: Plant[] = []): Backdrop[] => {
	const random = seeded(seed), out: Backdrop[] = [];
	for (let x = from; x < to;) {
		const deep = thicket(seenFrom(x));
		const kinds = only ?? (deep > 0.4 ? DARK : OPEN);
		for (let n = Math.round(deep > 0.4 ? 3 + random() * 2.4 : 1 + random() * 2); n > 0; n--) {
			const free = kinds.filter((k) => !last.includes(k));
			const plant = free[Math.floor(random() * free.length)];
			last.push(plant);
			if (last.length > 5) last.shift();
			out.push({ plant, x, flip: random() < 0.5, dim: deep > 0.4 ? 0.5 + random() * 0.28 : 0.5 + random() * 0.25, lift: 0.3 + random() * 0.9 });
			x += deep > 0.4 ? 2.3 + random() * 1.9 : 4 + random() * 4;
		}
		x += deep > 0.4 ? 0.6 + random() * 2 : 10 + random() * 14;
	}
	return out;
};
export const BACKDROP: readonly Backdrop[] = [...rowOf(977, -134, -67, COAST), ...rowOf(4240, -64, 764)];

const grown = new Map<number, readonly Backdrop[]>([[1, BACKDROP]]);
/** The middle layer of an island: the same places, its own kinds, and still no kind twice among neighbours. */
export function backdropOf(island: number): readonly Backdrop[] {
	if (!KIN[island]) return BACKDROP;
	let out = grown.get(island);
	if (!out) {
		const kinds = [...new Set(BACKDROP.map((b) => kinOf(b.plant, island)))], last: Plant[] = [];
		grown.set(island, (out = BACKDROP.map((b, i) => {
			let plant = kinOf(b.plant, island);
			if (last.includes(plant)) {
				const free = kinds.filter((k) => !last.includes(k) && PLANTS[k][2] <= PLANTS[plant][2] + 2 * GROWN);
				plant = free.length ? free[i % free.length] : b.plant;
			}
			last.push(plant);
			if (last.length > 3) last.shift();
			return { ...b, plant };
		})));
	}
	return out;
}
