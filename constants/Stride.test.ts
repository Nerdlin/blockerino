import { RUN_LENGTH, FOLK_RUN, FOOT_STRIDE, RUN_STRIDE, RUN_TURNS, TURNS, legPhase, footStride, runs, strideAt, strideOf } from "./Stride";
import { deerPhase } from "./Deer";
import { HERO_RUN, HERO_TROT } from "./CampWorld";
import { PEOPLE } from "./CampPeople";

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

test("a turn and a new pace carry the planted foot across strips", () => {
	const walk = { start: 4, speed: 1.5, stride: footStride(1.5), phase: 0.18, previous: 0 };
	const phase = legPhase(walk, 5);
	const run = { start: 5, speed: 8, stride: footStride(8), phase, previous: walk.speed / walk.stride };
	expect(legPhase(run, 5)).toBe(phase);
	expect(legPhase(run, 5.4)).toBeCloseTo(legPhase(run, 4.6));
	expect((1 + legPhase(run, 3.2) - legPhase(run, 4)) % 1).toBeCloseTo(0.8 / run.stride);
});

test("a deer carries the same phase when it breaks into a run", () => {
	const walk = deerPhase(0, 1.45, false, 1.7, 2.9, 3.2);
	expect(deerPhase(walk, 0, true, 10, 2.9, 3.2)).toBeCloseTo(0.5);
	expect(deerPhase(walk, 2.4, true, 10, 2.9, 3.2)).toBeCloseTo(0.25);
});

test("a legend and a mount have legs of their own", () => {
	expect(strideOf("hero_legend_silver")).toEqual({ walk: 3.05, run: 6.6 });
	for (const legend of ["fire", "frost", "sun", "void", "toxic"]) {
		const stride = strideOf("hero_legend_" + legend);
		// one leap to a sheet: they all gallop at one pace, and at a trot their legs open wider than the Monarch's
		expect(stride.run).toBe(6.6);
		expect(stride.walk).toBeGreaterThan(3.05);
		const pictures = (HERO_TROT / strideAt(stride.walk, HERO_TROT, TURNS.walk)) * PEOPLE["hero_legend_" + legend].frames;
		expect(pictures).toBeGreaterThan(6);
		expect(pictures).toBeLessThan(11);
		for (const suffix of ["_run", "_idle"]) expect(strideOf("hero_legend_" + legend + suffix)).toEqual(stride);
		expect(strideOf("hero_graze_legend_" + legend)).toEqual(stride);
	}
	expect(strideOf("hero_mount_griffin_flap")).toEqual(strideOf("hero_mount_griffin"));
	for (const length of Object.values(RUN_LENGTH)) {
		expect(footStride(FOLK_RUN, true, length)).toBeCloseTo(length);
		expect(footStride(1.5, true, length)).toBe(FOOT_STRIDE);
	}
	expect(strideOf("hero_legend_silver").run).toBeGreaterThan(strideOf("hero_mount_wolf").run);
});
