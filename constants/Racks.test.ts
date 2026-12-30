jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

import { dropWork, handsOff, handsOn, nextTask, orderWork, settleWork, WORK_MS } from "./Builder";
import { advanceExpedition, freshFront, gems, pickCoin, tossCoin, type Front } from "./CampFront";
import { comesAt, RACK } from "./Farmers";
import { encodeFront, restoreFront } from "./FrontStorage";
import { buyTool, disarmed, dropTool, fetchMs, groundTools, onRack, pickUpTool, removeTool, settleFolk, settleTools, takeTool, toolNeeds } from "./Racks";
import { frontWalls, raiseSite, standsOf, toolsOf } from "./Works";

const L = { wall: 0, tower: 0, fire: 1, flag: 0 }, T = 1e9;
const on = (over: Partial<Front> = {}): Front => ({ ...freshFront, folk: 1, ...over });
const held = (front: Front) => [toolsOf(front, L, "bow"), toolsOf(front, L, "hammer")];

describe("the racks of the bows and the hammers", () => {
	it("a coin makes a tool and not a man: four hang there, and the rack is full", () => {
		let front = on();
		for (let i = 1; i <= RACK; i++) { front = buyTool(front, "bow"); expect(onRack(front, "bow")).toBe(i); }
		expect([RACK, held(front), toolNeeds(front, "bow"), toolNeeds(front, "hammer")]).toEqual([4, [0, 0], "rack", null]);
		expect(buyTool(front, "bow")).toBe(front);
	});
	it("a villager takes one, and there is room for the next: as many archers and builders as he pays for", () => {
		let front = on();
		for (const tool of ["hammer", "bow"] as const) for (let i = 0; i < 60; i++) {
			front = takeTool({ ...buyTool(front, tool), spare: 1 }, L, 0, T + i * 1e5);
			front = settleTools(front, L, T + i * 1e5 + fetchMs(tool));
		}
		expect([held(front), toolNeeds(front, "bow"), toolNeeds(front, "hammer")]).toEqual([[60, 60], null, null]);
		expect(restoreFront(encodeFront(front), 0).tools).toEqual({ bow: 60, hammer: 60 });
		// the work of sixty is quick, and still has an end
		const many = handsOn(orderWork(front, { id: "west", x: 230, from: 1 }), T, "west", 60);
		expect(many.works![0].due).toBeGreaterThan(T);
		expect(restoreFront(encodeFront(many), T).works).toEqual(many.works);
	});
	it("he has to walk there first, and nobody else is sent for the same one", () => {
		const front = takeTool(on({ rack: { bow: 1 }, spare: 2 }), L, 0, T);
		expect([front.spare, onRack(front, "bow"), front.taking]).toEqual([1, 1, [{ tool: "bow", since: T }]]);
		expect(takeTool(front, L, 0, T + 1)).toBe(front);
		expect(settleTools(front, L, T + fetchMs("bow") - 1)).toBe(front);
		const done = settleTools(front, L, T + fetchMs("bow"));
		expect([held(done), done.rack, done.taking]).toEqual([[1, 0], undefined, undefined]);
	});
	it("robbed of his tool he is a villager, of his coin a vagrant, and carried off he is gone", () => {
		const front = on({ tools: { bow: 2, hammer: 1 }, spare: 1, vagrants: 0 });
		expect(disarmed(front, L, "bow", "villager")).toMatchObject({ tools: { bow: 1, hammer: 1 }, spare: 2, vagrants: 0 });
		expect(disarmed(front, L, "hammer", "vagrant")).toMatchObject({ tools: { bow: 2, hammer: 0 }, spare: 1, vagrants: 1 });
		expect(disarmed(front, L, "bow", "taken")).toMatchObject({ tools: { bow: 1, hammer: 1 }, spare: 1, vagrants: 0 });
		expect(disarmed(on(), L, "bow", "villager")).toEqual(on());
		// and with a tool on the rack he is back at his post
		expect(takeTool({ ...disarmed(front, L, "bow", "villager"), rack: { bow: 1 } }, L, 0, T).taking).toHaveLength(1);
	});
	it("the first pair of hands takes the hammer, or nothing would ever be built", () => {
		expect(takeTool(on({ rack: { bow: 1, hammer: 1 }, spare: 1 }), L, 0, T).taking![0].tool).toBe("hammer");
		expect(takeTool(on({ rack: { bow: 1, hammer: 1 }, spare: 1, tools: { bow: 0, hammer: 1 } }), L, 0, T).taking![0].tool).toBe("bow");
	});
	it("a vagrant is a villager when he has the coin, and of use when he has come in", () => {
		const hired = pickCoin(tossCoin(on({ rack: { bow: 1 }, tools: { bow: 0, hammer: 1 } }), 500), 500, T), there = comesAt(hired.coming![0]);
		expect(gems(hired)).toBe(gems(on()) + 1);
		expect(takeTool(hired, L, 0, there - 1)).toBe(hired);
		expect(takeTool(hired, L, 0, there).taking).toHaveLength(1);
	});
	it("an old camp keeps its archer and its builder, once", () => {
		const old = settleFolk({ ...freshFront, recruits: [1, 2, 3], tools: { bow: 2, hammer: 0 } }, L);
		expect(old).toMatchObject({ folk: 1, recruits: [1], tools: { bow: 3, hammer: 1 }, spare: 1 });
		expect(settleFolk(old, L)).toBe(old);
		expect(gems(old)).toBe(1);
	});
	it("goes through the save and over the sea", () => {
		const front = on({ days: 3, boat: true, rack: { bow: 2, hammer: 1 }, taking: [{ tool: "bow", since: 5 }], tossed: [500], spare: 1, coming: [{ since: 9, x: 480.5 }] });
		expect(restoreFront(encodeFront(front), 0)).toEqual(front);
		expect(advanceExpedition(front, "sail")).toMatchObject({ folk: 1, rack: { bow: 2, hammer: 1 }, taking: [{ tool: "bow" }] });
		expect(restoreFront(encodeFront({ ...front, rack: { bow: 9 } }), 0).rack).toBeUndefined();
	});
});

