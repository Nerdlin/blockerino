import { DAY_MS, coast, mountStats, rideStep, type RideState } from "@/constants/CampWorld";
import { SIEGE_CONFIG } from "./config";
import { Particles, type AirInput } from "./particles";
import { blendLook, cameraTarget, clampCamera, fitView, fixedSteps, flicker, heroAt, heroPlaced, heroStep, isSpent, leadStep, lookOf, nightFactor, phaseFor, richAt, shakeOffset, shakeStep, shouldDraw, strideFrame, type HeroMotion } from "./sim";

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
	it("is mirrored at once and always looks where he goes, whatever the reins do", () => {
		let seed = 7;
		const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
		for (const fps of [144, 60, 25]) for (const mount of ["chestnut", "wolf", "fire", "crocodile"]) {
			const stats = mountStats(mount);
			let h = heroAt(300), x = 300, speed = 0, dir = 0, gallop = false, reins: RideState = { held: 0, speed: 0, stamina: 1, tired: false };
			let rest = 0, backwards = 0, worst = 0, until = 0;
			for (let t = 0; t < 60; t += 1 / fps) {
				if (t >= until) { dir = [-1, 0, 1][Math.floor(random() * 3)]; gallop = random() < 0.6; until = t + 0.05 + random() * 2.5; }
				reins = rideStep(reins, dir !== 0, 1 / fps, gallop, stats);
				speed = coast(speed, dir * reins.speed, 1 / fps);
				x += speed / fps;
				const clock = fixedSteps(rest, 1 / fps);
				rest = clock.rest;
				for (let n = 0; n < clock.steps; n++) {
					const was = h.x;
					h = heroStep(h, x, DT);
					expect(Math.abs(h.way)).toBe(1);
					backwards = (h.x - was) * h.way < -0.002 ? backwards + DT : 0;
					worst = Math.max(worst, backwards);
				}
			}
			expect(worst).toBeLessThan(0.1);
		}
	});
	it("looks where he goes without the glide too", () => {
		let h = heroAt(100);
		for (let x = 100; x > 90; x -= 0.2) { h = heroPlaced(h, x, 1); if (x < 100) expect(h.way).toBe(-1); }
		expect(heroPlaced(h, h.x, 0).way).toBe(-1);
		// at rest, and after a jump, the rules say where he looks
		expect(heroPlaced(h, h.x, 1).way).toBe(1);
		expect(heroPlaced(h, 300, 1).way).toBe(1);
	});
	it("jumps on a teleport", () => expect(heroStep(heroAt(0), 300, DT)).toMatchObject({ x: 300, v: 0 }));
	it("matches the frame to the turn of the legs", () => expect([0, 0.25, 0.5, 1].map((c) => strideFrame(c, 8))).toEqual([0, 2, 4, 0]));
	it("turns the legs as fast as the ground goes by: a hoof that is down does not slide", () => {
		// at a trot the chestnut covers the 2.2 cells his sheet draws with every turn
		let h = ride(heroAt(0), 2, (t) => t * 5);
		const from = h;
		for (let i = 1; i <= 120; i++) h = heroStep(h, 10 + i * DT * 5, DT);
		expect((h.ridden - from.ridden) / (h.turns - from.turns)).toBeCloseTo(2.2, 1);
	});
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
		const D = SIEGE_CONFIG.dawnSeconds, S = SIEGE_CONFIG.duskFrom, end = DAY_MS / 1000;
		expect([1, D + 1, S - 1, S + 1, end].map((age) => phaseFor({ ...day, age }))).toEqual(["dawn", "day", "day", "dusk", "dusk"]);
		// most of the day is plain daylight, and the sunset is over before the raid sets out
		expect(S - D).toBeGreaterThan(end / 2);
		expect(end - S).toBeGreaterThan(4);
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
	it("never leaves the canvas and never uses half a pixel", () => {
		for (const [w, h, dpr] of [[1920, 1080, 1], [1536, 864, 1.25], [390, 527, 3], [320, 170, 3], [384, 204, 1], [820, 1180, 2], [2560, 1440, 1.5]]) {
			const fit = fitView(w, h, dpr);
			expect(Number.isInteger(fit.zoom)).toBe(true);
			expect((fit.width * dpr) / fit.zoom).toBeLessThanOrEqual(SIEGE_CONFIG.view.width + 0.001);
			expect((fit.height * dpr) / fit.zoom).toBeLessThanOrEqual(SIEGE_CONFIG.view.height + 0.001);
			expect(fit.scale * dpr).toBeCloseTo(SIEGE_CONFIG.view.cell * fit.zoom);
		}
		expect(fitView(1920, 1080, 1)).toMatchObject({ zoom: 3, width: 1920, height: 1080 });
		// a long phone on its side: four screen pixels to one of ours, as wide a world as the canvas holds
		expect(fitView(780, 360, 4)).toMatchObject({ zoom: 4, width: 780, height: 360 });
	});
});

describe("the look ahead", () => {
	it("stays ahead at full gallop instead of trailing behind", () => {
		let h = heroAt(0), lead = { x: 0, v: 0 };
		for (let i = 1; i <= 180; i++) {
			h = heroStep(h, i * DT * 18, DT);
			lead = leadStep(lead, h, 80, DT);
		}
		expect(lead.x).toBeGreaterThanOrEqual(8);
		expect(lead.x).toBeLessThanOrEqual(9.1);
		// a narrow window looks less far
		let small = { x: 0, v: 0 };
		for (let i = 0; i < 180; i++) small = leadStep(small, h, 30, DT);
		expect(small.x).toBeCloseTo(6.6, 0);
	});
});

