import fs from "fs";
import path from "path";
import { SIEGE_EVENT_ORDER, siegeEventAt, siegeEventIndex } from "./SiegeEvent";

describe("the Siege week", () => {
	it("changes on Monday 00:00 UTC and cycles through the three rules", () => {
		expect(siegeEventIndex(new Date("2026-01-05T00:00:00Z"))).toBe(0);
		expect(siegeEventIndex(new Date("2026-01-11T23:59:59Z"))).toBe(0);
		expect(siegeEventIndex(new Date("2026-01-12T00:00:00Z"))).toBe(1);
		expect(siegeEventAt(new Date("2026-01-05T10:00:00Z")).id).toBe("doubleStones");
		expect(siegeEventAt(new Date("2026-01-12T10:00:00Z")).id).toBe("fastNights");
		expect(siegeEventAt(new Date("2026-01-19T10:00:00Z")).id).toBe("longDays");
		expect(siegeEventAt(new Date("2026-01-26T10:00:00Z")).id).toBe("doubleStones");
	});

	it("counts the days left, today included", () => {
		expect(siegeEventAt(new Date("2026-01-05T00:00:00Z")).daysLeft).toBe(7);
		expect(siegeEventAt(new Date("2026-01-08T15:00:00Z")).daysLeft).toBe(4);
		expect(siegeEventAt(new Date("2026-01-11T23:00:00Z")).daysLeft).toBe(1);
	});

	it("gives each rule its effect", () => {
		const at = (iso: string) => siegeEventAt(new Date(iso));
		expect(at("2026-01-05T00:00:00Z")).toMatchObject({ stoneMultiplier: 2, nightShift: 0 });
		expect(at("2026-01-12T00:00:00Z")).toMatchObject({ stoneMultiplier: 1.5, nightShift: -2 });
		expect(at("2026-01-19T00:00:00Z")).toMatchObject({ stoneMultiplier: 1, nightShift: 3 });
	});

	it("survives odd dates", () => {
		expect(siegeEventIndex(new Date(NaN))).toBe(0);
		expect(siegeEventIndex(new Date("2020-01-01T00:00:00Z"))).toBe(0);
		expect(SIEGE_EVENT_ORDER).toHaveLength(3);
	});

	it("is the same week the server counts", () => {
		const sql = fs.readFileSync(path.join(__dirname, "..", "supabase", "siege-pending", "20261204100000_siege_event_push.sql"), "utf8");
		expect(sql).toContain("DATE '2026-01-05'");
		expect(sql).toContain("ARRAY['doubleStones', 'fastNights', 'longDays']");
	});
});
