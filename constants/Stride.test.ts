import { FOOT_STRIDE, TURNS, strideAt, strideOf } from "./Stride";

test("at a walking pace the step is the drawn one, so the feet stand still on the ground", () => {
	expect(strideAt(FOOT_STRIDE, 1.5, TURNS.foot)).toBe(FOOT_STRIDE);
	expect(strideAt(strideOf("hero_mount_chestnut").walk, 5, TURNS.walk)).toBe(2.2);
});

test("at a run the step grows, and the legs never turn over faster than the eye can follow", () => {
	for (const speed of [9, 14, 16]) expect(speed / strideAt(FOOT_STRIDE, speed, TURNS.foot)).toBeLessThanOrEqual(TURNS.foot + 1e-9);
});

test("a legend and a mount have legs of their own", () => {
	expect(strideOf("hero_legend_silver")).toEqual(strideOf("hero_legend_fire"));
	expect(strideOf("hero_legend_silver").run).toBeGreaterThan(strideOf("hero_mount_wolf").run);
});
