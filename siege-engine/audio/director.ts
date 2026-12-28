// Who is heard: one AudioContext for the page, opened by the first touch, and nothing is stored up for later. It listens
// to the scene's events (fx.ts), places them by where the camera looks and keeps the weather and the fire going.
// Everything is a no-op where there is no AudioContext.

import { onFx, type SiegeFx } from "../fx";
import { maySay, RULES, type Line } from "@/constants/Narrator";
import { createBand, type Band } from "./music";
import { voiceBank, type VoiceBank, type VoiceLanguage } from "./voice";
import { themeFor, type ThemeId } from "./scores";
import * as synth from "./synth";
import { FOLEY } from "./foley";
import { CALLS } from "./calls";
import { EDGE, RECORDED, type Recorded } from "./ambient/bank";

export type Ambience = {
	/** as sim.windAt gives it, -1..1 */ wind: number;
	camp?: boolean; wet?: number;
	/** 0..1 */ rain: number;
	/** 0 by day, 1 deep in the night */ night: number;
	season: "spring" | "summer" | "autumn" | "winter"; cave: boolean;
	/** how much fire is near, 0..1 */ fire: number;
	attack: boolean; dawn?: boolean;
	/** what the music goes by: the hour of the raid, a blood moon, the crown lost */
	stage?: "away" | "walk" | "attack" | "die"; blood?: boolean; lost?: boolean;
	/** how close the wall of fire is behind him, 0 when there is none */ chase?: number;
	/** how near the shore is, 0..1 */ sea?: number;
	/** how deep in the wood he is, how near the nearest portal, how near a cursed place, 0..1 */ wood?: number; rift?: number; curse?: number;
	/** a theme by its name, or none, whatever the hour: for the stand */ tune?: ThemeId | null;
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
const CAPS: Partial<Record<SiegeFx["t"], number>> = { flush: 1, hammer: 3, treeFall: 2, raise: 2, chest: 2, nightFalls: 1, caveOpen: 1, caveBreak: 2, ooze: 2, stoneThrow: 2, stoneHit: 3, spit: 2, grab: 2, wingBeat: 2, horn: 1, splash: 2, spearBreak: 2, bolt: 2, caveBlast: 1, collapse: 1, graze: 2, aegis: 1, breath: 2, skill: 1, shout: 2, pounce: 2, bell: 1, castOff: 1, catapult: 2, fireBurst: 2, hoofFire: 3, snort: 1, neigh: 1, duskBell: 1, wrath: 1, growl: 1, built: 2, crownFall: 1, crownUp: 1, crownSpark: 2, seat: 1, fuse: 2, wheels: 2, denied: 1, riftHit: 2, foeDown: 3, teleport: 1, bless: 1, clash: 3, snarl: 2, bolting: 2, toolFall: 2 };
/** seconds that must pass before the same kind sounds again */
const GAPS: Partial<Record<SiegeFx["t"], number>> = { flush: 2, coinBounce: 0.04, coinSlot: 0.04, coinPick: 0.04, purse: 0.05, arrowLoose: 0.09, arrowHit: 0.09, hammer: 0.06, spark: 0.1, raise: 0.2, treeFall: 0.3, wallBlow: 0.08, shake: 0.12, chest: 0.3, caveOpen: 0.5, caveBreak: 0.3, ooze: 0.5, stoneThrow: 0.15, stoneHit: 0.1, spit: 0.3, grab: 0.2, wingBeat: 0.25, horn: 2.5, splash: 0.4, spearBreak: 0.12, bolt: 0.15, caveBlast: 0.8, collapse: 0.8, graze: 0.35, aegis: 0.5, breath: 0.5, skill: 1, pounce: 0.3, bell: 1, castOff: 2, catapult: 0.2, fireBurst: 0.2, hoofFire: 0.12, snort: 2.5, neigh: 1.5, duskBell: 6, wrath: 6, growl: 1, built: 0.4, crownFall: 0.6, crownUp: 0.6, crownSpark: 0.22, seat: 0.4, fuse: 0.24, wheels: 0.5, denied: 0.35, riftHit: 0.15, foeDown: 0.12, teleport: 0.6, bless: 1, clash: 0.11, snarl: 0.5, bolting: 0.12, toolFall: 0.1, rune: 0.14, curse: 0.4, arc: 0.12, flare: 0.5, thunder: 0.6 };
const UNLOCK = ["pointerdown", "keydown", "touchend"];
/** seconds before a voice of the same kind is heard again: a camp that calls out all the time is a market */
const HOARSE = { alarm: 9, archers: 7, builders: 5, rider: 1 } as const;
/** the herald stands over everything, and the band makes room for him */
const VOICE_BUS = 1.5, UNDER_VOICE = 0.42;
const AMBIENCE_BUS = 0.95;
/** The recipes are written soft: this brings them up to the recorded cues of the app and over the music. */
const SFX_BUS = 2.5;
/**
 * What is left between them, decibels: a thing the player does or needs to hear stands level with a coin, what goes on all the
 * time (hooves, wheels) lies under it, and only a cave or a wall coming down is louder. Measured on the rendered sound.
 */
const TRIM: Partial<Record<SiegeFx["t"], number>> = { nightFalls: 2, shout: 3, purse: -1, coinSlot: -1, arrowLoose: 2, catapult: -4, fireBurst: -2, treeFall: -3, built: 2, growl: -4, graze: 7, fuse: 4, wheels: -2, foeDown: 5, bless: -3, aegis: -3, hoofFire: 3, castOff: 4, spearBreak: 3, caveOpen: -3, caveBreak: -6, caveBlast: -5, collapse: -3, hoof: -3 };
const trim = (id: SiegeFx["t"]) => 10 ** ((TRIM[id] ?? 0) / 20);
/** the band is mixed low, with room for its drums: this brings it to the loudness of the songs of the app */
const MUSIC_BUS = 1.5;
/** the band looks this often whether there is something to lay out (ms), and how long the scene may be gone before it stops */
const BAND_MS = 90, CLAIM_MS = 1100;
/** how far ahead the sparks, drops and crickets are laid out; the scene reports ten times a second */
const AHEAD = 0.15;

export const distanceGain = (d: number) => Math.pow(Math.max(0, 1 - Math.abs(d) / 50), 1.5);
export const panOf = (d: number) => Math.max(-0.8, Math.min(0.8, d / 30));
const clamp01 = (n: number) => (n > 0 ? Math.min(1, n) : 0);

// Reserve headroom for warnings. At the voice limit retire decoration before combat cues.
export function priority(id: SiegeFx["t"]) {
	switch (id) {
		case "wrath": case "nightFalls": case "horn": case "duskBell": case "crownFall": return 2;
		case "hoof": case "spark": case "hammer": case "coinBounce": case "flush": case "graze": return 0;
		default: return 1;
	}
}

type Voice = { id: SiegeFx["t"]; end: number; out: GainNode; at: Place; since: number; sources: AudioScheduledSourceNode[] };
/** how loud and from which side; `over` seconds later it has moved to `toLevel` and `toPan` */
type Place = { level: number; pan: number; toLevel?: number; toPan?: number; over?: number };
/** `master` is the loudness of the effects, `music` that of the band; both go out the same way */
type Graph = { ctx: AudioContext; master: GainNode; sfx: GainNode; ambience: GainNode; music: GainNode; /** the herald */ voice: GainNode; noise: synth.Noise; echo?: GainNode };

export function createDirector(host?: AudioHost) {
	let env = host;
	const owners = new Set<object>();
	/** scenes that are open, drawn or not: the music goes on while one is scrolled away */
	const stays = new Set<object>();
	/** the player's volumes; there is no music until somebody says how loud */
	let volume = 0.7, musicVolume = 0, camera = 0;
	let band: Band | null = null;
	let beat: ReturnType<typeof setInterval> | undefined, unclaim: ReturnType<typeof setTimeout> | undefined;
	let claimed = false;
	const claims = new Set<(on: boolean) => void>();
	/** the stand has the sound for itself */
	let solo: object | null = null;
	/** it was silenced from outside: when it wakes, it swells and does not burst in */
	let slept = false;
	let paused = false, hidden = false, gestured = false, broken = false;
	let graph: Graph | null = null;
	let unlisten: (() => void) | null = null;
	let sleep: ReturnType<typeof setTimeout> | undefined;

	let voices: Voice[] = [];
	let warningUntil = 0;
	const lastAt = new Map<string, number>();
	const beds = new Map<synth.BedId, synth.Bed>();
	/** the recorded land (ambient/bank.ts), one loop of each kind; and what is unpacked of it */
	const layers = new Map<Recorded, { gain: GainNode; source?: AudioBufferSourceNode }>(), unpacked = new Map<string, AudioBuffer>();
	let rumble = 0, rain = 0, wet = 0, night: number | null = null;
	let ambienceOwner: object | null = null, ambienceAt = 0;
	/** the herald: his lines in the language of the app, or nobody; what he has said and is saying */
	let bank: VoiceBank | null = null;
	const spoken: Partial<Record<Line, number>> = {}, tapes = new Map<string, Promise<AudioBuffer | null>>();
	let speaking: { line: Line; until: number; source: AudioBufferSourceNode } | undefined;
	const lastTake: Partial<Record<keyof typeof CALLS, number>> = {};
	function call(k: synth.Kit, t: number, role: keyof typeof CALLS, ambient = false) {
		const options = CALLS[role], last = lastTake[role];
		const index = last === undefined ? Math.floor(random() * options.length) : (last + 1 + Math.floor(random() * (options.length - 1))) % options.length;
		const raw = options[index], buffer = unpacked.get(raw);
		if (!buffer) {
			void tape(raw);
			return ambient ? synth.effort(k, t) : synth.shout(k, t, role);
		}
		lastTake[role] = index;
		const source = k.ctx.createBufferSource(), gain = k.ctx.createGain();
		source.buffer = buffer;
		gain.gain.value = ambient ? .53 : role === "alarm" ? .21 : .18;
		source.connect(gain);
		gain.connect(k.out);
		source.start(t);
		k.sources.push(source);
		k.end = Math.max(k.end, t + buffer.duration);
	}
	const called: Partial<Record<keyof typeof HOARSE, number>> = {};
	/** how often each kind was heard, for tests and the console */
	const heard: Partial<Record<SiegeFx["t"], number>> = {};
	/** when the next spark, drop, drip, cricket of each side and owl are due */
	const due: Record<string, number> = {};

	const random = () => (env?.random ?? Math.random)();
	const effects = () => owners.size > 0 && volume > 0;
	const songs = () => stays.size > 0 && musicVolume > 0;
	const wanted = () => (effects() || songs()) && !paused && !hidden;
	const running = () => !!graph && effects() && wanted() && graph.ctx.state === "running";
	const singing = () => !!graph && songs() && wanted() && graph.ctx.state === "running";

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
			let exit: AudioNode = ctx.destination;
			if (ctx.createDynamicsCompressor) {
				const press = ctx.createDynamicsCompressor();
				press.threshold.value = -12;
				press.ratio.value = 4;
				press.attack.value = 0.003;
				press.release.value = 0.2;
				press.connect(ctx.destination);
				exit = press;
			}
			master.connect(exit);
			const bus = (level: number) => {
				const node = ctx.createGain();
				node.gain.value = level;
				node.connect(master);
				return node;
			};
			const sfx = bus(SFX_BUS), ambience = bus(AMBIENCE_BUS), voice = bus(VOICE_BUS), music = ctx.createGain();
			music.gain.value = 0;
			music.gain.setValueAtTime(0, ctx.currentTime);
			music.connect(exit);
			// it may start by itself later than asked, or be taken away by a call
			ctx.onstatechange = () => claim();
			return { ctx, master, sfx, ambience, music, voice, noise: synth.makeNoise(ctx) };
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
			ramp(master.gain, effects() ? volume : 0, ctx.currentTime, slept ? 0.25 : 0.03);
			ramp(graph.music.gain, songs() ? musicVolume * MUSIC_BUS : 0, ctx.currentTime, slept ? 0.4 : 0.08);
			slept = false;
			// one of the two may go on without the other
			clearTimeout(hush);
			hush = effects() && songs() ? undefined : setTimeout(() => {
				if (!effects()) silence();
				if (!songs()) band?.stop();
			}, 400);
			if (songs()) beat ??= setInterval(perform, BAND_MS);
			else rest();
			claim();
		} else if (graph) {
			const { ctx, master, music } = graph;
			// the player walks out of the Siege: its music sinks slowly, and the songs of the app rise right after it;
			// a page out of sight or a paused scene goes quiet at once
			const walksOut = !owners.size && !stays.size && !hidden;
			ramp(master.gain, 0, ctx.currentTime, 0.03);
			ramp(music.gain, 0, ctx.currentTime, walksOut ? 0.25 : 0.03);
			rest();
			claim();
			clearTimeout(hush);
			clearTimeout(sleep);
			if (hidden || paused) {
				// behind another app the page may get no more time at all: it is silenced here and now, without a fade
				slept = true;
				for (const { gain } of [master, music]) {
					gain.cancelScheduledValues(ctx.currentTime);
					gain.setValueAtTime(0, ctx.currentTime);
				}
				ctx.suspend()?.catch(() => undefined);
			}
			// let the fade finish before the clock stops
			sleep = setTimeout(() => {
				sleep = undefined;
				if (!effects()) silence();
				if (!songs()) band?.stop();
				ctx.suspend()?.catch(() => undefined);
			}, walksOut ? CLAIM_MS - 100 : 150);
		}
	}

	let hush: ReturnType<typeof setTimeout> | undefined;
	function rest() {
		clearInterval(beat);
		beat = undefined;
	}
	/** The band plays on by its own clock: a scene that is not drawn for a while does not stop it. */
	function perform() {
		if (!singing()) return;
		try {
			band ??= createBand(graph!.ctx, graph!.noise, graph!.music, random);
			band.tick();
		} catch (error) {
			console.warn("Siege music failed:", error);
			rest();
		}
	}
	/** Whether the Siege has the music for itself: said to whoever plays the songs of the app. A page out of sight keeps
	 * its claim, and a scene that makes way for another one (the cave) does not give it up for a moment. */
	function claim() {
		const now = songs() && !!graph && (claimed || graph.ctx.state === "running");
		if (now) {
			clearTimeout(unclaim);
			unclaim = undefined;
			if (claimed) return;
			claimed = true;
			claims.forEach((told) => told(true));
		} else if (claimed && !unclaim) {
			unclaim = setTimeout(() => {
				unclaim = undefined;
				claimed = false;
				claims.forEach((told) => told(false));
			}, stays.size ? 0 : CLAIM_MS);
		}
	}

	/** A line as sound: made once, out of the bundle. */
	function tape(raw: string) {
		let made = tapes.get(raw);
		if (!made) {
			const { ctx } = graph!;
			tapes.set(raw, made = Promise.resolve().then(() => {
				const bytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
				return ctx.decodeAudioData(bytes.buffer as ArrayBuffer);
			}).then((buffer) => { unpacked.set(raw, buffer); return buffer; }).catch(() => null));
		}
		return made;
	}
	/** A layer of the land: it swells and sinks slowly, so one place or hour passes into the next, and dies by itself if the scene stops reporting. */
	function layer(id: Recorded, level: number) {
		const g = graph!, t = g.ctx.currentTime;
		let made = layers.get(id);
		if (!made) {
			if (level <= 0) return;
			const gain = g.ctx.createGain(), own: { gain: GainNode; source?: AudioBufferSourceNode } = { gain };
			gain.gain.value = 0;
			gain.connect(g.ambience);
			layers.set(id, (made = own));
			void tape(RECORDED[id].raw).then((buffer) => {
				if (!buffer || layers.get(id) !== own) return;
				const source = (own.source = g.ctx.createBufferSource());
				source.buffer = buffer;
				source.loop = true;
				source.loopStart = EDGE;
				source.loopEnd = EDGE + RECORDED[id].long;
				source.connect(gain);
				source.start(0, EDGE);
			});
		}
		ramp(made.gain.gain, level, t, id === "birds" ? 1.4 : id === "crickets" && !level ? 0.32 : 0.9);
		made.gain.gain.setTargetAtTime(0, t + 1, 0.3);
	}
	/** One cry out of the bank; the first time it is only unpacked. */
	function cry(k: synth.Kit, t: number, id: Recorded, loud: number) {
		const buffer = unpacked.get(RECORDED[id].raw);
		if (!buffer) return void tape(RECORDED[id].raw);
		const source = k.ctx.createBufferSource(), gain = k.ctx.createGain();
		source.buffer = buffer;
		// Vary only wildlife calls, never the timing of a rider action.
		const rate = id === "flush" || !source.playbackRate ? 1 : 0.91 + random() * 0.16;
		if (rate !== 1) source.playbackRate.value = rate;
		gain.gain.value = loud;
		source.connect(gain);
		gain.connect(k.out);
		source.start(t);
		k.sources.push(source);
		k.end = Math.max(k.end, t + buffer.duration / rate);
	}
	/** He is cut short: a weightier line, the switch, or the end of the scene. */
	function mute(t: number) {
		speaking?.source.stop(t);
		speaking = undefined;
	}
	function say(line: Line) {
		const raw = bank?.[line];
		if (!raw || !running()) return;
		const now = graph!.ctx.currentTime;
		if (!maySay(line, now, spoken, speaking)) return;
		spoken[line] = now;
		void tape(raw).then((buffer) => {
			// a line that comes late is worse than none
			if (!buffer || !bank || !running() || graph!.ctx.currentTime - now > 1.2) return;
			const { ctx, voice, music, ambience } = graph!, t = ctx.currentTime + 0.02;
			if (speaking && t < speaking.until && RULES[speaking.line].weight >= RULES[line].weight) return;
			mute(t);
			const source = ctx.createBufferSource();
			source.buffer = buffer;
			source.connect(voice);
			source.start(t);
			const until = t + buffer.duration, own = { line, until, source };
			speaking = own;
			for (const v of voices) if (v.id === "shout" && v.end > t) ramp(v.out.gain, v.at.level * .28, t, .025);
			source.onended = () => { source.disconnect(); if (speaking === own) speaking = undefined; };
			heard.say = (heard.say ?? 0) + 1;
			for (const [bus, level] of [[music.gain, musicVolume * MUSIC_BUS], [ambience.gain, AMBIENCE_BUS]] as const) {
				ramp(bus, level * UNDER_VOICE, t, 0.08);
				bus.setTargetAtTime(level, until, 0.35);
			}
		});
	}

	/** Drops everything that would go on by itself; only for when the master is already at 0. */
	function silence() {
		if (!graph) return;
		const t = graph.ctx.currentTime;
		mute(t);
		for (const bed of beds.values()) bed.stop(t);
		beds.clear();
		for (const { source } of layers.values()) source?.stop(t);
		layers.clear();
		for (const voice of voices) for (const source of voice.sources) source.stop(t);
		voices = [];
		warningUntil = 0;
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
		return { ctx: graph!.ctx, out, foley: unpacked.get(FOLEY), noise: graph!.noise, random, sources: [], end: 0 };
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
	function play(id: SiegeFx["t"], spot: Place, recipe: (k: synth.Kit, t: number) => void): boolean {
		const g = graph!, rank = priority(id);
		const busy = g.ctx.currentTime < Math.max(warningUntil, speaking?.until ?? 0);
		const share = trim(id) * (!busy || rank === 2 ? 1 : rank === 1 ? 0.74 : 0.42);
		const at: Place = { ...spot, level: spot.level * share, ...(spot.toLevel === undefined ? {} : { toLevel: spot.toLevel * share }) };
		if (Math.max(at.level, at.toLevel ?? 0) < 0.002) return false;
		const now = g.ctx.currentTime, t = now + 0.005;
		const before = lastAt.get(id);
		if (before !== undefined && now - before < (GAPS[id] ?? 0)) return false;
		voices = voices.filter((v) => v.end > now);
		const same = voices.filter((v) => v.id === id);
		if (same.length >= (CAPS[id] ?? PER_ID)) cut(same[0], now);
		if (voices.length >= MAX_VOICES) {
			const oldest = voices.reduce((a, b) => priority(a.id) <= priority(b.id) ? a : b);
			if (priority(oldest.id) > rank) return false;
			cut(oldest, now);
		}
		if (rank === 2) warningUntil = now + (id === "wrath" ? 3.5 : 2.5);
		lastAt.set(id, now);
		heard[id] = (heard[id] ?? 0) + 1;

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

	/** A theme that is played once, over the others. */
	function crown(id: "victory" | "defeat" | "dawn") {
		perform();
		if (singing()) band?.crown(id);
	}

	function handle(e: SiegeFx) {
		if (!solo) hear(e);
	}
	function hear(e: SiegeFx) {
		if (e.t === "victory" || e.t === "defeat") return crown(e.t);
		// the level is a state, not a sound: remembered even while nothing may play
		if (e.t === "say") return say(e.line);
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
					synth.hoof(k, t, { surface: e.surface, gait: e.gait, gain: e.gain, wet: wet > 0.4 && e.surface !== "cave" });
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
			case "arrowHit": play(e.t, place(e.x), e.magic ? synth.runeHit : synth.thud); break;
			case "coinBounce": {
				const vel = clamp01(e.vel);
				if (vel) play(e.t, place(e.x), (k, t) => synth.coinBounce(k, t, vel));
				break;
			}
			case "paid": play(e.t, place(e.x), synth.paid); break;
			case "coinPick": play(e.t, place(e.x), synth.coinPick); break;
			case "purse": play(e.t, { level: 1, pan: 0.5 }, (k, t) => synth.purse(k, t, e.n)); break;
			case "coinSlot": play(e.t, place(e.x), (k, t) => synth.coinSlot(k, t, e.n)); break;
			case "wallBlow": play(e.t, place(e.x), e.tentacle ? synth.tentacleHit : (k, t) => synth.wallBlow(k, t, e.breach, e.wood)); break;
			case "clash": play(e.t, place(e.x), (k, t) => synth.clash(k, t, e.by)); break;
			case "snarl": play(e.t, place(e.x), synth.snarl); break;
			case "bolting": play(e.t, place(e.x), synth.bolting); break;
			case "toolFall": play(e.t, place(e.x), synth.toolFall); break;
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
			case "flush": play(e.t, place(e.x), (k, t) => {
				cry(k, t, "flush", .45);
				synth.rustle(k, t);
			}); break;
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
			// a bell and a ship are heard from afar
			case "bell": play(e.t, { level: Math.max(0.4, distanceGain(e.x - camera)), pan: panOf(e.x - camera) }, synth.shipBell); break;
			case "sailFalls": play(e.t, { level: Math.max(0.5, distanceGain(e.x - camera)), pan: panOf(e.x - camera) }, synth.sailFalls); break;
			case "castOff": play(e.t, { level: Math.max(0.5, distanceGain(e.x - camera)), pan: panOf(e.x - camera) }, synth.castOff); break;
			case "catapult": {
				const flight = Math.max(0.3, Math.min(1.2, e.flightMs / 1000));
				play(e.t, place(e.x), (k, t) => synth.catapult(k, t, flight));
				break;
			}
			case "fireBurst": play(e.t, place(e.x), synth.fireBurst); break;
			case "hoofFire": play(e.t, place(e.x), synth.hoofFire); break;
			case "snort": play(e.t, place(e.x), synth.snort); break;
			case "neigh": play(e.t, place(e.x), synth.neigh); break;
			case "growl": play(e.t, place(e.x), synth.growl); break;
			case "built":
				play(e.t, place(e.x), synth.built);
				// and whoever has built it is content
				if (g.ctx.currentTime - (called.builders ?? -99) >= HOARSE.builders && play("shout", place(e.x), (k, t) => call(k, t + 0.42, "builders"))) called.builders = g.ctx.currentTime;
				break;
			case "crownFall": play(e.t, place(e.x), synth.crownFall); break;
			case "crownUp": play(e.t, place(e.x), synth.crownUp); break;
			case "crownSpark": play(e.t, place(e.x), synth.crownSpark); break;
			case "seat": play(e.t, place(e.x), synth.seat); break;
			case "fuse": play(e.t, place(e.x), synth.fuse); break;
			case "wheels": play(e.t, place(e.x), synth.wheels); break;
			case "denied": play(e.t, { level: 1, pan: 0.3 }, synth.denied); break;
			case "riftHit": play(e.t, place(e.x), synth.riftHit); break;
			case "foeDown": play(e.t, place(e.x), (k, t) => synth.foeDown(k, t, e.big)); break;
			case "teleport": play(e.t, { level: 1, pan: 0 }, synth.teleport); break;
			case "bless": play(e.t, place(e.x), synth.bless); break;
			case "aegis": play(e.t, place(e.x), synth.aegis); break;
			case "breath": play(e.t, place(e.x), synth.breath); break;
			case "shout": {
				// a voice of each kind has its own rest, whoever else calls out
				const now = g.ctx.currentTime, before = called[e.who];
				if (before !== undefined && now - before < HOARSE[e.who]) break;
				const spot = e.who === "alarm" ? { level: Math.max(0.3, distanceGain(e.x - camera)), pan: panOf(e.x - camera) } : place(e.x);
				if (play(e.t, spot, (k, t) => call(k, t, e.who))) called[e.who] = now;
				break;
			}
			case "skill": play(e.t, place(e.x), (k, t) => synth.skill(k, t, e.kind)); break;
			// a stone that only glimmers says nothing
			case "rune": if (e.set || e.up === undefined) play(e.t, place(e.x), (k, t) => synth.rune(k, t, e.kind, !!e.set)); break;
			case "curse": play(e.t, place(e.x), (k, t) => synth.curse(k, t, !!e.loud)); break;
			case "arc": play(e.t, place(e.x), (k, t) => synth.rune(k, t, "bolt", true)); break;
			case "flare": play(e.t, place(e.x), synth.flare); break;
			// heard on the whole island, near or far
			case "thunder": play(e.t, { level: e.x === undefined ? 0.7 : Math.max(0.45, distanceGain(e.x - camera)), pan: e.x === undefined ? 0 : panOf(e.x - camera) }, (k, t) => synth.thunder(k, t, e.x !== undefined)); break;
			case "pounce": play(e.t, place(e.x), synth.pounce); break;
			// both are heard on the whole island
			case "duskBell": play(e.t, { level: 1, pan: 0 }, synth.duskBell); break;
			case "wrath": {
				play(e.t, { level: 1, pan: 0 }, synth.wrathRoar);
				const t = g.ctx.currentTime;
				ramp(g.ambience.gain, AMBIENCE_BUS * 0.3, t, 0.1);
				g.ambience.gain.setTargetAtTime(AMBIENCE_BUS, t + 3.5, 0.4);
				break;
			}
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
	function scatter(key: string, on: boolean, gap: () => number, fire: (k: synth.Kit, t: number) => void, pan: number | (() => number) = 0) {
		if (!on) {
			delete due[key];
			return;
		}
		const g = graph!, now = g.ctx.currentTime;
		// after a pause nothing is made up for
		if (due[key] === undefined || due[key] < now - 0.2) due[key] = now + gap();
		while (due[key] < now + AHEAD) {
			const t = Math.max(now, due[key]);
			const stereo = typeof pan === "number" ? pan : pan();
			const to = stereo ? panner(g.ambience, stereo, t) : null;
			const k = kit(to ?? g.ambience);
			fire(k, t);
			if (to && k.sources.length) k.sources[k.sources.length - 1].onended = () => to.disconnect();
			due[key] += Math.max(0.005, gap());
		}
	}

	/** Somebody has gone; with the last one everything fades and the context sleeps, ready for the next. */
	function leave() {
		if (!owners.size && !stays.size) {
			// whoever paused it is gone too: the next scene starts afresh
			paused = false;
			unlisten?.();
			unlisten = null;
		}
		apply();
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
				if (graph) for (const { gain } of layers.values()) ramp(gain.gain, 0, graph.ctx.currentTime, 0.05);
				if (graph) for (const [id, made] of beds) if (id !== "rumble") ramp(made.gain.gain, 0, graph.ctx.currentTime, 0.05);
			}
			if (owners.size) return;
			rumble = 0;
			leave();
		},
		/** A scene is open, whether it is drawn now or not: its music plays from here to `depart`. */
		stay(owner: object) {
			env ??= page();
			if (!env.Context) return;
			stays.add(owner);
			unlisten ??= listenToPage();
			apply();
		},
		depart(owner: object) {
			if (stays.delete(owner)) leave();
		},
		/** The page may sound without a touch: the phone's app allows it to its own pages, a browser never does. */
		trust() {
			gestured = true;
			apply();
		},
		/** The player's effects volume, 0..1; 0 is off. */
		setVolume(v: number) {
			const next = clamp01(v);
			if (next === volume) return;
			volume = next;
			apply();
		},
		/** The player's music volume, 0..1; 0 is off. */
		setMusicVolume(v: number) {
			const next = clamp01(v);
			if (next === musicVolume) return;
			musicVolume = next;
			apply();
		},
		/** The herald: in which language, or none at all. */
		setVoice(language: VoiceLanguage | null) {
			bank = language && voiceBank(language);
			if (!bank && graph) mute(graph.ctx.currentTime);
		},
		/** Told when the Siege takes the music over and when it gives it back. Returns the way to stop listening. */
		onClaim(told: (on: boolean) => void): () => void {
			claims.add(told);
			if (claimed) told(true);
			return () => void claims.delete(told);
		},
		/** For the stand where every sound can be tried: only what `owner` says is heard until it is given back with null. */
		only(owner: object | null) {
			solo = owner;
			// what the stand plays is right in front of the listener
			if (owner) camera = 0;
			band?.hush();
		},
		/** An event past the scene, for the stand. */
		hear,
		crown,
		/** The cell in the middle of the picture. */
		listen(cameraCell: number) {
			if (!solo && Number.isFinite(cameraCell)) camera = cameraCell;
		},
		/** The weather and the fire around, about ten times a second; only one scene at a time drives them. */
		ambience(s: Ambience, owner: object) {
			if (!owners.has(owner) || (solo && solo !== owner)) return;
			if (singing()) {
				const { id, heat } = themeFor({ stage: s.stage ?? (s.attack ? "attack" : "away"), blood: !!s.blood, night: s.night, season: s.season, cave: s.cave, chase: s.chase ?? 0, lost: !!s.lost });
				band?.play(s.tune === undefined ? id : s.tune, heat);
			}
			if (!running()) return;
			const now = graph!.ctx.currentTime;
			if (ambienceOwner && ambienceOwner !== owner && now - ambienceAt < 0.5) return;
			ambienceOwner = owner;
			ambienceAt = now;
			// a flock does not wait for its tape to be unpacked (once; after that the tape is kept)
			void tape(FOLEY);
			void tape(RECORDED.flush.raw);
			if (!tapes.has(CALLS.alarm[0])) for (const group of Object.values(CALLS)) for (const raw of group) void tape(raw);
			rain = s.cave ? 0 : clamp01(s.rain);
			wet = s.cave ? 0 : clamp01(s.wet ?? rain);
			const fire = clamp01(s.fire);
			const k = (Math.max(-1, Math.min(1, s.wind)) + 1) / 2;
			const gusts = (1 + 0.7 * rain) * (s.season === "winter" ? 0.7 : 1);
			try {
				hold("wind", s.cave ? 0 : (0.025 + 0.03 * k) * gusts, 300 + 350 * k);
				hold("rain", 0.02 * rain);
				layer("rainfall", (s.attack ? 0.51 : 0.73) * rain);
				// the flames breathe a little; rain keeps them down
				const glow = fire * (1 - 0.6 * rain);
				hold("fire", glow * (0.05 + 0.01 * Math.sin(now * 4.4)));
				layer("hearth", 0.9 * glow);
				hold("cave", s.cave ? 0.03 : 0);
				// the waves come and go, not quite evenly
				const sea = s.cave ? 0 : clamp01(s.sea ?? 0), swell = 0.5 + 0.32 * Math.sin(now * 0.78) + 0.18 * Math.sin(now * 0.47 + 1);
				hold("sea", 0.06 * sea * (0.35 + 0.65 * swell), 420 + 520 * swell);
				layer("shore", 0.85 * sea * sea);
				// a portal is heard before it is seen, and by night from further off
				const rift = s.cave ? 0 : clamp01(s.rift ?? 0), wood = clamp01(s.wood ?? 0);
				layer("portal", rift * (0.3 + 0.4 * clamp01(s.night)));
				const chase = clamp01(s.chase ?? 0);
				hold("blaze", chase && (0.16 + 0.5 * chase) * (0.9 + 0.1 * Math.sin(now * 9)), 480 + 900 * chase);
				scatter("spark", glow > 0.02, poisson(9 * glow), (k_, t) => synth.crackle(k_, t, random() < 1 / 12));
				scatter("drop", rain > 0.02, poisson(25 * Math.max(0.02, rain)), synth.raindrop);
				scatter("drip", s.cave, between(1.5, 4), synth.drip);
				const dark = !s.cave && !s.attack && !s.dawn && s.stage !== "die" && s.night > 0.7;
				// Decode before the first scheduled call, otherwise the first encounter is silent.
				if (dark) void tape(RECORDED.owl.raw);
				if (dark && Math.max(rift, clamp01(s.curse ?? 0)) > 0.15) void tape(RECORDED.beast.raw);
				const chirp = dark && s.season !== "winter" && rain < 0.05;
				// Two slow, unrelated pulses let the bed fall quiet between isolated chirps.
				const chorus = clamp01(0.8 + 0.33 * Math.sin(now * 0.47) + 0.44 * Math.sin(now * 0.21));
				scatter("insects", chirp, between(1.6, 5.7), synth.cricket, 0.38);
				layer("crickets", chirp ? 0.45 * chorus * (1 - 0.6 * sea) * (1 - 0.5 * rift) : 0);
				scatter("owl", dark, between(28, 60), (k_, t) => cry(k_, t, "owl", 0.28 + 0.28 * wood), between(-0.65, -0.17));
				// something howls far off in the wood, only by night and near a portal or a cursed place
				scatter("beast", dark && Math.max(rift, clamp01(s.curse ?? 0)) > 0.15, between(22, 55), (k_, t) => cry(k_, t, "beast", 0.36), between(0.25, 0.68));
				const morning = !s.cave && !s.attack && !s.lost && (s.dawn || s.night < 0.3) && rain < 0.05;
				if (morning && sea > 0.35) void tape(RECORDED.gull.raw);
				const camp = !!s.camp && morning && !s.dawn && rift < .2 && !chase;
				scatter("gear", camp, between(5, 14), synth.gear, between(-.52, .52));
				scatter("effort", camp && fire > .2 && !speaking, between(9, 17), (k, t) => call(k, t, "builders", true), between(-.36, .36));
				scatter("afterRain", !rain && wet > .1 && wood > .35, between(.6, 2.2), synth.raindrop, between(-.65, .65));
				scatter("canopy", morning && rift < .3 && wood > 0.45 && s.season !== "winter", between(6, 19), synth.bird, -0.32);
				layer("birds", morning && s.season !== "winter" ? (s.season === "autumn" ? 0.24 : 0.36) * (1 + 0.6 * wood) * (1 - 0.7 * sea) * clamp01(1 - 1.65 * rift) * (1 - s.night) : 0);
				scatter("gull", morning && sea > 0.35, between(14, 34), (k_, t) => cry(k_, t, "gull", 0.38), between(-0.64, -0.19));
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
			return { voices: voices.filter((v) => v.end > now).length, owners: owners.size, beds: beds.size, layers: [...layers.keys()], state: graph?.ctx.state ?? "none", heard, theme: (singing() ? band?.playing : null) ?? (null as ThemeId | null) };
		},
	};
}
