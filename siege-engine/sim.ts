import { PIX, SIEGE_CONFIG, type PhaseId, type SkyId } from "./config";
import type { Season } from "./scenery";
import { strideAt, strideOf, TURNS, type Stride } from "@/constants/Stride";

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
export type HeroMotion = Spring & { /** where he looks, always the way he goes: a drawn rider is mirrored at once, never squeezed */ way: 1 | -1; gait: Gait; /** cells ridden */ ridden: number; /** turns of the legs, 1 is one stride */ turns: number; bob: number };
const LEGS = strideOf("hero_mount_chestnut");
export const heroAt = (x: number): HeroMotion => ({ x, v: 0, way: 1, gait: "idle", ridden: 0, turns: 0, bob: 0 });

export function heroStep(h: HeroMotion, target: number, dt: number, cfg: typeof SIEGE_CONFIG.hero = SIEGE_CONFIG.hero, bobGallop: number = cfg.bobGallop, legs: Stride = LEGS): HeroMotion {
	// a teleport or a new island: do not gallop across the map
	if (Math.abs(target - h.x) > cfg.snapCells) return { ...heroAt(target), way: h.way };
	let next = springStep(h, target, cfg.stiffness, cfg.damping, dt);
	if (Math.abs(target - next.x) < 0.004 && Math.abs(next.v) < 0.02) next = { x: target, v: 0 };
	const speed = Math.abs(next.v);
	const way = speed > cfg.idleBelow ? (next.v > 0 ? 1 : -1) : h.way;
	const gait: Gait = speed < cfg.idleBelow ? "idle" : speed < cfg.trotFrom ? "walk" : speed < cfg.gallopFrom ? "trot" : "gallop";
	const ridden = h.ridden + speed * dt;
	// the legs turn over as fast as the ground goes by under them: a hoof that is down stays where it is
	const turns = h.turns + (speed * dt) / (gait === "gallop" ? strideAt(legs.run, speed, TURNS.run) : strideAt(legs.walk, speed, TURNS.walk));
	const lift = gait === "gallop" ? bobGallop : gait === "trot" ? cfg.bobTrot : 0;
	const bob = lift * Math.abs(Math.sin(turns * Math.PI * 2));
	return { ...next, way, gait, ridden, turns, bob };
}

/** The rider of a picture that does not glide (reduced motion): he stands where the rules have him and looks where he has just gone. */
export function heroPlaced(h: HeroMotion, x: number, facing: 1 | -1 | 0): HeroMotion {
	const dx = x - h.x;
	return { ...heroAt(x), ridden: h.ridden, turns: h.turns, way: Math.abs(dx) > 0.02 && Math.abs(dx) < 3 ? (dx > 0 ? 1 : -1) : facing || h.way };
}

/** Which picture of a strip of `frames` belongs to so many turns of the legs. */
export const strideFrame = (turns: number, frames: number) => Math.floor(((turns % 1) + 1) % 1 * frames) % frames;

export function cameraTarget(hero: Pick<HeroMotion, "x" | "v" | "way">, cfg: typeof SIEGE_CONFIG.camera = SIEGE_CONFIG.camera, leadMax: number = cfg.leadMax): number {
	return hero.x + hero.way * Math.min(leadMax, cfg.leadRest + Math.abs(hero.v) * cfg.leadPerSpeed);
}
/**
 * The spring holds how far the camera looks past the rider, not where the camera is: a spring on the place falls further
 * behind the faster he goes, and the view ahead shrinks just when it is needed.
 */
export function leadStep(lead: Spring, hero: Pick<HeroMotion, "x" | "v" | "way">, viewCells: number, dt: number): Spring {
	const C = SIEGE_CONFIG.camera;
	const target = cameraTarget(hero, C, Math.min(C.leadMax, viewCells * C.leadShare)) - hero.x;
	return springStep(lead, target, C.leadStiffness, C.leadDamping, dt);
}

/** A fast screen gains nothing from more than about 72 pictures a second, but a 90 Hz one must not be halved to 45. */
export const shouldDraw = (elapsed: number) => elapsed >= 1 / SIEGE_CONFIG.loop.maxFps;
export const clampCamera = (centre: number, view: number, lo: number, hi: number) =>
	hi - lo <= view ? (lo + hi) / 2 : Math.max(lo + view / 2, Math.min(hi - view / 2, centre));

