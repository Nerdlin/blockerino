import { freshFront, type Front } from "./CampFront";
import { backfill, CHRONICLE, CHRONICLE_ALL, CHRONICLE_IDS, knownValid, knows, learn, openCount } from "./Chronicle";
import { chronicle } from "./i18n/chronicle";

const rich: Front = {
	...freshFront, island: 4, days: 40, shards: { bolt: 2 }, runes: { tower: { kind: "fire" } }, doctrines: ["flash"], guides: ["watch"], passenger: "guard",
	altar: 12, monolith: 1, dock: 2, colossus: 45,
	coasts: { 1: { day: 3, beacon: 2, doctrines: ["rhythm"] }, 3: { day: 20, crypt: 0, runes: { west: { kind: "ice" } } } },
};

describe("the chronicle", () => {
	it("has a name and a line in both languages for every entry, without long dashes", () => {
		for (const words of [chronicle.ru, chronicle.en]) {
			for (const id of CHRONICLE_IDS) {
				const key = "chronicle." + id.replace(":", ".");
				expect(words[key]).toBeTruthy();
				expect(words[key + ".about"]).toBeTruthy();
			}
			for (const { id } of CHRONICLE) expect([words["chronicle.section." + id], words["chronicle.hint." + id]].every(Boolean)).toBe(true);
			expect(Object.values(words).join("")).not.toMatch(/[—–]/);
		}
		expect(Object.keys(chronicle.ru).sort()).toEqual(Object.keys(chronicle.en).sort());
	});

	it("counts its pages", () => {
		expect(CHRONICLE_ALL).toBe(35);
		expect(new Set(CHRONICLE_IDS).size).toBe(35);
		expect(openCount(freshFront)).toBe(0);
		expect(openCount({ known: ["foe:raider", "rune:ice", "nothing"] })).toBe(2);
	});

	it("learns once, in the order of the book", () => {
		const front = learn(freshFront, "isle:2", "foe:mask", "nothing");
		expect(front.known).toEqual(["foe:mask", "isle:2"]);
		expect(learn(front, "foe:mask", "nothing")).toBe(front);
		expect(learn(front, "rune:fire").known).toEqual(["foe:mask", "rune:fire", "isle:2"]);
		expect(learn(freshFront, "nothing")).toBe(freshFront);
		expect(knows(front, "foe:mask")).toBe(true);
		expect(knownValid(front.known)).toBe(true);
		expect(knownValid(undefined)).toBe(true);
		expect(knownValid(["nothing"])).toBe(false);
		expect(knownValid(["isle:1", "isle:1"])).toBe(false);
	});

	it("reads an old save", () => {
		const front = backfill(rich);
		expect(front.known).toEqual([
			"foe:raider", "foe:mask", "foe:colossus", "rune:fire", "rune:ice", "rune:bolt", "way:flash", "way:rhythm", "hermit:watch", "hermit:guard",
			"place:altar", "place:crypt", "place:monolith", "place:healer", "place:dock", "place:beacon", "isle:1", "isle:2", "isle:3", "isle:4",
		]);
		expect(backfill(front)).toBe(front);
		expect(backfill(freshFront).known).toEqual(["isle:1"]);
	});
});
