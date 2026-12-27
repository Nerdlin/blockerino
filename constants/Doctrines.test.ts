import { advanceExpedition, freshFront } from "./CampFront";
import { chooseDoctrine, doctrineDue, doctrinesValid, FLASH, flashes, holds, masterExtra, RHYTHM, rhythmSkill } from "./Doctrines";
import { encodeFront, restoreFront } from "./FrontStorage";
import { skillOf } from "./HeroSkill";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

it("asks at the third and at the fifth level of the hall, one of two each time", () => {
	expect([0, 2, 3, 4].map(tier => doctrineDue(freshFront, tier))).toEqual([null, null, 3, 3]);
	const first = chooseDoctrine(freshFront, "thorns");
	expect([doctrineDue(first, 4), doctrineDue(first, 5)]).toEqual([null, 5]);
	// a camp that is higher already is asked for both, one after the other
	expect(doctrineDue(freshFront, 6)).toBe(3);
	const both = chooseDoctrine(first, "runes");
	expect([doctrineDue(both, 6), both.doctrines]).toEqual([null, ["thorns", "runes"]]);
});

it("is chosen for good", () => {
	const front = chooseDoctrine(freshFront, "flash");
	expect(chooseDoctrine(front, "thorns")).toBe(front);
	expect([holds(front, "flash"), holds(front, "thorns")]).toEqual([true, false]);
});

it("belongs to its island: a new shore asks anew, the old one remembers", () => {
	const front = chooseDoctrine({ ...freshFront, boat: true }, "flash");
	const over = advanceExpedition(front, "sail");
	expect(doctrineDue(over, 3)).toBe(3);
	expect(advanceExpedition({ ...chooseDoctrine(over, "thorns"), boat: true, course: 1 }, "sail").doctrines).toEqual(["flash"]);
});

it("is kept in the save, and two answers to one question are not", () => {
	expect(restoreFront(encodeFront(chooseDoctrine(freshFront, "rhythm")), 1).doctrines).toEqual(["rhythm"]);
	expect(doctrinesValid(["flash", "thorns"])).toBe(false);
	expect(restoreFront(encodeFront({ ...freshFront, days: 3, doctrines: ["flash", "thorns"] }), 1)).toMatchObject({ days: 3 });
	expect(restoreFront(encodeFront({ ...freshFront, days: 3, doctrines: ["flash", "thorns"] }), 1).doctrines).toBeUndefined();
});

it("does what it says", () => {
	// the light goes off as the wall sinks below two fifths, not before, not again and not out of a ruin
	expect([flashes(.3, .59), flashes(.59, 1 - FLASH.below), flashes(.7, .8), flashes(.5, 1)]).toEqual([false, true, false, false]);
	const skill = skillOf("silver");
	expect(rhythmSkill(chooseDoctrine(freshFront, "rhythm"), skill).rest).toBe(Math.round(skill.rest * RHYTHM.rest));
	expect(rhythmSkill(freshFront, skill)).toBe(skill);
	const master = chooseDoctrine(freshFront, "runes"), coins = (front: typeof master, n: number) => Array.from({ length: 20 }, (_, day) => n + masterExtra(front, n, day)).reduce((a, b) => a + b, 0);
	expect([coins(freshFront, 3), coins(master, 3), coins(master, 2)]).toEqual([60, 75, 50]);
});
