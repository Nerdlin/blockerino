import { emptyCamp } from "./Camp";
import { ARCHER_SPRITE, GUARD_LOOK, MONSTER_SPRITE, archerCount, knightCount, monsterCount, residentCount, spriteRects, spriteSize, threatOf, towerPerchRow, villagerLook } from "./CampLife";

describe("camp people", () => {
	it("a camp starts with one villager and gains a second after about twenty-five stones, and no more", () => {
		expect(residentCount({ earned: 0 })).toBe(1);
		expect(residentCount({ earned: 24 })).toBe(1);
		expect(residentCount({ earned: 25 })).toBe(2);
		expect(residentCount({ earned: 5000 })).toBe(2);
		expect(residentCount({ earned: -9 })).toBe(1);
	});

	it("a knight patrols from the first wall level, an archer stands on the tower from its first level, one of each", () => {
		const levels = (wall: number, tower: number) => ({ ...emptyCamp(), levels: { wall, tower, fire: 0, flag: 0 } });
		expect(knightCount(levels(0, 0))).toBe(0);
		expect(knightCount(levels(1, 0))).toBe(1);
		expect(knightCount(levels(3, 0))).toBe(1);
		expect(knightCount(levels(4, 0))).toBe(1);
		expect(knightCount(levels(6, 0))).toBe(1);
		expect(archerCount(levels(0, 0))).toBe(0);
		expect(archerCount(levels(0, 1))).toBe(1);
		expect(archerCount(levels(0, 3))).toBe(1);
		expect(archerCount(levels(0, 4))).toBe(1);
		expect(archerCount(levels(0, 6))).toBe(1);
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
		for (const sprite of [ARCHER_SPRITE, MONSTER_SPRITE]) {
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

	it("put the archers on the top of the tower as it grows", () => {
		expect([1, 2, 3, 6].map(towerPerchRow)).toEqual([13, 12, 12, 10]);
		expect(towerPerchRow(0)).toBe(12);
	});

	it("dress villagers differently and give every monster burning eyes", () => {
		expect(new Set([0, 1, 2, 3, 4, 5].map((i) => villagerLook(i).cloak)).size).toBe(6);
		expect(villagerLook(6)).toEqual(villagerLook(0));
		expect(GUARD_LOOK.head).toBe("helm");
		expect(spriteRects(MONSTER_SPRITE).filter((r) => r[4] === "#FFB02E").length).toBe(2);
	});
});
