import { freshFront, type Front } from "./CampFront";
import { LEGENDS } from "./Legends";
import { castSpell, chargeAt, chargeValid, hastenSkill, rallied, skillOf, skillReady, SKILLS, spellBite, spellPace, spendSkill, ZEAL_MOST, ZEAL_SHARE } from "./HeroSkill";
import { challenges } from "./i18n/challenges";
import { RAID_MS } from "./Raids";
import { restoreFront, encodeFront } from "./FrontStorage";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const T = 1_800_000_000_000;
const cast = (legend: string, x = 300, to = x) => castSpell(skillOf(legend), x, to, T);

describe("the skill of the rider", () => {
	it("belongs to every Legend, no two alike, with a name and a line of words in both languages", () => {
		expect(Object.keys(SKILLS).sort()).toEqual([...LEGENDS].sort());
		expect(new Set(Object.values(SKILLS).map(s => s.kind)).size).toBe(LEGENDS.length);
		for (const { kind } of Object.values(SKILLS)) for (const words of [challenges.en, challenges.ru] as Record<string, string>[]) {
			expect(words[`camp.skill.${kind}`]).toBeTruthy();
			expect(words[`camp.skill.${kind}.about`].length).toBeLessThan(110);
		}
		// somebody of a later version, or a rider without a Legend, has the king's own
		expect(skillOf("none").kind).toBe("cry");
		expect(skillOf(undefined).kind).toBe("cry");
	});

	it("comes at most twice in a night", () => {
		for (const { rest, lasts } of Object.values(SKILLS)) {
			expect(rest).toBeGreaterThan(RAID_MS.ordinary);
			expect(lasts).toBeLessThan(rest / 5);
		}
	});

	it("is ready at first, is spent by one press, and fills again with time", () => {
		const skill = skillOf("silver");
		expect(skillReady(undefined, skill, T)).toBe(true);
		const front = spendSkill(freshFront, skill, T);
		expect(chargeAt(front.skill, skill, T)).toBe(0);
		expect(chargeAt(front.skill, skill, T + skill.rest / 2)).toBeCloseTo(.5);
		// a second press before that does nothing
		expect(spendSkill(front, skill, T + skill.rest - 1)).toBe(front);
		expect(skillReady(front.skill, skill, T + skill.rest)).toBe(true);
		// a clock set back by a year does not lock it for a year
		expect(chargeAt(front.skill, skill, T - 3e10)).toBe(0);
		expect(skillReady(hastenSkill(front, skill.rest).skill, skill, T - 3e10)).toBe(true);
	});

	it("comes back sooner after a sortie, and what is left over is kept for the next time, up to a bound", () => {
		const skill = skillOf("frost"), spent = spendSkill(freshFront, skill, T);
		const sooner = hastenSkill(spent, 20000);
		expect(skillReady(sooner.skill, skill, T + 29999)).toBe(false);
		expect(skillReady(sooner.skill, skill, T + 30000)).toBe(true);
		const over = hastenSkill(sooner, 39000);
		expect(skillReady(over.skill, skill, T)).toBe(true);
		// the next wait is shorter by what this one did not need, once
		const again = spendSkill(over, skill, T);
		expect(skillReady(again.skill, skill, T + skill.rest - 9001)).toBe(false);
		expect(skillReady(again.skill, skill, T + skill.rest - 9000)).toBe(true);
		expect(spendSkill(again, skill, T + skill.rest).skill).toEqual({ at: T + 2 * skill.rest, zeal: 9000 });
		expect(hastenSkill(over, 1e9).skill!.zeal).toBe(ZEAL_MOST);
		expect(spendSkill(hastenSkill(freshFront, 1e9), skill, T).skill!.zeal).toBe(skill.rest * ZEAL_SHARE);
		expect(hastenSkill(spent, 0)).toBe(spent);
		// one who has never used it is no worse off for a sortie
		expect(skillReady(hastenSkill(freshFront, 3000).skill, skill, T)).toBe(true);
	});

	it("is kept in the save, and a broken one is left out alone", () => {
		const front: Front = { ...freshFront, days: 3, skill: { at: T, zeal: 500 }, supply: "walls" };
		expect(restoreFront(encodeFront(front), T)).toMatchObject({ days: 3, skill: { at: T, zeal: 500 }, supply: "walls" });
		const bad = restoreFront(encodeFront({ ...front, skill: { at: -5 }, supply: "gold" as never }), T);
		expect(bad.days).toBe(3);
		expect(bad.skill).toBeUndefined();
		expect(bad.supply).toBeUndefined();
		expect(chargeValid({ at: 1.5 })).toBe(false);
	});
});

