import { SIEGE_CONFIG } from "./config";
import { blendLook, cameraTarget, clampCamera, fitView, fixedSteps, heroAt, heroStep, lookOf, phaseFor, strideFrame, type HeroMotion } from "./sim";

const DT = SIEGE_CONFIG.loop.step;
const ride = (from: HeroMotion, seconds: number, target: (t: number) => number) => {
	let h = from;
	for (let i = 1; i <= Math.round(seconds / DT); i++) h = heroStep(h, target(i * DT), DT);
	return h;
};

describe("fixed-step clock", () => {
	it("runs the same number of steps at any frame rate", () => {
		for (const fps of [30, 60, 144]) {
			let rest = 0, steps = 0;
			for (let i = 0; i < fps * 2; i++) { const r = fixedSteps(rest, 1 / fps); rest = r.rest; steps += r.steps; }
			expect(Math.abs(steps - 120)).toBeLessThanOrEqual(1);
		}
	});
	it("does not race after a long pause", () => {
		expect(fixedSteps(0, 30)).toEqual({ steps: SIEGE_CONFIG.loop.maxSteps, rest: 0 });
	});
});

describe("the rider", () => {
	it("passes from a walk to a gallop and coasts to the exact stop", () => {
		const slow = ride(heroAt(0), 2, (t) => t * 2.6);
		expect(slow.gait).toBe("walk");
		expect(ride(heroAt(0), 2, (t) => t * 5).gait).toBe("trot");
		const fast = ride(heroAt(0), 2, (t) => t * 12);
		expect(fast.gait).toBe("gallop");
		// the rules have stopped him, the body still moves on
		const coasting = heroStep(fast, 24, DT);
		expect(coasting.v).toBeGreaterThan(5);
		const stopped = ride(fast, 1.2, () => 24);
		expect(stopped).toMatchObject({ x: 24, v: 0, gait: "idle" });
	});
	it("turns through the middle instead of flipping", () => {
		const right = ride(heroAt(0), 1, (t) => t * 5);
		const faces: number[] = [];
		let h = right;
		for (let i = 1; i < 40; i++) { h = heroStep(h, 5 - i * DT * 5, DT); faces.push(h.face); }
		expect(faces.some((f) => Math.abs(f) < 0.4)).toBe(true);
		expect(h.face).toBe(-1);
	});
	it("jumps on a teleport", () => expect(heroStep(heroAt(0), 300, DT)).toMatchObject({ x: 300, v: 0 }));
	it("matches the frame to the ground covered", () => expect([0, 1, 2, 4].map((c) => strideFrame(c, 4, 8))).toEqual([0, 2, 4, 0]));
});

describe("camera", () => {
	it("looks ahead of the rider, further at speed, and stays in the world", () => {
		const rest = cameraTarget({ x: 100, v: 0, way: 1 }) - 100;
		expect(cameraTarget({ x: 100, v: 12, way: 1 }) - 100).toBeGreaterThan(rest);
		expect(cameraTarget({ x: 100, v: -12, way: -1 })).toBeLessThan(100 - rest);
		expect(clampCamera(0, 80, 4, 636)).toBe(44);
		expect(clampCamera(900, 80, 4, 636)).toBe(596);
	});
});

describe("time of day", () => {
	const day = { stage: "away" as const, blood: false, dark: false };
	it("goes sunrise, day, sunset, night, sunrise", () => {
		expect([1, 5, 10].map((age) => phaseFor({ ...day, age }))).toEqual(["dawn", "day", "dusk"]);
		expect([1, 10].map((age) => phaseFor({ stage: "walk", age, blood: false, dark: true }))).toEqual(["dusk", "night"]);
		expect(phaseFor({ stage: "attack", age: 1, blood: true, dark: true })).toBe("blood");
		expect(phaseFor({ stage: "die", age: 1, blood: false, dark: true })).toBe("dawn");
	});
	it("follows the threat over the board, and the cave is always dark", () => {
		expect(phaseFor({ ...day, age: 0, threat: 0 })).toBe("day");
		expect(phaseFor({ ...day, age: 0, threat: 0.3 })).toBe("dusk");
		expect(phaseFor({ ...day, age: 0, threat: 0.8, dark: true })).toBe("night");
		expect(phaseFor({ ...day, age: 0, cave: true })).toBe("cave");
	});
	it("blends every value", () => {
		const half = blendLook(lookOf("day"), lookOf("night"), 0.5);
		expect(half.stars).toBeCloseTo(0.5);
		expect(half.ambient[0]).toBeCloseTo((lookOf("day").ambient[0] + lookOf("night").ambient[0]) / 2);
	});
});

describe("whole-pixel zoom", () => {
	it("never leaves the 480x270 canvas and never uses half a pixel", () => {
		for (const [w, h, dpr] of [[1920, 1080, 1], [1536, 864, 1.25], [390, 527, 3], [320, 170, 3], [384, 204, 1], [820, 1180, 2], [2560, 1440, 1.5]]) {
			const fit = fitView(w, h, dpr);
			expect(Number.isInteger(fit.zoom)).toBe(true);
			expect((fit.width * dpr) / fit.zoom).toBeLessThanOrEqual(480.001);
			expect((fit.height * dpr) / fit.zoom).toBeLessThanOrEqual(270.001);
			expect(fit.scale * dpr).toBeCloseTo(6 * fit.zoom);
		}
		expect(fitView(1920, 1080, 1)).toMatchObject({ zoom: 4, width: 1920, height: 1080 });
	});
});