export type DayInput = { stage: "away" | "walk" | "attack" | "die"; /** seconds since the stage began */ age: number; blood: boolean; /** a portal has been broken: this raid is the revenge for it, in the middle of the day */ wrath?: boolean; /** a scene without its own raids: how near the night is, 0..1 */ threat?: number; dark: boolean; cave?: boolean; /** seconds of the day that were over when the scene was opened */ gone?: number; /** which day it is: a quiet night has no stages of its own, so a new day is told by its number */ n?: number };

/** Where the sun or the moon is: `x` in widths of the view from its middle, `y` from the top of the sky (0) to the horizon (1). */
export function skyAt(d: DayInput, moon: boolean): { x: number; y: number } {
	const C = SIEGE_CONFIG;
	// a scene without its own hours: the disc hangs still, low in the evening
	if (d.threat !== undefined) return { x: -0.18, y: moon ? 0.25 : d.threat > 0.2 ? 0.7 : 0.27 };
	const p = moon ? clamp01((d.stage === "walk" ? d.age : d.age + C.marchSeconds) / C.nightSeconds) : d.stage === "away" ? clamp01(d.age / C.daySeconds) : d.stage === "die" ? 0 : 1;
	return { x: -0.36 + 0.72 * p, y: 0.86 - 0.62 * Math.sin(Math.PI * (0.08 + 0.84 * p)) };
}
/** How far the look goes towards the wanted one in `dt`. */
export function phasePace(phase: PhaseId, sudden: boolean, dt: number): number {
	const S = SIEGE_CONFIG.phaseSpeed;
	return Math.min(1, dt * 2 * (sudden ? S.sudden : phase === "wrath" ? S.wrath : phase === "night" || phase === "blood" ? S.night : S.hours));
}
export const nextSeason = (s: Season): Season => (s === "spring" ? "summer" : s === "summer" ? "autumn" : s === "autumn" ? "winter" : "spring");
/** Rain closes the sky: greyer, and a little darker. */
export function overcast(look: Look, amount: number, grey: number = SIEGE_CONFIG.skies.rain.dry): Look {
	if (!amount) return look;
	const out = { ...look };
	for (const key of ["top", "mid", "low", "haze"] as const) out[key] = hueTowards(look[key], 0x8a97a6, grey * amount, 1 - 0.16 * amount * look.day);
	out.ambient = look.ambient.map((c, i) => c * (1 - amount * [0.16, 0.12, 0.05][i])) as [number, number, number];
	out.fog = look.fog * (1 + 0.3 * amount);
	return out;
}

/** The time of day the scene should be showing now. */
export function phaseFor(d: DayInput): PhaseId {
	const C = SIEGE_CONFIG;
	if (d.cave) return "cave";
	// it takes the place of the hour, and the hour is there again after it
	if (d.wrath) return d.stage === "walk" || d.stage === "attack" ? "wrath" : "day";
	const night = d.blood ? "blood" : "night", dusk = d.blood ? "omen" : "dusk";
	if (d.threat !== undefined) return d.dark ? night : d.threat > 0.2 ? dusk : "day";
	// a quiet night without a raid stays a day, as the rules have it
	if (!d.dark) return d.stage === "die" || (d.stage === "away" && d.age < C.dawnSeconds) ? "dawn" : d.stage === "away" && d.age > C.duskFrom ? dusk : "day";
	if (d.stage === "walk") return d.age < C.duskIntoNight ? dusk : night;
	return d.stage === "die" ? "dawn" : night;
}

