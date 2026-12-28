jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

import { advanceExpedition, freshFront, lostFront, posts, stationAt, STATION_COST, type Front } from "./CampFront";
import { SITE, TRADE_X, WAITS } from "./CampLayout";
import { borders, ENGINE_WIDE, engineAt, KEEP_X, standAt, STANDS, WORLD_PROPS } from "./CampWorld";
import { hirePrice } from "./Edict";
import {
	atScythes, atWork, buyScythe, comesAt, cropOf, farmersOf, farmFor, farmLevel, FARMS, freeHands, loseScythe, onFarm, PLACES, placesOn, RACK, SCYTHE_COST, scytheNeeds, settleFarmers, takeScythe, toField, toStall, type Farmer,
} from "./Farmers";
import { encodeFront, restoreFront } from "./FrontStorage";
import { GRID, GRID_CELL } from "./GridArt";
import { siegecamp } from "./i18n/siegecamp";
import { SHIFT_REACH, SHIFT_X } from "./Shift";
import { FARM_TIER, TOOL_COST } from "./Works";

const T = 1e9;
const on = (over: Partial<Front> = {}): Front => ({ ...freshFront, days: 4, farmers: [], ...over });
const men = (farm: Farmer["farm"], n: number, from = 0): Farmer[] => Array.from({ length: n }, (_, i) => ({ id: from + i, farm, since: 0 }));
const BOTH = { cleared: 9, built: 9 };

describe("a farm brings nobody along", () => {
	it("whatever is built, nobody works there until a scythe is paid for", () => {
		const front = on({ land: BOTH });
		expect(farmersOf(front, 1)).toEqual([]);
		expect(FARMS.map((farm) => cropOf(front, 3, farm, T))).toEqual([0, 0, 0, 0, 0]);
		// a new campaign opens its book before the first farm
		const begun = settleFarmers(freshFront, 0);
		expect(begun.farmers).toEqual([]);
		expect(settleFarmers({ ...begun, days: 6, land: BOTH }, 1).farmers).toEqual([]);
		// a free villager alone is no farmer either
		expect(takeScythe(on({ land: BOTH, spare: 2 }), 1, T).farmers).toEqual([]);
	});
	it("has four places on a field, and six with a mill or a stone house", () => {
		expect([0, 1, 2, 3].map((mill) => placesOn(on(), mill, "mill"))).toEqual([0, 4, 6, 6]);
		expect([on(), on({ land: BOTH }), on({ land: { ...BOTH, manor: 1 } })].map((front) => [placesOn(front, 0, "p0"), placesOn(front, 0, "p3")])).toEqual([[0, 0], [4, 4], [6, 4]]);
		expect([PLACES.field, PLACES.mill]).toEqual([4, 6]);
		expect(farmLevel(on({ land: { ...BOTH, manor: 8 } }), 1, "p3")).toBe(2);
	});
});

