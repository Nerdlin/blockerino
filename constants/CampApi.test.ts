jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("./Supabase", () => ({ supabase: { rpc: jest.fn() } }));

import fs from "fs";
import path from "path";
import { BUILDING_COSTS, BUILDING_IDS } from "./Camp";
import { parsePlayerCamp, parseServerCamp } from "./CampApi";

const SQL = fs.readFileSync(path.join(__dirname, "..", "supabase", "migrations", "20261202110000_siege_camps.sql"), "utf8");

describe("the server's camp answer", () => {
	it("reads a camp with its levels, price and daily limit", () => {
		const server = parseServerCamp({ status: "ok", stones: 12, earned: 30, levels: { wall: 2, tower: 0, fire: 1, flag: 3 }, bought_today: 1, buy_limit: 3, stone_price: 150 });
		expect(server).toEqual({ camp: { stones: 12, earned: 30, levels: { wall: 2, tower: 0, fire: 1, flag: 3 } }, boughtToday: 1, buyLimit: 3, stonePrice: 150 });
	});

	it("fixes odd values and falls back on the known price and limit", () => {
		const server = parseServerCamp({ status: "ok", stones: -4, earned: "x", levels: { wall: 9, tower: "a" } });
		expect(server?.camp).toEqual({ stones: 0, earned: 0, levels: { wall: 3, tower: 0, fire: 0, flag: 0 } });
		expect(server?.buyLimit).toBe(3);
		expect(server?.stonePrice).toBe(150);
	});

	it("is nothing for a refusal, a missing camp or junk", () => {
		expect(parseServerCamp({ status: "none" })).toBeNull();
		expect(parseServerCamp({ status: "not_enough", stones: 1 })).toBeNull();
		expect(parseServerCamp(null)).toBeNull();
		expect(parseServerCamp("camp")).toBeNull();
	});
});

describe("another player's camp", () => {
	it("reads a camp, an empty camp, a hidden one and a missing player", () => {
		expect(parsePlayerCamp({ status: "ok", name: "Ann", has_camp: true, earned: 20, levels: { wall: 1, tower: 2, fire: 0, flag: 3 }, best_nights: 11 })).toEqual({
			kind: "ok",
			camp: { name: "Ann", hasCamp: true, earned: 20, levels: { wall: 1, tower: 2, fire: 0, flag: 3 }, bestNights: 11 },
		});
		const empty = parsePlayerCamp({ status: "ok", name: "Bob", has_camp: false });
		expect(empty.kind === "ok" && empty.camp.hasCamp).toBe(false);
		expect(parsePlayerCamp({ status: "hidden", name: "Cy" })).toEqual({ kind: "hidden" });
		expect(parsePlayerCamp({ status: "not_found" })).toEqual({ kind: "not_found" });
		expect(parsePlayerCamp({ status: "ok" })).toEqual({ kind: "error" });
		expect(parsePlayerCamp(undefined)).toEqual({ kind: "error" });
	});
});

describe("the migration and the client agree", () => {
	it("has the same building prices", () => {
		for (const id of BUILDING_IDS) {
			const match = new RegExp(String.raw`WHEN '${id}' THEN \(ARRAY\[(\d+), (\d+), (\d+)\]\)`).exec(SQL);
			expect(match).not.toBeNull();
			expect([Number(match![1]), Number(match![2]), Number(match![3])]).toEqual([...BUILDING_COSTS[id]]);
		}
	});

	it("sells a stone for 150 coins, three a day", () => {
		expect(SQL).toMatch(/camp_stone_price\(\) RETURNS integer LANGUAGE sql IMMUTABLE AS \$\$ SELECT 150 \$\$/);
		expect(SQL).toMatch(/camp_stone_daily_limit\(\) RETURNS integer LANGUAGE sql IMMUTABLE AS \$\$ SELECT 3 \$\$/);
	});

	it("keeps the table closed and the functions behind a sign-in", () => {
		expect(SQL).toContain("REVOKE ALL ON public.siege_camps FROM anon, authenticated;");
		for (const fn of ["camp_get()", "camp_add_stones(integer)", "camp_upgrade(text)", "camp_buy_stones(integer)"]) {
			expect(SQL).toContain(`REVOKE ALL ON FUNCTION public.${fn} FROM PUBLIC, anon;`);
		}
	});
});
