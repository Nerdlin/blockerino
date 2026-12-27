// The prices of the whole camp beside one another, and what a day brings to pay them with. A price that is changed in one place
// has to make sense here: as in Kingdom Two Crowns nothing on the road asks for a cloud of coins.
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

import { BUILDING_COSTS, DISTRICT_COST, farmExtra, FIRST_RUN_BONUS, SERVER_BUILDING_COSTS, SERVER_DISTRICT_COST, STARTER_COINS, stonesForRun } from "./Camp";
import { BANK_PAYS, BEACON_COST, chestCoins, GATE_COST, mineOf, PIER_COINS, SHIP_COINS, STATION_COST, TRADE_COINS } from "./CampFront";
import { STARTER_CHEST } from "./CampWorld";
import { STREWN } from "./CampLayout";
import { FARM_COST, plotCost } from "./Frontier";
import { PLACES, SCYTHE_COST } from "./Farmers";
import { DARK, LIGHT, SIGN_COINS } from "./Isles";
import { initialSiegeState, siegeLines, SIEGE_SHOP, type SiegeState } from "./Siege";
import { catchesOf, TOOL_COST } from "./Works";

const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
const between = (list: readonly number[], from: number, to: number) => {
	expect(Math.min(...list)).toBeGreaterThanOrEqual(from);
	expect(Math.max(...list)).toBeLessThanOrEqual(to);
	expect([...list].sort((a, b) => a - b)).toEqual([...list]);
};

describe("the prices of the camp", () => {
	it("keep to one range: wood is cheap, iron is dear, and only the bomb and the last hall ask for eighteen", () => {
		between(BUILDING_COSTS.wall.slice(0, 2), 1, 3);
		between(BUILDING_COSTS.wall.slice(2), 6, 12);
		between(BUILDING_COSTS.tower, 3, 12);
		between(BUILDING_COSTS.fire, 3, 18);
		between(DISTRICT_COST, 3, 8);
		between([FARM_COST.wheel, FARM_COST.manor], 3, 8);
		between([TOOL_COST.bow, TOOL_COST.hammer, SCYTHE_COST], 2, 4);
		between(BEACON_COST, 3, 9);
		between([LIGHT.coins, DARK.coins], 3, 8);
		expect(STATION_COST).toMatchObject({ westFlag: 4, eastFlag: 4, westShield: 6, eastShield: 6, bomb: 18 });
		expect(plotCost({ cleared: 0, built: 0 }, 2)).toBe(1);
		const all = [...Object.values(BUILDING_COSTS).flat(), ...DISTRICT_COST, ...Object.values(STATION_COST), ...Object.values(TOOL_COST), SCYTHE_COST, ...BEACON_COST, GATE_COST, PIER_COINS, SHIP_COINS, SIGN_COINS,
			mineOf({ island: 2 })!.coins, mineOf({ island: 4 })!.coins, ...Object.values(SIEGE_SHOP)];
		expect(Math.max(...all)).toBe(18);
		expect(all.filter((n) => n > 12)).toEqual([14, 18, 18]);
	});

	it("never ask for more than the server does, so there is always a difference to make up and never one to take", () => {
		for (const id of ["wall", "tower", "fire", "flag"] as const) BUILDING_COSTS[id].forEach((n, i) => expect(n).toBeLessThanOrEqual(SERVER_BUILDING_COSTS[id][i]));
		DISTRICT_COST.forEach((n, i) => expect(n).toBeLessThanOrEqual(SERVER_DISTRICT_COST[i]));
	});
});

/** Coins of a quiet day: the hunt, the merchant's cart less the coin in it, a coin of every farmer, what the level of the farms adds, the banker. */
const day = ({ open = 0, tower = 0, mill = 0, men = 0, bank = 0 }) =>
	catchesOf(open, tower) + TRADE_COINS - 1 + (mill && men && farmExtra(mill)) + men + bank;
/** A sortie of so many nights: four lines a night, half of them rows. */
function sortie(nights: number, mill = 0, farmPay = 0) {
	let state: SiegeState = { ...initialSiegeState({ farmPay }), districts: { mill } };
	for (let i = 0; i < nights * 4; i++) state = siegeLines(state, i % 2, 1 - i % 2);
	return state.coins + stonesForRun(nights) + FIRST_RUN_BONUS;
}

describe("what comes in against what is asked", () => {
	const purse = STARTER_COINS + STREWN.length;
	const first = BUILDING_COSTS.fire[0] + 1 + TOOL_COST.bow + TOOL_COST.hammer + 2 * BUILDING_COSTS.wall[0];
	/** the island in wood: hall, tower, inner and outer walls and lookouts of two levels, the yards begun, two farms, the trees, a squad on each side */
	const wood = sum(BUILDING_COSTS.fire.slice(0, 2)) + 3 * sum(BUILDING_COSTS.tower.slice(0, 2)) + 4 * sum(BUILDING_COSTS.wall.slice(0, 2)) + TOOL_COST.bow + TOOL_COST.hammer
		+ 3 * DISTRICT_COST[0] + 2 * FARM_COST.wheel + 6 + 4 * (SCYTHE_COST + 1) + 2 * STATION_COST.westShield;

	it("the first day pays for the fire, a man, both tools and two walls, and little more", () => {
		expect(purse).toBeGreaterThanOrEqual(first);
		expect(purse + STARTER_CHEST).toBeLessThan(first * 2 + 4);
	});

	it("an island of wood is the work of about a week, sooner with a sortie now and then, and never of two days", () => {
		const early = day({ open: 1 }), later = day({ open: 4, tower: 2, mill: 1, men: 4, bank: 1 });
		const days = (extra: number) => { let has = purse + STARTER_CHEST + chestCoins(1), n = 1; for (; has < wood; n++) has += extra + (n < 4 ? early : later); return n; };
		expect(early).toBeGreaterThanOrEqual(6);
		expect(later).toBeLessThanOrEqual(20);
		expect(days(0)).toBeGreaterThanOrEqual(5);
		expect(days(0)).toBeLessThanOrEqual(9);
		expect(days(sortie(3) / 3)).toBeGreaterThanOrEqual(4);
	});

	it("a sortie is worth a day or two of the camp, also in a rich one", () => {
		const poor = day({ open: 1 }), rich = day({ open: 6, tower: 6, mill: 3, men: 3 * PLACES.mill, bank: BANK_PAYS });
		expect(sortie(3) / poor).toBeGreaterThan(1.5);
		expect(sortie(3) / poor).toBeLessThan(3.5);
		expect(sortie(7, 3, 30) / rich).toBeGreaterThan(1.5);
		expect(sortie(7, 3, 30) / rich).toBeLessThan(3.5);
	});

	it("a farmer has earned his scythe and his coin back within a week", () => {
		expect(SCYTHE_COST + 1).toBeLessThanOrEqual(7);
		expect(day({ mill: 1, men: 4 }) - day({ mill: 1 })).toBeGreaterThanOrEqual(4);
	});

	it("the bomb is two days of a rich camp at the most", () => {
		expect(STATION_COST.bomb).toBeLessThanOrEqual(2 * day({ open: 6, tower: 6, mill: 3, men: 8 }));
	});
});
