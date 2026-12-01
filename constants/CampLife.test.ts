import { emptyCamp } from "./Camp";
import { ARCHER_SPRITE, KNIGHT_FRAMES, KNIGHT_SPRITE, MONSTER_FRAMES, MONSTER_SPRITE, archerCount, knightCount, monsterCount, residentCount, spriteRects, spriteSize, threatOf, towerPerchRow, villagerFrames, villagerSprite } from "./CampLife";

describe("camp people", () => {
	it("a camp starts with one villager and gains one for about fifteen stones, up to three", () => {
		expect(residentCount({ earned: 0 })).toBe(1);
		expect(residentCount({ earned: 14 })).toBe(1);
		expect(residentCount({ earned: 15 })).toBe(2);
		expect(residentCount({ earned: 40 })).toBe(3);
		expect(residentCount({ earned: 5000 })).toBe(3);
		expect(residentCount({ earned: -9 })).toBe(1);
	});

	it("a knight patrols from the first wall level, an archer stands on the tower from its first level, two of each from level four", () => {
		const levels = (wall: number, tower: number) => ({ ...emptyCamp(), levels: { wall, tower, fire: 0, flag: 0 } });
		expect(knightCount(levels(0, 0))).toBe(0);
		expect(knightCount(levels(1, 0))).toBe(1);
		expect(knightCount(levels(3, 0))).toBe(1);
		expect(knightCount(levels(4, 0))).toBe(2);
		expect(knightCount(levels(6, 0))).toBe(2);
		expect(archerCount(levels(0, 0))).toBe(0);
		expect(archerCount(levels(0, 1))).toBe(1);
		expect(archerCount(levels(0, 3))).toBe(1);
		expect(archerCount(levels(0, 4))).toBe(2);
		expect(archerCount(levels(0, 6))).toBe(2);
	});
});

describe("the night coming", () => {
	it("is none right after a night and full on the move before the next", () => {
		expect(threatOf(10, 10)).toBe(0);
		expect(threatOf(5, 10)).toBeCloseTo(0.5);
		expect(threatOf(1, 10)).toBeCloseTo(0.9);
		expect(threatOf(0, 10)).toBe(1);
		expect(threatOf(14, 10)).toBe(0);
		expect(threatOf(3, 0)).toBe(0);
		expect(threatOf(NaN, 10)).toBe(0);
	});

	it("gathers monsters only when the night is near, more as it nears", () => {
		expect(monsterCount(0)).toBe(0);
		expect(monsterCount(0.5)).toBe(0);
		let last = 0;
		for (const threat of [0.55, 0.7, 0.85, 1]) {
			const n = monsterCount(threat);
			expect(n).toBeGreaterThanOrEqual(last);
			last = n;
		}
		expect(monsterCount(0.55)).toBe(1);
		expect(monsterCount(1)).toBe(4);
		expect(monsterCount(9)).toBe(4);
		expect(monsterCount(NaN)).toBe(0);
	});
});

describe("sprites", () => {
	it("turn into whole, visible rectangles inside their own size", () => {
		for (const sprite of [villagerSprite(0), villagerSprite(5), villagerSprite(9), KNIGHT_SPRITE, ARCHER_SPRITE, MONSTER_SPRITE]) {
			const { w, h } = spriteSize(sprite);
			const rects = spriteRects(sprite);
			expect(rects.length).toBeGreaterThan(3);
			for (const [x, y, rw, rh, color] of rects) {
				expect(x).toBeGreaterThanOrEqual(0);
				expect(y).toBeGreaterThanOrEqual(0);
				expect(x + rw).toBeLessThanOrEqual(w);
				expect(y + rh).toBeLessThanOrEqual(h);
				expect(color).toMatch(/^#[0-9A-F]{6}$/i);
			}
		}
	});

	it("have a second frame of the same size for walking", () => {
		for (const [a, b] of [villagerFrames(2), KNIGHT_FRAMES, MONSTER_FRAMES]) {
			expect(spriteSize(a)).toEqual(spriteSize(b));
			expect(JSON.stringify(spriteRects(a))).not.toBe(JSON.stringify(spriteRects(b)));
		}
	});

	it("put the archers on the top of the tower as it grows", () => {
		expect([1, 2, 3, 6].map(towerPerchRow)).toEqual([12, 9, 6, 6]);
		expect(towerPerchRow(0)).toBe(12);
	});

	it("give villagers different tunics and every monster red eyes", () => {
		const tunic = (i: number) => spriteRects(villagerSprite(i)).map((r) => r[4]).join();
		expect(new Set([0, 1, 2, 3, 4, 5].map(tunic)).size).toBe(6);
		expect(spriteRects(MONSTER_SPRITE).filter((r) => r[4] === "#FF3B3B").length).toBe(2);
	});
});
