import { SITE, SHORE_SLOPE, SHORE_X } from "./CampLayout";
import { RIFT_EAST, RIFT_WEST, WORLD_W } from "./CampWorld";
import { plots } from "./Frontier";
import type { Plant } from "./ForestArt";
import { WOOD, plantSize, seeded, thicket } from "./Wildwood";

// What grows between the trees and along the water. It stands behind the road (or below it, at the waterline), so it never
// hides a rider, a coin or a raider, and it leaves every place of business free.

export type Growth = { plant: Plant; x: number; flip: boolean; /** on the road's far side, or at the edge of the water */ shore: boolean; seed: number };

/** Places kept free, the middle and half the width, cells. */
export const KEPT: readonly (readonly [number, number])[] = [
	[RIFT_WEST, 8], [RIFT_EAST, 8], [SITE.beacon, 5], [SITE.forestChest, 3], [SITE.wildMount, 5], [SITE.shrine, 6.5], [SITE.stable, 6],
	[SITE.mill, 14], [SITE.range, 9], [SITE.caravan, 7], [SITE.hermit, 8.5], [SITE.hearth, 4], [SITE.tent, 5.5], [SITE.gemChest, 3],
	// the stands of the tools and the coins laid at them
	[388.7, 4], [396.7, 4],
	...plots.map(({ x, type }) => [x, type === "farm" ? 6 : 4.5] as const),
];
const free = (x: number, half: number) => KEPT.every(([at, room]) => Math.abs(x - at) > room + half);

const GLADE: readonly Plant[] = ["grass-tall", "flowers-blue", "bush-bloom", "grass-low", "flowers-red", "bush-berry", "grass-tall", "stones", "fern-small", "sapling-birch", "flowers-blue", "stump", "bush-box", "log-birch", "flowers-red", "grass-tall", "flowers-blue", "flowers-red"];
const SHADE: readonly Plant[] = ["fern", "boulder", "fern-small", "mushrooms", "juniper", "log", "fern", "bush-box", "stump", "mushrooms-pale", "boulder-tall", "sapling-fir", "stones", "grass-low"];

export const UNDERGROWTH: readonly Growth[] = (() => {
	const random = seeded(9173), out: Growth[] = [], last: Plant[] = [];
	const land = SHORE_X + SHORE_SLOPE + 2;
	const pick = (from: readonly Plant[]) => {
		const kinds = from.filter((k) => !last.includes(k));
		const plant = kinds[Math.floor(random() * kinds.length)];
		last.push(plant);
		if (last.length > 4) last.shift();
		return plant;
	};
	const put = (plant: Plant, x: number, shore = false) => {
		const half = plantSize(plant).w / 2;
		if (x - half < land || x + half > WORLD_W - 2 || (!shore && !free(x, half * 0.6))) return;
		out.push({ plant, x, flip: random() < 0.5, shore, seed: out.length });
	};
	// clumps of two or three things with bare ground between them, thicker in the wood
	for (let x = land; x < WORLD_W;) {
		const deep = thicket(x) > 0.5;
		for (let n = 1 + Math.floor(random() * 3); n > 0; n--) {
			const plant = pick(deep ? SHADE : GLADE);
			put(plant, x);
			x += plantSize(plant).w * (0.55 + random() * 0.4);
		}
		x += deep ? 1 + random() * 4.5 : 2 + random() * 8;
	}
	// something small at the roots of most trees
	for (const tree of WOOD) if (random() < 0.7) put(pick(["mushrooms", "fern-small", "mushrooms-pale", "grass-low", "fern"]), tree.x + (random() < 0.5 ? -1 : 1) * (1.6 + random() * 1.6));
	// the edge of the water: beds of reeds, sedge and wet stones, long stretches of plain bank between them
	for (let x = land; x < WORLD_W; x += 9 + random() * 20) for (let n = 1 + Math.floor(random() * 3.4); n > 0; n--) {
		put((["reeds", "sedge", "reeds", "stones", "sedge", "fern-small"] as const)[Math.floor(random() * 6)], x, true);
		x += 1.6 + random() * 2;
	}
	return out.sort((a, b) => a.x - b.x);
})();
