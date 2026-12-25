import { dayLabel, dayNumber, dayStarts } from "./ChatDays";

// local time on purpose: the tests must hold in whatever zone the machine lives
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).toISOString();
const label = (iso: string, now: string, language: "ru" | "en") => dayLabel(dayNumber(iso)!, dayNumber(now)!, language);

it("names the days the way people do, in both languages", () => {
	const now = at(2026, 12, 25, 9);
	const cases = [
		[at(2026, 12, 25, 0, 1), "Сегодня", "Today"],
		[at(2026, 12, 24, 23, 59), "Вчера", "Yesterday"],
		[at(2026, 12, 20), "20 декабря", "20 December"],
		[at(2026, 11, 22), "22 ноября 2026", "22 November 2026"],
		[at(2025, 5, 1), "1 мая 2025", "1 May 2025"],
	] as const;
	for (const [when, ru, en] of cases) expect([label(when, now, "ru"), label(when, now, "en")]).toEqual([ru, en]);
});

it("crosses the new year: yesterday stays yesterday, older days show their year", () => {
	const now = at(2027, 1, 1, 0, 30);
	expect(label(at(2026, 12, 31, 23, 50), now, "ru")).toBe("Вчера");
	expect(label(at(2026, 12, 30), now, "ru")).toBe("30 декабря 2026");
});

it("counts by the calendar of the device, not by UTC and not by 24 hours", () => {
	// a minute apart, yet two different days
	expect(dayNumber(at(2026, 3, 10, 0, 0))! - dayNumber(at(2026, 3, 9, 23, 59))!).toBe(1);
	expect(dayNumber(at(2026, 3, 10, 0, 0))).toBe(dayNumber(at(2026, 3, 10, 23, 59)));
	// every day of a year is one after another, whatever the clocks do in spring and autumn
	for (let d = 1; d < 365; d++) expect(dayNumber(new Date(2026, 0, d + 1))! - dayNumber(new Date(2026, 0, d))!).toBe(1);
});

it("opens each day once, and does not trip over a message without a date", () => {
	const messages = [
		{ id: 1, at: at(2026, 12, 20, 10) }, { id: 2, at: at(2026, 12, 20, 11) }, { id: 3, at: "" },
		{ id: 4, at: at(2026, 12, 24, 1) }, { id: 5, at: at(2026, 12, 25, 1) }, { id: 6, at: at(2026, 12, 25, 2) },
	];
	expect([...dayStarts(messages).keys()]).toEqual([1, 4, 5]);
	expect(dayStarts([]).size).toBe(0);
	expect(dayNumber("not a date")).toBeNull();
});
