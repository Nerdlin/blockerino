jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import { BUILDING_COSTS } from "./Camp";
import { advanceExpedition, expeditionAction, freshFront, gems, passenger, seat, setDown, trained, type Front } from "./CampFront";
import { SITE } from "./CampLayout";
import { encodeFront, restoreFront } from "./FrontStorage";
import { fallWall, orderPlot, plotCost, plots, settlePlot } from "./Frontier";
import { activeFarm, activeLevels, buyTool, farmed, farmState, frontWalls, heightOf, heightsOf, innerWalls, kindState, nextStep, pinHeights, raiseSite, siteX, SITES, toolsOf } from "./Works";

const L = (wall: number, tower = 0) => ({ wall, tower, fire: 1, flag: 0 });
const on = (over: Partial<Front> = {}): Front => ({ ...freshFront, ...over });
/** The rider pays at `site`: the best goes up only when it is the first of its kind this high. */
function pay(front: Front, levels: ReturnType<typeof L>, site: Parameters<typeof raiseSite>[2]) {
	const step = nextStep(front, levels, site);
	if (!step || step === "first") throw new Error("nothing to buy at " + site);
	const next = raiseSite(front, levels, site, step.to);
	return { front: next, levels: step.lead ? { ...levels, [site === "tower" || site === "p1" || site === "p4" ? "tower" : "wall"]: step.to } : levels, step };
}

describe("every wall by itself", () => {
	it("raises only the one that was paid for", () => {
		const first = pay(on(), L(0), "west");
		expect(first.step).toEqual({ to: 1, lead: true, price: BUILDING_COSTS.wall[0] });
		expect(innerWalls(heightsOf(first.front, first.levels))).toEqual({ west: 1, east: 0 });
		const second = pay(first.front, first.levels, "west");
		expect(innerWalls(heightsOf(second.front, second.levels))).toEqual({ west: 2, east: 0 });
		const east = pay(second.front, second.levels, "east");
		// the second one costs as much as the first
		expect(east.step).toEqual({ to: 1, lead: false, price: BUILDING_COSTS.wall[0] });
		expect(innerWalls(heightsOf(east.front, east.levels))).toEqual({ west: 2, east: 1 });
	});
	it("leaves a camp of before as it stood, and then lifts one of its walls alone", () => {
		const land = { cleared: 63, built: 63 };
		expect(new Set(Object.values(heightsOf(on({ land }), L(3, 3))))).toEqual(new Set([3, 0]));
		const { front, levels } = pay(on({ land }), L(3, 3), "p5");
		expect(heightsOf(front, levels)).toEqual({ west: 3, east: 3, tower: 3, p1: 3, p2: 3, p4: 3, p5: 4, p6: 0, p8: 0, p9: 0, p10: 0, p12: 0, p13: 0 });
	});
	it("does not lift the others while the order is on its way", () => {
		const pinned = pinHeights(on({ land: { cleared: 63, built: 63 } }), L(2, 2));
		expect(new Set(Object.values(heightsOf(pinned, L(3, 2))))).toEqual(new Set([2, 0]));
	});
	it("starts a new wall low, and brings a ruin back as high as it was", () => {
		let front = settlePlot(orderPlot(on({ land: { cleared: 4, built: 0 } }), 2, 0), 1e9);
		expect(heightOf(front, L(4), "p2")).toBe(1);
		expect(frontWalls(heightsOf(front, L(4)))).toEqual({ west: 1, east: 4 });
		front = raiseSite(front, L(4), "p2", 3);
		const ruin = fallWall(front, "west");
		expect(heightOf(ruin, L(4), "p2")).toBe(0);
		expect(plotCost(ruin.land!, 2, ruin.heights!.p2)).toBe(BUILDING_COSTS.wall[0] + 2);
		expect(plotCost({ cleared: 63, built: 0 }, 2)).toBe(BUILDING_COSTS.wall[0]);
		expect(plotCost({ cleared: 63, built: 0 }, 1)).toBe(BUILDING_COSTS.tower[0]);
		expect(heightOf(settlePlot(orderPlot(ruin, 2, 0), 1e9), L(4), "p2")).toBe(3);
	});
	it("gives every place a foot of its own", () => {
		const xs = SITES.map((site) => siteX(site, { west: 3, east: 3 })).sort((a, b) => a - b);
		for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThan(6);
	});
	it("lets a lookout in the wood wait for the tower of the castle", () => {
		const front = settlePlot(orderPlot(on({ land: { cleared: 2, built: 0 } }), 1, 0), 1e9);
		expect(heightOf(front, L(1, 0), "p1")).toBe(1);
		expect(nextStep(front, L(1, 0), "p1")).toBe("first");
	});
});

describe("the bonus of a kind", () => {
	it("holds only while all of them are as high", () => {
		const even = on({ land: { cleared: 4, built: 4 } });
		expect(kindState(even, L(3), "wall")).toEqual({ best: 3, active: 3, count: 3, behind: 0 });
		const fresh = settlePlot(orderPlot(pinHeights(on({ land: { cleared: 4, built: 0 } }), L(3, 2)), 2, 0), 1e9);
		expect(kindState(fresh, L(3), "wall")).toEqual({ best: 3, active: 1, count: 3, behind: 1 });
		expect(activeLevels(fresh, L(3, 2))).toEqual({ wall: 1, tower: 2, fire: 1, flag: 0 });
		expect(activeLevels(raiseSite(fresh, L(3), "p2", 3), L(3)).wall).toBe(3);
	});
});

