jest.mock("./Supabase", () => ({ supabase: { rpc: jest.fn() } }));
jest.mock("./AccountSession", () => ({ getAccountSession: jest.fn() }));

import { WINTER_END, WINTER_GAMES_PER_DAY, WINTER_START, WINTER_STEPS, isWinterEventActive, parseWinterState, winterDaysLeft } from "./WinterEvent";
import fs from "fs";
import path from "path";

describe("winter event", () => {
	it("is active from 10 December 2026 to 15 January 2027 only", () => {
		expect(isWinterEventActive(Date.parse("2026-12-09T23:59:59Z"))).toBe(false);
		expect(isWinterEventActive(Date.parse("2026-12-10T00:00:00Z"))).toBe(true);
		expect(isWinterEventActive(Date.parse("2027-01-15T23:59:59Z"))).toBe(true);
		expect(isWinterEventActive(Date.parse("2027-01-16T00:00:00Z"))).toBe(false);
	});

	it("counts the last day as one day left", () => {
		expect(winterDaysLeft(Date.parse("2027-01-15T12:00:00Z"))).toBe(1);
		expect(winterDaysLeft(Date.parse("2027-02-01T00:00:00Z"))).toBe(0);
	});

	it("mirrors the step table of the migration", () => {
		const sql = fs.readFileSync(path.join(__dirname, "../supabase/migrations/20261209110000_winter_event.sql"), "utf8");
		const rows = [...sql.matchAll(/\((\d), (\d+), (\d+), (\d+), ARRAY\[(.*?)\]::text\[\]\)/g)].map((m) => ({
			stars: Number(m[2]), coins: Number(m[3]), keys: Number(m[4]),
			items: m[5] ? m[5].split(",").map((s) => s.trim().replace(/'/g, "")) : [],
		}));
		expect(rows).toEqual(WINTER_STEPS);
		const dates = [...sql.matchAll(/timestamptz '(\S+) 00:00:00\+00'/g)].map((m) => Date.parse(`${m[1]}T00:00:00Z`));
		expect(dates).toEqual([WINTER_START, WINTER_END]);
		expect(Number(/c_games_per_day CONSTANT integer := (\d+)/.exec(sql)?.[1])).toBe(WINTER_GAMES_PER_DAY);
	});

	it("can be finished by an ordinary player and pays nothing into the Siege", () => {
		const days = (WINTER_END - Date.parse("2026-12-24T00:00:00Z")) / 86_400_000;
		expect(WINTER_STEPS[WINTER_STEPS.length - 1].stars / days).toBeLessThanOrEqual(2);
		expect(fs.readFileSync(path.join(__dirname, "../supabase/migrations/20261209110000_winter_event.sql"), "utf8")).not.toMatch(/siege|stones|nights/i);
	});

	it("reads the server answer and falls back to the local table", () => {
		const parsed = parseWinterState({ status: "ok", stars: 7, steps: [{ i: 1, stars: 3, coins: 400, keys: 2, items: [], claimed: false, ready: false }] });
		expect(parsed).toMatchObject({ stars: 7 });
		expect(parsed?.steps).toHaveLength(1);
		expect(parseWinterState({ status: "ok", stars: 5 })?.steps.map((s) => s.ready)).toEqual([true, false, false, false, false]);
		expect(parseWinterState({ status: "guest" })).toBeNull();
	});
});
