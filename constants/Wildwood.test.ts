import { RIFT_EAST, RIFT_WEST, WORLD_W } from "./CampWorld";
import { plots } from "./Frontier";
import { FOREST_SHEET, PLANTS, type Plant } from "./ForestArt";
import { KEPT, UNDERGROWTH } from "./Undergrowth";
import { BACKDROP, GROVES, PLOT_TREES, WOOD, kinOf, plantSize, seenFrom, thicket } from "./Wildwood";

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
	for (const x of [RIFT_WEST + 10, 60, 90, 492, 540, 600, RIFT_EAST]) expect(thicket(x)).toBeGreaterThan(0.9);
	for (const x of [150, 207, 288, 351, 406, 440]) expect(thicket(x)).toBe(0);
	// trees to a cell of the middle layer
	const cells = Array.from({ length: 640 }, (_, x) => x), dark = (x: number) => thicket(seenFrom(x)) > 0.9;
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

it("has another build of a tree for another island, and every plant within its sheet", () => {
	expect(kinOf("birch", 0)).toBe("birch");
	expect(kinOf("birch", 1)).toBe("birch-b");
	expect(kinOf("birch-b", 1)).toBe("birch");
	expect(kinOf("twin", 1)).toBe("twin");
	for (const [x, y, w, h] of Object.values(PLANTS)) {
		expect(x + w).toBeLessThanOrEqual(FOREST_SHEET[0]);
		expect(y + h).toBeLessThanOrEqual(FOREST_SHEET[1]);
	}
});