describe("what it does to them", () => {
	it("the cry reaches the archers near him, for as long as it lasts, and hurts nobody", () => {
		const spell = cast("silver");
		expect(rallied(spell, 330, T + 5000)).toBe(true);
		expect(rallied(spell, 345, T + 100)).toBe(false);
		expect(rallied(spell, 300, spell.until)).toBe(false);
		expect(rallied(null, 300, T)).toBe(false);
		expect(spellBite(spell, "raider", 301, T + 100, undefined)).toBe(0);
		expect(spellPace(spell, "raider", 301, T + 100)).toBe(1);
	});

	it("frost: frozen beside him, slow further off, the brute only slower, the flyer not at all", () => {
		const spell = cast("frost");
		expect(spellPace(spell, "raider", 304, T + 500)).toBe(0);
		expect(spellPace(spell, "raider", 304, T + 3000)).toBe(.4);
		expect(spellPace(spell, "mask", 314, T + 500)).toBe(.4);
		expect(spellPace(spell, "raider", 317, T + 500)).toBe(1);
		expect(spellPace(spell, "brute", 301, T + 500)).toBe(.65);
		expect(spellPace(spell, "flyer", 301, T + 500)).toBe(1);
		expect(spellPace(spell, "raider", 304, spell.until)).toBe(1);
	});

	it("the flame runs outward and burns everybody once", () => {
		const spell = cast("fire");
		expect(spellBite(spell, "raider", 312, T + 300, undefined)).toBe(0);
		expect(spellBite(spell, "raider", 312, T + 800, undefined)).toBe(2);
		expect(spellBite(spell, "brute", 288, T + 800, undefined)).toBe(3);
		expect(spellBite(spell, "raider", 312, T + 900, T + 800)).toBe(0);
		expect(spellBite(spell, "raider", 315, T + 1400, undefined)).toBe(0);
	});

	it("the cloud bites again and again, but never for a whole raid", () => {
		const spell = cast("toxic");
		let last: number | undefined, blows = 0;
		for (let t = T; t < spell.until + 3000; t += 50) if (spellBite(spell, "raider", 303, t, last)) { blows++; last = t; }
		expect(blows).toBe(5);
		expect(spellBite(spell, "raider", 308, T + 1000, undefined)).toBe(0);
	});

	it("the shadow dazes whoever it rides through, on its own way only", () => {
		const spell = cast("void", 300, 287);
		expect(spellPace(spell, "raider", 290, T + 100)).toBe(0);
		expect(spellPace(spell, "raider", 304, T + 100)).toBe(1);
		expect(spellPace(spell, "brute", 290, T + 1500)).toBe(1);
		expect(spellBite(spell, "raider", 290, T + 50, undefined)).toBe(1);
		expect(spellBite(spell, "raider", 304, T + 50, undefined)).toBe(0);
	});

	it("the morning light blinds them for a moment", () => {
		const spell = cast("sun");
		expect(spellPace(spell, "hunter", 310, T + 1000)).toBe(0);
		expect(spellPace(spell, "hunter", 310, T + 2000)).toBe(.6);
		expect(spellBite(spell, "flyer", 310, T + 10, undefined)).toBe(1);
	});

	it("never does the work of an army: one use kills no more than a few plain raiders", () => {
		for (const legend of LEGENDS) {
			const spell = cast(legend);
			let last: number | undefined, hurt = 0;
			for (let t = T; t < spell.until; t += 50) { const n = spellBite(spell, "brute", 301, t, last); if (n) { hurt += n; last = t; } }
			expect(hurt).toBeLessThanOrEqual(5);
		}
	});
});
