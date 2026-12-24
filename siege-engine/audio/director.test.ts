import { emitFx, type SiegeFx } from "../fx";
import { createDirector, distanceGain, panOf, type Ambience } from "./director";
import * as synth from "./synth";

// A stand-in AudioContext that only writes down what was asked of it: there is no sound in a test.

type Event = [kind: string, value: number, time: number];
class Param {
	events: Event[] = [];
	constructor(public value = 0) {}
	private add(kind: string, value: number, time: number) {
		this.events.push([kind, value, time]);
		return this;
	}
	setValueAtTime(v: number, t: number) { return this.add("set", v, t); }
	linearRampToValueAtTime(v: number, t: number) { return this.add("linear", v, t); }
	exponentialRampToValueAtTime(v: number, t: number) { return this.add("exp", v, t); }
	setTargetAtTime(v: number, t: number) { return this.add("target", v, t); }
	cancelScheduledValues(t: number) {
		this.events = this.events.filter((e) => e[2] < t);
		return this;
	}
}
class Node {
	to: unknown[] = [];
	constructor(readonly kind: string) {}
	connect(to: unknown) { this.to.push(to); return to; }
	disconnect() { this.to = []; }
}
class Gain extends Node { gain = new Param(1); constructor() { super("gain"); } }
class Source extends Node {
	started?: number;
	stopped?: number;
	onended: (() => void) | null = null;
	buffer: unknown = null;
	loop = false;
	type = "sine";
	frequency = new Param(440);
	detune = new Param();
	start(t = 0) { this.started = t; }
	stop(t = 0) { this.stopped = t; }
}
class Context {
	static made: Context[] = [];
	currentTime = 1;
	sampleRate = 8000;
	state = "suspended";
	destination = new Node("out");
	nodes: Node[] = [];
	constructor() { Context.made.push(this); }
	private keep<T extends Node>(node: T): T { this.nodes.push(node); return node; }
	createGain() { return this.keep(new Gain()); }
	createOscillator() { return this.keep(new Source("osc")); }
	createBufferSource() { return this.keep(new Source("noise")); }
	createBiquadFilter() { return this.keep(Object.assign(new Node("filter"), { type: "", frequency: new Param(350), Q: new Param(1) })); }
	createStereoPanner() { return this.keep(Object.assign(new Node("pan"), { pan: new Param() })); }
	createDelay() { return this.keep(Object.assign(new Node("delay"), { delayTime: new Param() })); }
	createDynamicsCompressor() { return this.keep(Object.assign(new Node("press"), { threshold: new Param(), ratio: new Param(), attack: new Param(), release: new Param() })); }
	createBuffer(_: number, length: number) {
		const data = new Float32Array(length);
		return { duration: length / this.sampleRate, getChannelData: () => data };
	}
	resume() { this.state = "running"; return Promise.resolve(); }
	suspend() { this.state = "suspended"; return Promise.resolve(); }
}

function page() {
	const handlers: Record<string, Set<() => void>> = {};
	const target = {
		addEventListener: (type: string, f: () => void) => void (handlers[type] ??= new Set()).add(f),
		removeEventListener: (type: string, f: () => void) => void handlers[type]?.delete(f),
	};
	const doc = { ...target, visibilityState: "visible" };
	const fire = (type: string) => [...(handlers[type] ?? [])].forEach((f) => f());
	return { host: { Context: Context as unknown as new () => AudioContext, win: target, doc, random: () => 0.5 }, doc, fire, count: () => Object.values(handlers).reduce((n, set) => n + set.size, 0) };
}

const made: ReturnType<typeof createDirector>[] = [];
const owners: object[] = [];
function setup({ touched = true } = {}) {
	const p = page(), audio = createDirector(p.host), owner = {};
	made.push(audio);
	owners.push(owner);
	audio.start(owner);
	if (touched) p.fire("pointerdown");
	const ctx = () => Context.made[Context.made.length - 1];
	return { ...p, audio, owner, ctx };
}

beforeEach(() => {
	jest.useFakeTimers();
	Context.made = [];
});
afterEach(() => {
	made.splice(0).forEach((audio, i) => audio.release(owners[i]));
	owners.length = 0;
	jest.runOnlyPendingTimers();
	jest.useRealTimers();
});

