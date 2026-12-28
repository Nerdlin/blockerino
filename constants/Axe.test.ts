import { bareGround, clearOfThings, DEN, enclosedTrees, goneGrowth, openPlots, roadOf, standing, warrensOf, yardGlades } from "./Axe";
import { freshFront, type Front } from "./CampFront";
import { fallWall, frontier, plots, treeOf } from "./Frontier";
import { UNDERGROWTH } from "./Undergrowth";
import { WOOD } from "./Wildwood";

const on = (land?: Front["land"]): Front => ({ ...freshFront, ...(land ? { land } : {}) });
const inner = frontier(3), BUSH = /^(bush|fern|juniper|sapling|mushrooms|log|grass-tall)/;
const left = (front: Front) => { const gone = new Set(goneGrowth(front, frontier(3, front.land?.built))); return UNDERGROWTH.filter((g, i) => !g.shore && !gone.has(i)); };

describe("the ground between the walls", () => {
	const ringed = on({ cleared: 63, built: 63 }), line = frontier(3, 63), road = roadOf(line, ringed.land);
	it("reaches from outer wall to outer wall, and stays cleared when one of them falls", () => {
		expect(road).toEqual(line);
		const fallen = fallWall(ringed, "west");
		expect(frontier(3, fallen.land!.built).west).toBe(inner.west);
		expect(roadOf(frontier(3, fallen.land!.built), fallen.land)).toEqual(line);
		expect(roadOf(inner)).toEqual(inner);
	});
	it("has no tree of the front row, and they go down with the wall that closes them in", () => {
		for (const { x } of standing(ringed, line)) expect(x < line.west || x > line.east).toBe(true);
		const half = on({ cleared: 4, built: 4 }), taken = enclosedTrees(half, inner, roadOf(frontier(3, 4), half.land));
		expect(taken.length).toBeGreaterThan(4);
		for (const { x } of taken) expect(x > line.west - 5 && x < inner.west).toBe(true);
	});
	it("lies open to the far land, plots and all", () => {
		expect(yardGlades(inner)).toEqual([]);
		for (let x = line.west + 12; x < inner.west - 12; x++) expect(yardGlades(line).some((at) => Math.abs(at - x) <= 6)).toBe(true);
		expect(openPlots(4, frontier(3, 4))).toBe(7 | (1 << 6));
		expect(openPlots(0, inner)).toBe(0);
	});
	it("has no bush, no berries and no hares", () => {
		expect(left(on()).some((g) => g.x > line.west && g.x < inner.west && BUSH.test(g.plant))).toBe(true);
		expect(left(ringed).filter((g) => g.x > line.west && g.x < line.east && BUSH.test(g.plant))).toEqual([]);
		for (const built of [0, 4, 36, 63]) {
			const front = on({ cleared: built, built }), at = frontier(3, built), homes = warrensOf(front, at, false);
			if (!built) expect(homes.length).toBeGreaterThan(0);
			for (const x of homes) expect(x + DEN < at.west || x > at.east).toBe(true);
		}
	});
});

describe("a bush and its trees", () => {
	const [i, g] = [...UNDERGROWTH.entries()].find(([, it]) => !it.shore && BUSH.test(it.plant) && it.x > 130 && it.x < 145)!;
	const round = standing(on(), inner).filter((t) => Math.abs(t.x - g.x) < 9).map((t) => t.tree);
	it("stands while one of them does, and is gone with the last", () => {
		// the tower's plot has a tree of its own there
		const plot = plots.reduce((bits, _, p) => (Math.abs(treeOf(p) - g.x) < 9 ? bits | (1 << p) : bits), 0);
		expect(round.length).toBeGreaterThan(0);
		expect(goneGrowth(on(), inner)).not.toContain(i);
		if (plot) expect(goneGrowth(on({ cleared: 0, built: 0, felled: round }), inner)).not.toContain(i);
		expect(goneGrowth(on({ cleared: plot, built: 0, felled: round }), inner)).toContain(i);
	});
	it("leaves nothing green on the spot of a cleared plot", () => {
		for (const [p, { x }] of plots.entries()) expect(bareGround(on({ cleared: 1 << p, built: 0 }), inner)(x)).toBe(true);
	});
	it("grows a bush on a cleared eastern plot until the wall encloses it", () => {
		const bush = plots[3].x - DEN;
		expect(warrensOf(on(), inner, false)).not.toContain(bush);
		expect(warrensOf(on({ cleared: 8, built: 0 }), inner, false)).toContain(bush);
		expect(warrensOf(on({ cleared: 40, built: 32 }), frontier(3, 32), false)).not.toContain(bush);
	});
	it("opens new feeding grounds outside the walls", () => {
		const near = WOOD.flatMap((t, tree) => (t.x > 170 && t.x < 200 ? [tree] : []));
		const before = warrensOf(on(), inner, false);
		const homes = warrensOf(on({ cleared: 1, built: 0, felled: near }), inner, false);
		expect(homes).toEqual(expect.arrayContaining(before));
		expect(homes.some(x => x + DEN >= 170 && x + DEN < 200)).toBe(true);
		expect(homes.length).toBeGreaterThan(before.length);
		for (const x of homes) expect(homes.every(y => x === y || Math.abs(x - y) >= 12)).toBe(true);
	});
	it("an open meadow, where no tree ever stood, is no bare ground", () => {
		const trees = [...standing(on(), inner).map((t) => t.x), ...plots.map((_, p) => treeOf(p))];
		const open = Array.from({ length: 100 }, (_, n) => 120 + n).find((x) => clearOfThings(x, false, on(), inner) && trees.every((t) => Math.abs(t - x) > 9))!;
		expect(bareGround(on({ cleared: 63, built: 0, felled: WOOD.map((_, t) => t) }), inner)(open)).toBe(false);
	});
});