export type Look = Record<"top" | "mid" | "low" | "ambient" | "haze" | "tint" | "sun" | "water", [number, number, number]> & { stars: number; fog: number; /** red mist on the water, 0..1 */ mist: number; /** the red glow round the disc, 0..1 */ glow: number; /** 1 by day, 0 at night */ day: number; /** 0..1 how warm the light of the hour is, whatever the season */ warm: number; /** the clouds: more or fewer, below, above, how solid */ cover: number; dark: number; bright: number; solid: number; /** how much more of the far land is lost in the air, 0..1 */ veil: number };
const DAY: Record<PhaseId, number> = { dawn: 0.6, day: 1, dusk: 0.45, omen: 0.42, night: 0, blood: 0, wrath: 0, cave: 0 };
export const rgb = (n: number): [number, number, number] => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
/** The island as the renderer knows it: a whole number from 1 to the number of biomes, 1 for anything else. */
export function biomeIndex(island?: number): number {
	const n = Math.floor(island ?? 1);
	return n >= 1 && n <= SIEGE_CONFIG.biomes.list.length ? n : 1;
}
export const biomeOf = (island?: number) => SIEGE_CONFIG.biomes.list[biomeIndex(island) - 1];
const luminance = (c: readonly number[]) => 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2];
/** Moves the hue of `c` towards `to` and keeps how bright it is, so a night stays a night; `gain` then makes it lighter or darker. */
export function hueTowards(c: readonly number[], to: number, amount: number, gain = 1): [number, number, number] {
	const t = rgb(to), k = luminance(c) / Math.max(0.01, luminance(t));
	return [0, 1, 2].map((i) => clamp01((c[i] + (t[i] * k - c[i]) * amount) * gain)) as [number, number, number];
}
export function lookOf(id: PhaseId, season?: Season, island?: number, sky?: DaySky): Look {
	const p = SIEGE_CONFIG.phases[id];
	const ambient = rgb(p.ambient), haze = rgb(p.haze);
	const warm = clamp01((ambient[0] - ambient[2] - 0.1) / 0.25);
	// underground there is no season
	const tone = season && id !== "cave" ? SIEGE_CONFIG.seasons[season] : undefined;
	if (tone) for (let i = 0; i < 3; i++) { ambient[i] *= tone[i]; haze[i] *= tone[i]; }
	const look: Look = { top: rgb(p.top), mid: rgb(p.mid), low: rgb(p.low), ambient, haze, tint: rgb(p.tint), sun: rgb(p.sun), water: rgb(p.water), stars: p.stars, fog: p.fog, mist: id === "blood" || id === "wrath" ? SIEGE_CONFIG.redMist[id] : 0, glow: id === "blood" || id === "omen" ? SIEGE_CONFIG.redGlow[id] : 0, day: DAY[id], warm, cover: 0, dark: 1, bright: 1, solid: 1, veil: 0 };
	if (id === "cave") return look;
	const land = biomeLook(look, SIEGE_CONFIG.biomes.strength[id], biomeOf(island), id);
	if (!sky) return land;
	const share = SIEGE_CONFIG.skies.share[biomeIndex(island) - 1];
	return blendLook(skyLook(land, id, sky.own, share), skyLook(land, id, sky.other, share), sky.lean);
}
/** The sky of one day: its own, and the one it leans towards. */
export type DaySky = { own: SkyId; other: SkyId; /** 0..1 */ lean: number };
const DRY = ["plain", "rose", "pale", "clear"] as const satisfies readonly SkyId[];
const draw = (island: number, n: number, seed: number) => { const v = Math.sin(island * 91.7 + n * 47.3 + seed * 13.9) * 43758.5453; return v - Math.floor(v); };
/**
 * Which sky the `n`th day of an island has: told by the two numbers alone, so it is the same after a pause and for whoever looks.
 * The dry skies come four by four in a drawn order, and none returns before two others have been.
 */