const sources = (nodes: Node[]) => nodes.filter((n): n is Source => n instanceof Source);
const day: Ambience = { wind: 0, rain: 0, night: 0, season: "summer", cave: false, fire: 0, attack: false };
const hoof = (x = 0): SiegeFx => ({ t: "hoof", x, gait: "walk", surface: "grass", gain: 0.16 });

test("nothing is made before the first touch, and nothing is kept for later", () => {
	const { fire, ctx } = setup({ touched: false });
	emitFx(hoof());
	expect(Context.made).toHaveLength(0);
	fire("touchend");
	expect(Context.made).toHaveLength(1);
	expect(sources(ctx().nodes)).toHaveLength(0);
	emitFx(hoof());
	expect(sources(ctx().nodes).length).toBeGreaterThan(0);
});

test("a page touched before the scene came needs no second touch", () => {
	const p = page(), audio = createDirector({ ...p.host, activated: () => true }), owner = {};
	audio.start(owner);
	expect(Context.made).toHaveLength(1);
	audio.release(owner);
});

test("at volume 0 no node is made at all", () => {
	const p = page(), audio = createDirector(p.host), owner = {};
	audio.setVolume(0);
	audio.start(owner);
	p.fire("pointerdown");
	emitFx(hoof());
	emitFx({ t: "rumble", level: 0.3 });
	audio.ambience({ ...day, rain: 1, fire: 1 }, owner);
	expect(Context.made).toHaveLength(0);
	// turned up later, the touch already made counts
	audio.setVolume(0.5);
	expect(Context.made).toHaveLength(1);
	audio.release(owner);
});

test("muting fades out, stops what goes on by itself and makes nothing more", () => {
	const { audio, owner, ctx } = setup();
	audio.ambience({ ...day, rain: 1, fire: 1 }, owner);
	audio.setVolume(0);
	const master = ctx().nodes[0] as Gain;
	expect(master.gain.events.at(-1)).toEqual(["target", 0, 1]);
	const before = ctx().nodes.length;
	emitFx(hoof());
	audio.ambience({ ...day, rain: 1 }, owner);
	expect(ctx().nodes).toHaveLength(before);
	jest.advanceTimersByTime(200);
	expect(ctx().state).toBe("suspended");
	expect(audio.stats).toMatchObject({ beds: 0, voices: 0 });
	expect(sources(ctx().nodes).every((s) => s.stopped !== undefined)).toBe(true);
	audio.setVolume(0.7);
	expect(ctx().state).toBe("running");
});

test("a hidden page and a paused scene go quiet, and come back", () => {
	const { audio, doc, fire, ctx } = setup();
	doc.visibilityState = "hidden";
	fire("visibilitychange");
	jest.advanceTimersByTime(160);
	expect(ctx().state).toBe("suspended");
	doc.visibilityState = "visible";
	fire("visibilitychange");
	expect(ctx().state).toBe("running");
	audio.suspend();
	const before = ctx().nodes.length;
	emitFx(hoof());
	expect(ctx().nodes).toHaveLength(before);
	audio.resume();
	emitFx(hoof());
	expect(ctx().nodes.length).toBeGreaterThan(before);
});

test("the last scene to leave takes the listeners and the sound with it", () => {
	const { audio, owner, ctx, count } = setup();
	const second = {};
	audio.start(owner);
	audio.start(second);
	audio.release(owner);
	expect(count()).toBeGreaterThan(0);
	expect(audio.stats.owners).toBe(1);
	audio.release(second);
	expect(count()).toBe(0);
	jest.advanceTimersByTime(200);
	expect(ctx().state).toBe("suspended");
	const before = ctx().nodes.length;
	emitFx(hoof());
	expect(ctx().nodes).toHaveLength(before);
	audio.start(owner);
	expect(ctx().state).toBe("running");
	expect(Context.made).toHaveLength(1);
});

test("loudness and side follow the distance from the camera", () => {
	expect([distanceGain(0), distanceGain(25), distanceGain(-50), distanceGain(80)]).toEqual([1, Math.pow(0.5, 1.5), 0, 0]);
	expect([panOf(0), panOf(15), panOf(-90), panOf(90)]).toEqual([0, 0.5, -0.8, 0.8]);
	const { audio, ctx } = setup();
	audio.listen(100);
	const before = ctx().nodes.length;
	emitFx({ t: "arrowHit", x: 160 });
	expect(ctx().nodes).toHaveLength(before);
	emitFx({ t: "arrowHit", x: 125 });
	const fresh = ctx().nodes.slice(before);
	const pan = fresh.find((n) => n.kind === "pan") as Node & { pan: Param };
	expect(pan.pan.events[0][1]).toBeCloseTo(0.8);
	const out = fresh[0] as Gain;
	expect(out.gain.events.at(-1)![1]).toBeCloseTo(Math.pow(0.5, 1.5));
});