describe("the stall of the scythes", () => {
	it("sells one for four coins, as the edict and the vows have it", () => {
		expect(SCYTHE_COST).toBe(4);
		expect(SCYTHE_COST).toBeGreaterThan(TOOL_COST.hammer);
		expect(SCYTHE_COST).toBeLessThan(STATION_COST.westShield);
		expect([hirePrice({ edict: "thrift" }, SCYTHE_COST), hirePrice({ endless: { round: 0, vows: ["purse"] } }, SCYTHE_COST)]).toEqual([2, 6]);
	});
	it("holds four on its rack, and says why it sells no more", () => {
		let front = on({ land: BOTH });
		expect(scytheNeeds(on(), 0)).toBe("farm");
		expect(buyScythe(on(), 0).scythes).toBeUndefined();
		for (let i = 1; i <= RACK; i++) { front = buyScythe(front, 0); expect(front.scythes).toBe(i); }
		expect(scytheNeeds(front, 0)).toBe("hands");
		expect(buyScythe(front, 0)).toBe(front);
		// a farm that has all its rows filled is no reason to sell none
		expect(scytheNeeds(on({ land: { cleared: 1, built: 1 }, farmers: men("p0", 40), scythes: 3 }), 0)).toBeNull();
		for (const words of [siegecamp.ru, siegecamp.en]) for (const why of ["hands", "farm"]) expect(words["camp.need.scythe." + why]).toBeTruthy();
	});
	it("opens with the farms, beside the hammers, clear of the other stalls, the castle and the engine", () => {
		const prop = WORLD_PROPS.filter((p) => p.stall === "scythe"), wide = GRID["stall-scythe"]!.w / GRID_CELL, { x } = STANDS.scythe;
		expect(prop).toHaveLength(1);
		expect(prop[0].tier).toBe(FARM_TIER);
		expect(prop[0].x + prop[0].w / 2).toBeCloseTo(x);
		// one drawing with the other stalls: from four scythes to none
		expect([GRID["stall-scythe"]!.frames, GRID["stall-scythe"]!.h, GRID["stall-scythe"]!.w]).toEqual([RACK + 1, GRID["stall-bow"]!.h, GRID["stall-bow"]!.w]);
		expect(STANDS.hammer.x - x).toBeGreaterThanOrEqual(wide - .01);
		expect(STANDS.hammer.x - x).toBeLessThan(wide + 1);
		expect(KEEP_X - x).toBeGreaterThan(20);
		for (let level = 1; level <= 6; level++) {
			expect(x - wide / 2 - borders(level).west).toBeGreaterThan(10);
			expect(engineAt(borders(level).west) + ENGINE_WIDE - (x - wide / 2)).toBeLessThan(.35);
		}
	});
	it("asks for a coin where nobody else does", () => {
		expect([atScythes(STANDS.scythe.x), atScythes(STANDS.hammer.x), standAt(STANDS.scythe.x)]).toEqual([true, false, null]);
		for (let level = 1; level <= 6; level++) { const { west, east } = borders(level); expect(stationAt(STANDS.scythe.x, posts(west, east))).toBeNull(); }
		expect(SHIFT_X.west - STANDS.scythe.x).toBeGreaterThan(SHIFT_REACH + 3.1);
		for (const taken of [TRADE_X, WAITS.hall]) expect(Math.abs(STANDS.scythe.x - taken)).toBeGreaterThan(3.1);
		expect(SITE.westShield - STANDS.scythe.x).toBeGreaterThan(7);
	});
});

describe("the villager who takes one", () => {
	it("only who has no trade, and only when he is in the village", () => {
		const way = { since: T, x: 500 }, there = comesAt(way), hired = on({ spare: 1, coming: [way] });
		expect(there).toBeGreaterThan(T + 5000);
		expect([freeHands(on(), T), freeHands(on({ spare: 2 }), T), freeHands(hired, there - 1), freeHands(hired, there)]).toEqual([0, 2, 0, 1]);
		const front = { ...hired, land: BOTH, scythes: 1 };
		expect(takeScythe(front, 1, T)).toBe(front);
		const took = takeScythe(front, 1, there);
		expect(took).toMatchObject({ farmers: [{ id: 0, farm: "mill", since: there }] });
		expect([took.scythes, took.spare, took.coming]).toEqual([undefined, undefined, undefined]);
	});
	it("goes to the nearest farm with a place: the mill, then the field in the west, then the one in the east; then they share, evenly and without end", () => {
		let front = on({ land: BOTH }), order: string[] = [];
		for (let i = 0; i < 36; i++) { front = takeScythe({ ...front, scythes: 1, spare: 1 }, 1, T + i); }
		order = front.farmers!.map((it) => it.farm);
		expect(order.slice(0, 12)).toEqual([...Array(4).fill("mill"), ...Array(4).fill("p0"), ...Array(4).fill("p3")]);
		expect(FARMS.map((farm) => onFarm(front, 1, farm).length)).toEqual([12, 12, 12, 0, 0]);
		expect([front.scythes, front.spare]).toEqual([undefined, undefined]);
		expect(new Set(front.farmers!.map((it) => it.id)).size).toBe(36);
		expect(settleFarmers(front, 1)).toBe(front);
		expect(restoreFront(encodeFront(front), T).farmers).toHaveLength(36);
		// the mill grows by a level: it is the roomiest now
		expect(farmFor(front, 2)).toBe("mill");
	});
	it("earns a coin a harvest from the day he is on the field", () => {
		const man: Farmer = { id: 0, farm: "p3", since: T }, front = on({ land: BOTH, farmers: [man, ...men("p3", 2, 1)] });
		expect(toStall).toBeGreaterThan(1000);
		expect(toField("p3")).toBeGreaterThan(toField("mill"));
		expect([atWork(man, T + toField("p3") - 1), atWork(man, T + toField("p3"))]).toEqual([false, true]);
		expect([cropOf(front, 0, "p3", T), cropOf(front, 0, "p3", T + 1e6), cropOf(front, 0, "p3", T + 1e6, (id) => id === 1)]).toEqual([2, 3, 2]);
	});
});