describe("the work of the builder", () => {
	const levels = { wall: 3, tower: 3, fire: 1, flag: 0 };
	const paid = orderWork(raiseSite(on({ heights: { west: 2, east: 3, tower: 3 } }), levels, "west", 3), { id: "west", x: 230, from: 2 });
	it("a wall that is paid for is as high as it was until he has done it", () => {
		expect(frontWalls(standsOf(paid, levels)).west).toBe(2);
		expect(settleWork(paid, 1e12)).toBe(paid);
		const at = handsOn(paid, T);
		expect(settleWork(at, T + WORK_MS - 1)).toBe(at);
		expect(frontWalls(standsOf(settleWork(at, T + WORK_MS), levels)).west).toBe(3);
	});
	it("called away he leaves it half done, and two men do it faster", () => {
		const half = handsOff(handsOn(paid, T), T + WORK_MS / 2);
		expect(half.works![0]).toMatchObject({ left: WORK_MS / 2 });
		expect(handsOn(half, 0).works![0].due).toBe(WORK_MS / 2);
		expect(handsOn(half, 0, "west", 2).works![0].due).toBeLessThan(WORK_MS / 2);
		expect(restoreFront(encodeFront(half), 1e12).works).toEqual(half.works);
	});
	it("finishes what he has begun, and goes for the first he may walk to", () => {
		const two = orderWork(paid, { id: "tower", x: 340, from: 1 });
		expect(nextTask(two)?.key).toBe("west");
		expect(nextTask(two, (x) => x > 300)?.key).toBe("tower");
		expect(nextTask(handsOn(two, T, "tower"))?.key).toBe("tower");
		expect(dropWork(two, "west").works).toHaveLength(1);
	});
});

describe("tools on the ground", () => {
	it("lies where it fell, is kept with the expedition and shows on its own island only", () => {
		const front = dropTool(dropTool(on(), "bow", 310.04), "hammer", 290);
		expect(groundTools(front).map(({ tool, x }) => [tool, x])).toEqual([["bow", 310], ["hammer", 290]]);
		expect(groundTools(restoreFront(encodeFront(front), 0))).toHaveLength(2);
		expect(groundTools({ ...front, island: 2 })).toEqual([]);
		expect(groundTools(removeTool(front, groundTools(front)[0].id))).toHaveLength(1);
	});
	it("a free villager picks it up and has that trade; with no free hand it lies on", () => {
		const front = dropTool(on({ tools: { bow: 1, hammer: 1 } }), "bow", 310), { id } = groundTools(front)[0];
		expect(pickUpTool(front, L, 0, id, T)).toBe(front);
		const got = pickUpTool({ ...front, spare: 1 }, L, 0, id, T);
		expect([held(got), got.spare, groundTools(got)]).toEqual([[2, 1], undefined, []]);
		expect(pickUpTool(got, L, 0, id, T)).toBe(got);
	});
	it("comes before the rack: nobody walks to the stall past a tool on the road", () => {
		const front = dropTool(on({ rack: { bow: 1 }, spare: 1 }), "hammer", 310);
		expect(takeTool(front, L, 0, T)).toBe(front);
		expect(takeTool(removeTool(front, groundTools(front)[0].id), L, 0, T).taking).toEqual([{ tool: "bow", since: T }]);
	});
});