test("no more than four of a kind, three hammers, 24 in all", () => {
	const { audio, ctx } = setup();
	for (let i = 0; i < 10; i++) emitFx(hoof());
	expect(audio.stats.voices).toBe(4);
	// the stolen ones are ramped down and stopped within 10 ms
	expect(sources(ctx().nodes).filter((s) => s.stopped! <= ctx().currentTime + 0.01).length).toBeGreaterThanOrEqual(12);
	for (let i = 0; i < 6; i++) {
		ctx().currentTime += 0.061;
		emitFx({ t: "hammer", x: 0, kind: "build" });
	}
	expect(audio.stats.voices).toBeLessThanOrEqual(4 + 3);
	const kinds: SiegeFx[] = [{ t: "coinBounce", x: 0, vel: 1 }, { t: "coinSlot", x: 0, row: 0, n: 1 }, { t: "coinPick", x: 0 }, { t: "arrowLoose", x: 0, toX: 5, flightMs: 600 }, { t: "purse", n: 1 }, { t: "spark", x: 0 }, { t: "raise", x: 0, w: 4 }, { t: "treeFall", x: 0, h: 12, way: 1 }, { t: "arrowHit", x: 0 }, { t: "wallBlow", x: 0, breach: true }, { t: "chest", x: 0, row: 0 }, { t: "shake", px: 3 }, { t: "nightFalls", night: 1, blood: false }];
	for (let i = 0; i < 8; i++) {
		ctx().currentTime += 0.001;
		kinds.forEach(emitFx);
		ctx().currentTime += 0.3;
		emitFx({ t: "chest", x: 0, row: 0 });
		kinds.forEach(emitFx);
		expect(audio.stats.voices).toBeLessThanOrEqual(24);
	}
});

test("coins, arrows and hammers cannot come faster than their gap", () => {
	const { audio, ctx } = setup();
	const gaps: [SiegeFx, number][] = [[{ t: "coinBounce", x: 0, vel: 1 }, 0.04], [{ t: "arrowHit", x: 0 }, 0.09], [{ t: "hammer", x: 0, kind: "chop" }, 0.06]];
	for (const [event, gap] of gaps) {
		ctx().currentTime += 5;
		emitFx(event);
		ctx().currentTime += gap - 0.005;
		const before = ctx().nodes.length;
		emitFx(event);
		expect(ctx().nodes).toHaveLength(before);
		ctx().currentTime += 0.01;
		emitFx(event);
		expect(ctx().nodes.length).toBeGreaterThan(before);
	}
	expect(audio.stats.voices).toBeGreaterThan(0);
});

test("the horn or the blood alarm sounds once for a night", () => {
	const { audio, owner, ctx } = setup();
	const night = (n: number, blood: boolean) => {
		const before = sources(ctx().nodes).length;
		emitFx({ t: "nightFalls", night: n, blood });
		ctx().currentTime += 3;
		return sources(ctx().nodes).slice(before);
	};
	expect(night(6, false).map((s) => s.frequency.events[0][1])).toEqual([147, 147.8]);
	expect(night(6, false)).toHaveLength(0);
	const bus = ctx().nodes.filter((n): n is Gain => n instanceof Gain)[2];
	// four strikes of three partials and two turns of the siren
	expect(night(7, true)).toHaveLength(14);
	expect(bus.gain.events.map((e) => e[1])).toEqual([0.2, 0.5]);
	expect(night(7, true)).toHaveLength(0);
	audio.release(owner);
});

test("only one scene drives the weather, and it dies by itself if the reports stop", () => {
	const { audio, owner, ctx } = setup();
	const other = {};
	audio.start(other);
	audio.ambience({ ...day, rain: 1 }, owner);
	expect(audio.stats.beds).toBe(2);
	const gains = () => ctx().nodes.filter((n): n is Gain => n instanceof Gain && n.gain.events.some((e) => e[2] === ctx().currentTime + 1));
	// wind and rain both have their fade already written a second ahead
	expect(gains()).toHaveLength(2);
	audio.ambience({ ...day, cave: true }, other);
	expect(audio.stats.beds).toBe(2);
	ctx().currentTime += 0.6;
	audio.ambience({ ...day, cave: true }, other);
	expect(audio.stats.beds).toBe(3);
	audio.release(other);
});

