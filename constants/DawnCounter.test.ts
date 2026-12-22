import { DAWN, dawnFrame, dawnLength, numeralCells, numeralWidth, roman } from "./DawnCounter";

const at = (ms: number, still = false, from: string | null = "III") => dawnFrame({ from, to: "IV" }, ms, 400, still);
const has = (frame: ReturnType<typeof at>, color: number) => frame.dots.some((d) => d.color === color);
const NIGHT = 0x969dce, GOLD = 0xffcf5e;

it("writes days as Roman numbers", () => {
	expect([1, 4, 9, 14, 40, 99, 444, 3999].map(roman)).toEqual(["I", "IV", "IX", "XIV", "XL", "XCIX", "CDXLIV", "MMMCMXCIX"]);
});
it("has every letter, whole and centred", () => {
	for (const letter of "IVXLCDM") {
		const xs = numeralCells(letter).map((c) => c.x);
		expect(Math.max(...xs) - Math.min(...xs) + 1).toBe(numeralWidth(letter));
		expect(Math.abs(Math.max(...xs) + Math.min(...xs) + 1)).toBeLessThanOrEqual(1);
	}
});
it("comes up as yesterday, turns into today with the bell and goes out", () => {
	expect(at(0).alpha).toBe(0);
	expect(at(DAWN.appear).alpha).toBe(1);
	expect(has(at(DAWN.bell - 1), NIGHT)).toBe(true);
	expect(at(DAWN.bell - 1).dots.some((d) => d.color === GOLD)).toBe(false);
	expect(has(at(DAWN.bell + DAWN.change), NIGHT)).toBe(false);
	expect(has(at(DAWN.bell + DAWN.change), GOLD)).toBe(true);
	expect(at(DAWN.fadeFrom).alpha).toBe(1);
	expect(at((DAWN.fadeFrom + DAWN.length) / 2).alpha).toBeCloseTo(0.5);
	expect(at(DAWN.length).dots).toHaveLength(0);
});
it("does not move at all with reduced motion", () => {
	expect(at(0, true)).toEqual(at(DAWN.stillLength - 1, true));
	expect(at(0, true).alpha).toBe(1);
	expect(at(DAWN.stillLength, true).dots).toHaveLength(0);
});
it("greets a player who has just come in with today's number only", () => {
	expect(has(at(100, false, null), NIGHT)).toBe(false);
	expect(dawnLength({ from: null }, false)).toBeLessThan(DAWN.length);
});
it("keeps to whole pixels and draws a long number small when there is little room", () => {
	const wide = (room: number) => { const d = dawnFrame({ from: "XXXVII", to: "XXXVIII" }, 3000, room, false).dots.filter((r) => r.color === GOLD && r.h !== 1 || r.h === 1); return Math.max(...d.map((r) => r.h)); };
	expect(wide(400)).toBe(2);
	expect(dawnFrame({ from: null, to: "XXXVIII" }, 2000, 90, false).dots.filter((d) => d.color === 0xe8973c).every((d) => d.h === 1)).toBe(true);
	for (const ms of [120, 1300, 1500, 2100, 5300]) for (const d of at(ms).dots) expect([d.x, d.y, d.w, d.h].every(Number.isInteger)).toBe(true);
});
