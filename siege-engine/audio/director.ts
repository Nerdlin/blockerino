// Who is heard: one AudioContext for the page, opened by the first touch, and nothing is stored up for later. It listens
// to the scene's events (fx.ts), places them by where the camera looks and keeps the weather and the fire going.
// Everything is a no-op where there is no AudioContext.

import { onFx, type SiegeFx } from "../fx";
import * as synth from "./synth";

export type Ambience = {
	/** as sim.windAt gives it, -1..1 */ wind: number;
	/** 0..1 */ rain: number;
	/** 0 by day, 1 deep in the night */ night: number;
	season: "spring" | "summer" | "autumn" | "winter"; cave: boolean;
	/** how much fire is near, 0..1 */ fire: number;
	attack: boolean;
};

type Target = { addEventListener?: (type: string, handler: () => void, capture?: boolean) => void; removeEventListener?: (type: string, handler: () => void, capture?: boolean) => void };
/** What the director takes from the page; a test hands in its own. */
export type AudioHost = {
	Context?: new () => AudioContext;
	win?: Target;
	doc?: Target & { visibilityState?: string };
	/** has the person touched the page at all */
	activated?: () => boolean;
	random?: () => number;
};

function page(): AudioHost {
	const g = globalThis as unknown as { AudioContext?: new () => AudioContext; webkitAudioContext?: new () => AudioContext; window?: Target; document?: AudioHost["doc"]; navigator?: { userActivation?: { hasBeenActive: boolean } } };
	return { Context: g.AudioContext ?? g.webkitAudioContext, win: g.window, doc: g.document, activated: () => !!g.navigator?.userActivation?.hasBeenActive };
}

const MAX_VOICES = 24;
const PER_ID = 4;
/** fewer of these at once */
const CAPS: Partial<Record<SiegeFx["t"], number>> = { hammer: 3, treeFall: 2, raise: 2, chest: 2, nightFalls: 1, caveOpen: 1, caveBreak: 2, ooze: 2, stoneThrow: 2, stoneHit: 3, spit: 2, grab: 2, wingBeat: 2, horn: 1, splash: 2, spearBreak: 2, bolt: 2, caveBlast: 1, collapse: 1, graze: 2, aegis: 1, breath: 2, pounce: 2 };
/** seconds that must pass before the same kind sounds again */
const GAPS: Partial<Record<SiegeFx["t"], number>> = { coinBounce: 0.04, coinSlot: 0.04, coinPick: 0.04, purse: 0.05, arrowLoose: 0.09, arrowHit: 0.09, hammer: 0.06, spark: 0.1, raise: 0.2, treeFall: 0.3, wallBlow: 0.08, shake: 0.12, chest: 0.3, caveOpen: 0.5, caveBreak: 0.3, ooze: 0.5, stoneThrow: 0.15, stoneHit: 0.1, spit: 0.3, grab: 0.2, wingBeat: 0.25, horn: 2.5, splash: 0.4, spearBreak: 0.12, bolt: 0.15, caveBlast: 0.8, collapse: 0.8, graze: 0.35, aegis: 0.5, breath: 0.5, pounce: 0.3 };
const UNLOCK = ["pointerdown", "keydown", "touchend"];
const AMBIENCE_BUS = 0.5;
/** how far ahead the sparks, drops and crickets are laid out; the scene reports ten times a second */
const AHEAD = 0.15;

export const distanceGain = (d: number) => Math.pow(Math.max(0, 1 - Math.abs(d) / 50), 1.5);
export const panOf = (d: number) => Math.max(-0.8, Math.min(0.8, d / 30));
const clamp01 = (n: number) => (n > 0 ? Math.min(1, n) : 0);

type Voice = { id: SiegeFx["t"]; end: number; out: GainNode; at: Place; since: number; sources: AudioScheduledSourceNode[] };
/** how loud and from which side; `over` seconds later it has moved to `toLevel` and `toPan` */
type Place = { level: number; pan: number; toLevel?: number; toPan?: number; over?: number };
type Graph = { ctx: AudioContext; master: GainNode; sfx: GainNode; ambience: GainNode; noise: synth.Noise; echo?: GainNode };

