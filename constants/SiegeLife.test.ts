jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import { type Front, freshFront, guardBlow, posts, settleAtDawn, SHIELDS, wears, canPayAt, purchaseAt } from "./CampFront";
import { encodeFront, restoreFront } from "./FrontStorage";
import { campGone, houseHire, houseHires, houseStands, lastTrees, plots, treeOf } from "./Frontier";
import { glowAt, glowTargets } from "./Glow";
import { gladesOf, standsOf, trunkShift, PLOT_TREES } from "./Wildwood";
import { SITE } from "./CampLayout";
import { raisedStep, RAISED } from "@/components/camp/Raise";

const land = (cleared: number, built = 0) => ({ cleared, built });

describe("the vagrants and the house for hire", () => {
	it("drives them away with the last tree of the east, and warns only before that one", () => {
		expect(campGone(land(0b011111))).toBe(false);
		expect(lastTrees(land(0b011111), 5)).toBe(true);
		expect(lastTrees(land(0b001111), 5)).toBe(false);
		// a tree of the west never matters
		expect(lastTrees(land(0b011000), 0)).toBe(false);
		expect(campGone(land(0b111000))).toBe(true);
		expect(lastTrees(land(0b111000), 0)).toBe(false);
	});
	it("opens the house behind the new wall, and never leaves the village without hands", () => {
		expect(houseStands(land(0b111000))).toBe(false);
		expect(houseStands(land(0b111000, 32))).toBe(true);
		const front: Front = { ...freshFront, land: land(56, 32), strays: [{ key: "crew", tool: "hammer", x: 200 }], squads: [{ side: "west", archers: 3, knight: true, armour: 0 }] };
		expect(houseHires(front)).toBe(true);
		const first = houseHire(front);
		expect(first.strays).toEqual([]);
		const second = houseHire(first);
		expect(second.squads![0].archers).toBe(4);
		expect(houseHires(second)).toBe(false);
		expect(houseHire(second)).toBe(second);
	});
});

describe("the squads", () => {
	it("sells two shields a side once the keep is big enough", () => {
		let front = freshFront;
		expect(canPayAt(front, "westShield", 1, 1)).toBe(false);
		for (let i = 0; i < SHIELDS; i++) {
			expect(canPayAt(front, "westShield", 2, 1)).toBe(true);
			front = purchaseAt(front, "westShield", 2, 1, 100, 296);
		}
		expect(front.squads).toHaveLength(SHIELDS);
		expect(canPayAt(front, "westShield", 2, 1)).toBe(false);
		expect(canPayAt(front, "eastShield", 2, 1)).toBe(true);
	});
	it("lets a knight wear more coins than a squire, and takes them before anything else", () => {
		expect(wears({ knight: true })).toBeGreaterThan(wears({ knight: false }));
		let front: Front = { ...freshFront, squads: [{ side: "west", archers: 1, knight: true, armour: 1 }] };
		expect(guardBlow(front, "east")).toBe(front);
		front = guardBlow(front, "west");
		expect(front.squads![0]).toMatchObject({ armour: 0, archers: 1, knight: true });
		front = guardBlow(front, "west");
		expect(front.squads![0]).toMatchObject({ archers: 0, knight: true });
		front = guardBlow(front, "west");
		// the man himself stays, as a squire
		expect(front.squads![0].knight).toBe(false);
		expect(guardBlow(front, "west")).toBe(front);
		expect(settleAtDawn(front).squads![0].archers).toBe(1);
	});
});

describe("the save", () => {
	const strays = [{ key: "west", tool: "bow" as const, x: 260 }];
	it("keeps the beggars and leaves broken ones out", () => {
		expect(restoreFront(encodeFront({ ...freshFront, strays }), 0).strays).toEqual(strays);
		expect(restoreFront(encodeFront({ ...freshFront, strays: [...strays, ...strays] }), 0)).toEqual(freshFront);
		expect(restoreFront(encodeFront({ ...freshFront, strays: [{ ...strays[0], tool: "spoon" as never }] }), 0)).toEqual(freshFront);
		expect(restoreFront(encodeFront({ ...freshFront, tamed: -1 }), 0)).toEqual(freshFront);
	});
});

describe("the golden light", () => {
	const scene = { stands: ["bow" as const], stations: posts(260, 378), tier: 1, flag: 0, tower: 0, hammer: 1, cold: false, ready: false };
	it("falls on the nearest thing for sale, and on the tree of a plot rather than on the plot", () => {
		const list = glowTargets({ front: freshFront, ...scene });
		const wall = glowAt(list, plots[5].x)!;
		expect(wall.lit).toEqual([treeOf(5)]);
		expect(glowAt(list, SITE.hearth)!.lit).toContain(SITE.tent);
		expect(glowAt(list, 300)).toBeUndefined();
	});
	it("moves from the camp to the house, and goes out when there is nobody to hire", () => {
		const front: Front = { ...freshFront, land: land(56, 32) };
		expect(glowAt(glowTargets({ front, ...scene }), SITE.tent)!.lit).toBeUndefined();
		expect(glowAt(glowTargets({ front: { ...front, recruits: [1, 2, 3] }, ...scene }), SITE.tent)).toBeUndefined();
	});
});

describe("the wood", () => {
	it("opens as it is cut", () => {
		const open = (cleared: number) => gladesOf(1, cleared, plots).reduce((n, glade) => n + glade.half * glade.open, 0);
		expect(open(0)).toBeGreaterThan(0);
		expect(open(63)).toBeGreaterThan(open(0));
		expect(standsOf(40, 63, plots).length).toBeLessThanOrEqual(standsOf(40, 0, plots).length + 6);
	});
	it("knows how far the trunk of every tree leans", () => {
		for (const plant of PLOT_TREES) expect(Math.abs(trunkShift(plant))).toBeLessThan(4);
	});
});

it("raises a building in three steps", () => {
	expect([0, 300, 700].map(age => raisedStep(age, 1000))).toEqual([0, 1, 2]);
	expect(RAISED[0]).toBe(0);
	expect(RAISED[2]).toBeLessThan(1);
});
