import { freshFront, settleAtDawn } from "./CampFront";
import { skillOf, skillReady, spendSkill, ZEAL_MOST } from "./HeroSkill";
import { bringGift, cardsValid, countFeats, featsOf, giftOf, giftWords, HASTE_MOST, HASTE_MS, NO_FEATS, pickCard, spendSupply, STRONG, SUPPLIES, type Card } from "./SortieGift";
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

	const supplies = (cards: Card[] | undefined) => cards?.flatMap(card => card.t === "supply" ? [card.supply] : []);
	it("lays out three cards after a strong sortie only: the shard, the supply it has earned, and another way", () => {
		expect(giftOf({ clears: STRONG - 1, combos: 0 }, true).cards).toBeUndefined();
		const cards = giftOf({ clears: STRONG, combos: 0 }, true, ["ice", "bolt"]).cards!;
		expect(cards).toHaveLength(3);
		// the element he has won last
		expect(cards[0]).toEqual({ t: "shard", rune: "bolt" });
		expect(supplies(cards)).toEqual(["walls", "arrows"]);
		expect(supplies(giftOf({ clears: 1, combos: STRONG }, true).cards)).toEqual(["arrows", "walls"]);
		expect(supplies(giftOf({ clears: 5, combos: 4 }, true).cards)).toEqual(["walls", "volley"]);
		// without an engine nobody could throw it
		expect(supplies(giftOf({ clears: 5, combos: 4 }, false).cards)).toEqual(["walls", "arrows"]);
		expect(featsOf({ clears: 5, combos: 4 })).toBeGreaterThanOrEqual(STRONG);
		// nothing won: any element, by chance
		expect([0, .3, .6, .99].map(n => (giftOf({ clears: STRONG, combos: 0 }, false, [], () => n).cards![0] as { rune: string }).rune)).toEqual(["fire", "ice", "bolt", "gold"]);
	});

	it("one tap takes one card and the others are gone; the shards of the board are his in any case", () => {
		const laid = bringGift(freshFront, giftOf({ clears: STRONG, combos: 0 }, false, ["fire", "gold"]));
		expect(laid.shards).toEqual({ fire: 1, gold: 1 });
		expect(laid.cards).toHaveLength(3);
		expect(laid.supply).toBeUndefined();
		const shard = pickCard(laid, 0), supply = pickCard(laid, 2);
		expect(shard.shards).toEqual({ fire: 1, gold: 2 });
		expect([shard.cards, supply.cards]).toEqual([undefined, undefined]);
		expect(supply.supply).toBe("arrows");
		expect(pickCard(shard, 0)).toBe(shard);
		// a weak sortie does not take the cards of the one before away
		expect(bringGift(laid, { haste: 0 }).cards).toBe(laid.cards);
		expect(cardsValid(laid.cards)).toBe(true);
		expect(cardsValid([{ t: "shard", rune: "mud" } as never])).toBe(false);
	});

	it("a supply serves one night, and a night of truce leaves it there", () => {
		const other = { ...freshFront, supply: "walls" as const };
		expect(bringGift(other, { haste: 0 }).supply).toBe("walls");
		expect(spendSupply(other, true)).toBe(other);
		expect(spendSupply(other, false).supply).toBeUndefined();
		expect(settleAtDawn(other).supply).toBe("walls");
	});

	it("tells what it has brought", () => {
		expect(giftWords({ haste: 9000, won: ["ice", "ice"] }, (key, values) => key + ":" + values?.n)).toEqual(["siege.shards:2", "siege.haste:9"]);
		expect(giftWords({ haste: 0 }, key => key)).toEqual([]);
	});

	it("has a name and a line of words for each in both languages", () => {
		for (const id of SUPPLIES) for (const words of [challenges.en, challenges.ru] as Record<string, string>[]) {
			expect(words[`camp.supply.${id}`]).toBeTruthy();
			expect(words[`camp.supply.${id}.about`]).toBeTruthy();
		}
	});
});

it("counts the feats for more with a higher hall", () => {
	const haste = (clears: number, hall: number) => giftOf({ clears, combos: 0 }, false, [], () => 0, hall).haste;
	expect([0, 1, 3, 6].map((hall) => haste(2, hall))).toEqual([6000, 6600, 7800, 9600]);
	// never more than the rider can hold
	expect([0, 1, 3, 6, 9].map((hall) => haste(99, hall))).toEqual([HASTE_MOST, 49500, 58500, ZEAL_MOST, ZEAL_MOST]);
});