export function daySky(island: number | undefined, n: number | undefined, wet: boolean): DaySky {
	const land = biomeIndex(island), day = Math.max(0, Math.floor(n ?? 0));
	const other = (own: SkyId, seed: number) => { const rest = DRY.filter((id) => id !== own); return rest[Math.floor(draw(land, day, seed) * rest.length)]; };
	const lean = SIEGE_CONFIG.skies.lean * draw(land, day, 3);
	if (wet) return { own: "wet", other: other("wet", 5), lean: lean * 0.5 };
	let four: SkyId[] = [];
	for (let k = 0; k <= day >> 2; k++) {
		const pool: SkyId[] = [...DRY], next: SkyId[] = [];
		for (let i = 0; i < 4; i++) {
			const late = [...four, ...next].slice(-2), free = i < 2 ? pool.filter((id) => !late.includes(id)) : pool;
			const id = free[Math.floor(draw(land, k * 4 + i, 1) * free.length)];
			next.push(id);
			pool.splice(pool.indexOf(id), 1);
		}
		four = next;
	}
	const own = four[day & 3];
	return { own, other: other(own, 5), lean };
}
type Hour = { ambient: number; fog: number; stars: number } & Record<"top" | "mid" | "low" | "haze" | "water", readonly [number, number, number]>;
function skyLook(look: Look, phase: PhaseId, id: SkyId, share: number): Look {
	const sky = SIEGE_CONFIG.skies.list[id], hour = (sky.hours as Partial<Record<PhaseId, Hour>>)[phase], C = sky.clouds;
	const red = phase === "blood" || phase === "wrath" ? 0 : share, out: Look = { ...look, cover: C.cover * red, veil: C.veil * red };
	for (const key of ["dark", "bright", "solid"] as const) out[key] = 1 + (C[key] - 1) * red;
	if (!hour) return out;
	for (const key of ["top", "mid", "low", "haze", "water"] as const) out[key] = hueTowards(look[key], hour[key][0], hour[key][1] * share, 1 + (hour[key][2] - 1) * share);
	out.ambient = look.ambient.map((c, i) => c * (1 + (rgb(hour.ambient)[i] - 1) * share)) as [number, number, number];
	out.fog = look.fog * (1 + (hour.fog - 1) * share);
	out.stars = look.stars * (1 + (hour.stars - 1) * share);
	return out;
}
type Tone = readonly [color: number, amount: number, gain: number];
function biomeLook(look: Look, strength: number, land: (typeof SIEGE_CONFIG.biomes.list)[number], id: PhaseId): Look {
	const biome = "night" in land && (id === "night" || id === "blood" || id === "wrath") ? { ...land, ...land.night } : land;
	// some lands have a morning of their own
	const early: Partial<Record<"top" | "mid" | "low" | "haze" | "water", Tone>> = id === "dawn" && "dawn" in land ? land.dawn : {};
	for (const key of ["top", "mid", "low", "haze", "water"] as const) {
		const [to, amount, gain] = early[key] ?? biome.sky[key];
		// darker or lighter only while there is daylight to take from
		look[key] = hueTowards(look[key], to, amount * strength, 1 + (gain - 1) * look.day);
	}
	for (const [key, by] of [["ambient", biome.ambient], ["sun", biome.sun], ["tint", biome.grade]] as const) {
		const m = rgb(by);
		look[key] = look[key].map((n, i) => n * (1 + (m[i] - 1) * strength)) as [number, number, number];
	}
	look.fog *= 1 + (biome.fog - 1) * strength;
	return look;
}
const quarters = (n: number) => Math.round(clamp01(n) * 4) / 4;
/** How much the dark asks for people to be lifted out of it, in quarters so the baked pictures stay few. */
export function nightFactor(ambient: readonly number[]): number {
	const lum = 0.3 * ambient[0] + 0.55 * ambient[1] + 0.15 * ambient[2];
	return quarters((0.75 - lum) / 0.3);
}
/** Rich colours of the living burn unnaturally red under warm light: they calm down as the light warms. */
export function richAt(rich: number, warm: number): number {
	const C = SIEGE_CONFIG.air;
	return rich < C.warmFrom ? rich : rich + (C.warmRich - rich) * quarters(warm);
}

/** Smooth value noise, 0..1: a flame that wavers without repeating. */
export function flicker(t: number): number {
	const i = Math.floor(t), f = t - i;
	const at = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
	const a = at(i);
	return a + (at(i + 1) - a) * f * f * (3 - 2 * f);
}

/** The mount is all but out of breath. */
export const isSpent = (ride: { tired: boolean; stamina: number }) => ride.tired || ride.stamina < 0.35;

export const shakeStep = (shake: number, dt: number) => (shake < 0.05 ? 0 : shake * Math.exp(-14 * dt));
/** `shake` in sixths of a cell; whole pixels. */
export const shakeOffset = (shake: number, time: number) => Math.round(shake * PIX * Math.sin(time * 70));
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
 * Chooses the whole-number zoom for a scene of `width` x `height` CSS pixels: the window never leaves the canvas, and it
 * shows between `minCells` and `maxCells` of the world across. A tall window is cut in height rather than zoomed in too far.
 */
export function fitView(width: number, height: number, dpr: number, minCells = 36, maxCells: number = SIEGE_CONFIG.view.width / SIEGE_CONFIG.view.cell): Fit {
	const { width: VW, height: VH, cell } = SIEGE_CONFIG.view;
	const w = width * dpr, h = height * dpr;
	let zoom = Math.max(1, Math.ceil(Math.max(w / VW, h / VH) - 0.001));
	while (zoom > 1 && w / zoom / cell < minCells && w / (zoom - 1) <= VW) zoom--;
	while (w / zoom / cell > maxCells + 0.01) zoom++;
	return { zoom, width: Math.min(width, (VW * zoom) / dpr), height: Math.min(height, (VH * zoom) / dpr), scale: (cell * zoom) / dpr };
}
