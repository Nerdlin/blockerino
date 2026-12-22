import { SIEGE_CONFIG, type PhaseId } from "./config";

export type { PhaseId };

// The moving parts of the renderer that need no screen: the fixed-step clock, the springs, the rider, the camera and the
// time of day. All pure, so they are tested without WebGL.

/** Turns uneven frames into equal steps. Returns how many steps to run and keeps the rest for the next frame. */
export function fixedSteps(rest: number, elapsed: number, step: number = SIEGE_CONFIG.loop.step, max: number = SIEGE_CONFIG.loop.maxSteps) {
	const total = rest + Math.max(0, elapsed);
	const steps = Math.floor(total / step + 1e-9);
	// after a long pause the world does not race to catch up
	return steps > max ? { steps: max, rest: 0 } : { steps, rest: Math.max(0, total - steps * step) };
}

export type Spring = { x: number; v: number };
export function springStep(s: Spring, target: number, stiffness: number, damping: number, dt: number): Spring {
	const v = s.v + (stiffness * (target - s.x) - damping * s.v) * dt;
	return { x: s.x + v * dt, v };
}

export type Gait = "idle" | "walk" | "trot" | "gallop";
export type HeroMotion = Spring & { /** -1..1, passes through 0 while he turns */ face: number; way: 1 | -1; gait: Gait; /** cells ridden */ ridden: number; bob: number };
export const heroAt = (x: number): HeroMotion => ({ x, v: 0, face: 1, way: 1, gait: "idle", ridden: 0, bob: 0 });

export function heroStep(h: HeroMotion, target: number, dt: number, cfg: typeof SIEGE_CONFIG.hero = SIEGE_CONFIG.hero): HeroMotion {
	// a teleport or a new island: do not gallop across the map
	if (Math.abs(target - h.x) > cfg.snapCells) return { ...heroAt(target), face: h.way, way: h.way };
	let next = springStep(h, target, cfg.stiffness, cfg.damping, dt);
	if (Math.abs(target - next.x) < 0.004 && Math.abs(next.v) < 0.02) next = { x: target, v: 0 };
	const speed = Math.abs(next.v);
	const way = speed > cfg.idleBelow ? (next.v > 0 ? 1 : -1) : h.way;
	const turn = (2 / cfg.turnTime) * dt;
	const face = h.face + Math.max(-turn, Math.min(turn, way - h.face));
	const gait: Gait = speed < cfg.idleBelow ? "idle" : speed < cfg.trotFrom ? "walk" : speed < cfg.gallopFrom ? "trot" : "gallop";
	const ridden = h.ridden + speed * dt;
	const lift = gait === "gallop" ? cfg.bobGallop : gait === "trot" ? cfg.bobTrot : 0;
	const bob = lift * Math.abs(Math.sin((ridden / (gait === "gallop" ? cfg.strideRun : cfg.strideWalk)) * Math.PI * 2));
	return { ...next, face, way, gait, ridden, bob };
}

/** Which picture of a strip of `frames` belongs to the distance ridden. */
export const strideFrame = (ridden: number, stride: number, frames: number) => Math.floor((((ridden / stride) % 1) + 1) % 1 * frames) % frames;

export function cameraTarget(hero: Pick<HeroMotion, "x" | "v" | "way">, cfg: typeof SIEGE_CONFIG.camera = SIEGE_CONFIG.camera): number {
	return hero.x + hero.way * Math.min(cfg.leadMax, cfg.leadRest + Math.abs(hero.v) * cfg.leadPerSpeed);
}
export const clampCamera = (centre: number, view: number, lo: number, hi: number) =>
	hi - lo <= view ? (lo + hi) / 2 : Math.max(lo + view / 2, Math.min(hi - view / 2, centre));

export type DayInput = { stage: "away" | "walk" | "attack" | "die"; /** seconds since the stage began */ age: number; blood: boolean; /** a scene without its own raids: how near the night is, 0..1 */ threat?: number; dark: boolean; cave?: boolean };

/** The time of day the scene should be showing now. */
export function phaseFor(d: DayInput): PhaseId {
	const C = SIEGE_CONFIG;
	if (d.cave) return "cave";
	const night = d.blood ? "blood" : "night";
	if (d.threat !== undefined) return d.dark ? night : d.threat > 0.2 ? "dusk" : "day";
	// a quiet night without a raid stays a day, as the rules have it
	if (!d.dark) return d.stage === "die" || (d.stage === "away" && d.age < C.dawnSeconds) ? "dawn" : d.stage === "away" && d.age > C.duskFrom ? "dusk" : "day";
	if (d.stage === "walk") return d.age < C.duskIntoNight ? "dusk" : night;
	return d.stage === "die" ? "dawn" : night;
}

export type Look = Record<"top" | "mid" | "low" | "ambient" | "haze" | "tint" | "sun" | "water", [number, number, number]> & { stars: number; fog: number; /** 1 by day, 0 at night */ day: number };
const DAY: Record<PhaseId, number> = { dawn: 0.6, day: 1, dusk: 0.45, night: 0, blood: 0, cave: 0 };
export const rgb = (n: number): [number, number, number] => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];

export function lookOf(id: PhaseId): Look {
	const p = SIEGE_CONFIG.phases[id];
	return { top: rgb(p.top), mid: rgb(p.mid), low: rgb(p.low), ambient: rgb(p.ambient), haze: rgb(p.haze), tint: rgb(p.tint), sun: rgb(p.sun), water: rgb(p.water), stars: p.stars, fog: p.fog, day: DAY[id] };
}
export function blendLook(a: Look, b: Look, k: number): Look {
	const mix = (x: number, y: number) => x + (y - x) * k;
	const out = {} as Record<string, unknown>;
	for (const key of Object.keys(a) as (keyof Look)[]) {
		const from = a[key], to = b[key];
		out[key] = typeof from === "number" ? mix(from, to as number) : from.map((n, i) => mix(n, (to as number[])[i]));
	}
	return out as Look;
}

/** How far the wind bends the top of a thing at `x` (virtual pixels), -1..1. */
export function windAt(time: number, x: number, phase = 0): number {
	const W = SIEGE_CONFIG.wind;
	return 0.62 * Math.sin(time * W.gustSpeed - x * W.travel) + 0.38 * Math.sin(time * 2.3 + phase * 1.7);
}

export type Fit = { /** device pixels to one virtual pixel, always whole */ zoom: number; width: number; height: number; /** CSS pixels to a world cell */ scale: number };
/**
 * Chooses the whole-number zoom for a scene of `width` x `height` CSS pixels: the window never leaves the 480x270 canvas, and it
 * shows between `minCells` and `maxCells` of the world across. A tall window is cut in height rather than zoomed in too far.
 */
export function fitView(width: number, height: number, dpr: number, minCells = 36, maxCells = 80): Fit {
	const { width: VW, height: VH, cell } = SIEGE_CONFIG.view;
	const w = width * dpr, h = height * dpr;
	let zoom = Math.max(1, Math.ceil(Math.max(w / VW, h / VH) - 0.001));
	while (zoom > 1 && w / zoom / cell < minCells && w / (zoom - 1) <= VW) zoom--;
	while (w / zoom / cell > maxCells + 0.01) zoom++;
	return { zoom, width: Math.min(width, (VW * zoom) / dpr), height: Math.min(height, (VH * zoom) / dpr), scale: (cell * zoom) / dpr };
}
