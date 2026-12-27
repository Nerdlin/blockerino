import { freshFront, settleAtDawn } from "./CampFront";
import { skillOf, skillReady, spendSkill } from "./HeroSkill";
import { bringGift, countFeats, featsOf, giftOf, HASTE_MOST, HASTE_MS, NO_FEATS, spendSupply, STRONG, SUPPLIES } from "./SortieGift";
import { challenges } from "./i18n/challenges";

const T = 1_800_000_000_000, skill = skillOf("silver");
const play = (moves: [lines: number, combo: number][]) => moves.reduce((feats, [lines, combo]) => countFeats(feats, lines, combo), NO_FEATS);

describe("what a sortie brings into the camp", () => {
	it("counts big clears and long combos, and nothing else", () => {
		expect(play([[0, 0], [1, 1], [1, 2], [0, 9]])).toEqual(NO_FEATS);
		expect(play([[2, 2], [3, 5], [1, 6]])).toEqual({ clears: 4, combos: 2 });
		// a move without a feat leaves the very same thing, so nothing is written for it
		expect(countFeats(NO_FEATS, 1, 1)).toBe(NO_FEATS);
	});

	it("brings the skill back sooner for every feat, up to a bound", () => {
		expect(giftOf({ clears: 2, combos: 1 }, false)).toEqual({ haste: 3 * HASTE_MS });
		expect(giftOf({ clears: 99, combos: 99 }, false).haste).toBe(HASTE_MOST);
		const spent = spendSkill(freshFront, skill, T);
		const helped = bringGift(spent, giftOf({ clears: 2, combos: 1 }, false));
		expect([9001, 9000].map(left => skillReady(helped.skill, skill, T + skill.rest - left))).toEqual([false, true]);
		expect(bringGift(spent, giftOf(NO_FEATS, true))).toBe(spent);
	});

	it("sends one supply after a strong sortie only: walls for clears, arrows for combos, a volley for both", () => {
		expect(giftOf({ clears: STRONG - 1, combos: 0 }, true).supply).toBeUndefined();
		expect(giftOf({ clears: STRONG, combos: 0 }, true).supply).toBe("walls");
		expect(giftOf({ clears: 1, combos: STRONG }, true).supply).toBe("arrows");
		expect(giftOf({ clears: 5, combos: 4 }, true).supply).toBe("volley");
		// without an engine nobody could throw it
		expect(giftOf({ clears: 5, combos: 4 }, false).supply).toBe("walls");
		expect(featsOf({ clears: 5, combos: 4 })).toBeGreaterThanOrEqual(STRONG);
	});

	it("there is room for one, it serves one night, and a night of truce leaves it there", () => {
		const one = bringGift(freshFront, { haste: 0, supply: "arrows" }), other = bringGift(one, { haste: 0, supply: "walls" });
		expect(other.supply).toBe("walls");
		expect(bringGift(other, { haste: 0 }).supply).toBe("walls");
		expect(spendSupply(other, true)).toBe(other);
		expect(spendSupply(other, false).supply).toBeUndefined();
		expect(settleAtDawn(other).supply).toBe("walls");
	});

	it("has a name and a line of words for each in both languages", () => {
		for (const id of SUPPLIES) for (const words of [challenges.en, challenges.ru] as Record<string, string>[]) {
			expect(words[`camp.supply.${id}`]).toBeTruthy();
			expect(words[`camp.supply.${id}.about`]).toBeTruthy();
		}
	});
});
