import { fitMainMenu } from "./MenuFit";

describe("fitMainMenu", () => {
	it("keeps the scale while the column fits or is not measured yet", () => {
		expect(fitMainMenu(1, 412, 860, 640)).toBe(1);
		expect(fitMainMenu(1.4, 1600, 1100, 0)).toBe(1.4);
		expect(fitMainMenu(1.4, 1600, 1100, 640)).toBe(1.4);
	});

	it("draws a taller column smaller, never below 0.6", () => {
		expect(fitMainMenu(1, 812, 375, 470)).toBeCloseTo(0.76);
		expect(470 * fitMainMenu(1, 812, 375, 470)).toBeLessThanOrEqual(375);
		expect(fitMainMenu(1, 812, 100, 470)).toBe(0.6);
	});
});