describe("a scythe that is lost", () => {
	const front = on({ land: BOTH, farmers: men("p0", 3), vagrants: 0 });
	it("leaves a villager who waits for work again", () => {
		const robbed = loseScythe(front, 0, 1, "villager");
		expect(robbed.farmers!.map((it) => it.id)).toEqual([0, 2]);
		expect(robbed.spare).toBe(1);
		// and with the next scythe he is a farmer once more
		expect(takeScythe({ ...robbed, scythes: 1 }, 0, T)).toMatchObject({ farmers: [{ id: 0 }, { id: 2 }, { id: 3, farm: "p0", since: T }] });
		expect(loseScythe(front, 0, 77, "villager")).toBe(front);
	});
	it("a second blow sends him back to the fire of the vagrants, and a flyer takes him for good", () => {
		expect(loseScythe(front, 0, 1, "vagrant")).toMatchObject({ vagrants: 1 });
		expect(loseScythe({ ...front, spare: 6 }, 0, 1, "villager")).toMatchObject({ spare: 7, vagrants: 0 });
		const taken = loseScythe(front, 0, 1, "taken");
		expect([taken.farmers!.length, taken.spare, taken.vagrants]).toEqual([2, undefined, 0]);
	});
});

describe("the book of the farmers", () => {
	it("keeps the men a camp from before had, once", () => {
		const old: Front = { ...freshFront, days: 9, land: { ...BOTH, manor: 8 }, recruits: [1, 2, 3] };
		const opened = settleFarmers(old, 2);
		// one at the mill, one at the wheel, two at the stone house, and the third man of the village who used to stand in the field
		expect(FARMS.map((farm) => onFarm(opened, 2, farm).length)).toEqual([2, 1, 2, 0, 0]);
		expect(opened.recruits).toEqual([1, 2]);
		expect(settleFarmers(opened, 2)).toBe(opened);
		// without a farm he has nothing to work on, and nobody is taken from the village
		expect(settleFarmers({ ...freshFront, days: 3, recruits: [1, 2, 3] }, 0)).toMatchObject({ farmers: [], recruits: [1, 2, 3] });
	});
	it("finds another row for whoever has lost his, and without a farm he is a villager", () => {
		const crowded = on({ land: { ...BOTH, manor: 0 }, farmers: men("p0", 6) });
		expect(FARMS.map((farm) => onFarm(settleFarmers(crowded, 0), 0, farm).length)).toEqual([0, 4, 2, 0, 0]);
		const alone = settleFarmers(on({ land: { cleared: 1, built: 1 }, farmers: men("p0", 5) }), 0);
		expect([alone.farmers!.length, alone.spare]).toEqual([5, undefined]);
		const bare = settleFarmers(on({ farmers: men("p0", 5) }), 0);
		expect([bare.farmers!.length, bare.spare]).toEqual([0, 5]);
	});
	it("goes through the save, and a damaged one is mended", () => {
		const front = on({ land: BOTH, farmers: men("p0", 2), scythes: 2, spare: 1 });
		expect(restoreFront(encodeFront(front), T)).toEqual(front);
		const broken = restoreFront(JSON.stringify({ front: { ...front, farmers: [{ id: 1, farm: "moon", since: 0 }], scythes: 40 } }), T);
		expect([broken.farmers, broken.scythes, broken.spare, broken.days]).toEqual([undefined, undefined, 1, 4]);
	});
	it("the men of the mill come along over the sea, those of the outer farms stay with their fields", () => {
		const front = on({ boat: true, land: BOTH, farmers: [...men("mill", 2), ...men("p0", 3, 2)], scythes: 1, spare: 1 });
		const there = advanceExpedition(front, "sail");
		expect([there.farmers!.map((it) => it.farm), there.scythes, there.spare === undefined || there.spare === 1]).toEqual([["mill", "mill"], 1, true]);
		expect(there.coasts![1].farmers).toHaveLength(3);
		const back = advanceExpedition({ ...there, boat: true, course: 1 }, "sail");
		expect(back.farmers!.map((it) => it.farm)).toEqual(["mill", "mill", "p0", "p0", "p0"]);
		expect(new Set(back.farmers!.map((it) => it.id)).size).toBe(5);
		expect(restoreFront(encodeFront(back), T).farmers).toEqual(back.farmers);
		expect(lostFront(front).farmers).toBeUndefined();
	});
});
