import { FOLK_RUN, FOOT_STRIDE, RUN_STRIDE, RUN_TURNS, TURNS, footStride, runs, strideAt, strideOf } from "./Stride";
import { HERO_RUN } from "./CampWorld";

test("at a walking pace the step is the drawn one, so the feet stand still on the ground", () => {
	expect(strideAt(FOOT_STRIDE, 1.5, TURNS.foot)).toBe(FOOT_STRIDE);
	expect(strideAt(strideOf("hero_mount_chestnut").walk, 5, TURNS.walk)).toBe(2.2);
});

test("at a run the step grows, and the legs never turn over faster than the eye can follow", () => {
	for (const speed of [9, 14, 16]) expect(speed / strideAt(FOOT_STRIDE, speed, TURNS.foot)).toBeLessThanOrEqual(TURNS.foot + 1e-9);
});

test("a man in no hurry walks, and one in a hurry runs: his legs never whirl", () => {
	for (const speed of [1.5, 2, 4]) expect([runs(speed), speed / footStride(speed) <= TURNS.foot + 1e-9]).toEqual([false, true]);
	for (const speed of [6, 8, 9, 11, 13, 14]) {
		const pictures = speed / footStride(speed) * 8;
		expect(runs(speed)).toBe(true);
		expect(pictures).toBeGreaterThanOrEqual(10);
		expect(pictures).toBeLessThanOrEqual(12 + 1e-9);
	}
	expect(14 / footStride(14)).toBeCloseTo(RUN_TURNS[1]);
	// at the pace of the folk the foot that is down stands still on the ground
	expect(footStride(FOLK_RUN)).toBeCloseTo(RUN_STRIDE);
	expect(FOLK_RUN).toBeLessThan(HERO_RUN);
	// whoever has no sheet of a run lengthens his step
	expect(14 / footStride(14, false)).toBeCloseTo(TURNS.foot);
});

test("a legend and a mount have legs of their own", () => {
	expect(strideOf("hero_legend_silver")).toEqual(strideOf("hero_legend_fire"));
	expect(strideOf("hero_legend_silver").run).toBeGreaterThan(strideOf("hero_mount_wolf").run);
});