export function createDirector(host?: AudioHost) {
	let env = host;
	const owners = new Set<object>();
	let volume = 0.7, camera = 0;
	let paused = false, hidden = false, gestured = false, broken = false;
	let graph: Graph | null = null;
	let unlisten: (() => void) | null = null;
	let sleep: ReturnType<typeof setTimeout> | undefined;

	let voices: Voice[] = [];
	const lastAt = new Map<string, number>();
	const beds = new Map<synth.BedId, synth.Bed>();
	let rumble = 0, rain = 0, night: number | null = null;
	let ambienceOwner: object | null = null, ambienceAt = 0;
	/** when the next spark, drop, drip, cricket of each side and owl are due */
	const due: Record<string, number> = {};

	const random = () => (env?.random ?? Math.random)();
	const wanted = () => owners.size > 0 && volume > 0 && !paused && !hidden;
	const running = () => !!graph && wanted() && graph.ctx.state === "running";

	function ramp(p: AudioParam, to: number, at: number, tau: number) {
		p.cancelScheduledValues(at);
		p.setTargetAtTime(to, at, tau);
	}

	function build(): Graph | null {
		const Context = env?.Context;
		if (!Context || broken) return null;
		try {
			const ctx = new Context();
			const master = ctx.createGain();
			master.gain.value = 0;
			master.gain.setValueAtTime(0, ctx.currentTime);
			if (ctx.createDynamicsCompressor) {
				const press = ctx.createDynamicsCompressor();
				press.threshold.value = -12;
				press.ratio.value = 4;
				press.attack.value = 0.003;
				press.release.value = 0.2;
				master.connect(press);
				press.connect(ctx.destination);
			} else master.connect(ctx.destination);
			const bus = (level: number) => {
				const node = ctx.createGain();
				node.gain.value = level;
				node.connect(master);
				return node;
			};
			return { ctx, master, sfx: bus(1), ambience: bus(AMBIENCE_BUS), noise: synth.makeNoise(ctx) };
		} catch {
			broken = true;
			return null;
		}
	}

	/** Brings the context in line with what is wanted now. */
	function apply() {
		if (wanted()) {
			if (!gestured && !env?.activated?.()) return;
			graph ??= build();
			if (!graph) return;
			clearTimeout(sleep);
			sleep = undefined;
			const { ctx, master } = graph;
			if (ctx.state !== "running") ctx.resume()?.catch(() => undefined);
			ramp(master.gain, volume, ctx.currentTime, 0.03);
		} else if (graph) {
			const { ctx, master } = graph;
			ramp(master.gain, 0, ctx.currentTime, 0.03);
			clearTimeout(sleep);
			// let the fade finish before the clock stops
			sleep = setTimeout(() => {
				sleep = undefined;
				if (volume <= 0 || !owners.size) silence();
				ctx.suspend()?.catch(() => undefined);
			}, 150);
		}
	}

	/** Drops everything that would go on by itself; only for when the master is already at 0. */
	function silence() {
		if (!graph) return;
		const t = graph.ctx.currentTime;
		for (const bed of beds.values()) bed.stop(t);
		beds.clear();
		for (const voice of voices) for (const source of voice.sources) source.stop(t);
		voices = [];
	}

	function listenToPage() {
		const { win, doc } = env!;
		const touch = () => {
			gestured = true;
			apply();
		};
		const seen = () => {
			hidden = doc?.visibilityState === "hidden";
			apply();
		};
		// capture: the game may stop the event before it reaches the window the other way
		for (const type of UNLOCK) win?.addEventListener?.(type, touch, true);
		doc?.addEventListener?.("visibilitychange", seen);
		hidden = doc?.visibilityState === "hidden";
		const stop = onFx(handle);
		return () => {
			for (const type of UNLOCK) win?.removeEventListener?.(type, touch, true);
			doc?.removeEventListener?.("visibilitychange", seen);
			stop();
		};
	}

	function cut(voice: Voice, t: number) {
		// where the level stands now, for a voice that is on its way across
		const { level, toLevel, over } = voice.at;
		const gone = over ? clamp01((t - voice.since) / over) : 0;
		voice.out.gain.cancelScheduledValues(t);
		voice.out.gain.setValueAtTime(level + ((toLevel ?? level) - level) * gone, t);
		voice.out.gain.linearRampToValueAtTime(0, t + 0.008);
		for (const source of voice.sources) source.stop(t + 0.01);
		voices.splice(voices.indexOf(voice), 1);
	}

	function kit(out: AudioNode): synth.Kit {
		return { ctx: graph!.ctx, out, noise: graph!.noise, random, sources: [], end: 0 };
	}

	function panner(to: AudioNode, pan: number, t: number) {
		const { ctx } = graph!;
		if (!ctx.createStereoPanner) return null;
		const node = ctx.createStereoPanner();
		node.pan.setValueAtTime(pan, t);
		node.connect(to);
		return node;
	}

	const place = (x: number): Place => ({ level: distanceGain(x - camera), pan: panOf(x - camera) });

	/** One voice of a kind, if it may sound now. */
	function play(id: SiegeFx["t"], at: Place, recipe: (k: synth.Kit, t: number) => void): boolean {
		const g = graph!;
		if (Math.max(at.level, at.toLevel ?? 0) < 0.002) return false;
		const now = g.ctx.currentTime, t = now + 0.005;
		const before = lastAt.get(id);
		if (before !== undefined && now - before < (GAPS[id] ?? 0)) return false;
		lastAt.set(id, now);
		voices = voices.filter((v) => v.end > now);
		const same = voices.filter((v) => v.id === id);
		if (same.length >= (CAPS[id] ?? PER_ID)) cut(same[0], now);
		if (voices.length >= MAX_VOICES) cut(voices[0], now);

		const out = g.ctx.createGain();
		out.gain.value = 0;
		out.gain.setValueAtTime(0, t);
		out.gain.linearRampToValueAtTime(at.level, t + 0.001);
		const pan = panner(g.sfx, at.pan, t);
		out.connect(pan ?? g.sfx);
		if (at.over) {
			out.gain.linearRampToValueAtTime(at.toLevel!, t + at.over);
			pan?.pan.linearRampToValueAtTime(at.toPan!, t + at.over);
		}
		const k = kit(out);
		recipe(k, t);
		const voice: Voice = { id, end: k.end, out, at, since: t, sources: k.sources };
		voices.push(voice);
		// the last source to stop takes the voice's nodes with it
		let left = k.sources.length;
		for (const source of k.sources) source.onended = () => {
			if (--left) return;
			out.disconnect();
			pan?.disconnect();
		};
		return true;
	}

	/** The cave answers a hoof: a short echo that dulls with every turn. */
	function echo(): GainNode {
		const g = graph!;
		if (g.echo) return g.echo;
		const { ctx } = g;
		const into = ctx.createGain(), delay = ctx.createDelay(0.5), dull = ctx.createBiquadFilter(), back = ctx.createGain();
		delay.delayTime.value = 0.13;
		dull.type = "lowpass";
		dull.frequency.value = 2000;
		back.gain.value = 0.3;
		into.connect(delay);
		delay.connect(dull);
		dull.connect(g.sfx);
		dull.connect(back);
		back.connect(delay);
		return (g.echo = into);
	}

	function bed(id: synth.BedId, level: number): synth.Bed | undefined {
		const g = graph!;
		let made = beds.get(id);
		if (!made && level > 0) beds.set(id, (made = synth.makeBed(g.ctx, g.noise, id === "rumble" ? g.sfx : g.ambience, id)));
		return made;
	}

	function setRumble() {
		const made = bed("rumble", rumble);
		if (!made) return;
		const t = graph!.ctx.currentTime;
		ramp(made.gain.gain, rumble, t, 0.1);
		if (rumble > 0) return;
		made.stop(t + 0.6);
		beds.delete("rumble");
	}

	function handle(e: SiegeFx) {
		// the level is a state, not a sound: remembered even while nothing may play
		if (e.t === "rumble") rumble = Math.max(0, Math.min(0.3, e.level));
		if (!running()) return;
		try {
			sound(e);
		} catch (error) {
			// a sound must never stop the game that asked for it
			console.warn("Siege sound failed:", error);
		}
	}

	function sound(e: SiegeFx) {
		const g = graph!;
		switch (e.t) {
			case "hoof": {
				const at = place(e.x);
				let made: GainNode | undefined;
				play(e.t, at, (k, t) => {
					made = k.out as GainNode;
					synth.hoof(k, t, { surface: e.surface, gait: e.gait, gain: e.gain, wet: rain > 0.3 && e.surface !== "cave" });
				});
				if (e.surface === "cave") made?.connect(echo());
				break;
			}
			case "arrowLoose": {
				const flight = Math.max(0.2, Math.min(1, e.flightMs / 1000));
				const to = place(e.toX);
				play(e.t, { ...place(e.x), toLevel: to.level, toPan: to.pan, over: flight }, (k, t) => {
					synth.twang(k, t);
					synth.whistle(k, t, flight);
				});
				break;
			}
			case "arrowHit": play(e.t, place(e.x), synth.thud); break;
			case "coinBounce": {
				const vel = clamp01(e.vel);
				if (vel) play(e.t, place(e.x), (k, t) => synth.coinBounce(k, t, vel));
				break;
			}
			case "coinPick": play(e.t, place(e.x), synth.coinPick); break;
			case "purse": play(e.t, { level: 1, pan: 0.5 }, (k, t) => synth.purse(k, t, e.n)); break;
			case "coinSlot": play(e.t, place(e.x), (k, t) => synth.coinSlot(k, t, e.n)); break;
			case "wallBlow": play(e.t, place(e.x), (k, t) => synth.wallBlow(k, t, e.breach)); break;
			case "shake": if (e.px > 0) play(e.t, { level: 1, pan: 0 }, (k, t) => synth.thump(k, t, e.px)); break;
			case "rumble": setRumble(); break;
			case "hammer": play(e.t, place(e.x), (k, t) => synth.hammer(k, t, e.kind)); break;
			case "spark": play(e.t, place(e.x), synth.sparkle); break;
			case "raise": play(e.t, place(e.x), synth.raise); break;
			case "treeFall": play(e.t, place(e.x), synth.treeFall); break;
			case "chest": play(e.t, place(e.x), synth.chest); break;
			case "caveOpen": play(e.t, place(e.x), synth.caveOpen); break;
			case "caveBreak": {
				let made: GainNode | undefined;
				play(e.t, place(e.x), (k, t) => {
					made = k.out as GainNode;
					synth.caveBreak(k, t);
				});
				made?.connect(echo());
				break;
			}
			case "ooze": play(e.t, place(e.x), synth.ooze); break;
			case "stoneThrow": play(e.t, place(e.x), synth.stoneThrow); break;
			case "stoneHit": play(e.t, place(e.x), synth.stoneHit); break;
			case "spit": play(e.t, place(e.x), synth.spit); break;
			case "grab": play(e.t, place(e.x), synth.grab); break;
			case "wingBeat": play(e.t, place(e.x), synth.wingBeat); break;
			// a horn carries: it is heard across the whole island
			case "horn": play(e.t, { level: Math.max(0.35, distanceGain(e.x - camera)), pan: panOf(e.x - camera) }, synth.warHorn); break;
			case "splash": play(e.t, place(e.x), synth.splash); break;
			case "spearBreak": play(e.t, place(e.x), synth.spearBreak); break;
			case "bolt": {
				const flight = Math.max(0.2, Math.min(1, e.flightMs / 1000));
				const to = place(e.toX);
				play(e.t, { ...place(e.x), toLevel: to.level, toPan: to.pan, over: flight }, (k, t) => synth.bolt(k, t, flight));
				break;
			}
			case "caveBlast":
			case "collapse": {
				let made: GainNode | undefined;
				const recipe = e.t === "caveBlast" ? synth.caveBlast : synth.collapse;
				play(e.t, { level: Math.max(0.25, distanceGain(e.x - camera)), pan: panOf(e.x - camera) }, (k, t) => {
					made = k.out as GainNode;
					recipe(k, t);
				});
				made?.connect(echo());
				break;
			}
			case "graze": play(e.t, place(e.x), synth.graze); break;
			case "aegis": play(e.t, place(e.x), synth.aegis); break;
			case "breath": play(e.t, place(e.x), synth.breath); break;
			case "pounce": play(e.t, place(e.x), synth.pounce); break;
			case "nightFalls": {
				// a scene mounted again says it again: one call for one night
				if (e.night === night) return;
				night = e.night;
				play(e.t, { level: 1, pan: 0 }, e.blood ? synth.bloodAlarm : synth.horn);
				if (!e.blood) return;
				const t = g.ctx.currentTime;
				ramp(g.ambience.gain, AMBIENCE_BUS * 0.4, t, 0.1);
				g.ambience.gain.setTargetAtTime(AMBIENCE_BUS, t + 2.5, 0.3);
				break;
			}
		}
	}

	/** Moves a bed, and lets it die by itself if the scene stops reporting. */
	function hold(id: synth.BedId, level: number, filter?: number) {
		const made = bed(id, level);
		if (!made) return;
		const t = graph!.ctx.currentTime;
		ramp(made.gain.gain, level, t, 0.25);
		made.gain.gain.setTargetAtTime(0, t + 1, 0.3);
		if (filter) made.filter?.frequency.setTargetAtTime(filter, t, 0.4);
	}

	/** Lays out the grains of one kind up to a little past now; `gap` draws the pause before the next. */
	function scatter(key: string, on: boolean, gap: () => number, fire: (k: synth.Kit, t: number) => void, pan = 0) {
		if (!on) {
			delete due[key];
			return;
		}
		const g = graph!, now = g.ctx.currentTime;
		// after a pause nothing is made up for
		if (due[key] === undefined || due[key] < now - 0.2) due[key] = now + gap();
		while (due[key] < now + AHEAD) {
			const t = Math.max(now, due[key]);
			const to = pan ? panner(g.ambience, pan, t) : null;
			const k = kit(to ?? g.ambience);
			fire(k, t);
			if (to && k.sources.length) k.sources[k.sources.length - 1].onended = () => to.disconnect();
			due[key] += Math.max(0.005, gap());
		}
	}

	const between = (a: number, b: number) => () => a + random() * (b - a);
	const poisson = (rate: number) => () => -Math.log(1 - Math.min(0.999, random())) / rate;

	return {
		/** A scene is here: listen to its events and open the sound at the first touch. */
		start(owner: object) {
			env ??= page();
			if (!env.Context) return;
			owners.add(owner);
			unlisten ??= listenToPage();
			apply();
		},
		/** That scene is gone. With the last one everything fades out and the context sleeps, ready for the next. */
		release(owner: object) {
			if (!owners.delete(owner)) return;
			if (ambienceOwner === owner) {
				ambienceOwner = null;
				rain = 0;
				if (graph) for (const [id, made] of beds) if (id !== "rumble") ramp(made.gain.gain, 0, graph.ctx.currentTime, 0.05);
			}
			if (owners.size) return;
			rumble = 0;
			// whoever paused it is gone too: the next scene starts afresh
			paused = false;
			unlisten?.();
			unlisten = null;
			apply();
		},
		/** The player's effects volume, 0..1; 0 is off. */
		setVolume(v: number) {
			const next = clamp01(v);
			if (next === volume) return;
			volume = next;
			apply();
		},
		/** The cell in the middle of the picture. */
		listen(cameraCell: number) {
			if (Number.isFinite(cameraCell)) camera = cameraCell;
		},
		/** The weather and the fire around, about ten times a second; only one scene at a time drives them. */
		ambience(s: Ambience, owner: object) {
			if (!running() || !owners.has(owner)) return;
			const now = graph!.ctx.currentTime;
			if (ambienceOwner && ambienceOwner !== owner && now - ambienceAt < 0.5) return;
			ambienceOwner = owner;
			ambienceAt = now;
			rain = s.cave ? 0 : clamp01(s.rain);
			const fire = clamp01(s.fire);
			const k = (Math.max(-1, Math.min(1, s.wind)) + 1) / 2;
			const gusts = (1 + 0.7 * rain) * (s.season === "winter" ? 0.7 : 1);
			try {
				hold("wind", s.cave ? 0 : (0.025 + 0.03 * k) * gusts, 300 + 350 * k);
				hold("rain", 0.07 * rain);
				// the flames breathe a little; rain keeps them down
				const glow = fire * (1 - 0.6 * rain);
				hold("fire", glow * (0.1 + 0.02 * Math.sin(now * 4.4)));
				hold("cave", s.cave ? 0.03 : 0);
				scatter("spark", glow > 0.02, poisson(9 * glow), (k_, t) => synth.crackle(k_, t, random() < 1 / 12));
				scatter("drop", rain > 0.02, poisson(25 * Math.max(0.02, rain)), synth.raindrop);
				scatter("drip", s.cave, between(1.5, 4), synth.drip);
				const dark = !s.cave && !s.attack && s.night > 0.7;
				const chirp = dark && s.season !== "winter" && rain < 0.05;
				scatter("west", chirp, between(0.7, 1.6), synth.cricket, -0.6);
				scatter("east", chirp, between(0.7, 1.6), synth.cricket, 0.6);
				scatter("owl", dark, between(25, 50), synth.owl);
			} catch (error) {
				console.warn("Siege sound failed:", error);
			}
		},
		/** The scene is not being looked at (the app in the background, the engine stopped). */
		suspend() {
			paused = true;
			apply();
		},
		resume() {
			paused = false;
			apply();
		},
		/** for tests and the console */
		get stats() {
			const now = graph?.ctx.currentTime ?? 0;
			return { voices: voices.filter((v) => v.end > now).length, owners: owners.size, beds: beds.size, state: graph?.ctx.state ?? "none" };
		},
	};
}
