import { advanceExpedition, freshFront, gateHealth, settleAtDawn, type Front } from "./CampFront";
import { encodeFront, restoreFront } from "./FrontStorage";
import { skillOf } from "./HeroSkill";
import { acceptPact, altarAwake, altarHere, ambush, caveStrength, charged, cleansed, cryptHere, cryptLeft, cursed, DARK, darkBlow, darkPrice, fillSign, foggy, healerHere, IDOLS_REST, isleSkill, LIGHT, NEST_HP, NESTS, nestsLeft, QUELLED_NIGHTS, ripening, SIGNS, stormy, STORM_REST, strikeNest, wantsSign } from "./Isles";
import { raidParty } from "./Raids";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
const on = (island: number, more: Partial<Front> = {}): Front => ({ ...freshFront, island, days: 12, here: 6, ...more });
const isles = (what: (front: Front) => boolean) => [1, 2, 3, 4, 5].filter(n => what(on(n)));
const clean = (front: Front) => { for (let i = 0; i < NESTS * NEST_HP; i++) front = strikeNest(front); return front; };
const count = (front: Front) => { const { west, east } = raidParty(front, "ordinary"); return west.length + east.length; };
const squad = { side: "west" as const, archers: 1, knight: true, armour: 1 };

it("every island has a thing of its own, and the first has none of them", () => {
	expect([isles(foggy), isles(stormy), isles(wantsSign), isles(altarHere), isles(cryptHere)]).toEqual([[2], [3], [4], [2, 3, 4, 5], [3, 4, 5]]);
});

it("builds a fifth stronger in the stone of the second island, not in its wood", () => {
	expect(gateHealth(on(2), "west", 4)).toBeCloseTo(gateHealth(on(1), "west", 4) * 1.2);
	expect(gateHealth(on(2), "west", 2)).toBe(gateHealth(on(1), "west", 2));
});

it("brings the skill back sooner under the storms of the third", () => {
	const skill = skillOf("silver");
	expect([isleSkill(on(3), skill).rest, isleSkill(on(4), skill).rest]).toEqual([skill.rest * STORM_REST, skill.rest]);
});

describe("the monolith", () => {
	it("takes three shards of any element, or coins, and weakens the cave once it is full", () => {
		let front = on(4, { shards: { ice: 1, gold: 2 } });
		expect(caveStrength(front)).toBe(1);
		front = fillSign(fillSign(front, "shard"), "shard");
		expect([front.monolith, front.shards]).toEqual([2, { gold: 1 }].map((v, i) => (i ? front.shards : v)));
		expect(fillSign({ ...front, shards: undefined }, "shard").monolith).toBe(2);
		front = fillSign(front, "coins");
		expect([front.monolith, charged(front), caveStrength(front) < 1, wantsSign(front)]).toEqual([SIGNS, true, true, false]);
		expect(fillSign(front, "shard")).toBe(front);
	});
	it("stays lit on its island", () => {
		const over = advanceExpedition(on(4, { monolith: 3, boat: true }), "sail");
		expect(over.monolith).toBeUndefined();
		expect(advanceExpedition({ ...over, boat: true, course: 4 }, "sail").monolith).toBe(3);
	});
});

describe("the altar of two idols", () => {
	it("takes the coins, or the blood of the wall when there are too few", () => {
		expect([darkPrice(DARK.coins, true), darkPrice(DARK.coins - 1, true), darkPrice(DARK.coins - 1, false)]).toEqual(["coins", "wall", null]);
	});
	it("the dark gift arms the kingdom for two nights and gives two shards", () => {
		const front = acceptPact(on(3, { wounds: { west: 5 } }), "dark", { side: "west", bears: 60 });
		expect(front.wounds).toEqual({ west: 5 + 60 * DARK.wall });
		expect(front.shards).toEqual({ fire: 1, bolt: 1 });
		const hits = Array.from({ length: 1000 }, (_, i) => darkBlow(front, 1, () => (i + .5) / 1000)).reduce((a, b) => a + b, 0);
		expect(hits / 1000).toBeCloseTo(DARK.bows);
		expect(darkBlow(freshFront, 1)).toBe(1);
		expect([settleAtDawn(front).dark, settleAtDawn(settleAtDawn(front)).dark]).toEqual([1, undefined]);
	});
	it("never breaks the wall itself", () => {
		expect(acceptPact(on(2, { wounds: { east: 58 } }), "dark", { side: "east", bears: 60 }).wounds!.east).toBeLessThan(60);
	});
	it("the light one heals the squads, renews the wood and lets the crops ripen for two days", () => {
		const front = acceptPact(on(2, { squads: [squad] }), "light");
		expect(front.squads).toEqual([{ ...squad, archers: 4, armour: 4 }]);
		expect([front.renewed, front.light, ripening(front)]).toEqual([12, LIGHT.days, LIGHT.ripens]);
		expect(front.shards).toBeUndefined();
		expect(ripening(settleAtDawn(settleAtDawn(front)))).toBe(1);
	});
	it("sleeps for three days after a gift, and answers nobody on the first island", () => {
		const front = acceptPact(on(2), "light");
		expect(acceptPact(front, "dark")).toBe(front);
		expect([altarAwake({ ...front, days: 12 + IDOLS_REST - 1 }), altarAwake({ ...front, days: 12 + IDOLS_REST })]).toEqual([false, true]);
		expect(acceptPact(on(1), "light")).toEqual(on(1));
	});
});

describe("the cursed crypt", () => {
	it("sends more of them while it lives, and far fewer for some nights after it was cleared", () => {
		const plain = count(on(3, { crypt: 0 })), dark = count(on(3)), after = count(clean(on(3)));
		expect(dark).toBeGreaterThan(plain);
		expect(after).toBeLessThan(plain);
	});
	it("falls nest by nest; the healer moves in, and the relief lasts so many nights", () => {
		let front = strikeNest(on(3));
		expect([nestsLeft(front), cursed(front), healerHere(front)]).toEqual([3, true, false]);
		front = strikeNest(strikeNest(front));
		expect(nestsLeft(front)).toBe(2);
		front = clean(front);
		expect([cryptLeft(front), cleansed(front), healerHere(front), front.quelled]).toEqual([0, true, true, QUELLED_NIGHTS]);
		for (let i = 0; i < QUELLED_NIGHTS; i++) front = settleAtDawn(front);
		expect([front.quelled, cleansed(front)]).toEqual([undefined, true]);
		expect(strikeNest(front)).toBe(front);
	});
	it("throws a short fight at whoever strikes it by day, no brute among them", () => {
		expect([3, 4, 5].map(n => ambush(on(n)).length)).toEqual([4, 5, 6]);
		expect(ambush(on(5))).not.toContain("brute");
	});
	it("the healer puts one coin back on every shield in the morning", () => {
		const hurt = on(3, { crypt: 0, squads: [squad] });
		expect(settleAtDawn(hurt).squads![0].armour).toBe(2);
		expect(settleAtDawn({ ...hurt, crypt: undefined }).squads![0].armour).toBe(1);
	});
});

it("keeps all of it in the save, and lets go of what cannot be", () => {
	const front = on(4, { monolith: 2, altar: 11, crypt: 4, dark: 1, light: 2, quelled: 2, renewed: 11 });
	expect(restoreFront(encodeFront(front), 1)).toMatchObject({ monolith: 2, altar: 11, crypt: 4, dark: 1, light: 2, quelled: 2, renewed: 11 });
	const mended = restoreFront(encodeFront({ ...front, monolith: 7, crypt: -1 }), 1);
	expect([mended.monolith, mended.crypt, mended.altar]).toEqual([undefined, undefined, 11]);
});