describe("frame pacing", () => {
	it("draws every frame at 60 and 90 Hz, every other one at 120 and 144", () => {
		const drawn = (hz: number) => {
			let since = 0, n = 0;
			for (let i = 0; i < hz; i++) {
				since += 1 / hz;
				if (shouldDraw(since)) { n++; since = 0; }
			}
			return n;
		};
		expect([60, 90, 120, 144].map(drawn)).toEqual([60, 90, 60, 72]);
	});
});

describe("light of the hour", () => {
	it("lifts people out of the night only, and never jumps", () => {
		expect((["day", "dawn", "dusk", "night", "blood"] as const).map((id) => nightFactor(lookOf(id).ambient))).toEqual([0, 0, 0, 1, 1]);
		for (const season of ["spring", "summer", "autumn", "winter"] as const) expect(nightFactor(lookOf("dusk", season).ambient)).toBeLessThanOrEqual(0.25);
		let last = 0;
		for (let k = 0; k <= 1; k += 0.05) {
			const m = nightFactor(blendLook(lookOf("dusk"), lookOf("night"), k).ambient);
			expect(m).toBeGreaterThanOrEqual(last);
			last = m;
		}
	});
	it("tells the seasons apart, but not underground", () => {
		const blue = (l: ReturnType<typeof lookOf>) => l.ambient[2] / l.ambient[0];
		expect(blue(lookOf("day", "winter"))).toBeGreaterThan(blue(lookOf("day", "summer")));
		expect(lookOf("cave", "winter")).toEqual(lookOf("cave"));
		expect(lookOf("day", "autumn").warm).toBe(0);
	});
	it("calms rich colours under a warm sun and leaves the day alone", () => {
		expect(richAt(1.12, lookOf("day").warm)).toBe(1.12);
		expect(richAt(1.12, lookOf("dusk").warm)).toBeCloseTo(SIEGE_CONFIG.air.warmRich);
		expect(richAt(0.95, 1)).toBe(0.95);
	});
	it("wavers smoothly", () => {
		for (let t = 0; t < 20; t += 0.05) {
			expect(flicker(t)).toBeGreaterThanOrEqual(0);
			expect(flicker(t)).toBeLessThanOrEqual(1);
			expect(Math.abs(flicker(t + 0.01) - flicker(t))).toBeLessThan(0.05);
		}
	});
	it("shakes for a moment only", () => {
		let shake = 12;
		for (let i = 0; i < 18; i++) shake = shakeStep(shake, DT);
		expect(shake).toBeLessThan(0.5);
		expect(Math.abs(shakeOffset(shake, 1))).toBeLessThanOrEqual(0);
	});
});

describe("dust and breath", () => {
	const air = { time: 0, left: 0, width: 480, ground: 144, day: 1, dark: false, season: "summer" as const, weather: "clear" as const, wind: 0, cave: false, fires: [] };
	const ride = (p: Particles, seconds: number, extra: Partial<AirInput>) => {
		for (let i = 0; i < seconds / DT; i++) p.step({ ...air, dt: DT, ...extra });
	};
	const pale = (p: Particles) => p.air.dust.filter((s) => s.color === 0xdfe6ee).length;
	const earth = (p: Particles) => p.air.dust.filter((s) => s.color === 0xb59a72);
	it("breathes hard only when spent", () => {
		expect(isSpent({ tired: false, stamina: 0.8 })).toBe(false);
		expect(isSpent({ tired: false, stamina: 0.2 })).toBe(true);
		expect(isSpent({ tired: true, stamina: 0.4 })).toBe(true);
		const p = new Particles(() => 0.5);
		ride(p, 2, {});
		expect(pale(p)).toBe(0);
		ride(p, 1, { breath: { x: 100, way: 1, moving: true } });
		expect(pale(p)).toBe(1);
	});
	it("throws dust in footfalls and a burst when pulling up", () => {
		const p = new Particles(() => 0.5);
		const horse = (speed: number, turns: number, way: 1 | -1 = 1) => p.step({ ...air, dt: DT, hoof: { x: 100, speed, turns, gait: "gallop", way } });
		for (let i = 1; i <= 60; i++) horse(12, i * 0.03);
		const riding = p.air.dust.length;
		expect(riding).toBeGreaterThan(0);
		horse(11, 1.83);
		expect(p.air.dust.length - riding).toBeGreaterThanOrEqual(8);
		// one stop, one burst
		const after = p.air.dust.length;
		horse(9, 1.86);
		expect(p.air.dust.length - after).toBeLessThan(8);
	});
	it("scrapes up earth as he wheels round, once a turn and never on the first look", () => {
		const p = new Particles(() => 0.5);
		const stand = (way: 1 | -1) => { p.step({ ...air, dt: DT, hoof: { x: 100, speed: 0, turns: 0, gait: "idle", way } }); return earth(p).length; };
		expect(stand(1)).toBe(0);
		const turned = stand(-1);
		expect(turned).toBeGreaterThanOrEqual(5);
		// the earth flies away behind his new back
		expect(earth(p).every((s) => s.vx > 0)).toBe(true);
		expect(stand(-1)).toBe(turned);
	});
});
