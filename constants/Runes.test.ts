import { advanceExpedition, freshFront, settleAtDawn, type Front } from "./CampFront";
import { fallWall } from "./Frontier";
import { encodeFront, restoreFront } from "./FrontStorage";
import { addShards, ageRunes, chainFrom, CHAIN, farmYield, fits, frontRune, frontSite, GOLD_DAYS, rimePace, RUNES, runeAt, runesFor, runesValid, setRune, SHARDS_MOST, shardCount, shocks } from "./Runes";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
const NOW = 1_800_000_000_000, rich = (more: Partial<Front> = {}): Front => addShards({ ...freshFront, ...more }, [...RUNES, ...RUNES]);
const saved = (front: Front) => restoreFront(encodeFront(front), NOW);

describe("a rune in a building", () => {
	it("fits where it has something to do: weapons on walls and towers, gold on farms and towers", () => {
		expect(RUNES.filter(rune => fits("tower", rune))).toEqual(["fire", "ice", "bolt", "gold"]);
		expect(RUNES.filter(rune => fits("p5", rune))).toEqual(["fire", "ice", "bolt"]);
		expect(RUNES.filter(rune => fits("mill", rune))).toEqual(["gold"]);
	});

	it("costs its shard, changes one building only, and gives way to another one", () => {
		const one = setRune(rich(), "tower", "fire");
		expect([one.shards?.fire, one.shards?.ice]).toEqual([1, 2]);
		expect([runeAt(one, "tower"), runeAt(one, "p1"), runeAt(one, "west")]).toEqual(["fire", undefined, undefined]);
		// the same one again would be thrown away
		expect(runesFor(one, "tower")).toEqual(["ice", "bolt", "gold"]);
		expect(setRune(one, "tower", "fire")).toBe(one);
		expect(runeAt(setRune(one, "tower", "ice"), "tower")).toBe("ice");
		expect(setRune(freshFront, "tower", "fire")).toBe(freshFront);
		expect(setRune(rich(), "west", "gold").runes).toBeUndefined();
	});

	it("leaves no empty purse behind, and holds only so many", () => {
		expect(setRune(addShards(freshFront, ["ice"]), "west", "ice").shards).toBeUndefined();
		expect(shardCount(addShards(freshFront, Array(20).fill("ice")))).toBe(SHARDS_MOST);
	});

	it("stays through the mornings, but gold runs out after two", () => {
		let front = setRune(setRune(rich(), "mill", "gold"), "tower", "bolt");
		expect(farmYield(front, "mill", 3)).toBe(6);
		for (let i = 0; i < GOLD_DAYS; i++) { expect(runeAt(front, "mill")).toBe("gold"); front = settleAtDawn(front); }
		expect([runeAt(front, "mill"), runeAt(front, "tower")]).toEqual([undefined, "bolt"]);
		expect(farmYield(front, "mill", 3)).toBe(3);
		expect(ageRunes(front)).toBe(front);
	});

	it("goes down with an outer wall, and the wall behind it fights with its own", () => {
		const front = setRune(setRune(rich({ land: { cleared: 36, built: 36 } }), "p2", "fire"), "west", "ice");
		expect([frontSite(front.land, "west"), frontRune(front, "west")]).toEqual(["p2", "fire"]);
		const lost = fallWall(front, "west");
		expect([frontSite(lost.land, "west"), frontRune(lost, "west"), runeAt(lost, "p2")]).toEqual(["west", "ice", undefined]);
	});

	it("is kept in the save, stays on its island, and the shards go along with the king", () => {
		const front = setRune(rich({ boat: true, days: 4 }), "tower", "bolt");
		expect(saved(front).runes).toEqual({ tower: { kind: "bolt" } });
		expect(saved(front).shards).toEqual(front.shards);
		const over = advanceExpedition(front, "sail");
		expect([over.island, over.runes, over.shards]).toEqual([2, undefined, front.shards]);
		const home = advanceExpedition({ ...over, boat: true, course: 1 }, "sail");
		expect(home.runes).toEqual(front.runes);
	});

	it("a save that somebody has spoilt loses the rune and nothing else", () => {
		const bad = { ...freshFront, days: 7, runes: { mill: { kind: "fire" as const } }, shards: { ice: -3 } };
		expect(runesValid(bad)).toBe(false);
		const mended = saved(bad);
		expect([mended.days, mended.runes, mended.shards]).toEqual([7, undefined, undefined]);
	});
});

describe("what it does", () => {
	it("lightning jumps to the nearest two, never to the one it has hit nor across the field", () => {
		const field = [{ key: "a", x: 10 }, { key: "b", x: 12 }, { key: "c", x: 5 }, { key: "d", x: 16 }, { key: "e", x: 10 + CHAIN.reach + 1 }];
		expect(chainFrom(field, "a", 10).map(f => f.key)).toEqual(["b", "c"]);
	});
	it("rime holds whoever walks up to the gate, the great ones less, the flyers not at all", () => {
		expect([rimePace("raider", 5), rimePace("brute", 5), rimePace("flyer", 5), rimePace("raider", 20), rimePace("raider", -6)]).toEqual([.6, .8, 1, 1, 1]);
	});
	it("a wall of lightning strikes back once at each of its marks", () => {
		expect([shocks(0, .2), shocks(.2, .26), shocks(.26, .4), shocks(.4, .8), shocks(.8, .1)]).toEqual([false, true, false, true, false]);
	});
});
