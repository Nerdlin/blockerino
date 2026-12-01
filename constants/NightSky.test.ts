import { GameModeType } from "@/hooks/useAppState";
import { hasNight, nightDepth, nightOverlayOpacity, NIGHT_STEPS, starCount } from "./NightSky";

describe("night sky", () => {
	it("starts as day and never goes below it", () => {
		expect(nightDepth(GameModeType.Classic, 0)).toBe(0);
		expect(nightDepth(GameModeType.Classic, -50)).toBe(0);
		expect(nightDepth(GameModeType.Classic, NaN)).toBe(0);
	});

	it("deepens with the score and stops at full night", () => {
		let last = 0;
		for (const score of [200, 1000, 3000, 6000, 8000, 50000]) {
			const depth = nightDepth(GameModeType.Classic, score);
			expect(depth).toBeGreaterThanOrEqual(last);
			expect(depth).toBeLessThanOrEqual(1);
			last = depth;
		}
		expect(nightDepth(GameModeType.Classic, 8000)).toBe(1);
		expect(nightDepth(GameModeType.Classic, 50000)).toBe(1);
	});

	it("is noticeable early in a run", () => {
		expect(nightDepth(GameModeType.Classic, 1500)).toBeGreaterThanOrEqual(0.3);
	});

	it("asks more of Chaos than of Classic", () => {
		expect(nightDepth(GameModeType.Chaos, 5000)).toBeLessThan(nightDepth(GameModeType.Classic, 5000));
	});

	it("only changes in whole steps", () => {
		for (const score of [123, 777, 2468, 5000]) {
			const depth = nightDepth(GameModeType.Classic, score) * NIGHT_STEPS;
			expect(Math.abs(depth - Math.round(depth))).toBeLessThan(1e-9);
		}
	});

	it("leaves the other modes in daylight", () => {
		for (const mode of [GameModeType.DailyPuzzle, GameModeType.TimeAttack, GameModeType.MoveLimit, GameModeType.Rescue, GameModeType.ComboTrial, GameModeType.Level]) {
			expect(nightDepth(mode, 99999)).toBe(0);
			expect(hasNight(mode)).toBe(false);
		}
		expect(hasNight(GameModeType.Classic)).toBe(true);
		expect(hasNight(GameModeType.Chaos)).toBe(true);
	});

	it("keeps the board readable and the star count within bounds", () => {
		expect(nightOverlayOpacity(1)).toBeLessThanOrEqual(0.5);
		expect(nightOverlayOpacity(-1)).toBe(0);
		expect(starCount(0, false)).toBe(0);
		expect(starCount(1, false)).toBe(22);
		expect(starCount(1, true)).toBe(8);
	});
});
