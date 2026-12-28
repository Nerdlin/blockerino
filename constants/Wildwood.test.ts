import { RIFT_EAST, RIFT_WEST, WORLD_W } from "./CampWorld";
import { plots } from "./Frontier";
import { FOREST_SHEET, PLANTS, type Plant } from "./ForestArt";
import { KEPT, UNDERGROWTH } from "./Undergrowth";
import { CAMP_TREES, BACKDROP, GROVES, GROWN, PLOT_TREES, WOOD, backdropOf, groundKin, kinOf, plantSize, seenFrom, thicket } from "./Wildwood";

const kind = (plant: Plant) => plant.replace(/-b$/, "");

it("never plants two trees of a kind near each other, in front or behind", () => {
	for (const row of [WOOD, BACKDROP]) {
		row.forEach((tree, i) => {
			for (const near of row.slice(Math.max(0, i - 3), i)) expect([i, tree.plant]).not.toEqual([i, near.plant]);
			if (row === WOOD && i) expect([i, kind(tree.plant)]).not.toEqual([i, kind(row[i - 1].plant)]);
		});
	}
	// the trees that wait on the plots stand among the others
	plots.forEach(({ x }, i) => {
		for (const tree of WOOD) if (Math.abs(tree.x - x) < 14) expect([i, tree.plant]).not.toEqual([i, PLOT_TREES[i]]);
	});
	expect(new Set(PLOT_TREES).size).toBe(PLOT_TREES.length);
	expect(new Set([...WOOD.map((t) => kind(t.plant)), ...PLOT_TREES.map(kind)]).size).toBeGreaterThanOrEqual(10);
});

it("grows in groves with glades between them", () => {
	for (const grove of GROVES) {
		expect(grove.length).toBeLessThanOrEqual(4);
		const xs = grove.map((t) => t.x).sort((a, b) => a - b);
		xs.slice(1).forEach((x, i) => expect(x - xs[i]).toBeLessThanOrEqual(8));
	}
	const centre = GROVES.map((g) => g.reduce((sum, t) => sum + t.x, 0) / g.length);
	expect([...centre].sort((a, b) => a - b)).toEqual(centre);
	const steps = [...WOOD].map((t) => t.x).sort((a, b) => a - b).map((x, i, all) => x - (all[i - 1] ?? x)).slice(1);
	expect(steps.filter((s) => s >= 7).length).toBeGreaterThanOrEqual(12);
	expect(steps.filter((s) => s < 7).length).toBeGreaterThan(steps.length / 2);
});

it("is deep at the portals and the vagrants, and open in the village", () => {
	for (const x of [RIFT_WEST + 10, 30, 90, 500, 576, 660, RIFT_EAST]) expect(thicket(x)).toBeGreaterThan(0.9);
	for (const x of [150, 207, 288, 351, 406, 440]) expect(thicket(x)).toBe(0);
	// trees to a cell of the middle layer
	const cells = Array.from({ length: 690 }, (_, x) => x), dark = (x: number) => thicket(seenFrom(x)) > 0.9;
	const density = (deep: boolean) => BACKDROP.filter((b) => dark(b.x) === deep).length / cells.filter((x) => dark(x) === deep).length;
	expect(density(true)).toBeGreaterThan(density(false) * 1.6);
});

it("leaves the places of business free of undergrowth", () => {
	const land = UNDERGROWTH.filter((g) => !g.shore);
	expect(land.length).toBeGreaterThan(80);
	expect(new Set(land.map((g) => g.plant)).size).toBeGreaterThanOrEqual(15);
	for (const g of land) for (const [x, room] of KEPT) expect(Math.abs(g.x - x)).toBeGreaterThan(room);
	for (const g of UNDERGROWTH) {
		expect(g.x).toBeLessThan(WORLD_W);
		expect(plantSize(g.plant).h).toBeLessThan(10);
	}
	expect(UNDERGROWTH.map((g) => g.x)).toEqual(UNDERGROWTH.map((g) => g.x).sort((a, b) => a - b));
});

it("keeps the first island as planted, and gives the others their own trees of no greater size", () => {
	for (const tree of WOOD) expect(kinOf(tree.plant, 1)).toBe(tree.plant);
	expect(kinOf("birch", 0)).toBe("birch");
	const woods = [1, 2, 3, 4, 5].map((island) => WOOD.map((t) => kinOf(t.plant, island)).join());
	expect(new Set(woods).size).toBe(5);
	for (const island of [2, 3, 4, 5]) for (const plant of Object.keys(PLANTS) as Plant[]) {
		const to = kinOf(plant, island);
		expect(to in PLANTS).toBe(true);
		expect(PLANTS[to][2]).toBeLessThanOrEqual(PLANTS[plant][2] + 2 * GROWN);
		expect(PLANTS[to][3]).toBeLessThanOrEqual(PLANTS[plant][3] + 2 * GROWN);
	}
	for (const [x, y, w, h] of Object.values(PLANTS)) {
		expect(x + w).toBeLessThanOrEqual(FOREST_SHEET[0]);
		expect(y + h).toBeLessThanOrEqual(FOREST_SHEET[1]);
	}
});

it("still keeps a kind from standing beside itself on every island", () => {
	for (const island of [2, 3, 4, 5]) {
		// (the last ones hide the camps of the vagrants, two to a camp and each on its own islands: Camps.test.ts)
		const front = WOOD.slice(0, -CAMP_TREES).map((t) => kinOf(t.plant, island));
		const clashes = front.filter((plant, i) => front.slice(Math.max(0, i - 3), i).includes(plant));
		// the iron thicket has few kinds to choose from
		expect([island, clashes.length <= (island === 4 ? 2 : 0)]).toEqual([island, true]);
		const back = backdropOf(island);
		expect(back.map((b) => b.x)).toEqual(BACKDROP.map((b) => b.x));
		const twice = back.filter((b, i) => back.slice(Math.max(0, i - 3), i).some((near) => near.plant === b.plant));
		expect(twice.length).toBeLessThan(back.length * 0.02);
	}
	expect(backdropOf(1)).toBe(BACKDROP);
	expect(backdropOf(3)).toBe(backdropOf(3));
});

it("has conifers on the pine ridge and broad leaves in the quarry hills", () => {
	const share = (island: number, kinds: RegExp) => backdropOf(island).filter((b) => kinds.test(b.plant)).length / BACKDROP.length;
	expect(share(3, /fir|pine/)).toBeGreaterThan(0.7);
	expect(share(2, /birch|maple|oak|blossom/)).toBeGreaterThan(0.8);
	expect(share(4, /snag|gnarled|twin|pine-old/)).toBeGreaterThan(0.3);
});

it("lets stones and dead wood take the place of some green on the far islands", () => {
	for (const island of [1, 2, 3, 4, 5]) UNDERGROWTH.forEach((g, i) => {
		const to = groundKin(g.plant, i, island);
		expect(plantSize(to).h).toBeLessThan(10);
		if (island === 1 || /reeds|sedge|boulder|log|stump/.test(g.plant)) expect(to).toBe(g.plant);
	});
	expect(UNDERGROWTH.filter((g, i) => groundKin(g.plant, i, 2) !== g.plant).length).toBeGreaterThan(10);
});
