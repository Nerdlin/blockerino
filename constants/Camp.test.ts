import {
	dailyBonusAtLevel,
	STYLE_COSTS,
	buyStyle,
	defaultStyles,
	ownedStylesOf,
	styleBonusPercent,
	styleCost,
	stylesOf,
	wearStyle,
	BUILDING_COSTS,
	bonusCoins,
	campPayout,
	coinBonusAtLevel,
	coinBonusPercent,
	firstGameCoins,
	firstGameCoinsAtLevel,
	medalBonusAtLevel,
	medalBonusPercent,
	stonePriceAtLevel,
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
	it("pays three stones per night survived", () => {
		expect(stonesForRun(0)).toBe(0);
		expect(stonesForRun(4)).toBe(12);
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
			const costs = BUILDING_COSTS[id];
			expect(costs).toHaveLength(CAMP_MAX_LEVEL);
			for (let i = 1; i < costs.length; i++) expect(costs[i]).toBeGreaterThan(costs[i - 1]);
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

	it("stop at the top level (six)", () => {
		expect(CAMP_MAX_LEVEL).toBe(6);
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

	it("all together are a goal of months, not days: about 880 stones, some 220 runs of four nights", () => {
		const total = BUILDING_IDS.reduce((sum, id) => sum + BUILDING_COSTS[id].reduce((a, b) => a + b, 0), 0);
		expect(total).toBeGreaterThan(700);
		expect(total).toBeLessThan(1000);
		// the first level of anything is within one or two runs
		for (const id of BUILDING_IDS) expect(BUILDING_COSTS[id][0]).toBeLessThanOrEqual(6);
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
		expect(siegeBonuses(levels(6, 6, 6))).toEqual({ firstNightExtra: 12, freePicks: 3, calmHands: 4 });
		expect(bonusAtLevel("wall", 2)).toBe(4);
		expect(bonusAtLevel("flag", 3)).toBe(0);
		expect(bonusAtLevel("fire", 99)).toBe(4);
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
		expect(camp.levels).toEqual({ wall: 2, tower: 6, fire: 0, flag: 0 });
	});
});

describe("what the camp gives the whole game", () => {
	it("adds a share of shop coins from the campfire and nothing without it", () => {
		const withFire = (fire: number) => ({ ...emptyCamp(), levels: { wall: 3, tower: 3, fire, flag: 3 } });
		expect(coinBonusPercent(emptyCamp())).toBe(0);
		expect([0, 1, 2, 3].map((fire) => coinBonusPercent(withFire(fire)))).toEqual([0, 5, 10, 15]);
		expect([0, 1, 2, 3, 6, 9, -1].map(coinBonusAtLevel)).toEqual([0, 5, 10, 15, 30, 30, 0]);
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

describe("a bonus from every building", () => {
	const camp = (wall: number, tower: number, fire: number, flag: number) => ({ ...emptyCamp(), levels: { wall, tower, fire, flag } });

	it("the tower pays more on medal coins, the wall on the first game of a day", () => {
		expect([0, 1, 2, 3, 4, 5, 6].map((tower) => medalBonusPercent(camp(0, tower, 0, 0)))).toEqual([0, 10, 20, 30, 40, 50, 60]);
		expect([0, 1, 2, 3, 4, 5, 6].map((wall) => firstGameCoins(camp(wall, 0, 0, 0)))).toEqual([0, 10, 20, 30, 45, 60, 80]);
		expect(firstGameCoinsAtLevel(99)).toBe(80);
		expect(medalBonusAtLevel(-3)).toBe(0);
	});

	it("the banner makes a stone cheaper by 5 coins a level, down to 120", () => {
		expect([0, 1, 2, 3, 4, 5, 6].map(stonePriceAtLevel)).toEqual([150, 145, 140, 135, 130, 125, 120]);
		expect(stonePriceAtLevel(99)).toBe(120);
		expect(stonePriceAtLevel(NaN)).toBe(150);
	});

	it("adds up the extra coins of one finished game", () => {
		// score coins 100, medal coins 40; fire 10% -> 10, tower 50% -> 20, wall 30 on the first game of the day
		const built = camp(3, 5, 2, 0);
		expect(campPayout(built, 100, 40, true)).toEqual({ extra: 10 + 20 + 30, firstGame: true });
		expect(campPayout(built, 100, 40, false)).toEqual({ extra: 10 + 20, firstGame: false });
		expect(campPayout(emptyCamp(), 100, 40, true)).toEqual({ extra: 0, firstGame: false });
		expect(campPayout(built, 0, 0, false).extra).toBe(0);
	});

	it("never pays a bonus on a game that paid nothing", () => {
		expect(bonusCoins(0, 60)).toBe(0);
		expect(campPayout(camp(6, 6, 6, 6), 0, 0, false).extra).toBe(0);
	});
});

describe("camp looks", () => {
	it("start classic on every building and own nothing", () => {
		expect(emptyCamp().styles).toEqual({ wall: "classic", tower: "classic", fire: "classic", flag: "classic" });
		expect(emptyCamp().ownedStyles).toEqual([]);
	});

	it("are bought for one building with stones, put on at once, and only once", () => {
		const camp = { ...emptyCamp(), stones: 35, earned: 35 };
		const bought = buyStyle(camp, "tower", "ember");
		expect(bought.ok).toBe(true);
		if (bought.ok) {
			expect(bought.camp.stones).toBe(5);
			expect(bought.camp.styles).toEqual({ wall: "classic", tower: "ember", fire: "classic", flag: "classic" });
			expect(bought.camp.ownedStyles).toEqual(["tower:ember"]);
			expect(buyStyle(bought.camp, "tower", "ember")).toEqual({ ok: false, camp: bought.camp, reason: "owned" });
			// the same look of another building is another purchase
			expect(buyStyle(bought.camp, "wall", "ember")).toMatchObject({ ok: false, reason: "stones" });
		}
		expect(buyStyle(camp, "tower", "classic")).toEqual({ ok: false, camp, reason: "unknown" });
		expect(buyStyle(camp, "moat" as never, "ember")).toEqual({ ok: false, camp, reason: "unknown" });
	});

	it("can be worn only on the building they were bought for, and classic always", () => {
		const camp = { ...emptyCamp(), ownedStyles: ["wall:jade"], styles: { ...defaultStyles(), wall: "jade" as const } };
		expect(wearStyle(camp, "wall", "classic").styles.wall).toBe("classic");
		expect(wearStyle(camp, "tower", "jade").styles.tower).toBe("classic");
		expect(wearStyle(camp, "wall", "ember").styles.wall).toBe("jade");
		expect(wearStyle({ ...camp, styles: defaultStyles() }, "wall", "jade").styles.wall).toBe("jade");
	});

	it("are read from storage safely", () => {
		expect(ownedStylesOf(["wall:ember", "wall:ember", "tower:classic", "moat:ember", "fire:neon", 4, "flag:jade"])).toEqual(["wall:ember", "flag:jade"]);
		expect(ownedStylesOf("wall:ember")).toEqual([]);
		expect(stylesOf({ wall: "ember", tower: "jade" }, ["wall:ember"])).toEqual({ wall: "ember", tower: "classic", fire: "classic", flag: "classic" });
		expect(stylesOf(null, [])).toEqual(defaultStyles());
		expect(normalizeCamp({ styles: { fire: "jade" }, ownedStyles: ["fire:jade"] }).styles.fire).toBe("jade");
		expect(normalizeCamp({ styles: { fire: "jade" } }).styles.fire).toBe("classic");
	});

	it("add a percent of score coins for each one owned", () => {
		const camp = { ...emptyCamp(), ownedStyles: ["wall:ember", "tower:jade"] };
		expect(styleBonusPercent(camp)).toBe(2);
		expect(coinBonusPercent(camp)).toBe(2);
		expect(coinBonusPercent(emptyCamp())).toBe(0);
	});

	it("cost 25, 30, 25 and 20 stones by building", () => {
		expect(STYLE_COSTS).toEqual({ wall: 25, tower: 30, fire: 25, flag: 20 });
		expect(styleCost("wall", "classic")).toBe(0);
		expect(styleCost("tower", "jade")).toBe(30);
	});
});

describe("the banner and the daily reward", () => {
	it("adds five coins per level", () => {
		expect([0, 1, 3, 6].map(dailyBonusAtLevel)).toEqual([0, 5, 15, 30]);
		expect(dailyBonusAtLevel(99)).toBe(30);
		expect(dailyBonusAtLevel(NaN)).toBe(0);
	});
});