describe("nature's own places", () => {
	it("come one after another at the pace of the road, a mound, a boulder and a brook on either side", () => {
		for (const side of [plots.slice(0, 3), plots.slice(3)]) expect(new Set(side.map((p) => p.type))).toEqual(new Set(["wall", "tower", "farm"]));
		const west = [...plots.slice(0, 3).map((p) => p.x), SITE.mill].sort((a, b) => a - b);
		for (let i = 1; i < west.length; i++) {
			expect(west[i] - west[i - 1]).toBeGreaterThan(18);
			expect(west[i] - west[i - 1]).toBeLessThan(60);
		}
	});
	it("nothing is ploughed before somebody has paid for a farm", () => {
		expect(farmed(on())).toBe(false);
		expect(farmed(on({ land: { cleared: 63, built: 0b110110 } }))).toBe(false);
		expect(farmed(on({ land: { cleared: 1, built: 1 } }))).toBe(true);
		expect(farmed(on(), 1)).toBe(true);
	});
});

describe("the stalls by the fire", () => {
	it("sell one tool at a time, as many as the village has room for", () => {
		let front = on();
		expect([toolsOf(front, L(0), "bow"), toolsOf(front, L(0), "hammer")]).toEqual([0, 0]);
		front = buyTool(front, L(0), "bow", 1);
		expect(front.tools).toEqual({ bow: 1, hammer: 0 });
		expect(buyTool(front, L(0), "bow", 1)).toBe(front);
		expect(buyTool(front, L(0), "bow", 4).tools!.bow).toBe(2);
	});
	it("leave a camp of before its people", () => {
		expect([toolsOf(on(), L(2, 5), "bow"), toolsOf(on(), L(2, 5), "hammer")]).toEqual([3, 1]);
	});
});

describe("the hermit behind the rider", () => {
	const rich = on({ island: 2, chests: 2, dock: 0 });
	const riding = advanceExpedition(rich, "sage");
	it("is won over for gems at his hut, and for nothing less", () => {
		expect(expeditionAction(on({ island: 2, chests: 1 }), "sage", 0, false)).toBeNull();
		expect(expeditionAction(rich, "sage", 0, false)).toBe("sage");
		expect(passenger(riding)).toBe("guard");
		expect(gems(riding)).toBe(gems(rich) - 2);
	});
	it("gets off anywhere, waits, and is taken up again; no gem is lost or won by it", () => {
		const down = setDown(riding, 300);
		expect(passenger(down)).toBeUndefined();
		expect(down.resting).toEqual({ guide: "guard", x: 300 });
		expect(gems(down)).toBe(gems(riding));
		// his hut is empty, and nobody can be hired in his place
		expect(expeditionAction(down, "sage", 0, false)).toBeNull();
		const up = seat(down);
		expect([passenger(up), up.resting, gems(up)]).toEqual(["guard", undefined, gems(riding)]);
	});
	it("takes up his work from the saddle or from beside the tower, not from far away", () => {
		expect(expeditionAction(riding, "tower", 1, false)).toBe("tower");
		expect(expeditionAction(setDown(riding, 300), "tower", 1, false)).toBeNull();
		const beside = setDown(riding, SITE.tower + 2);
		expect(expeditionAction(beside, "tower", 1, false)).toBe("tower");
		const done = advanceExpedition(beside, "tower");
		expect([trained(done, "guard"), done.resting, gems(done)]).toEqual([true, undefined, gems(riding)]);
	});
	it("comes aboard when the ship sails", () => {
		const there = advanceExpedition({ ...setDown(riding, 300), boat: true }, "sail");
		expect([there.island, passenger(there), there.resting]).toEqual([3, "guard", undefined]);
	});
});

it("keeps all of it in the save, and leaves out what cannot be", () => {
	const front = on({ days: 4, heights: { west: 2, east: 1 }, tools: { bow: 2, hammer: 1 }, guides: [], resting: { guide: "baker", x: 301.5 } });
	expect(restoreFront(encodeFront(front), 0)).toEqual(front);
	const broken = restoreFront(encodeFront({ ...front, heights: { west: 9 }, tools: { bow: 40, hammer: 0 }, resting: { guide: "cook" as never, x: 3 } }), 0);
	expect([broken.days, broken.heights, broken.tools, broken.resting]).toEqual([4, undefined, undefined, undefined]);
});

it("the castle crosses the sea as it stands; what was built on the plots stays", () => {
	const there = advanceExpedition(on({ boat: true, land: { cleared: 4, built: 4 }, heights: { west: 2, east: 1, p2: 1 }, tools: { bow: 1, hammer: 2 } }), "sail");
	expect(there.heights).toEqual({ west: 2, east: 1 });
	expect(there.tools).toEqual({ bow: 1, hammer: 2 });
	const back = advanceExpedition({ ...there, boat: true, course: 1 }, "sail");
	expect(back.heights).toEqual({ west: 2, east: 1, p2: 1 });
});

describe("the farms as their bonus sees them", () => {
	const land = (built: number, manor = 0) => on({ land: { cleared: 63, built, ...(manor ? { manor } : {}) } });
	it("counts only the farms that stand, and the lowest of them", () => {
		expect(activeFarm(on(), 0)).toBe(0);
		expect(activeFarm(on(), 2)).toBe(2);
		// an outer farm is of level 1, with a stone house of level 3
		expect(activeFarm(land(1), 0)).toBe(1);
		expect(activeFarm(land(8, 8), 0)).toBe(3);
		expect(activeFarm(land(1 | 8, 1), 3)).toBe(1);
		expect(activeFarm(land(1 | 8, 1 | 8), 3)).toBe(3);
		expect(activeFarm(land(1, 1), 2)).toBe(2);
		// walls and towers on the other plots are no farms
		expect(activeFarm(land(2 | 4 | 16 | 32), 0)).toBe(0);
		expect(farmState(land(1 | 8, 1), 2)).toEqual({ best: 3, active: 1, count: 3, behind: 2 });
	});
});