test("sparks, drops and crickets are laid out only as time passes, and crickets keep still in a fight", () => {
	const { audio, owner, ctx } = setup();
	const grains = (s: Ambience, seconds: number) => {
		for (let i = 0; i < 3; i++) audio.ambience(s, owner);
		const before = sources(ctx().nodes).length;
		for (let i = 0; i < seconds * 10; i++) {
			ctx().currentTime += 0.1;
			audio.ambience(s, owner);
		}
		return sources(ctx().nodes).slice(before).filter((n) => !n.loop || n.stopped !== undefined);
	};
	const sparks = grains({ ...day, fire: 1 }, 5).length;
	expect(sparks).toBeGreaterThan(20);
	expect(sparks).toBeLessThan(90);
	const night = grains({ ...day, night: 1 }, 5);
	expect(night.length).toBeGreaterThan(10);
	expect(night.every((s) => s.frequency.events[0]?.[1] === 4400)).toBe(true);
	expect(grains({ ...day, night: 1, attack: true }, 30)).toHaveLength(0);
	expect(grains({ ...day, night: 1, season: "winter" }, 10)).toHaveLength(0);
});

test("a long pause is not made up for with a burst", () => {
	const { audio, owner, ctx } = setup();
	for (let i = 0; i < 5; i++) audio.ambience({ ...day, rain: 1 }, owner);
	ctx().currentTime += 60;
	const before = sources(ctx().nodes).length;
	audio.ambience({ ...day, rain: 1 }, owner);
	expect(sources(ctx().nodes).length - before).toBeLessThan(10);
});

test("the rumble follows its level and is gone at 0", () => {
	const { audio, ctx } = setup();
	emitFx({ t: "rumble", level: 0.2 });
	expect(audio.stats.beds).toBe(1);
	emitFx({ t: "rumble", level: 0.9 });
	const bed = ctx().nodes.find((n): n is Gain => n instanceof Gain && n.gain.events.some((e) => e[1] === 0.3))!;
	expect(bed).toBeDefined();
	emitFx({ t: "rumble", level: 0 });
	expect(bed.gain.events.at(-1)![1]).toBe(0);
	expect(audio.stats.beds).toBe(0);
	expect(sources(ctx().nodes).every((s) => s.stopped !== undefined)).toBe(true);
});

test("a hoof in the cave is sent to the echo", () => {
	const { ctx } = setup();
	emitFx({ t: "hoof", x: 0, gait: "walk", surface: "cave", gain: 0.16 });
	expect(ctx().nodes.some((n) => n.kind === "delay")).toBe(true);
});

const RECIPES: Record<string, (k: synth.Kit, t: number) => void> = {
	...Object.fromEntries((["grass", "stone", "wood", "snow", "cave"] as const).map((surface) => [`hoof on ${surface}`, (k: synth.Kit, t: number) => synth.hoof(k, t, { surface, gait: "trot", gain: 0.24, wet: true })])),
	twang: synth.twang, whistle: (k, t) => synth.whistle(k, t, 0.65), thud: synth.thud,
	coinBounce: (k, t) => synth.coinBounce(k, t, 0.3), coinSlot: (k, t) => synth.coinSlot(k, t, 20), coinPick: synth.coinPick, purse: (k, t) => synth.purse(k, t, 3),
	sparkle: synth.sparkle, raise: synth.raise, treeFall: synth.treeFall,
	wallBlow: (k, t) => synth.wallBlow(k, t, false), breach: (k, t) => synth.wallBlow(k, t, true), thump: (k, t) => synth.thump(k, t, 9),
	hammer: (k, t) => synth.hammer(k, t, "build"), chop: (k, t) => synth.hammer(k, t, "chop"), chest: synth.chest,
	horn: synth.horn, bloodAlarm: synth.bloodAlarm, cricket: synth.cricket, owl: synth.owl, drip: synth.drip,
	crackle: (k, t) => synth.crackle(k, t, false), pop: (k, t) => synth.crackle(k, t, true), raindrop: synth.raindrop,
};

