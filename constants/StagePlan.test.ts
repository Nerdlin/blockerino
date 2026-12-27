import { stagePlan } from "./StagePlan";

// width and height of the window in points
const phones: [number, number][] = [[360, 780], [384, 832], [411, 915], [360, 640], [430, 932]];

test("lays the island on its side over a phone held upright, edge to edge", () => {
	for (const [width, height] of phones) {
		const plan = stagePlan(width, height);
		expect(plan.turned).toBe(true);
		expect(plan.width).toBe(height);
		expect(plan.rows * plan.scale).toBeCloseTo(width);
		// the island is seen far and wide, and the rider is still a big figure
		expect(plan.width / plan.scale).toBeGreaterThan(60);
		expect(5.4 * plan.scale).toBeGreaterThan(50);
	}
});

test("turns nothing itself where the system turns the screen, and leaves a window that is wide already alone", () => {
	expect(stagePlan(360, 780, true)).toMatchObject({ tall: true, turned: false, width: 360 });
	expect(stagePlan(1280, 720)).toMatchObject({ tall: false, turned: false });
	expect(stagePlan(780, 360)).toMatchObject({ tall: false, turned: false, rows: 36, width: 780 });
});
