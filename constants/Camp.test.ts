import {
	BUILDING_COSTS,
	bonusCoins,
	coinBonusAtLevel,
	coinBonusPercent,
	BUILDING_IDS,
	CAMP_MAX_LEVEL,
	START_PERK_EXCLUDE,
	bonusAtLevel,
	canUpgrade,
	earnStones,
	emptyCamp,
	nextCost,
	normalizeCamp,
	siegeBonuses,
	stonesForRun,
	upgradeBuilding,
} from "./Camp";

describe("camp stones", () => {
	it("pays one stone per night survived", () => {
		expect(stonesForRun(0)).toBe(0);
		expect(stonesForRun(4)).toBe(4);
		expect(stonesForRun(-3)).toBe(0);
		expect(stonesForRun(NaN)).toBe(0);
	});

	it("adds to what can be spent and to what was ever earned", () => {
		const camp = earnStones(earnStones(emptyCamp(), 3), 2);
		expect(camp.stones).toBe(5);
		expect(camp.earned).toBe(5);
		const same = earnStones(camp, 0);
		expect(same).toBe(camp);
	});
});

describe("buildings", () => {
	it("get dearer with every level", () => {
		for (const id of BUILDING_IDS) {
			const [a, b, c] = BUILDING_COSTS[id];
			expect(a).toBeLessThan(b);
			expect(b).toBeLessThan(c);
		}
	});

	it("need the stones, and spend them", () => {
		const poor = earnStones(emptyCamp(), 3);
		expect(canUpgrade(poor, "wall")).toBe(false);
		expect(upgradeBuilding(poor, "wall")).toEqual({ ok: false, camp: poor, reason: "stones" });
		const rich = earnStones(emptyCamp(), 10);
		const result = upgradeBuilding(rich, "wall");
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.camp.levels.wall).toBe(1);
			expect(result.camp.stones).toBe(10 - BUILDING_COSTS.wall[0]);
			expect(result.camp.earned).toBe(10);
			expect(rich.levels.wall).toBe(0);
		}
	});

	it("stop at level 3", () => {
		let camp = earnStones(emptyCamp(), 500);
		for (let i = 0; i < CAMP_MAX_LEVEL; i++) {
			const result = upgradeBuilding(camp, "tower");
			expect(result.ok).toBe(true);
			if (result.ok) camp = result.camp;
		}
		expect(camp.levels.tower).toBe(CAMP_MAX_LEVEL);
		expect(nextCost(camp, "tower")).toBeNull();
		expect(upgradeBuilding(camp, "tower")).toEqual({ ok: false, camp, reason: "max" });
	});

	it("all together are within reach: roughly forty runs of four nights", () => {
		const total = BUILDING_IDS.reduce((sum, id) => sum + BUILDING_COSTS[id].reduce((a, b) => a + b, 0), 0);
		expect(total).toBeGreaterThan(100);
		expect(total / 4).toBeLessThan(60);
	});
});

describe("what the camp gives a run", () => {
	it("gives nothing to an empty camp", () => {
		expect(siegeBonuses(emptyCamp())).toEqual({ firstNightExtra: 0, freePicks: 0, calmHands: 0 });
	});

	it("grows with the levels", () => {
		const levels = (wall: number, tower: number, fire: number) => ({ ...emptyCamp(), levels: { wall, tower, fire, flag: 0 } });
		expect(siegeBonuses(levels(1, 1, 1))).toEqual({ firstNightExtra: 2, freePicks: 1, calmHands: 1 });
		expect(siegeBonuses(levels(3, 3, 3))).toEqual({ firstNightExtra: 6, freePicks: 2, calmHands: 3 });
		expect(bonusAtLevel("wall", 2)).toBe(4);
		expect(bonusAtLevel("flag", 3)).toBe(0);
		expect(bonusAtLevel("fire", 99)).toBe(3);
	});

	it("keeps the sweep out of the free picks (the board is empty then)", () => {
		expect(START_PERK_EXCLUDE).toContain("sweep");
	});
});

describe("reading a saved camp", () => {
	it("starts empty for nothing or junk", () => {
		expect(normalizeCamp(null)).toEqual(emptyCamp());
		expect(normalizeCamp("camp")).toEqual(emptyCamp());
		expect(normalizeCamp(7)).toEqual(emptyCamp());
	});

	it("keeps good values and fixes bad ones", () => {
		const camp = normalizeCamp({ stones: 12.9, earned: 3, levels: { wall: 2, tower: 9, fire: -1, flag: "x", extra: 5 } });
		expect(camp.stones).toBe(12);
		expect(camp.earned).toBe(12);
		expect(camp.levels).toEqual({ wall: 2, tower: 3, fire: 0, flag: 0 });
	});
});

describe("what the camp gives the whole game", () => {
	it("adds a share of shop coins from the campfire and nothing without it", () => {
		const withFire = (fire: number) => ({ ...emptyCamp(), levels: { wall: 3, tower: 3, fire, flag: 3 } });
		expect(coinBonusPercent(emptyCamp())).toBe(0);
		expect([0, 1, 2, 3].map((fire) => coinBonusPercent(withFire(fire)))).toEqual([0, 5, 10, 15]);
		expect([0, 1, 2, 3, 9, -1].map(coinBonusAtLevel)).toEqual([0, 5, 10, 15, 15, 0]);
	});

	it("rounds the extra coins down and never goes below zero", () => {
		expect(bonusCoins(100, 10)).toBe(10);
		expect(bonusCoins(19, 10)).toBe(1);
		expect(bonusCoins(9, 10)).toBe(0);
		expect(bonusCoins(0, 15)).toBe(0);
		expect(bonusCoins(-50, 15)).toBe(0);
		expect(bonusCoins(200, 0)).toBe(0);
	});

	it("touches only coins: the camp has no part in a rating or a score", () => {
		const fs = require("fs");
		const path = require("path");
		const source = fs.readFileSync(path.join(__dirname, "Camp.ts"), "utf8");
		expect(source).not.toMatch(/elo|leaderboard|highscore/i);
	});
});
