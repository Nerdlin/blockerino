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
	stonePriceAtLevel,
	BUILDING_IDS,
	CAMP_MAX_LEVEL,
	canUpgrade,
	earnStones,
	emptyCamp,
	nextCost,
	normalizeCamp,
	siegeBonuses,
	castleTier,
	farmExtra,
	towerPace,
	wallStrength,
	stonesForRun,
	upgradeBuilding,
} from "./Camp";

describe("camp stones", () => {
	it("pays two stones per night survived", () => {
		expect(stonesForRun(0)).toBe(0);
		expect(stonesForRun(4)).toBe(8);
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
	it("get dearer with every level, and the banner goes up with the hall for nothing", () => {
		expect(new Set(BUILDING_COSTS.flag)).toEqual(new Set([0]));
		for (const id of ["wall", "tower", "fire"] as const) {
			const costs = BUILDING_COSTS[id];
			expect(costs).toHaveLength(CAMP_MAX_LEVEL);
			for (let i = 1; i < costs.length; i++) expect(costs[i]).toBeGreaterThan(costs[i - 1]);
		}
	});

	it("need the stones, and spend them", () => {
		const poor = earnStones(emptyCamp(), 2);
		expect(canUpgrade(poor, "tower")).toBe(false);
		expect(upgradeBuilding(poor, "tower")).toEqual({ ok: false, camp: poor, reason: "stones" });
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

	it("all together, the best of each kind, are the work of a campaign and not of an evening (constants/Prices.test.ts has the days)", () => {
		const total = BUILDING_IDS.reduce((sum, id) => sum + BUILDING_COSTS[id].reduce((a, b) => a + b, 0), 0);
		expect(total).toBeGreaterThan(120);
		expect(total).toBeLessThan(200);
		// the first level of anything is within one or two runs
		for (const id of BUILDING_IDS) expect(BUILDING_COSTS[id][0]).toBeLessThanOrEqual(6);
	});
});

describe("what the camp gives a run", () => {
	const levels = (wall: number, tower: number, fire: number) => ({ ...emptyCamp(), levels: { wall, tower, fire, flag: 0 } });
	const nothing = { firstNightExtra: 0, lighterRubble: 0, runeHaste: 0, calmHands: 0, skillHaste: 0, farmCoins: 0 };

	it("gives nothing to an empty camp", () => {
		expect(siegeBonuses(emptyCamp())).toEqual(nothing);
	});

	it("grows with the levels of each kind", () => {
		const at = [0, 1, 2, 3, 4, 5, 6].map((level) => siegeBonuses(levels(level, level, level)));
		expect(at.map((it) => it.firstNightExtra)).toEqual([0, 2, 4, 6, 8, 10, 12]);
		expect(at.map((it) => it.lighterRubble)).toEqual([0, 0, 0, 1, 1, 1, 2]);
		expect(at.map((it) => it.runeHaste)).toEqual([0, 10, 20, 30, 40, 50, 60]);
		expect(at.map((it) => it.calmHands)).toEqual([0, 1, 2, 3, 3, 4, 4]);
		expect(at.map((it) => it.skillHaste)).toEqual([0, 10, 20, 30, 40, 50, 60]);
		expect([0, 1, 2, 3, 9].map((farm) => siegeBonuses(emptyCamp(), farm).farmCoins)).toEqual([0, 10, 20, 30, 30]);
		expect(siegeBonuses(levels(99, -1, NaN))).toEqual({ ...nothing, firstNightExtra: 12, lighterRubble: 2 });
	});

	it("makes the walls stronger, the archers quicker and the harvest richer in the camp", () => {
		expect([0, 1, 6, 9].map(wallStrength)).toEqual([1, 1.03, 1.18, 1.18]);
		expect([0, 1, 6, -2].map(towerPace)).toEqual([1, .97, .82, 1]);
		expect([0, 1, 2, 3, 7].map(farmExtra)).toEqual([0, 1, 1, 2, 2]);
	});

	it("never needs the banner for the castle", () => {
		const tier = (wall: number, tower: number, fire: number, flag: number) => castleTier({ wall, tower, fire, flag });
		expect(tier(0, 0, 0, 0)).toBe(0);
		expect(tier(6, 6, 6, 0)).toBe(6);
		expect(tier(3, 3, 3, 0)).toBe(3);
		// the banner may still help, as before
		expect(tier(1, 1, 1, 6)).toBe(3);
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

describe("what a finished game pays", () => {
	const camp = (wall: number, tower: number, fire: number, flag: number) => ({ ...emptyCamp(), levels: { wall, tower, fire, flag } });

	it("the banner makes a stone cheaper by 5 coins a level, down to 120", () => {
		expect([0, 1, 2, 3, 4, 5, 6].map(stonePriceAtLevel)).toEqual([150, 145, 140, 135, 130, 125, 120]);
		expect(stonePriceAtLevel(99)).toBe(120);
		expect(stonePriceAtLevel(NaN)).toBe(150);
	});

	it("adds the campfire's share of the score coins and nothing of the walls or towers", () => {
		expect(campPayout(camp(3, 5, 2, 0), 100, 40)).toEqual({ extra: 10 });
		expect(campPayout(camp(6, 6, 0, 6), 100, 40)).toEqual({ extra: 0 });
		expect(campPayout(emptyCamp(), 100, 40)).toEqual({ extra: 0 });
	});

	it("never pays a bonus on a game that paid nothing", () => {
		expect(bonusCoins(0, 60)).toBe(0);
		expect(campPayout(camp(6, 6, 6, 6), 0, 0).extra).toBe(0);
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