test.each(Object.keys(RECIPES))("no click: %s starts from 0, is back at 0 and stops its sources after that", (name) => {
	const ctx = new Context();
	const noise = synth.makeNoise(ctx as unknown as BaseAudioContext);
	const k: synth.Kit = { ctx: ctx as unknown as BaseAudioContext, out: new Gain() as unknown as AudioNode, noise, random: () => 0.7, sources: [], end: 0 };
	RECIPES[name](k, 2);
	const gains = ctx.nodes.filter((n): n is Gain => n instanceof Gain);
	expect(gains.length).toBeGreaterThan(0);
	for (const { gain } of gains) {
		const [first, second] = gain.events, last = gain.events.at(-1)!;
		expect(first).toEqual(["set", 0, expect.any(Number)]);
		expect(second[0]).toBe("linear");
		expect(second[2] - first[2]).toBeGreaterThanOrEqual(0.001 - 1e-9);
		expect(last[0]).toBe("linear");
		expect(last[1]).toBe(0);
		// times only go forward
		expect(gain.events.every((e, i) => !i || e[2] >= gain.events[i - 1][2] - 1e-9)).toBe(true);
	}
	expect(k.sources.length).toBeGreaterThan(0);
	for (const source of k.sources as unknown as Source[]) {
		const gain = source.to.length ? follow(source) : undefined;
		expect(source.stopped!).toBeGreaterThanOrEqual(gain!.events.at(-1)![2]);
		expect(source.started!).toBeGreaterThanOrEqual(gain!.events[0][2] - 1e-9);
	}
	expect(k.end).toBeGreaterThan(2);
});

/** The envelope a source plays through: the first gain down its chain. */
function follow(node: Node): Param {
	const next = node.to[0] as Node;
	return next instanceof Gain ? next.gain : follow(next);
}

test("without an AudioContext everything does nothing", () => {
	const audio = createDirector({}), owner = {};
	expect(() => {
		audio.start(owner);
		audio.setVolume(1);
		audio.listen(3);
		audio.ambience(day, owner);
		audio.suspend();
		audio.resume();
		emitFx(hoof());
		audio.release(owner);
	}).not.toThrow();
	// eslint-disable-next-line @typescript-eslint/no-require-imports -- the real one, made with the page as it is here
	const real = require("./index") as typeof import("./index");
	expect(() => {
		real.siegeAudio.start(owner);
		real.siegeAudio.ambience(day, owner);
		real.siegeAudio.release(owner);
	}).not.toThrow();
});

test("a context that cannot be made is not tried again and breaks nothing", () => {
	const p = page();
	let tries = 0;
	const audio = createDirector({ ...p.host, Context: class { constructor() { tries++; throw new Error("no"); } } as unknown as new () => AudioContext }), owner = {};
	audio.start(owner);
	p.fire("pointerdown");
	p.fire("keydown");
	expect(tries).toBe(1);
	audio.release(owner);
});

test("every blow and beast of the scene has its sound", () => {
	const { ctx } = setup();
	const events: SiegeFx[] = [
		{ t: "stoneThrow", x: 0, toX: 8, flightMs: 700 }, { t: "stoneHit", x: 0 }, { t: "spit", x: 0 }, { t: "grab", x: 0, row: 18 }, { t: "wingBeat", x: 0, dir: 1 },
		{ t: "horn", x: 200 }, { t: "splash", x: 0 }, { t: "spearBreak", x: 0 }, { t: "bolt", x: 0, toX: 20, flightMs: 600 }, { t: "caveBlast", x: 200, dir: -1 }, { t: "collapse", x: 0, w: 8 }, { t: "graze", x: 0 },
		{ t: "aegis", x: 0 }, { t: "breath", x: 0, toX: 20, ms: 500 }, { t: "pounce", x: 0, dir: 1 },
	];
	const warn = jest.spyOn(console, "warn");
	for (const e of events) {
		const before = sources(ctx().nodes).length;
		emitFx(e);
		expect([e.t, sources(ctx().nodes).length > before]).toEqual([e.t, true]);
		for (const s of sources(ctx().nodes).slice(before)) expect(s.stopped).toBeGreaterThan(s.started!);
		ctx().currentTime += 3;
	}
	expect(warn).not.toHaveBeenCalled();
	warn.mockRestore();
});
