import { emitFx, type SiegeFx } from "../fx";
import { createDirector, priority, distanceGain, panOf, type Ambience } from "./director";
import * as synth from "./synth";
import { Context, Gain, Node, Param, Source } from "./fakeContext";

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

test("the page of the phone's app sounds without a touch", () => {
	const { audio, ctx } = setup({ touched: false });
	expect(ctx()).toBeUndefined();
	audio.trust();
	expect(ctx()?.state).toBe("running");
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
	// the music sinks gently, the effects at once
	expect((ctx().nodes[0] as Gain).gain.events.at(-1)![1]).toBe(0);
	jest.advanceTimersByTime(200);
	expect(ctx().state).toBe("running");
	jest.advanceTimersByTime(900);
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

test("the coins are soft: no note of them above 2.7 kHz, no hiss without a low-pass, and no tape", async () => {
	const { audio, owner, ctx } = setup();
	audio.ambience(day, owner);
	for (let i = 0; i < 6; i++) await Promise.resolve();
	const pitch = (fx: SiegeFx) => {
		const n = ctx().nodes.length;
		ctx().currentTime += 3;
		emitFx(fx);
		const made = ctx().nodes.slice(n), notes = (made.filter((it) => "frequency" in it && "detune" in it && !("buffer" in it && it.buffer)) as unknown as { frequency: { events: [string, number][] } }[]).map((it) => it.frequency.events[0]?.[1]).filter((f) => f > 0);
		for (const f of notes) expect(f).toBeLessThan(2700);
		return notes[0];
	};
	const climb = [0, 1, 2, 3, 4, 5].map((n) => pitch({ t: "coinSlot", x: 0, row: 16, n }));
	expect(climb).toEqual([659.3, 740, 880, 987.8, 1108.7, 1318.5]);
	for (const id of ["coinBounce", "coinPick", "paid", "purse"] as const) expect(pitch(EVERY[id])).toBeGreaterThan(600);
});

test("camp calls rotate between decoded takes, with a cooldown per role", async () => {
	const { audio, owner, ctx } = setup();
	audio.ambience(day, owner);
	for (let i = 0; i < 6; i++) await Promise.resolve();
	for (const who of ["alarm", "builders", "archers", "rider"] as const) {
		const take = () => {
			const n = ctx().nodes.length;
			emitFx({ t: "shout", x: 0, who });
			return sources(ctx().nodes.slice(n)).filter(s => s.buffer);
		};
		ctx().currentTime += 11;
		const first = take();
		expect(first).toHaveLength(1);
		expect(take()).toHaveLength(0);
		ctx().currentTime += 11;
		const next = take();
		expect(next).toHaveLength(1);
		expect(next[0].buffer).not.toBe(first[0].buffer);
	}
});

test("warning, combat and background voices have distinct priorities", () => {
	expect(priority("nightFalls")).toBeGreaterThan(priority("arrowHit"));
	expect(priority("wallBlow")).toBeGreaterThan(priority("hoof"));
});

test("the horn or the blood alarm sounds once for a night", () => {
	const { audio, owner, ctx } = setup();
	const night = (n: number, blood: boolean) => {
		const before = sources(ctx().nodes).length;
		emitFx({ t: "nightFalls", night: n, blood });
		ctx().currentTime += 3;
		return sources(ctx().nodes).slice(before);
	};
	expect(night(6, false).filter(s => s.frequency.events.length).map(s => s.frequency.events[0][1])).toEqual([147, 294, 441, 735].map(f => f * 0.978));
	expect(night(6, false)).toHaveLength(0);
	const bus = ctx().nodes.filter((n): n is Gain => n instanceof Gain)[2];
	// four strikes of three partials and two calls with four partials and breath each
	expect(night(7, true)).toHaveLength(22);
	expect(bus.gain.events.map((e) => e[1])).toEqual([0.38, 0.95]);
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
	// wind, rain and the recorded rain on the water have their fade already written a second ahead
	expect(gains()).toHaveLength(3);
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
	grains({ ...day, night: 1 }, 5);
	expect(audio.stats.layers).toContain("crickets");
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
	coinBounce: (k, t) => synth.coinBounce(k, t, 0.3), coinSlot: (k, t) => synth.coinSlot(k, t, 20), coinPick: synth.coinPick, paid: synth.paid, purse: (k, t) => synth.purse(k, t, 3),
	sparkle: synth.sparkle, raise: synth.raise, treeFall: synth.treeFall,
	wallBlow: (k, t) => synth.wallBlow(k, t, false), breach: (k, t) => synth.wallBlow(k, t, true), thump: (k, t) => synth.thump(k, t, 9),
	hammer: (k, t) => synth.hammer(k, t, "build"), chop: (k, t) => synth.hammer(k, t, "chop"), chest: synth.chest,
	tentacleHit: synth.tentacleHit, runeHit: synth.runeHit, horn: synth.horn, bloodAlarm: synth.bloodAlarm, cricket: synth.cricket, owl: synth.owl, drip: synth.drip,
	crackle: (k, t) => synth.crackle(k, t, false), pop: (k, t) => synth.crackle(k, t, true), raindrop: synth.raindrop,
	shipBell: synth.shipBell, castOff: synth.castOff, sailFalls: synth.sailFalls, catapult: (k, t) => synth.catapult(k, t, 0.9), fireBurst: synth.fireBurst, hoofFire: synth.hoofFire,
	snort: synth.snort, neigh: synth.neigh, bird: synth.bird, gull: synth.gull, crownSpark: synth.crownSpark,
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
		{ t: "bell", x: 200 }, { t: "castOff", x: 0 }, { t: "sailFalls", x: 0 }, { t: "catapult", x: 0, toX: 20, flightMs: 900 }, { t: "fireBurst", x: 0 }, { t: "hoofFire", x: 0, dir: 1 }, { t: "snort", x: 0 }, { t: "neigh", x: 0 },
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

test("hub tabs stop world effects without giving up the song, including a background round trip", () => {
	const { audio, ctx, owner } = setup();
	const claims: boolean[] = [], seat = {};
	audio.onClaim(on => claims.push(on));
	audio.setMusicVolume(0.6);
	audio.stay(seat, () => ({ stage: "away", season: "winter", night: 0, cave: false, chase: 0, lost: false, blood: false }));
	const original = ctx();
	for (const tab of ["hero", "chronicle", "ranking"]) {
		audio.release(owner);
		jest.advanceTimersByTime(1500);
		const count = sources(ctx().nodes).length;
		emitFx(hoof());
		expect(sources(ctx().nodes)).toHaveLength(count);
		if (tab === "chronicle") {
			audio.suspend();
			expect(ctx().state).toBe("suspended");
			audio.resume();
		}
		expect(audio.stats.theme).toBe("winter");
		expect(ctx()).toBe(original);
		expect(ctx().state).toBe("running");
		expect(claims).toEqual([true]);
		audio.start(owner);
	}
	audio.release(owner);
	audio.depart(seat);
	jest.advanceTimersByTime(2500);
	expect(claims).toEqual([true, false]);
});

describe("behind another app", () => {
	const bells: SiegeFx[] = [{ t: "duskBell" }, { t: "bell", x: 0 }, { t: "nightFalls", night: 3, blood: true }, { t: "coinPick", x: 0 }, hoof()];
	test("no bell, no coin and no step is heard, nothing wakes the sound up, and it sleeps at once", () => {
		const { audio, ctx, owner, fire } = setup();
		audio.setMusicVolume(1);
		audio.stay(owner);
		audio.ambience(day, owner);
		audio.suspend();
		// at once: the page of a phone may get no more time to do it later
		expect(ctx().state).toBe("suspended");
		const made = sources(ctx().nodes).length, resumed = jest.spyOn(ctx(), "resume");
		for (const e of bells) emitFx(e);
		audio.crown("dawn");
		audio.ambience({ ...day, night: 1 }, owner);
		audio.setVolume(0.9);
		fire("pointerdown");
		jest.advanceTimersByTime(60_000);
		expect(sources(ctx().nodes)).toHaveLength(made);
		expect(resumed).not.toHaveBeenCalled();
		expect(ctx().state).toBe("suspended");
		audio.resume();
		expect(ctx().state).toBe("running");
		emitFx({ t: "duskBell" });
		expect(sources(ctx().nodes).length).toBeGreaterThan(made);
		audio.depart(owner);
	});
	test("a hidden page is just as quiet, and a sound that is switched off stays off on the way back", () => {
		const { doc, fire, ctx, audio } = setup();
		doc.visibilityState = "hidden";
		fire("visibilitychange");
		expect(ctx().state).toBe("suspended");
		audio.setVolume(0);
		doc.visibilityState = "visible";
		fire("visibilitychange");
		emitFx({ t: "duskBell" });
		expect(audio.stats.voices).toBe(0);
		expect(ctx().state).toBe("suspended");
	});
});

/** one of each: a new kind of event does not compile until it is written here, and does not pass until it has a voice */
const EVERY: Record<SiegeFx["t"], SiegeFx> = {
	hoof: hoof(), arrowLoose: { t: "arrowLoose", x: 0, toX: 5, flightMs: 500 }, arrowHit: { t: "arrowHit", x: 0 }, coinBounce: { t: "coinBounce", x: 0, vel: 1 }, coinPick: { t: "coinPick", x: 0 }, paid: { t: "paid", x: 0 }, purse: { t: "purse", n: 0 }, coinSlot: { t: "coinSlot", x: 0, row: 16, n: 0 },
	rune: { t: "rune", kind: "ice", x: 0 }, curse: { t: "curse", x: 0, up: 3 }, arc: { t: "arc", x: 0, toX: 4 }, flare: { t: "flare", x: 0 }, thunder: { t: "thunder" },
	wallBlow: { t: "wallBlow", x: 0, breach: false }, shake: { t: "shake", px: 2 }, rumble: { t: "rumble", level: 0.2 }, hammer: { t: "hammer", x: 0, kind: "build" }, spark: { t: "spark", x: 0 }, raise: { t: "raise", x: 0, w: 6 }, treeFall: { t: "treeFall", x: 0, h: 12, way: 1 }, chest: { t: "chest", x: 0, row: 20 },
	nightFalls: { t: "nightFalls", night: 3, blood: false }, duskBell: { t: "duskBell" }, wrath: { t: "wrath" }, caveOpen: { t: "caveOpen", x: 0 }, caveBreak: { t: "caveBreak", x: 0 }, ooze: { t: "ooze", x: 0 }, stoneThrow: { t: "stoneThrow", x: 0, toX: 5, flightMs: 500 }, stoneHit: { t: "stoneHit", x: 0 },
	spit: { t: "spit", x: 0 }, grab: { t: "grab", x: 0, row: 12 }, wingBeat: { t: "wingBeat", x: 0, dir: 1 }, horn: { t: "horn", x: 0 }, splash: { t: "splash", x: 0 }, flush: { t: "flush", x: 0 }, spearBreak: { t: "spearBreak", x: 0 }, bolt: { t: "bolt", x: 0, toX: 5, flightMs: 400 }, caveBlast: { t: "caveBlast", x: 0, dir: 1 }, collapse: { t: "collapse", x: 0, w: 9 },
	graze: { t: "graze", x: 0 }, sailFalls: { t: "sailFalls", x: 0 }, aegis: { t: "aegis", x: 0 }, breath: { t: "breath", x: 0, toX: 9, ms: 500 }, skill: { t: "skill", kind: "cry", x: 0, toX: 0, ms: 5000 }, shout: { t: "shout", x: 0, who: "alarm" }, craft: { t: "craft", x: 0, kind: "anvil" }, pounce: { t: "pounce", x: 0, dir: 1 }, hoofFire: { t: "hoofFire", x: 0, dir: 1 }, bell: { t: "bell", x: 0 }, castOff: { t: "castOff", x: 0 }, catapult: { t: "catapult", x: 0, toX: 5, flightMs: 800 }, fireBurst: { t: "fireBurst", x: 0 },
	snort: { t: "snort", x: 0 }, neigh: { t: "neigh", x: 0 }, growl: { t: "growl", x: 0 }, built: { t: "built", x: 0 }, crownFall: { t: "crownFall", x: 0 }, crownUp: { t: "crownUp", x: 0 }, crownSpark: { t: "crownSpark", x: 0, h: 6 }, seat: { t: "seat", x: 0 }, fuse: { t: "fuse", x: 0 }, wheels: { t: "wheels", x: 0 }, riftHit: { t: "riftHit", x: 0 }, denied: { t: "denied", x: 0 },
	foeDown: { t: "foeDown", x: 0, big: true }, teleport: { t: "teleport", x: 0 }, bless: { t: "bless", x: 0 }, clash: { t: "clash", x: 0, by: "blade" }, snarl: { t: "snarl", x: 0 }, bolting: { t: "bolting", x: 0 }, toolFall: { t: "toolFall", x: 0 }, victory: { t: "victory" }, defeat: { t: "defeat" },
};
test.each(Object.keys(EVERY) as SiegeFx["t"][])("%s is not silent", async (id) => {
	const { audio, owner, ctx } = setup();
	audio.setMusicVolume(0.5);
	audio.stay(owner);
	audio.listen(0);
	// the birds are on tape: the scene has reported once and the tape is unpacked
	if (id === "flush") {
		audio.ambience({ wind: 0, rain: 0, night: 0, season: "summer", cave: false, fire: 0, attack: false }, owner);
		for (let i = 0; i < 4; i++) await Promise.resolve();
	}
	const before = sources(ctx().nodes).length;
	emitFx(EVERY[id]);
	jest.advanceTimersByTime(200);
	expect(sources(ctx().nodes).length).toBeGreaterThan(before);
	audio.depart(owner);
});
