import { EFFECT_POOLS, Effects, GLARE_SECONDS, GUSH_AT, GUSH_SECONDS, type EffectStage, type EffectStep } from "./effects";
import type { SiegeFx } from "./fx";

const stage: EffectStage = { ground: 144, line: 170, season: "summer", snow: false };
const step = (over: Partial<EffectStep> = {}): EffectStep => ({ dt: 1 / 60, time: 1, left: 100, width: 480, height: 270, line: 170, wind: 0.4, rain: false, night: false, chimneys: [], chimneyCount: 0, ...over });
const seeded = () => {
	let seed = 7;
	return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
};
const shown = (list: { alpha: number }[]) => list.filter((b) => b.alpha > 0).length;
const run = (fx: Effects, seconds: number, over: Partial<EffectStep> = {}) => {
	for (let i = 0; i < seconds * 60; i++) fx.step(step(over));
};

const EVENTS: SiegeFx[] = [
	{ t: "stoneThrow", x: 40, toX: 60, flightMs: 700 },
	{ t: "stoneHit", x: 60 },
	{ t: "stoneHit", x: 60, row: 12 },
	{ t: "spit", x: 40 },
	{ t: "grab", x: 40, row: 18 },
	{ t: "wingBeat", x: 40, dir: -1 },
	{ t: "horn", x: 40 },
	{ t: "splash", x: 40 },
	{ t: "spearBreak", x: 40 },
	{ t: "bolt", x: 40, toX: 10, flightMs: 500 },
	{ t: "caveBlast", x: 40, dir: 1 },
	{ t: "collapse", x: 40, w: 8 },
	{ t: "graze", x: 40 },
	{ t: "aegis", x: 40 },
	{ t: "breath", x: 40, toX: 20, ms: 500 },
	{ t: "pounce", x: 40, dir: 1 },
	{ t: "hoofFire", x: 40, dir: -1 },
];

test("every new event is shown without a throw, fills no more than the pools and dies out", () => {
	const fx = new Effects(seeded());
	for (let n = 0; n < 20; n++) for (const e of EVENTS) {
		expect(() => fx.handle(e, stage)).not.toThrow();
		fx.step(step());
	}
	expect(fx.dust).toHaveLength(EFFECT_POOLS.dust);
	expect(fx.glow).toHaveLength(EFFECT_POOLS.glow);
	run(fx, 8);
	expect(shown(fx.dust) + shown(fx.glow) + shown(fx.leap)).toBe(0);
	expect(fx.flood.on).toBe(false);
});

test("a fish and a gust need water and ground, not a throw, where there is none", () => {
	const fx = new Effects(seeded());
	for (const e of EVENTS) expect(() => fx.handle(e, { ...stage, line: null, season: "winter", snow: true })).not.toThrow();
});

test("the blast shakes hardest and lasts its own time", () => {
	const fx = new Effects(seeded());
	expect(fx.handle({ t: "caveBlast", x: 40, dir: 1 }, stage)).toBeGreaterThan(fx.handle({ t: "stoneHit", x: 40 }, stage));
	// blinding at first, then the day comes back
	expect(fx.glare).toBe(1);
	run(fx, GLARE_SECONDS / 2);
	expect(fx.glare).toBeGreaterThan(0);
	expect(fx.glare).toBeLessThan(0.7);
	run(fx, GLARE_SECONDS / 2 + 0.1);
	expect(fx.glare).toBe(0);
	expect(fx.gush(144).filter((b) => b.alpha > 0)).toHaveLength(0);
	// then the flood out of the mouth, and it dries up
	run(fx, GUSH_AT - GLARE_SECONDS + 0.7);
	expect(fx.flood.long).toBe(0);
	const full = fx.gush(144).filter((b) => b.alpha > 0);
	expect(full.length).toBeGreaterThan(100);
	expect(fx.flood.long).toBeGreaterThan(200);
	for (const b of full) expect(b.y + b.h).toBeLessThanOrEqual(144);
	run(fx, GUSH_SECONDS);
	expect(fx.flood.on).toBe(false);
});

test("rain rings the water, never more than the pool, and stays below the bank", () => {
	const fx = new Effects(seeded());
	for (let i = 0; i < 600; i++) {
		fx.step(step({ rain: true, dt: 1 / 30 }));
		for (const b of fx.water) if (b.alpha > 0) expect(b.y).toBeGreaterThanOrEqual(170 - 8);
	}
	expect(shown(fx.water)).toBeGreaterThan(10);
	expect(fx.water).toHaveLength(EFFECT_POOLS.rings * 4 + EFFECT_POOLS.splashes * 2);
});

test("no rings without rain on open water: clear, snow, the cave", () => {
	for (const over of [{ rain: false }, { rain: true, line: null }]) {
		const fx = new Effects(seeded());
		run(fx, 2, over);
		expect(shown(fx.water)).toBe(0);
	}
	const fx = new Effects(seeded());
	run(fx, 1, { rain: true });
	run(fx, 0.5);
	expect(shown(fx.water)).toBe(0);
});

test("a chimney holds a few puffs and no more, and goes quiet when it leaves the screen", () => {
	const fx = new Effects(seeded()), chimneys = Array.from({ length: 12 }, (_, i) => ({ x: 20 + i * 30, y: 80 }));
	run(fx, 20, { chimneys, chimneyCount: 1 });
	const one = shown(fx.smoke);
	expect(one).toBeGreaterThanOrEqual(3);
	expect(one).toBeLessThanOrEqual(EFFECT_POOLS.puffs);
	run(fx, 20, { chimneys, chimneyCount: 12 });
	expect(shown(fx.smoke)).toBeLessThanOrEqual(EFFECT_POOLS.chimneys * EFFECT_POOLS.puffs);
	run(fx, 5);
	expect(shown(fx.smoke)).toBe(0);
});

test("with reduced motion nothing flies and no ring is left: a chimney keeps one still wisp", () => {
	const fx = new Effects(seeded()), chimneys = [{ x: 200, y: 80 }];
	for (const e of EVENTS) fx.handle(e, stage);
	run(fx, 0.4, { rain: true, chimneys, chimneyCount: 1 });
	fx.calm(chimneys, 1, 100);
	expect(shown(fx.dust) + shown(fx.glow) + shown(fx.leap) + shown(fx.water)).toBe(0);
	expect(shown(fx.smoke)).toBeGreaterThan(0);
	expect(shown(fx.smoke)).toBeLessThanOrEqual(6);
	const where = JSON.stringify(fx.smoke);
	fx.calm(chimneys, 1, 100);
	expect(JSON.stringify(fx.smoke)).toBe(where);
});
