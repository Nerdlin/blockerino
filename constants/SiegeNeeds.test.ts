jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import { bakeNeeds, bombNeeds, canPayAt, freshFront, shopNeeds, type Front } from "./CampFront";
import { DAY_MS, DUSK_MS, GOLDEN_MS, MARCH_MS } from "./CampClock";
import { arrowFlight, canCollectDrop, DROP_MS } from "./CampWorld";
import { caveFireSpeed } from "./CaveRaid";
import { MOUNT_BACK, saddleOffset } from "./CampHero";

const knight = { side: "east" as const, archers: 4, knight: true, armour: 0 };
const front = (over: Partial<Front> = {}): Front => ({ ...freshFront, ...over });

describe("what the rider is told he still needs", () => {
	it("names every missing condition of the bomb, and sells it when none is left", () => {
		expect(bombNeeds(front(), 3)).toEqual(["hall", "portal", "knight"]);
		expect(bombNeeds(front({ squads: [knight] }), 6)).toEqual(["portal"]);
		const ready = front({ hp: { west: 3, east: 0 }, squads: [knight] });
		expect(bombNeeds(ready, 6)).toEqual([]);
		expect(canPayAt(ready, "bomb", 6, 6)).toBe(true);
		expect(canPayAt(front({ squads: [knight] }), "bomb", 6, 6)).toBe(false);
	});
	it("says why the smith has no sword to sell", () => {
		const whole = front({ land: { cleared: 63, built: 63 } });
		expect(shopNeeds(whole, "forge", 6)).toBe("squire");
		expect(shopNeeds({ ...whole, squads: [knight] }, "forge", 6)).toBe("armed");
		expect(shopNeeds({ ...whole, squads: [{ ...knight, knight: false }] }, "forge", 6)).toBeNull();
		expect(shopNeeds(whole, null, 6)).toBeNull();
	});
	it("keeps silent about bread without a baker", () => {
		expect(bakeNeeds(front())).toBeNull();
	});
});

describe("the hours and the coins", () => {
	it("gives a day of a minute and a half to two minutes, with an evening in it", () => {
		expect(DAY_MS).toBeGreaterThanOrEqual(90000);
		expect(DAY_MS).toBeLessThanOrEqual(120000);
		expect(GOLDEN_MS).toBeGreaterThan(DUSK_MS);
		expect(MARCH_MS).toBeGreaterThan(20000);
	});
	it("leaves a dropped coin on the ground for more than twenty seconds", () => {
		expect(DROP_MS).toBeGreaterThanOrEqual(20000);
		expect(canCollectDrop(1, 100, 102, 20000)).toBe(true);
		expect(canCollectDrop(1, 100, 102, DROP_MS)).toBe(false);
		expect(canCollectDrop(1, 100, 106, 5000)).toBe(false);
	});
});

it("lifts an arrow over the wall that stands in its way", () => {
	expect(arrowFlight(20, 0, .5, 9).y).toBeLessThan(-8.9);
	expect(arrowFlight(20, 4, 1, 9)).toMatchObject({ x: 20, y: 4 });
});

it("lets the fire of the cave swell before it runs, and never lose the rider for good", () => {
	expect(caveFireSpeed(22, 0)).toBeLessThan(caveFireSpeed(22, 1.5) * .3);
	expect(caveFireSpeed(60)).toBeGreaterThan(caveFireSpeed(10));
	expect(caveFireSpeed(500)).toBeLessThanOrEqual(16);
});

it("sets the rider down on the back of his own mount", () => {
	expect(saddleOffset("hero_mount_chestnut")).toBe(0);
	expect(saddleOffset("hero_mount_crocodile")).toBe(MOUNT_BACK.chestnut - MOUNT_BACK.crocodile);
	expect(saddleOffset("hero")).toBe(0);
});
