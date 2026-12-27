jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("./Supabase", () => ({ supabase: { rpc: jest.fn() } }));

import fs from "fs";
import path from "path";
import { BUILDING_IDS, emptyCamp, SERVER_BUILDING_COSTS, SERVER_DISTRICT_COST, STYLE_COSTS } from "./Camp";
import { addServerStones, importServerCamp, parsePlayerCamp, parseServerCamp } from "./CampApi";
import { supabase } from "./Supabase";

const SQL = fs.readFileSync(path.join(__dirname, "..", "supabase", "migrations", "20261202110000_siege_camps.sql"), "utf8");

describe("the server's camp answer", () => {
	it("reads a camp with its levels, price and daily limit", () => {
		const server = parseServerCamp({ status: "ok", stones: 12, earned: 30, levels: { wall: 2, tower: 0, fire: 1, flag: 3 }, bought_today: 1, buy_limit: 3, stone_price: 150 });
		expect(server).toEqual({ camp: { stones: 12, earned: 30, levels: { wall: 2, tower: 0, fire: 1, flag: 3 }, styles: { wall: "classic", tower: "classic", fire: "classic", flag: "classic" }, ownedStyles: [], hero: { legend: "silver", mount: "chestnut", cape: "red", body: "human", outfit: "king", weapon: "sword" }, ownedHero: [] }, boughtToday: 1, buyLimit: 3, stonePrice: 150 });
	});

	it("fixes odd values and falls back on the known price and limit", () => {
		const server = parseServerCamp({ status: "ok", stones: -4, earned: "x", levels: { wall: 9, tower: "a" } });
		expect(server?.camp).toEqual({ stones: 0, earned: 0, levels: { wall: 6, tower: 0, fire: 0, flag: 0 }, styles: { wall: "classic", tower: "classic", fire: "classic", flag: "classic" }, ownedStyles: [], hero: { legend: "silver", mount: "chestnut", cape: "red", body: "human", outfit: "king", weapon: "sword" }, ownedHero: [] });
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
			camp: { name: "Ann", hasCamp: true, earned: 20, levels: { wall: 1, tower: 2, fire: 0, flag: 3 }, styles: { wall: "classic", tower: "classic", fire: "classic", flag: "classic" }, hero: { legend: "silver", mount: "chestnut", cape: "red", body: "human", outfit: "king", weapon: "sword" }, bestNights: 11 },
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
	it("has the building prices the client knows of", () => {
		for (const id of BUILDING_IDS) {
			const match = new RegExp(String.raw`WHEN '${id}' THEN \(ARRAY\[([\d, ]+)\]\)`).exec(SQL);
			expect(match).not.toBeNull();
			expect(match![1].split(",").map((n) => Number(n.trim()))).toEqual([...SERVER_BUILDING_COSTS[id]]);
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

describe("camp looks and chest stones", () => {
	const CHEST_SQL = fs.readFileSync(path.join(__dirname, "..", "supabase", "migrations", "20261203100000_chest_camp_stones.sql"), "utf8");

	it("reads the looks worn and owned from the server, and ignores junk", () => {
		const server = parseServerCamp({ status: "ok", stones: 3, earned: 9, levels: {}, styles: { wall: "ember", tower: "jade", fire: "neon", flag: "ember" }, owned_styles: ["wall:ember", "tower:jade", "fire:neon", "junk"] });
		// flag:ember is worn but not owned, fire:neon is no look: both fall back to classic
		expect(server?.camp.styles).toEqual({ wall: "ember", tower: "jade", fire: "classic", flag: "classic" });
		expect(server?.camp.ownedStyles).toEqual(["wall:ember", "tower:jade"]);
		expect(parseServerCamp({ status: "ok", styles: 7 })?.camp.styles.wall).toBe("classic");
		const profile = parsePlayerCamp({ status: "ok", name: "Cy", has_camp: true, earned: 3, levels: {}, styles: { wall: "jade", tower: "ember" }, best_nights: 2 });
		expect(profile.kind === "ok" && profile.camp.styles).toEqual({ wall: "jade", tower: "ember", fire: "classic", flag: "classic" });
	});

	it("has the same look prices", () => {
		expect(SQL).toContain("WHEN p_style IN ('ember', 'jade', 'bone', 'royal', 'crystal') THEN CASE p_building WHEN 'wall' THEN 25 WHEN 'tower' THEN 30 WHEN 'fire' THEN 25 ELSE 20 END");
		expect(STYLE_COSTS).toEqual({ wall: 25, tower: 30, fire: 25, flag: 20 });
	});

	it("keeps the look functions behind a sign-in", () => {
		for (const fn of ["camp_buy_style(text, text)", "camp_set_style(text, text)"]) {
			expect(SQL).toContain(`REVOKE ALL ON FUNCTION public.${fn} FROM PUBLIC, anon;`);
		}
	});

	it("drops one stone from a small chest and three from a big one", () => {
		expect(CHEST_SQL).toContain("CASE p_size WHEN 'small' THEN 1 WHEN 'big' THEN 3 ELSE 0 END");
	});
});

describe("the daily reward bonus", () => {
	it("is five coins per banner level in the migration too", () => {
		const sql = fs.readFileSync(path.join(__dirname, "..", "supabase", "migrations", "20261203110000_camp_daily_bonus.sql"), "utf8");
		expect(sql).toContain("SELECT 5 * flag FROM public.siege_camps");
		expect(sql).toContain("public.streak_reward_coins(v_streak) + public.camp_daily_bonus(auth.uid())");
	});
});

describe("moving in and being paid once", () => {
	const REPAIR = fs.readFileSync(path.join(__dirname, "..", "supabase", "migrations", "20261224120000_siege_camp_import_grants.sql"), "utf8");
	const rpc = supabase.rpc as jest.Mock;

	it("names the arguments as the migration does", async () => {
		rpc.mockResolvedValue({ data: null, error: null });
		await addServerStones(7, "request-1");
		await importServerCamp({ ...emptyCamp(), districts: { mill: 1 }, ownedStyles: ["wall:jade"] });
		for (const [fn, args] of rpc.mock.calls as [string, Record<string, unknown>][]) {
			const signature = new RegExp(String.raw`create or replace function public\.${fn}\(([\s\S]*?)\)\s*returns`).exec(REPAIR)![1];
			expect(Object.keys(args).sort()).toEqual([...signature.matchAll(/p_\w+/g)].map((m) => m[0]).sort());
		}
		expect(rpc.mock.calls[1][1]).toMatchObject({ p_districts: { mill: 1 }, p_owned_styles: ["wall:jade"], p_owned_hero: [] });
	});

	it("moves the coins of a guest in although his buildings cost him less than the server thinks", async () => {
		rpc.mockClear();
		rpc.mockResolvedValue({ data: null, error: null });
		await importServerCamp({ ...emptyCamp(), stones: 12, earned: 20, levels: { ...emptyCamp().levels, wall: 2 }, districts: { mill: 1 } });
		// the server leaves no more coins than `earned` less what is built: 4 + 10 for the wall, 5 for the farm
		expect(rpc.mock.calls[0][1]).toMatchObject({ p_stones: 12, p_earned: 4 + 10 + 5 + 12 });
	});

	it("values a district as the client knows", () => {
		const totals = [0, 1, 2].map((level) => SERVER_DISTRICT_COST.slice(0, level + 1).reduce((sum, price) => sum + price, 0));
		expect(REPAIR).toContain(`(array[${totals.join(", ")}])[v_level]`);
	});
});
