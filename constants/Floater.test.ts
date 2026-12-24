import { FLOAT_H, HANG, HOVER_MS, awayAt, fallMs, floatAt, gripAt, pickPrey, type Flight, type Prey } from "./Floater";

const flight: Flight = { from: 110, portal: 58, prey: { x: 148, h: 9 } };

describe("the flyer of the raids", () => {
	it("clears the wall before it comes down on its prey", () => {
		expect(floatAt(flight, 0)).toMatchObject({ x: 110, h: FLOAT_H, phase: "hover" });
		// the wall stands at 119
		for (let ms = HOVER_MS; ms < gripAt(flight); ms += 20) {
			const { x, h } = floatAt(flight, ms);
			if (x > 115 && x < 123) expect(h).toBeGreaterThan(12);
		}
		expect(floatAt(flight, gripAt(flight) + 10)).toMatchObject({ x: 148, h: 9 + HANG, phase: "grip" });
	});
	it("carries him up and back over the wall to the portal", () => {
		const mid = floatAt(flight, gripAt(flight) + 3000);
		expect(mid).toMatchObject({ phase: "carry", face: -1 });
		expect(mid.x).toBeLessThan(120);
		expect(mid.h).toBeGreaterThan(FLOAT_H);
		expect(floatAt(flight, awayAt(flight) + 1)).toMatchObject({ x: 58, phase: "gone" });
	});
	it("never jumps", () => {
		let was = floatAt(flight, 0);
		for (let ms = 16; ms < awayAt(flight); ms += 16) {
			const now = floatAt(flight, ms);
			expect(Math.abs(now.x - was.x)).toBeLessThan(.6);
			expect(Math.abs(now.h - was.h)).toBeLessThan(.6);
			was = now;
		}
	});
	it("only circles when everybody is safe", () => {
		expect(floatAt({ from: 110, portal: 58 }, 5000).phase).toBe("hover");
	});
	it("takes the watchman first and never the same man twice", () => {
		const people: Prey[] = [{ key: "crew", tool: "hammer", x: 130, h: 0 }, { key: "tower1", tool: "bow", x: 148, h: 9 }, { key: "far", tool: "bow", x: 300, h: 0 }];
		expect(pickPrey(people, 119, 1, new Set())?.key).toBe("tower1");
		expect(pickPrey(people, 119, 1, new Set(["tower1"]))?.key).toBe("crew");
		expect(pickPrey(people, 119, 1, new Set(["tower1", "crew"]))).toBeUndefined();
	});
	it("lets a man fall in well under a second", () => {
		expect(fallMs(13)).toBeGreaterThan(500);
		expect(fallMs(13)).toBeLessThan(800);
	});
});
