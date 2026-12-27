import { advanceExpedition, bombNeeds, freshFront, settleAtDawn, type Front } from "./CampFront";
import { CALL, COLOSSUS_HP, colossusComes, colossusDown, colossusLeft, deepBlow, FIST, hurtColossus, phaseOf, SKILL_BLOW } from "./Colossus";
import { encodeFront, restoreFront } from "./FrontStorage";
import { SKILLS, spellPace, spellBite, type Spell } from "./HeroSkill";
import { hpOf, raidParty, STONE_BLOW } from "./Raids";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
const last: Front = { ...freshFront, island: 5, days: 40, here: 7 };

it("comes on the last island only, with a red moon or with the revenge, until he is down", () => {
	expect([1, 2, 3, 4, 5].filter(island => colossusComes({ ...last, island }, "blood"))).toEqual([5]);
	expect(["ordinary", "blood", "wrath", "rest"].filter(moon => colossusComes(last, moon))).toEqual(["blood", "wrath"]);
	expect(colossusComes({ ...last, colossus: 0 }, "blood")).toBe(false);
	// he is no part of the ordinary count: he walks beside the raid
	expect(Object.values(raidParty(last, "blood")).flat()).not.toContain("colossus");
});

it("has two halves: in the second he strikes harder and sooner, and calls for help", () => {
	expect([phaseOf(COLOSSUS_HP), phaseOf(COLOSSUS_HP / 2 + 1), phaseOf(COLOSSUS_HP / 2)]).toEqual([1, 1, 2]);
	expect(FIST.ms[2]).toBeLessThan(FIST.ms[1]);
	expect(FIST.blow[2]).toBeGreaterThan(FIST.blow[1]);
	expect(FIST.blow[1]).toBeGreaterThan(STONE_BLOW);
	expect(CALL.guests.length).toBeGreaterThan(2);
});

it("bears more than any brute, and what has a rune in it goes twice as deep", () => {
	expect(hpOf("colossus")).toBeGreaterThan(hpOf("brute", 40));
	expect([deepBlow(1, "fire"), deepBlow(1, "ice"), deepBlow(2, "bolt"), deepBlow(1, "gold"), deepBlow(1, undefined)]).toEqual([2, 2, 4, 1, 1]);
});

it("every skill of a Legend hurts him, by a measure of its own", () => {
	for (const { kind, lasts } of Object.values(SKILLS)) {
		expect(SKILL_BLOW[kind]).toBeGreaterThanOrEqual(5);
		const spell: Spell = { id: 1000, kind, x: 50, to: 60, until: 1000 + lasts };
		expect(spellBite(spell, "colossus", 50, 1900, undefined)).toBe(0);
		// a great one is slowed, never frozen like a small one
		expect(spellPace(spell, "colossus", 50, 1500)).toBeGreaterThan(0);
	}
});

it("remembers half of a night's blows, and stays down once he has fallen", () => {
	const hurt = hurtColossus(last, 40);
	expect(colossusLeft(hurt)).toBe(50);
	expect(colossusLeft(settleAtDawn(hurt))).toBe(70);
	const dead = hurtColossus(hurt, 99);
	expect([colossusDown(dead), colossusLeft(settleAtDawn(dead))]).toEqual([true, 0]);
	expect(hurtColossus(dead, 5)).toBe(dead);
	expect(restoreFront(encodeFront(dead), 1).colossus).toBe(0);
	expect(advanceExpedition({ ...dead, boat: true, course: 1 }, "sail").colossus).toBe(0);
});

it("keeps the last cave: no bomb goes past him", () => {
	const ready: Front = { ...last, hp: { west: 0, east: 0 }, squads: [{ side: "east", archers: 4, knight: true, armour: 2 }] };
	expect(bombNeeds(ready, 6)).toEqual(["colossus"]);
	expect(bombNeeds({ ...ready, colossus: 0 }, 6)).toEqual([]);
	expect(bombNeeds({ ...ready, island: 4 }, 6)).toEqual([]);
});
