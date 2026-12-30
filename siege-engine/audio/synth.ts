// The director decodes one shared reel. Recipes also work before it loads or if decoding fails.
import { CUES } from "./foley";
// No clicks: each envelope starts at 0, ramps, and is back at 0 before its source stops.

import type { SkillKind } from "@/constants/HeroSkill";
import type { Rune } from "@/constants/Runes";
import type { HoofGait, Surface } from "../fx";

export type Noise = { white: AudioBuffer; brown: AudioBuffer };
export type Kit = {
	ctx: BaseAudioContext;
	foley?: AudioBuffer;
	/** where the recipe plays into */
	out: AudioNode;
	noise: Noise;
	random: () => number;
	/** every source the recipe started, so a voice can be cut short */
	sources: AudioScheduledSourceNode[];
	/** when the last of them stops */
	end: number;
};

/** Each hit owns its source, envelope and stop time, just like a synthesized voice. */
function sample(k: Kit, t: number, cue: keyof typeof CUES, level: number, rate = 1) {
	if (!k.foley) return false;
	const [offset, length] = CUES[cue], source = k.ctx.createBufferSource(), gain = k.ctx.createGain();
	source.buffer = k.foley;
	source.detune.value = 1200 * Math.log2(rate);
	gain.gain.value = level;
	source.connect(gain);
	gain.connect(k.out);
	source.start(t, offset + .03, length - .03);
	k.sources.push(source);
	k.end = Math.max(k.end, t + (length - .03) / rate);
	return true;
}

// ---- the coins ----
// Soft and warm, no metal in them: a celesta for what is paid, a leather purse for what is taken, a dry tick on the ground.
/** Nothing of a coin is heard above this, Hz. */
const VELVET = 3500;
/** E5 F#5 A5 B5 C#6 E6: coin after coin up a warm pentatonic scale. */
export const COIN_SCALE = [659.3, 740, 880, 987.8, 1108.7, 1318.5] as const;
/** One round note: the ground tone and a breath of its octave, a soft tap of felt where it begins. */
function celesta(k: Kit, t: number, freq: number, peak: number, dur: number) {
	tone(k, { t, peak, attack: 0.005, dur, freq });
	tone(k, { t, peak: peak * 0.16, attack: 0.005, dur: dur * 0.55, freq: freq * 2 });
	hiss(k, { t, peak: peak * 0.22, attack: 0.002, dur: 0.01, filters: [["lowpass", VELVET], ["highpass", 500]] });
}
/** The purse gives under a coin: leather and nothing else. */
const leatherTap = (k: Kit, t: number, peak: number) => hiss(k, { t, peak, attack: 0.003, dur: 0.02, filters: [["lowpass", 1800], ["highpass", 140]] });

/** The last coin is in: three soft notes run up into one chord. */
export function paid(k: Kit, t: number) {
	[COIN_SCALE[0], COIN_SCALE[2], COIN_SCALE[4]].forEach((freq, i) => celesta(k, t + 0.06 + i * 0.035, freq, 0.085 - i * 0.012, 0.29));
}

/** Two seconds of seeded noise, white and brown, made once for a context. The ends are blended, so a loop has no seam. */
export function makeNoise(ctx: BaseAudioContext): Noise {
	const rate = ctx.sampleRate, length = rate * 2, fade = Math.floor(rate * 0.05);
	let seed = 12345, b = 0;
	const white = new Float32Array(length + fade), brown = new Float32Array(length + fade);
	for (let i = 0; i < white.length; i++) {
		seed = (seed * 16807) % 2147483647;
		white[i] = (seed / 2147483647) * 2 - 1;
		b = (b + 0.02 * white[i]) / 1.02;
		brown[i] = b * 3.5;
	}
	const buffer = (data: Float32Array) => {
		for (let i = 0; i < fade; i++) data[i] = data[i] * (i / fade) + data[length + i] * (1 - i / fade);
		const out = ctx.createBuffer(1, length, rate);
		out.getChannelData(0).set(data.subarray(0, length));
		return out;
	};
	return { white: buffer(white), brown: buffer(brown) };
}

const MIN_ATTACK = 0.001;

/** A struck sound: up to `peak`, then dying away; `dur` is how long it is heard. Returns when it is back at 0. */
function struck(p: AudioParam, t: number, peak: number, attack: number, dur: number): number {
	const a = Math.max(MIN_ATTACK, attack), tau = dur / 4;
	p.setValueAtTime(0, t);
	p.linearRampToValueAtTime(peak, t + a);
	p.setTargetAtTime(0, t + a, tau);
	// the tail of the curve never reaches 0 by itself: take over where it stands after five tau
	p.setValueAtTime(peak * Math.exp(-5), t + a + 5 * tau);
	p.linearRampToValueAtTime(0, t + a + 6 * tau);
	return t + a + 6 * tau;
}

/** A held sound: up, level for `hold`, down. */
function held(p: AudioParam, t: number, peak: number, attack: number, hold: number, release: number): number {
	const a = Math.max(MIN_ATTACK, attack);
	p.setValueAtTime(0, t);
	p.linearRampToValueAtTime(peak, t + a);
	p.setValueAtTime(peak, t + a + hold);
	p.linearRampToValueAtTime(0, t + a + hold + release);
	return t + a + hold + release;
}

type Env = {
	t: number; peak: number; attack?: number; dur?: number;
	/** given, the sound is held level instead of dying away */
	hold?: number; release?: number;
};
function envelope(k: Kit, e: Env) {
	const gain = k.ctx.createGain();
	gain.gain.value = 0;
	const end = e.hold === undefined
		? struck(gain.gain, e.t, e.peak, e.attack ?? 0.002, e.dur ?? 0.05)
		: held(gain.gain, e.t, e.peak, e.attack ?? 0.02, e.hold, e.release ?? 0.05);
	return { gain, end };
}

function run(k: Kit, source: AudioScheduledSourceNode, t: number, end: number, offset?: number) {
	if (offset === undefined) source.start(t);
	else (source as AudioBufferSourceNode).start(t, offset);
	source.stop(end + 0.01);
	k.sources.push(source);
	k.end = Math.max(k.end, end + 0.01);
}

type Tone = Env & { type?: OscillatorType; freq: number; /** glides to this over `glide` seconds */ to?: number; glide?: number; cents?: number; /** a slow trembling of the pitch that begins `after` seconds */ sway?: { hz: number; cents: number; after?: number }; into?: AudioNode };
export function tone(k: Kit, o: Tone) {
	const osc = k.ctx.createOscillator();
	osc.type = o.type ?? "sine";
	osc.frequency.setValueAtTime(o.freq, o.t);
	if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, o.t + (o.glide ?? o.dur ?? 0.05));
	if (o.cents) osc.detune.value = o.cents;
	const { gain, end } = envelope(k, o);
	if (o.sway) {
		const slow = k.ctx.createOscillator(), depth = k.ctx.createGain(), full = Math.min(o.t + (o.sway.after ?? 0) + 0.2, end - 0.03);
		slow.frequency.setValueAtTime(o.sway.hz, o.t);
		depth.gain.value = 0;
		depth.gain.setValueAtTime(0, Math.max(o.t, full - 0.2));
		depth.gain.linearRampToValueAtTime(o.sway.cents, full);
		depth.gain.setValueAtTime(o.sway.cents, end - 0.02);
		depth.gain.linearRampToValueAtTime(0, end);
		slow.connect(depth);
		depth.connect(osc.detune);
		run(k, slow, o.t, end);
	}
	osc.connect(gain);
	gain.connect(o.into ?? k.out);
	run(k, osc, o.t, end);
}

type Filter = [type: BiquadFilterType, freq: number, q?: number];
type Hiss = Env & { filters: Filter[]; brown?: boolean; /** the first filter sweeps to this */ to?: number; glide?: number; into?: AudioNode };
export function hiss(k: Kit, o: Hiss) {
	const source = k.ctx.createBufferSource();
	source.buffer = o.brown ? k.noise.brown : k.noise.white;
	source.loop = true;
	let tail: AudioNode = source;
	o.filters.forEach(([type, freq, q], i) => {
		const filter = k.ctx.createBiquadFilter();
		filter.type = type;
		filter.frequency.setValueAtTime(freq, o.t);
		filter.Q.value = q ?? 0.7;
		if (!i && o.to) filter.frequency.exponentialRampToValueAtTime(o.to, o.t + (o.glide ?? o.dur ?? 0.05));
		tail.connect(filter);
		tail = filter;
	});
	const { gain, end } = envelope(k, o);
	tail.connect(gain);
	gain.connect(o.into ?? k.out);
	// a different stretch of the noise every time, so no two knocks are alike
	run(k, source, o.t, end, k.random() * 1.5);
}

const vary = (k: Kit, by: number) => 1 + (k.random() * 2 - 1) * by;

export function hoof(k: Kit, t: number, o: { surface: Surface; gait: HoofGait; gain: number; wet?: boolean }) {
	const hit = (at: number, level: number) => {
		const hard = o.surface === "stone" || o.surface === "cave";
		if (sample(k, at, hard || k.random() < .5 ? "clop" : "step", level * (o.surface === "snow" ? .35 : .65), vary(k, .08))) {
			if (o.surface === "wood") sample(k, at, "hammer", level * .35, .86);
			if (o.wet) sample(k, at, "drip", level * .16, 1.5);
			return;
		}
		const r = vary(k, 0.06), g = level * vary(k, 0.12);
		switch (o.surface) {
			case "grass":
				hiss(k, { t: at, peak: g, dur: 0.055, filters: [["lowpass", 750 * r]] });
				tone(k, { t: at, peak: g * 0.6, dur: 0.05, freq: 90 * r, to: 60 * r });
				break;
			case "snow":
				hiss(k, { t: at, peak: g * 0.6, attack: 0.008, dur: 0.08, filters: [["highpass", 1200 * r], ["lowpass", 4000 * r]] });
				break;
			case "wood":
				tone(k, { t: at, peak: g * 0.5, dur: 0.09, freq: 210 * r, to: 150 * r });
				hiss(k, { t: at, peak: g * 0.4, dur: 0.03, filters: [["bandpass", 900 * r, 3]] });
				break;
			default: // stone, and the cave's floor
				hiss(k, { t: at, peak: g * 0.8, dur: 0.025, filters: [["bandpass", 2400 * r, 4]] });
				tone(k, { t: at, peak: g * 0.35, dur: 0.06, freq: 1150 * vary(k, 0.05), type: "triangle" });
				tone(k, { t: at, peak: g * 0.5, dur: 0.035, freq: 140 * r, to: 90 * r });
		}
		if (o.wet) hiss(k, { t: at, peak: g * 0.35, dur: 0.035, filters: [["highpass", 3000]] });
	};
	hit(t, o.gain);
	if (o.gait === "trot") hit(t + 0.018, o.gain * 0.8);
}

export function twang(k: Kit, t: number) {
	if (sample(k, t, "bow", .12, vary(k, .065))) return;
	const r = vary(k, 0.08);
	tone(k, { t, peak: 0.1, dur: 0.07, freq: 220 * r, to: 150 * r, type: "triangle" });
	// the string goes on humming for a moment
	tone(k, { t: t + 0.004, peak: 0.035, dur: 0.2, freq: 330 * r, to: 316 * r, glide: 0.1 });
	hiss(k, { t, peak: 0.06, dur: 0.025, filters: [["bandpass", 1800 * r, 1]] });
}

export function whistle(k: Kit, t: number, flight: number) {
	const attack = Math.min(0.08, flight / 3);
	hiss(k, { t, peak: 0.07, attack, hold: Math.max(0, flight * 0.6 - attack), release: flight * 0.4, to: 2100, glide: flight, filters: [["bandpass", 3200, 14]] });
}

export function thud(k: Kit, t: number) {
	if (sample(k, t, "arrow", .19, vary(k, .1))) return;
	const r = vary(k, 0.1);
	hiss(k, { t, peak: 0.14, dur: 0.045, filters: [["lowpass", 1500 * r]] });
	tone(k, { t, peak: 0.12, dur: 0.06, freq: 180 * r, to: 110 * r });
	// the shaft shivers
	for (let i = 1; i < 4; i++) tone(k, { t: t + i * 0.028, peak: 0.035 / i, attack: 0.003, dur: 0.03, freq: 310 * r, type: "triangle" });
}

/** A dry tick on the ground, gone at once; the softer it lands, the less there is of it. */
export function coinBounce(k: Kit, t: number, vel: number) {
	const r = vary(k, 0.05);
	tone(k, { t, peak: 0.07 * vel, attack: 0.002, dur: 0.028, freq: 1180 * r, to: 760 * r });
	hiss(k, { t, peak: 0.1 * vel, attack: 0.001, dur: 0.018, filters: [["lowpass", VELVET], ["highpass", 600]] });
}

/** A coin lands in its slot of the price: each one a little higher than the one before. */
export function coinSlot(k: Kit, t: number, n: number) {
	celesta(k, t, COIN_SCALE[Math.max(0, n) % COIN_SCALE.length], 0.095, 0.12);
}

/** A coin among the others in the purse: the leather gives, and one of them hums. */
export function purse(k: Kit, t: number, n: number) {
	leatherTap(k, t, 0.09);
	celesta(k, t + 0.012, COIN_SCALE[2 + n % 3], 0.036, 0.075);
}

/** Picked up: a soft thump of the purse and one round note. */
export function coinPick(k: Kit, t: number) {
	leatherTap(k, t, 0.13);
	celesta(k, t + 0.012, COIN_SCALE[3] * vary(k, 0.012), 0.062, 0.075);
}

/** Wet slap on the pier, followed by the flex of the planks and falling spray. */
export function tentacleHit(k: Kit, t: number) {
	if (sample(k, t, "wet", .31, .88)) return;
	const r = vary(k, 0.08);
	hiss(k, { t, peak: 0.22, dur: 0.09, filters: [["bandpass", 860 * r, 0.8]] });
	tone(k, { t, peak: 0.18, dur: 0.21, freq: 145 * r, to: 52 });
	tone(k, { t: t + 0.018, peak: 0.07, dur: 0.14, freq: 225 * r, type: "triangle" });
	hiss(k, { t: t + 0.04, peak: 0.08, attack: 0.07, dur: 0.43, filters: [["highpass", 1650], ["lowpass", 4700]] });
}

export function runeHit(k: Kit, t: number) {
	thud(k, t);
	tone(k, { t, peak: 0.035, attack: 0.012, dur: 0.23, freq: 820, to: 1740 });
	hiss(k, { t, peak: 0.06, dur: 0.18, filters: [["bandpass", 3100, 3]] });
}

export function wallBlow(k: Kit, t: number, breach: boolean, wood = false) {
	if (sample(k, t, breach ? "breakWall" : wood ? "timber" : "stone", breach ? .32 : .19, vary(k, .08))) return;
	// boards crack where stone only thuds
	if (wood) tone(k, { t, peak: 0.085, dur: 0.12, freq: 270 * vary(k, 0.09), to: 160, type: "triangle" });
	if (wood) for (let i = 0; i < (breach ? 5 : 1); i++) hiss(k, { t: t + i * 0.055 + k.random() * 0.02, peak: 0.13 * (1 - i / 8), attack: 0.001, dur: 0.03, filters: [["bandpass", 1100 + k.random() * 900, 2]] });
	hiss(k, { t, peak: breach ? 0.26 : 0.2, dur: breach ? 0.35 : 0.12, filters: [["lowpass", 500]] });
	tone(k, { t, peak: breach ? 0.2 : 0.12, dur: breach ? 0.25 : 0.1, freq: 90, to: 50 });
	if (!breach) return;
	// stones coming down after the wall gives way
	for (let i = 0; i < 6; i++) hiss(k, { t: t + 0.09 + i * 0.07 + k.random() * 0.04, peak: 0.1 * (1 - i / 8), dur: 0.05, filters: [["lowpass", 600 + k.random() * 900]] });
}

/** A blow that finds a body: steel rings short and dull, a spear goes in with a knock, teeth only snap. */
export function clash(k: Kit, t: number, by: "blade" | "spear" | "bite") {
	if (sample(k, t, by === "bite" ? "grunt" : by === "blade" ? "gear" : "arrow", .16, vary(k, .1))) return;
	const r = vary(k, 0.08);
	if (by === "blade") for (const [freq, share] of [[1870, 1], [2930, 0.6], [4410, 0.3]]) tone(k, { t, peak: 0.037 * share, attack: 0.002, dur: 0.11 * share + 0.03, freq: freq * r, to: freq * r * 0.98 });
	if (by === "bite") hiss(k, { t, peak: 0.1, attack: 0.001, dur: 0.02, filters: [["bandpass", 1900 * r, 2]] });
	hiss(k, { t, peak: by === "blade" ? 0.1 : 0.14, dur: 0.05, filters: [["lowpass", by === "spear" ? 1500 : 1000]] });
	tone(k, { t: t + 0.006, peak: 0.1, dur: 0.07, freq: 165 * r, to: 90 * r });
}

/** One of them rears back: a dry rasp in the throat, rising. */
export function snarl(k: Kit, t: number) {
	if (sample(k, t, "grunt", .145, vary(k, .14))) return;
	const throat = k.ctx.createBiquadFilter(), r = vary(k, 0.12);
	throat.type = "bandpass";
	throat.frequency.setValueAtTime(700, t);
	throat.frequency.linearRampToValueAtTime(1500, t + 0.24);
	throat.Q.value = 1.8;
	throat.connect(k.out);
	tone(k, { t, peak: 0.1, attack: 0.03, hold: 0.14, release: 0.12, freq: 150 * r, to: 235 * r, glide: 0.26, type: "sawtooth", sway: { hz: 29, cents: 210 }, into: throat });
	hiss(k, { t: t + 0.03, peak: 0.045, attack: 0.04, hold: 0.1, release: 0.14, filters: [["bandpass", 1700, 1.2]] });
}

/** A light beast at full stretch: two small hooves in the turf. */
export function bolting(k: Kit, t: number) {
	if (sample(k, t, "leather", .14, 1.24)) return;
	for (const at of [0, 0.065]) {
		hiss(k, { t: t + at, peak: 0.07, dur: 0.035, filters: [["lowpass", 620 * vary(k, 0.1)]] });
		tone(k, { t: t + at, peak: 0.05, dur: 0.045, freq: 125 * vary(k, 0.1), to: 78 });
	}
}

/** A tool falls on the road: the handle knocks twice, the iron answers. */
export function toolFall(k: Kit, t: number) {
	if (sample(k, t, "gear", .17, .82)) return;
	for (const [at, peak] of [[0, 0.12], [0.085, 0.06]]) tone(k, { t: t + at, peak, dur: 0.05, freq: 410 * vary(k, 0.08), to: 260, type: "triangle" });
	tone(k, { t, peak: 0.028, attack: 0.001, dur: 0.14, freq: 2210 * vary(k, 0.05) });
}

export function thump(k: Kit, t: number, px: number) {
	tone(k, { t, peak: Math.min(0.12, 0.025 * px), attack: 0.004, dur: 0.14, freq: 70, to: 40 });
}

export function hammer(k: Kit, t: number, kind: "build" | "chop") {
	if (sample(k, t, kind === "chop" ? "axe" : "hammer", .17, vary(k, .09))) return;
	const r = vary(k, 0.07);
	if (kind === "chop") {
		hiss(k, { t, peak: 0.18, dur: 0.06, filters: [["lowpass", 900 * r]] });
		tone(k, { t, peak: 0.15, dur: 0.08, freq: 130 * r, to: 80 * r });
		return;
	}
	hiss(k, { t, peak: 0.16, dur: 0.02, filters: [["bandpass", 1700 * r, 2]] });
	tone(k, { t, peak: 0.14, dur: 0.07, freq: 320 * r, to: 200 * r, type: "triangle" });
	tone(k, { t, peak: 0.04, dur: 0.12, freq: 2450 * r });
}

/** A tool is taken up: three light notes, one over the other. */
export function sparkle(k: Kit, t: number) {
	for (const [i, freq] of [1568, 1976, 2637].entries()) tone(k, { t: t + i * 0.05, peak: 0.05, attack: 0.002, dur: 0.16, freq });
}

/** Timber is set down: a dull knock and the dust. */
export function raise(k: Kit, t: number) {
	if (sample(k, t, "snap", .14, vary(k, .1))) return;
	tone(k, { t, peak: 0.16, dur: 0.16, freq: 140, to: 70, type: "triangle" });
	hiss(k, { t, peak: 0.12, attack: 0.01, dur: 0.3, filters: [["lowpass", 900]] });
}

/** The trunk groans and cracks, the crown rushes down and the ground takes it. */
export function treeFall(k: Kit, t: number) {
	if (sample(k, t, "snap", .18, .7)) {
		sample(k, t + .54, "breakWall", .17, .88);
		return;
	}
	creak(k, t, 0.12, 0.45, 520, 300);
	for (const at of [0, 0.09, 0.2]) hiss(k, { t: t + at, peak: 0.12, attack: 0.001, dur: 0.03, filters: [["bandpass", 1500, 2]] });
	hiss(k, { t: t + 0.12, peak: 0.1, attack: 0.3, dur: 0.5, filters: [["bandpass", 2600]] });
	tone(k, { t: t + 0.62, peak: 0.22, dur: 0.3, freq: 95, to: 42 });
	hiss(k, { t: t + 0.62, peak: 0.16, dur: 0.35, filters: [["lowpass", 700]] });
	// the twigs settle
	for (let i = 0; i < 4; i++) hiss(k, { t: t + 0.8 + i * 0.09 + k.random() * 0.05, peak: 0.035 * (1 - i / 6), dur: 0.04, filters: [["bandpass", 2200 + k.random() * 1500, 1]] });
}

/** Wood under strain: a slow saw heard through a narrow band, its own teeth make the wood stick and slip. */
function creak(k: Kit, t: number, peak: number, dur: number, from: number, to: number) {
	const wood = k.ctx.createBiquadFilter();
	wood.type = "bandpass";
	wood.frequency.setValueAtTime(from, t);
	wood.frequency.linearRampToValueAtTime(to, t + dur);
	wood.Q.value = 6;
	wood.connect(k.out);
	tone(k, { t, peak, attack: dur * 0.2, hold: dur * 0.5, release: dur * 0.3, freq: 38 * vary(k, 0.15), to: 66, glide: dur, type: "sawtooth", into: wood });
}

/** The lid creaks open, then the coins ring out, each lower than the last. */
export function chest(k: Kit, t: number) {
	if (sample(k, t, "chest", .18)) return;
	// a creak is a slow saw heard through a narrow band: its own teeth make the wood stick and slip
	const wood = k.ctx.createBiquadFilter();
	wood.type = "bandpass";
	wood.frequency.setValueAtTime(700, t);
	wood.frequency.linearRampToValueAtTime(1100, t + 0.22);
	wood.Q.value = 6;
	wood.connect(k.out);
	tone(k, { t, peak: 0.16, attack: 0.03, hold: 0.14, release: 0.06, freq: 42, to: 75, glide: 0.22, type: "sawtooth", into: wood });
	hiss(k, { t, peak: 0.07, dur: 0.04, filters: [["lowpass", 800]] });
	const pings = 5 + Math.floor(k.random() * 3);
	for (let i = 0; i < pings; i++) {
		const at = t + 0.24 + (i / (pings - 1)) * 0.7, freq = 3520 * Math.pow(0.9, i) * vary(k, 0.015), peak = 0.07 * (1 - i / (pings * 2));
		tone(k, { t: at, peak, attack: 0.001, dur: 0.09, freq });
		tone(k, { t: at, peak: peak * 0.45, attack: 0.001, dur: 0.06, freq: freq * 1.5 });
	}
}

/** A breath into a narrow bore. Only the attack bends, then the note settles. */
function call(k: Kit, t: number, base: number, length: number) {
	const pitch = base * vary(k, 0.012);
	hiss(k, { t, peak: 0.045, attack: 0.055, dur: 0.32, filters: [["bandpass", 720, 1.3]] });
	for (const [partial, level] of [[1, 0.097], [2, 0.065], [3, 0.049], [5, 0.022]]) {
		const freq = pitch * partial;
		tone(k, { t: t + partial * 0.012, freq: freq * 0.978, to: freq, glide: 0.12,
			peak: level, attack: 0.13, hold: length, release: 0.37 });
	}
}
export function horn(k: Kit, t: number) {
	if (sample(k, t, "horn", .2)) return;
	call(k, t, 147, 0.52);
}

export function bloodAlarm(k: Kit, t: number) {
	if (sample(k, t, "horn", .19, .89)) {
		sample(k, t + 1.08, "call", .16, .94);
		return;
	}
	call(k, t, 123, 0.42);
	call(k, t + 1.04, 123, 0.7);
	for (let i = 0; i < 4; i++)
		for (const [times, share] of [[1, 1], [2.76, 0.4], [5.4, 0.2]]) tone(k, { t: t + i * 0.55, peak: 0.075 * share, attack: 0.006, dur: 0.63, freq: 196 * times });
}

/** Dusk: a big cracked bell in the yard, three slow strokes. Lower and duller than the ship's, so nobody takes one for the other. */
export function duskBell(k: Kit, t: number) {
	if (sample(k, t, "bell", .16, 1.05)) return;
	for (let i = 0; i < 3; i++)
		for (const [times, share, dur] of [[0.5, 0.6, 2], [1, 1, 1.7], [1.19, 0.5, 1.2], [1.5, 0.35, 1], [2.01, 0.4, 0.7], [2.62, 0.2, 0.35]])
			tone(k, { t: t + i * 1.05, peak: 0.1 * share * (1 - i * 0.18), attack: 0.004, dur, freq: 262 * times });
}

/** What lived behind the broken portal: the ground groans, a throat opens and closes, and far answers come back. About four seconds. */
export function wrathRoar(k: Kit, t: number) {
	hiss(k, { t, peak: 0.34, attack: 0.5, hold: 1.2, release: 2, brown: true, filters: [["lowpass", 170]] });
	const throat = k.ctx.createBiquadFilter();
	throat.type = "bandpass";
	throat.Q.value = 2.2;
	throat.frequency.setValueAtTime(260, t + 0.4);
	throat.frequency.linearRampToValueAtTime(820, t + 1.1);
	throat.frequency.linearRampToValueAtTime(300, t + 2.5);
	throat.connect(k.out);
	for (const freq of [58, 61.5, 87.5]) tone(k, { t: t + 0.4, peak: 0.24, attack: 0.35, hold: 0.9, release: 0.9, freq, to: freq * 0.72, glide: 2.1, type: "sawtooth", into: throat });
	for (const [at, freq] of [[1.9, 233], [2.5, 196], [2.9, 175]]) tone(k, { t: t + at, peak: 0.03, attack: 0.15, hold: 0.35, release: 0.6, freq, to: freq * 0.8, glide: 1, type: "sawtooth" });
}

export function cricket(k: Kit, t: number) {
	for (let i = 0; i < 3; i++) tone(k, { t: t + i * 0.032, peak: 0.018, attack: 0.003, hold: 0.012, release: 0.003, freq: 4040 * vary(k, 0.025) });
}

export function owl(k: Kit, t: number) {
	const far = k.ctx.createBiquadFilter();
	far.type = "lowpass";
	far.frequency.value = 800;
	far.connect(k.out);
	tone(k, { t, peak: 0.035, attack: 0.06, hold: 0.13, release: 0.06, freq: 390, to: 360, glide: 0.25, into: far });
	tone(k, { t: t + 0.45, peak: 0.035, attack: 0.06, hold: 0.4, release: 0.14, freq: 390, to: 350, glide: 0.6, into: far });
}

export function drip(k: Kit, t: number) {
	if (sample(k, t, "drip", .07)) return;
	tone(k, { t, peak: 0.05, dur: 0.06, freq: 1400 * vary(k, 0.15), to: 900 });
}

/** One spark of the fire; a `pop` is the rare loud one. */
export function crackle(k: Kit, t: number, pop: boolean) {
	if (pop) return hiss(k, { t, peak: 0.16, dur: 0.03, filters: [["bandpass", 700, 1.5]] });
	const loud = k.random();
	hiss(k, { t, peak: 0.03 + 0.09 * loud * loud, attack: 0.001, dur: 0.002 + k.random() * 0.01, filters: [["bandpass", 1200 + k.random() * 3300, 1.5]] });
}

export function raindrop(k: Kit, t: number) {
	hiss(k, { t, peak: 0.02 + 0.03 * k.random(), attack: 0.001, dur: 0.006, filters: [["bandpass", 2000 + k.random() * 3000, 2]] });
}

/** A bubble bursting in something thick: a short note that climbs. */
function bubble(k: Kit, t: number, freq: number, peak: number) {
	tone(k, { t, peak, attack: 0.008, dur: 0.07, freq, to: freq * 2.2, glide: 0.07 });
}

/** An incubator's shell parts: something wet swells behind it. */
export function caveOpen(k: Kit, t: number) {
	hiss(k, { t, peak: 0.2, attack: 0.35, hold: 0.1, release: 0.35, brown: true, filters: [["lowpass", 180, 6]], to: 750, glide: 0.45 });
	tone(k, { t, peak: 0.09, attack: 0.25, hold: 0.2, release: 0.3, freq: 62, to: 110, glide: 0.6 });
	for (let i = 0; i < 5; i++) bubble(k, t + 0.2 + i * 0.09 + k.random() * 0.04, 150 + k.random() * 260, 0.05);
}

/** It gives way: the shell cracks, the body hits the ledge and what was inside spills. */
export function caveBreak(k: Kit, t: number) {
	if (sample(k, t, "debris", .18, .65)) return;
	for (let i = 0; i < 7; i++) hiss(k, { t: t + i * 0.045 + k.random() * 0.03, peak: 0.2 * (1 - i / 10), dur: 0.035, filters: [["bandpass", 500 + k.random() * 2200, 1.4]] });
	tone(k, { t: t + 0.3, peak: 0.22, attack: 0.004, dur: 0.45, freq: 85, to: 36 });
	hiss(k, { t: t + 0.32, peak: 0.16, attack: 0.02, dur: 0.6, brown: true, filters: [["lowpass", 900]], to: 140, glide: 0.6 });
	for (let i = 0; i < 4; i++) bubble(k, t + 0.45 + i * 0.11, 120 + k.random() * 180, 0.04 * (1 - i / 6));
}

/** The sea mouth, one slow turn of it: a gurgle under a few bubbles. The scene repeats it. */
export function ooze(k: Kit, t: number) {
	hiss(k, { t, peak: 0.09, attack: 0.25, hold: 0.15, release: 0.35, brown: true, filters: [["lowpass", 260 + k.random() * 120, 4]] });
	const bubbles = 2 + Math.floor(k.random() * 3);
	for (let i = 0; i < bubbles; i++) bubble(k, t + k.random() * 0.6, 90 + k.random() * 230, 0.03 + k.random() * 0.04);
}

/** Air swept aside: a band of noise that rushes past. */
function whoosh(k: Kit, t: number, peak: number, from: number, to: number, dur: number) {
	hiss(k, { t, peak, attack: dur * 0.4, hold: 0, release: dur * 0.6, to, glide: dur, filters: [["bandpass", from, 1.6]] });
}

/** A brute heaves a rock: a short grunt and the rock cutting the air. */
export function stoneThrow(k: Kit, t: number) {
	if (sample(k, t, "snap", .14, .8)) return;
	tone(k, { t, peak: 0.07, attack: 0.03, dur: 0.14, freq: 120 * vary(k, 0.1), to: 78, type: "sawtooth" });
	whoosh(k, t + 0.08, 0.07, 500, 1100, 0.35);
}

/** It bursts: a heavy knock, then pieces raining down. */
export function stoneHit(k: Kit, t: number) {
	if (sample(k, t, "debris", .22)) return;
	tone(k, { t, peak: 0.18, dur: 0.16, freq: 110, to: 48 });
	hiss(k, { t, peak: 0.18, dur: 0.1, filters: [["lowpass", 900]] });
	for (let i = 0; i < 6; i++) hiss(k, { t: t + 0.06 + i * 0.05 + k.random() * 0.04, peak: 0.09 * (1 - i / 8), dur: 0.025, filters: [["bandpass", 900 + k.random() * 1800, 2]] });
}

/** Something wet is spat out and slaps the ground. */
export function spit(k: Kit, t: number) {
	if (sample(k, t, "drip", .12, .8)) return;
	hiss(k, { t, peak: 0.13, attack: 0.02, hold: 0.04, release: 0.14, filters: [["bandpass", 450, 5]], to: 1500, glide: 0.18 });
	for (let i = 0; i < 4; i++) bubble(k, t + 0.03 + i * 0.055 + k.random() * 0.02, 130 + k.random() * 160, 0.06);
	for (let i = 0; i < 3; i++) hiss(k, { t: t + 0.4 + i * 0.07 + k.random() * 0.04, peak: 0.08, dur: 0.04, filters: [["lowpass", 700]] });
}

/** Claws close on somebody: a rush and a dull snap. */
export function grab(k: Kit, t: number) {
	whoosh(k, t, 0.08, 1400, 500, 0.2);
	tone(k, { t: t + 0.14, peak: 0.12, dur: 0.08, freq: 160, to: 70, type: "triangle" });
	tone(k, { t: t + 0.16, peak: 0.035, attack: 0.02, dur: 0.14, freq: 880, to: 520, type: "sawtooth" });
}

/** One beat of great wings: the air is pushed down and leaves rustle after it. */
export function wingBeat(k: Kit, t: number) {
	hiss(k, { t, peak: 0.3, attack: 0.1, hold: 0.03, release: 0.25, brown: true, filters: [["lowpass", 250, 2]], to: 700, glide: 0.2 });
	hiss(k, { t: t + 0.12, peak: 0.035, attack: 0.08, dur: 0.3, filters: [["highpass", 2500], ["lowpass", 6000]] });
}

/** The long war horn: it swells up to its note, holds, and sags as the breath runs out. */
export function warHorn(k: Kit, t: number) {
	if (sample(k, t, "call", .19)) return;
	const mouth = k.ctx.createBiquadFilter();
	mouth.type = "lowpass";
	mouth.frequency.setValueAtTime(300, t);
	mouth.frequency.linearRampToValueAtTime(1000, t + 0.6);
	mouth.frequency.linearRampToValueAtTime(400, t + 2.6);
	mouth.connect(k.out);
	for (const [freq, share] of [[98, 1], [98.7, 0.8], [147.3, 0.45]]) {
		tone(k, { t, peak: 0.08 * share, attack: 0.45, hold: 1.4, release: 0.8, freq: freq * 0.98, to: freq, glide: 0.22, type: "sawtooth", into: mouth });
	}
}

/** A fish leaps: it breaks the water, and falls back into it. */
export function splash(k: Kit, t: number) {
	if (sample(k, t, "splash", .18, vary(k, .07))) return;
	hiss(k, { t, peak: 0.09, attack: 0.01, dur: 0.18, filters: [["bandpass", 2400, 0.8]] });
	bubble(k, t + 0.04, 300, 0.04);
	hiss(k, { t: t + 0.95, peak: 0.12, attack: 0.008, dur: 0.25, filters: [["lowpass", 2600]], to: 600, glide: 0.25 });
	for (let i = 0; i < 3; i++) bubble(k, t + 1.02 + i * 0.07, 380 + k.random() * 300, 0.025);
}

export function spearBreak(k: Kit, t: number) {
	if (sample(k, t, "snap", .19)) return;
	hiss(k, { t, peak: 0.2, attack: 0.001, dur: 0.025, filters: [["bandpass", 2100, 1.5]] });
	tone(k, { t, peak: 0.1, dur: 0.07, freq: 420 * vary(k, 0.08), to: 180, type: "triangle" });
	for (const at of [0.04, 0.09]) hiss(k, { t: t + at, peak: 0.08, attack: 0.001, dur: 0.018, filters: [["bandpass", 1300 + k.random() * 900, 3]] });
}

/** The ballista: a thick string, the arms knocking their stops, and the bolt's low flight. */
export function bolt(k: Kit, t: number, flight: number) {
	tone(k, { t, peak: 0.16, dur: 0.28, freq: 110, to: 82, type: "triangle" });
	tone(k, { t, peak: 0.05, dur: 0.18, freq: 221, to: 165, type: "sawtooth" });
	hiss(k, { t: t + 0.02, peak: 0.16, dur: 0.05, filters: [["lowpass", 1100]] });
	whoosh(k, t + 0.04, 0.07, 1200, 600, Math.max(0.25, flight));
}

/** The mouth of the cave bursts: a crack, a boom that falls into the floor, and a long tail rolling off. */
export function caveBlast(k: Kit, t: number) {
	hiss(k, { t, peak: 0.24, attack: 0.001, dur: 0.12, filters: [["highpass", 600], ["lowpass", 5000]] });
	tone(k, { t, peak: 0.3, attack: 0.005, dur: 0.9, freq: 82, to: 28 });
	tone(k, { t: t + 0.01, peak: 0.13, dur: 0.35, freq: 150, to: 45, type: "triangle" });
	hiss(k, { t: t + 0.01, peak: 0.34, attack: 0.02, dur: 1.1, brown: true, filters: [["lowpass", 1600]], to: 120, glide: 1.1 });
	// the roll that comes back off the hills
	hiss(k, { t: t + 0.55, peak: 0.16, attack: 0.3, hold: 0.2, release: 1.4, brown: true, filters: [["lowpass", 220, 1.5]] });
	for (let i = 0; i < 8; i++) hiss(k, { t: t + 0.35 + i * 0.12 + k.random() * 0.08, peak: 0.08 * (1 - i / 10), dur: 0.03, filters: [["bandpass", 600 + k.random() * 1600, 2]] });
}

/** Rock slides over the mouth: a grinding rumble full of knocks that thin out. */
export function collapse(k: Kit, t: number) {
	if (sample(k, t, "breakWall", .31, .7)) return;
	hiss(k, { t, peak: 0.28, attack: 0.15, hold: 0.6, release: 1, brown: true, filters: [["lowpass", 320]] });
	for (let i = 0; i < 14; i++) {
		const at = t + 0.15 + i * 0.085 + k.random() * 0.06, level = 0.14 * (1 - i / 18);
		hiss(k, { t: at, peak: level, dur: 0.05, filters: [["lowpass", 500 + k.random() * 1200]] });
		if (i % 3 === 0) tone(k, { t: at, peak: level, dur: 0.1, freq: 100 * vary(k, 0.2), to: 55 });
	}
}

/** The golden shield: a warm chord that opens, and a shimmer over it. */
export function aegis(k: Kit, t: number) {
	for (const [i, freq] of [261.6, 392, 523.3, 784].entries()) tone(k, { t: t + i * 0.04, peak: 0.06, attack: 0.08, hold: 0.25, release: 0.9, freq: freq * 0.98, to: freq, glide: 0.2, type: i ? "sine" : "triangle" });
	for (const [i, freq] of [1568, 2093, 2637].entries()) tone(k, { t: t + 0.12 + i * 0.07, peak: 0.03, attack: 0.004, dur: 0.4, freq });
}

/** Fire blown out in one long breath. */
export function breath(k: Kit, t: number) {
	hiss(k, { t, peak: 0.34, attack: 0.09, hold: 0.45, release: 0.7, brown: true, filters: [["lowpass", 500, 1]], to: 1500, glide: 0.4 });
	hiss(k, { t: t + 0.05, peak: 0.07, attack: 0.1, hold: 0.4, release: 0.8, filters: [["bandpass", 1800, 0.6]] });
	tone(k, { t, peak: 0.12, attack: 0.03, dur: 0.5, freq: 95, to: 48, type: "sawtooth" });
}

/**
 * A throat: a buzz through the three rooms of the mouth, which move from one vowel to the next. Far off and short it is a man
 * who calls out, in no language at all.
 */
function throat(k: Kit, t: number, { pitch, to = pitch, dur, peak, from, into }: { pitch: number; to?: number; dur: number; peak: number; from: readonly [number, number, number]; into: readonly [number, number, number] }) {
	const mouth = k.ctx.createGain();
	mouth.gain.value = 1;
	mouth.connect(k.out);
	for (const i of [0, 1, 2] as const) {
		const room = k.ctx.createBiquadFilter();
		room.type = "bandpass";
		room.Q.value = [6, 9, 11][i];
		room.frequency.setValueAtTime(from[i], t);
		room.frequency.linearRampToValueAtTime(into[i], t + dur * 0.7);
		room.connect(mouth);
		tone(k, { t, peak: peak * [1, 0.6, 0.24][i], attack: 0.022, hold: dur * 0.5, release: dur * 0.45, freq: pitch * 0.9, to, glide: dur * 0.3, type: "sawtooth", sway: { hz: 6.2, cents: 28, after: dur * 0.3 }, into: room });
	}
	// the breath before it and in it
	hiss(k, { t, peak: peak * 0.16, attack: 0.015, dur: dur * 0.5, filters: [["bandpass", 1700, 0.8]] });
}
const AH = [720, 1180, 2500] as const, EH = [530, 1750, 2500] as const, OH = [450, 830, 2400] as const, UH = [360, 700, 2250] as const;
/** Short, unvoiced lead-in to a worker lifting or setting down a load. */
export function effort(k: Kit, t: number) {
	const lift = k.random() < .45, pitch = 108 + k.random() * 62;
	hiss(k, { t, peak: .024, attack: .014, dur: .07, filters: [["bandpass", 940, .8]] });
	throat(k, t + .036, { pitch, to: pitch * (lift ? 1.23 : .82), dur: .13 + k.random() * .11, peak: .105, from: lift ? UH : OH, into: lift ? EH : AH });
}

/** A leather strap and its buckle, or wood laid down beside the hearth. */
export function gear(k: Kit, t: number) {
	if (sample(k, t, "gear", .09)) return;
	const metal = k.random() < .48;
	hiss(k, { t, attack: .025, dur: .14, peak: .025, filters: [["bandpass", metal ? 1500 : 640, 1.1]] });
	for (let n = 0; n < 2; n++) {
		const at = t + .085 + n * (.065 + .06 * k.random());
		tone(k, { t: at, freq: (metal ? 1580 : 246) * vary(k, .19), type: "sine", peak: (metal ? .009 : .032) / (1 + n), attack: .002, release: metal ? .09 : .043 });
		hiss(k, { t: at, peak: .031 / (1 + n), dur: .032, filters: [["bandpass", metal ? 2900 : 890, 1]] });
	}
}

export function rustle(k: Kit, t: number) {
	if (sample(k, t, "leather", .065, .9)) return;
	for (let i = 0; i < 3; i++) hiss(k, { t: t + i * (.08 + k.random() * .055), attack: .015, dur: .13, peak: .037 / (i + 1), filters: [["bandpass", 1700 + k.random() * 900, .74]] });
}

/** Warm, wordless villager acknowledgement ("mhm!", "oh!") on recruitment or meeting the merchant. */
export function greet(k: Kit, t: number) {
	const pitch = (118 + k.random() * 76) * vary(k, .04);
	const rise = k.random() < .58;
	hiss(k, { t, peak: .018, attack: .01, dur: .05, filters: [["bandpass", 1100, .9]] });
	throat(k, t + .018, {
		pitch,
		to: pitch * (rise ? 1.18 : .9),
		dur: .14 + k.random() * .07,
		peak: .16,
		from: rise ? UH : OH,
		into: rise ? EH : AH,
	});
	if (k.random() < .42) {
		const at = t + .18 + k.random() * .05;
		throat(k, at, {
			pitch: pitch * (rise ? 1.12 : .96),
			to: pitch * (rise ? 1.02 : 1.08),
			dur: .11 + k.random() * .05,
			peak: .11,
			from: OH,
			into: UH,
		});
	}
}

/** Soft, wordless two-voice camp murmur or chuckle around the village and evening hearth. */
export function chatter(k: Kit, t: number) {
	const first = 112 + k.random() * 54;
	const second = first * (k.random() < .5 ? 1.24 : .84);
	const lead = k.random() < .5 ? OH : UH;
	throat(k, t, { pitch: first, to: first * (1.06 + k.random() * .08), dur: .13 + k.random() * .06, peak: .085, from: lead, into: EH });
	const gap = .16 + k.random() * .11;
	throat(k, t + gap, { pitch: first * 1.04, to: first * .92, dur: .11 + k.random() * .05, peak: .065, from: EH, into: UH });
	// gentle answer from a nearby villager
	const reply = gap + .19 + k.random() * .14;
	throat(k, t + reply, { pitch: second, to: second * (k.random() < .5 ? 1.1 : .91), dur: .14 + k.random() * .07, peak: .075, from: UH, into: AH });
	if (k.random() < .35) {
		// quiet chuckle
		for (let i = 0; i < 2; i++) {
			throat(k, t + reply + .17 + i * .1, { pitch: second * (1.05 - i * .06), to: second * .95, dur: .07, peak: .055, from: AH, into: UH });
		}
	}
}

/** Subtle spatialized daytime craft foley: workshop anvil, farm scythe swish, or bowstring check. */
export function craft(k: Kit, t: number, kind: "anvil" | "scythe" | "bow") {
	if (kind === "anvil") {
		const hits = k.random() < .45 ? 2 : 1;
		for (let i = 0; i < hits; i++) {
			const at = t + i * (.28 + k.random() * .08);
			const f = (1280 + k.random() * 240) * vary(k, .05);
			tone(k, { t: at, freq: f, type: "sine", peak: .032 / (1 + i * .35), attack: .002, release: .22 });
			tone(k, { t: at, freq: f * 2.42, type: "sine", peak: .014 / (1 + i * .35), attack: .002, release: .12 });
			hiss(k, { t: at, peak: .022, dur: .025, filters: [["bandpass", 2600, 1.4]] });
		}
		return;
	}
	if (kind === "scythe") {
		// crisp grass/wheat swish + faint blade whisper
		hiss(k, { t, attack: .03, dur: .22 + k.random() * .08, peak: .048, filters: [["bandpass", 1850 + k.random() * 450, .85]] });
		hiss(k, { t: t + .04, attack: .015, dur: .14, peak: .02, filters: [["bandpass", 3600, 1.6]] });
		return;
	}
	// bow: taut wood creak / string check
	if (sample(k, t, "leather", .045, 1.05)) return;
	tone(k, { t, freq: 185 * vary(k, .1), to: 162, glide: .09, type: "triangle", peak: .03, attack: .004, release: .09 });
	hiss(k, { t: t + .02, attack: .01, dur: .08, peak: .024, filters: [["bandpass", 1200, 1.2]] });
}

/** Voices without words. */
export function shout(k: Kit, t: number, who: "alarm" | "archers" | "builders" | "rider" | "greet" | "chatter") {
	switch (who) {
		// "hey-ah!", twice, the second higher
		case "alarm": for (const [at, up] of [[0, 1], [0.36, 1.14]] as const) throat(k, t + at, { pitch: 176 * up * vary(k, 0.03), to: 214 * up, dur: 0.3, peak: 0.34, from: EH, into: AH }); break;
		// three or four men at once, not quite together
		case "archers": for (let i = 0; i < 3; i++) throat(k, t + k.random() * 0.07, { pitch: [122, 141, 158][i] * vary(k, 0.05), to: [112, 128, 142][i], dur: 0.2, peak: 0.13, from: UH, into: AH }); break;
		// "oh-hoh", content
		case "builders": for (const [at, pitch] of [[0, 128], [0.24, 150]] as const) throat(k, t + at, { pitch: pitch * vary(k, 0.04), to: pitch * 0.94, dur: 0.19, peak: 0.2, from: OH, into: OH }); break;
		case "rider": throat(k, t, { pitch: 150 * vary(k, .09), to: 196 * vary(k, .06), dur: .34 + .14 * k.random(), peak: .31, from: OH, into: AH }); break;
		case "greet": greet(k, t); break;
		case "chatter": chatter(k, t); break;
	}
}

/** The skill of the rider, each with a voice of its own. */
export function skill(k: Kit, t: number, kind: SkillKind) {
	if (kind === "cry" && sample(k, t, "horn", .19, 1.27)) return;
	switch (kind) {
		// a short call on the horn, a fifth up, and the hooves of nobody: everybody looks up
		case "cry": {
			const mouth = k.ctx.createBiquadFilter();
			mouth.type = "lowpass";
			mouth.frequency.setValueAtTime(420, t);
			mouth.frequency.linearRampToValueAtTime(1700, t + 0.3);
			mouth.connect(k.out);
			for (const [at, freq, hold] of [[0, 147, 0.12], [0.2, 220, 0.5]] as const) for (const off of [1, 1.006]) tone(k, { t: t + at, peak: 0.075, attack: 0.05, hold, release: 0.22, freq: freq * off, type: "sawtooth", into: mouth });
			tone(k, { t, peak: 0.16, dur: 0.25, freq: 90, to: 44 });
			break;
		}
		case "blaze": breath(k, t); break;
		// it creeps over the stones and rings like thin glass
		case "frost":
			hiss(k, { t, peak: 0.08, attack: 0.05, hold: 0.2, release: 0.6, filters: [["highpass", 3200], ["lowpass", 9000]] });
			for (const [i, freq] of [2093, 2637, 3136, 2349, 3520].entries()) tone(k, { t: t + 0.05 + i * 0.075, peak: 0.032, attack: 0.002, dur: 0.5, freq: freq * vary(k, 0.02) });
			tone(k, { t: t + 0.1, peak: 0.07, dur: 0.12, freq: 700, to: 240, type: "triangle" });
			break;
		case "venom": ooze(k, t); ooze(k, t + 0.35); hiss(k, { t, peak: 0.05, attack: 0.1, hold: 0.5, release: 0.6, filters: [["bandpass", 1500, 0.8]] }); break;
		case "shade":
			whoosh(k, t, 0.16, 1500, 260, 0.42);
			for (const freq of [73.4, 110, 116.5]) tone(k, { t: t + 0.04, peak: 0.05, attack: 0.04, hold: 0.12, release: 0.5, freq, to: freq * 0.8, type: "triangle" });
			break;
		case "dawn":
			for (const [i, freq] of [261.6, 329.6, 392, 523.3, 659.3].entries()) tone(k, { t: t + i * 0.05, peak: 0.055, attack: 0.05, hold: 0.3, release: 1, freq, type: i ? "sine" : "triangle" });
			tone(k, { t: t + 0.3, peak: 0.03, attack: 0.002, dur: 0.9, freq: 1568 });
	}
}

/** The wolf: a short snarl and the thud of his landing. */
export function pounce(k: Kit, t: number) {
	if (sample(k, t, "grunt", .16, 1.16)) return;
	tone(k, { t, peak: 0.1, attack: 0.015, dur: 0.2, freq: 150, to: 70, type: "sawtooth" });
	hiss(k, { t, peak: 0.09, attack: 0.02, dur: 0.18, filters: [["bandpass", 700, 2]] });
	tone(k, { t: t + 0.24, peak: 0.16, dur: 0.1, freq: 110, to: 55 });
}

/** The ship's bell: twice two strokes on bronze. */
export function shipBell(k: Kit, t: number) {
	if (sample(k, t, "bell", .18, 1.38)) return;
	for (const at of [0, 0.32, 1.15, 1.47])
		for (const [times, share, dur] of [[0.5, 0.35, 1.8], [1, 1, 1.5], [1.2, 0.45, 1], [1.51, 0.3, 0.8], [2.02, 0.5, 0.7], [2.76, 0.3, 0.35], [4.1, 0.15, 0.15]])
			tone(k, { t: t + at, peak: 0.075 * share, attack: 0.002, dur, freq: 932 * times });
}

/** The sail falls from the yard and fills with a clap. */
export function sailFalls(k: Kit, t: number) {
	if (sample(k, t, "snap", .14, .64)) return;
	for (const [at, peak] of [[0.04, 0.1], [0.2, 0.16], [0.38, 0.1], [0.65, 0.06]]) hiss(k, { t: t + at, peak, attack: 0.006, dur: 0.1, brown: true, filters: [["lowpass", 900]] });
}

/** She casts off: the ropes groan and the water runs along her side. */
export function castOff(k: Kit, t: number) {
	creak(k, t, 0.16, 0.7, 420, 640);
	creak(k, t + 1.5, 0.1, 0.8, 560, 380);
	hiss(k, { t: t + 0.9, peak: 0.12, attack: 0.7, hold: 0.5, release: 1.6, filters: [["bandpass", 700, 0.6]], to: 420, glide: 2.6 });
	for (let i = 0; i < 5; i++) bubble(k, t + 1.1 + i * 0.3 + k.random() * 0.15, 220 + k.random() * 260, 0.03);
}

/** The catapult: the arm lets go, strikes its beam, and the load goes up with a rush. */
export function catapult(k: Kit, t: number, flight: number) {
	hiss(k, { t, peak: 0.12, attack: 0.001, dur: 0.02, filters: [["bandpass", 2300, 2]] });
	creak(k, t, 0.1, 0.16, 900, 420);
	tone(k, { t: t + 0.13, peak: 0.26, attack: 0.003, dur: 0.24, freq: 88, to: 44 });
	hiss(k, { t: t + 0.13, peak: 0.18, dur: 0.07, filters: [["lowpass", 1000]] });
	tone(k, { t: t + 0.13, peak: 0.1, dur: 0.12, freq: 240, to: 170, type: "triangle" });
	whoosh(k, t + 0.14, 0.12, 420, 1300, Math.max(0.35, flight));
}

/** The barrel bursts: a deep puff of fire, a rush of flame, and what is left goes on crackling. */
export function fireBurst(k: Kit, t: number) {
	tone(k, { t, peak: 0.26, attack: 0.006, dur: 0.4, freq: 92, to: 36 });
	hiss(k, { t, peak: 0.3, attack: 0.012, dur: 0.5, brown: true, filters: [["lowpass", 1900]], to: 260, glide: 0.5 });
	hiss(k, { t: t + 0.05, peak: 0.09, attack: 0.12, hold: 0.2, release: 0.9, filters: [["bandpass", 1100, 0.6]], to: 500, glide: 1.1 });
	for (let i = 0; i < 9; i++) crackle(k, t + 0.3 + i * 0.13 + k.random() * 0.08, i % 4 === 1);
}

/** A hoof of the fire horse: flint and a lick of flame. */
export function hoofFire(k: Kit, t: number) {
	hiss(k, { t, peak: 0.05, attack: 0.001, dur: 0.014, filters: [["bandpass", 3600 * vary(k, 0.15), 2]] });
	hiss(k, { t, peak: 0.09, attack: 0.025, dur: 0.16, brown: true, filters: [["lowpass", 900]], to: 300, glide: 0.16 });
}

/** A horse blows through its nose: the lips flutter, the breath runs out. */
export function snort(k: Kit, t: number) {
	for (let i = 0; i < 8; i++) hiss(k, { t: t + i * (0.036 + i * 0.002), peak: 0.1 * (1 - i / 10), attack: 0.006, dur: 0.03, filters: [["lowpass", 1300 - i * 70], ["highpass", 180]] });
	hiss(k, { t: t + 0.02, peak: 0.05, attack: 0.05, hold: 0.1, release: 0.25, filters: [["bandpass", 900, 0.8]] });
}

/** A short whinny, more breath than voice: up, and shaking down again. */
export function neigh(k: Kit, t: number) {
	if (sample(k, t, "horse", .125, vary(k, .04))) return;
	const throat = k.ctx.createBiquadFilter();
	throat.type = "bandpass";
	throat.frequency.setValueAtTime(1100, t);
	throat.frequency.linearRampToValueAtTime(1700, t + 0.18);
	throat.frequency.linearRampToValueAtTime(900, t + 0.85);
	throat.Q.value = 1.6;
	throat.connect(k.out);
	tone(k, { t, peak: 0.09, attack: 0.04, hold: 0.08, release: 0.08, freq: 620, to: 1020, glide: 0.16, type: "sawtooth", into: throat });
	tone(k, { t: t + 0.15, peak: 0.1, attack: 0.03, hold: 0.32, release: 0.32, freq: 1020, to: 520, glide: 0.66, type: "sawtooth", sway: { hz: 13, cents: 130 }, into: throat });
	hiss(k, { t: t + 0.05, peak: 0.03, attack: 0.05, hold: 0.4, release: 0.3, filters: [["bandpass", 2200, 1]] });
	snort(k, t + 0.95);
}

/** A wolf or a crocodile takes a new rider: a growl from deep in the chest. */
export function growl(k: Kit, t: number) {
	if (sample(k, t, "beast", .15)) return;
	const chest = k.ctx.createBiquadFilter();
	chest.type = "lowpass";
	chest.frequency.setValueAtTime(260, t);
	chest.frequency.linearRampToValueAtTime(620, t + 0.25);
	chest.frequency.linearRampToValueAtTime(240, t + 0.8);
	chest.connect(k.out);
	for (const freq of [74, 78.5]) tone(k, { t, peak: 0.1, attack: 0.09, hold: 0.32, release: 0.4, freq, to: freq * 0.82, glide: 0.8, type: "sawtooth", sway: { hz: 21, cents: 160 }, into: chest });
	hiss(k, { t: t + 0.04, peak: 0.035, attack: 0.1, hold: 0.25, release: 0.35, filters: [["bandpass", 520, 1.4]] });
}

/** The work is done: the last peg goes in, and three warm notes of the day's own chord. */
export function built(k: Kit, t: number) {
	if (sample(k, t, "built", .17)) return;
	hiss(k, { t, peak: 0.12, dur: 0.025, filters: [["bandpass", 1300, 1.6]] });
	tone(k, { t, peak: 0.14, dur: 0.1, freq: 250, to: 165, type: "triangle" });
	for (const [i, freq] of [392, 493.9, 587.3, 784].entries()) {
		tone(k, { t: t + 0.09 + i * 0.075, peak: 0.055, attack: 0.006, dur: 0.42, freq, type: "triangle" });
		tone(k, { t: t + 0.09 + i * 0.075, peak: 0.014, attack: 0.003, dur: 0.16, freq: freq * 3 });
	}
}

/** Gold on stone: it falls, rings, hops twice and rolls to rest, over a low note of dread. */
export function crownFall(k: Kit, t: number) {
	for (const [at, level] of [[0.02, 1], [0.34, 0.55], [0.54, 0.32], [0.66, 0.2]])
		for (const [freq, share, dur] of [[1174, 1, 0.4], [1789, 0.6, 0.3], [2690, 0.4, 0.18], [3970, 0.18, 0.1]])
			tone(k, { t: t + at, peak: 0.075 * share * level, attack: 0.001, dur: dur * (0.5 + level / 2), freq: freq * (1 + at * 0.03) });
	for (const [at, freq] of [[0, 196], [0.22, 155.6]]) tone(k, { t: t + at, peak: 0.09, attack: 0.02, dur: 0.5, freq, type: "triangle" });
}

/** A spark comes off the crown in the air: hardly more than a glint. */
export function crownSpark(k: Kit, t: number) {
	tone(k, { t, peak: 0.012, attack: 0.002, dur: 0.22, freq: 2349 + k.random() * 900 });
}

/** It is his again: up the chord and a glint on top. */
export function crownUp(k: Kit, t: number) {
	for (const [i, freq] of [523.3, 659.3, 784, 1046.5].entries()) tone(k, { t: t + i * 0.07, peak: 0.06, attack: 0.005, dur: 0.5, freq, type: "triangle" });
	for (const [i, freq] of [2093, 3136].entries()) tone(k, { t: t + 0.3 + i * 0.06, peak: 0.022, attack: 0.002, dur: 0.35, freq });
}

/** Leather takes a weight, a buckle clinks. */
export function seat(k: Kit, t: number) {
	if (sample(k, t, "leather", .14)) return;
	creak(k, t, 0.09, 0.2, 640, 820);
	hiss(k, { t: t + 0.12, peak: 0.1, attack: 0.008, dur: 0.09, filters: [["lowpass", 700]] });
	tone(k, { t: t + 0.13, peak: 0.1, dur: 0.09, freq: 150, to: 95 });
	for (const [at, freq] of [[0.2, 2794], [0.27, 3520]]) tone(k, { t: t + at, peak: 0.016, attack: 0.001, dur: 0.09, freq });
}

/** The purse shaken twice, and hardly anything in it. */
export function denied(k: Kit, t: number) {
	if (sample(k, t, "pouch", .1, .82)) return;
	for (const at of [0, 0.13]) {
		hiss(k, { t: t + at, peak: 0.07, attack: 0.006, dur: 0.05, filters: [["lowpass", 900]] });
		tone(k, { t: t + at, peak: 0.07, attack: 0.004, dur: 0.07, freq: 185, to: 140, type: "triangle" });
	}
	tone(k, { t: t + 0.05, peak: 0.02, attack: 0.001, dur: 0.05, freq: 1661 });
}

/** A third of a second of the burning cord. */
export function fuse(k: Kit, t: number) {
	hiss(k, { t, peak: 0.05, attack: 0.04, hold: 0.2, release: 0.12, filters: [["bandpass", 4600, 0.9]] });
	for (let i = 0; i < 4; i++) crackle(k, t + 0.02 + i * 0.075 + k.random() * 0.04, false);
}

/** Something heavy on wooden wheels: the axle complains, the rims knock on the stones. */
export function wheels(k: Kit, t: number) {
	if (sample(k, t, "snap", .09, .58)) return;
	hiss(k, { t, peak: 0.13, attack: 0.12, hold: 0.3, release: 0.3, brown: true, filters: [["lowpass", 240]] });
	creak(k, t + 0.05 + k.random() * 0.1, 0.05, 0.3, 380 + k.random() * 90, 300);
	for (const at of [0.08, 0.4]) tone(k, { t: t + at + k.random() * 0.05, peak: 0.055, dur: 0.05, freq: 135 * vary(k, 0.12), to: 90, type: "triangle" });
}

/** A blow on the stone that is no stone: it cracks, and something behind it hums. */
export function riftHit(k: Kit, t: number) {
	tone(k, { t, peak: 0.16, dur: 0.22, freq: 150, to: 62, type: "triangle" });
	hiss(k, { t, peak: 0.13, dur: 0.05, filters: [["bandpass", 1500, 1.2]] });
	for (const [freq, share] of [[622, 1], [932, 0.6], [1319, 0.45], [1976, 0.25]]) tone(k, { t: t + 0.01, peak: 0.042 * share, attack: 0.003, dur: 0.55, freq, to: freq * 0.94, glide: 0.5 });
	for (let i = 0; i < 3; i++) hiss(k, { t: t + 0.09 + i * 0.07 + k.random() * 0.03, peak: 0.05, dur: 0.03, filters: [["bandpass", 1700 + k.random() * 1200, 2]] });
}

/** One of them is gone: a small whimper that falls; a brute goes down like a wall. */
export function foeDown(k: Kit, t: number, big: boolean) {
	if (sample(k, t, big ? "beast" : "leather", .14, big ? .8 : 1.15)) return;
	if (big) {
		tone(k, { t, peak: 0.055, attack: 0.03, dur: 0.6, freq: 150, to: 48, type: "triangle" });
		tone(k, { t: t + 0.42, peak: 0.09, dur: 0.3, freq: 84, to: 38 });
		hiss(k, { t: t + 0.42, peak: 0.07, attack: 0.01, dur: 0.4, brown: true, filters: [["lowpass", 700]] });
		return;
	}
	const r = vary(k, 0.12);
	tone(k, { t, peak: 0.05, attack: 0.012, dur: 0.17, freq: 640 * r, to: 230 * r, type: "triangle", sway: { hz: 27, cents: 90 } });
	hiss(k, { t: t + 0.05, peak: 0.05, attack: 0.01, dur: 0.12, filters: [["lowpass", 850]] });
}

/** An element at work: a lick of fire, ice that cracks, a spark, a glint of gold. `set`: it has just been put into the stone. */
export function rune(k: Kit, t: number, kind: Rune, set: boolean) {
	const loud = set ? 1 : 0.45;
	if (set) { tone(k, { t, peak: 0.14, dur: 0.12, freq: 170, to: 90, type: "triangle" }); hiss(k, { t, peak: 0.1, dur: 0.05, filters: [["bandpass", 1900, 1.2]] }); }
	if (kind === "fire") hiss(k, { t: t + 0.02, peak: 0.12 * loud, attack: 0.03, dur: 0.35, filters: [["bandpass", 900 * vary(k, 0.15), 0.8]] });
	else if (kind === "ice") for (const [i, freq] of [2489, 3136, 4186].entries()) tone(k, { t: t + 0.02 + i * 0.045, peak: 0.03 * loud, attack: 0.002, dur: 0.28, freq: freq * vary(k, 0.03) });
	else if (kind === "bolt") for (let i = 0; i < 4; i++) hiss(k, { t: t + i * 0.035 + k.random() * 0.02, peak: 0.1 * loud, attack: 0.001, dur: 0.03, filters: [["highpass", 2600 + k.random() * 1800]] });
	else for (const [i, freq] of [1568, 2093, 2637].entries()) tone(k, { t: t + 0.02 + i * 0.05, peak: 0.032 * loud, attack: 0.002, dur: 0.3, freq });
}
/** A cursed place breathes: two low notes that do not agree, and something wet that moves. `loud`: one of its nests bursts. */
export function curse(k: Kit, t: number, loud: boolean) {
	for (const [i, freq] of [73.4, 77.8, 110].entries()) tone(k, { t: t + i * 0.12, peak: loud ? 0.09 : 0.05, attack: 0.5, hold: 0.5, release: 1.2, freq, to: freq * 0.97, glide: 1.6, type: "triangle" });
	hiss(k, { t: t + 0.3, peak: loud ? 0.2 : 0.05, attack: loud ? 0.01 : 0.2, dur: loud ? 0.4 : 0.7, brown: true, filters: [["bandpass", 330, 1.4]] });
	if (loud) { tone(k, { t, peak: 0.12, dur: 0.35, freq: 420, to: 90, type: "triangle", sway: { hz: 19, cents: 140 } }); hiss(k, { t, peak: 0.16, dur: 0.09, filters: [["bandpass", 1300, 1]] }); }
}
/** Thunder: near it cracks first, far off it only rolls. */
export function thunder(k: Kit, t: number, near: boolean) {
	if (near) { hiss(k, { t, peak: 0.3, attack: 0.002, dur: 0.12, filters: [["highpass", 1100]] }); tone(k, { t, peak: 0.2, dur: 0.3, freq: 120, to: 40 }); }
	const from = t + (near ? 0.05 : 0.5);
	for (let i = 0; i < 4; i++) hiss(k, { t: from + i * 0.24 + k.random() * 0.12, peak: (near ? 0.2 : 0.11) * (1 - i * 0.2), attack: 0.05, hold: 0.08, release: 0.6, brown: true, filters: [["lowpass", 210 - i * 26]] });
}
/** A wall gives all its light at once. */
export function flare(k: Kit, t: number) {
	whoosh(k, t, 0.12, 700, 3400, 0.3);
	for (const [i, freq] of [784, 1175, 1568, 2349].entries()) tone(k, { t: t + 0.04 + i * 0.03, peak: 0.05, attack: 0.004, dur: 0.7, freq, type: i ? "sine" : "triangle" });
}

/** Air folds in and opens somewhere else. */
export function teleport(k: Kit, t: number) {
	whoosh(k, t, 0.1, 420, 2600, 0.55);
	tone(k, { t, peak: 0.045, attack: 0.2, hold: 0.1, release: 0.25, freq: 294, to: 880, glide: 0.5 });
	for (const [i, freq] of [1174.7, 1568, 2349].entries()) tone(k, { t: t + 0.42 + i * 0.06, peak: 0.032, attack: 0.004, dur: 0.5, freq });
}

/** The old stone listens: a slow open chord with a small bell over it. */
export function bless(k: Kit, t: number) {
	for (const [i, freq] of [196, 293.7, 392, 493.9, 587.3].entries()) tone(k, { t: t + i * 0.09, peak: 0.05, attack: 0.03, hold: 0.2, release: 1.1, freq, type: i < 2 ? "triangle" : "sine" });
	for (const [i, freq] of [1174.7, 1568].entries()) tone(k, { t: t + 0.5 + i * 0.16, peak: 0.028, attack: 0.002, dur: 0.8, freq });
}

/** A small bird: one of three little phrases. */
export function bird(k: Kit, t: number) {
	const kind = Math.floor(k.random() * 3), base = 2900 + k.random() * 900;
	const peep = (at: number, from: number, to: number, dur: number, peak = 0.016) => tone(k, { t: t + at, peak, attack: 0.008, hold: dur * 0.4, release: dur * 0.5, freq: base * from, to: base * to, glide: dur });
	if (kind === 0) for (let i = 0; i < 4; i++) peep(i * 0.11, 1.15, 0.95, 0.07);
	else if (kind === 1) { peep(0, 1, 1.25, 0.13); peep(0.19, 1.3, 1.05, 0.16); }
	else for (let i = 0; i < 7; i++) peep(i * 0.055, i % 2 ? 1.12 : 1, i % 2 ? 1.05 : 1.1, 0.035, 0.012);
}

/** A gull over the water, far off. */
export function gull(k: Kit, t: number) {
	const far = k.ctx.createBiquadFilter();
	far.type = "bandpass";
	far.frequency.value = 1500;
	far.Q.value = 0.8;
	far.connect(k.out);
	for (let i = 0; i < 3; i++) tone(k, { t: t + i * 0.34, peak: 0.03 * (1 - i * 0.22), attack: 0.04, hold: 0.06, release: 0.16, freq: 1350 - i * 60, to: 880, glide: 0.26, type: "triangle", sway: { hz: 24, cents: 45 }, into: far });
}

/** Grass torn and chewed, hardly heard. */
export function graze(k: Kit, t: number) {
	if (sample(k, t, "leather", .055, 1.22)) return;
	hiss(k, { t: t + .14, attack: .03, dur: .16, peak: .045, filters: [["bandpass", 530 * vary(k, .18), 1.2]] });
	if (k.random() < .15) hiss(k, { t: t + .34, attack: .045, dur: .24, peak: .046, filters: [["lowpass", 820], ["highpass", 180]] });
	for (let i = 0; i < 3; i++) hiss(k, { t: t + i * 0.13 + k.random() * 0.03, peak: 0.035, attack: 0.008, dur: 0.05, filters: [["bandpass", 1500 + k.random() * 900, 1.2]] });
}

/** A sound that goes on: its gain starts at 0 and the director moves it. */
export type Bed = { gain: GainNode; filter?: BiquadFilterNode; stop(at: number): void };
export type BedId = "wind" | "rain" | "fire" | "cave" | "rumble" | "sea" | "blaze";

export function makeBed(ctx: BaseAudioContext, noise: Noise, out: AudioNode, id: BedId): Bed {
	const gain = ctx.createGain();
	gain.gain.value = 0;
	gain.connect(out);
	const sources: AudioScheduledSourceNode[] = [];
	let filter: BiquadFilterNode | undefined;
	const through = (from: AudioNode, ...filters: Filter[]) => {
		let tail = from;
		for (const [type, freq, q] of filters) {
			const node = ctx.createBiquadFilter();
			node.type = type;
			node.frequency.value = freq;
			node.Q.value = q ?? 0.7;
			filter ??= node;
			tail.connect(node);
			tail = node;
		}
		tail.connect(gain);
	};
	const loop = (buffer: AudioBuffer) => {
		const source = ctx.createBufferSource();
		source.buffer = buffer;
		source.loop = true;
		source.start();
		sources.push(source);
		return source;
	};
	const sine = (freq: number) => {
		const osc = ctx.createOscillator();
		osc.frequency.value = freq;
		osc.start();
		sources.push(osc);
		return osc;
	};
	if (id === "wind") through(loop(noise.brown), ["bandpass", 400, 0.7]);
	else if (id === "rain") through(loop(noise.white), ["highpass", 900], ["lowpass", 6000]);
	else if (id === "fire") through(loop(noise.brown), ["lowpass", 420]);
	else if (id === "cave") sine(55).connect(gain);
	// the waves at the shore: the director lets them swell and draw back
	else if (id === "sea") through(loop(noise.white), ["lowpass", 700, 0.4], ["highpass", 120]);
	else if (id === "blaze") {
		// a wall of fire: the deep roar and the hiss over it
		through(loop(noise.brown), ["lowpass", 700, 0.8]);
		const hot = ctx.createBiquadFilter(), share = ctx.createGain();
		hot.type = "bandpass";
		hot.frequency.value = 1500;
		hot.Q.value = 0.5;
		share.gain.value = 0.16;
		loop(noise.white).connect(hot);
		hot.connect(share);
		share.connect(gain);
	}
	else {
		through(loop(noise.brown), ["lowpass", 180]);
		sine(38).connect(gain);
	}
	return { gain, filter, stop: (at) => sources.forEach((source) => source.stop(at)) };
}
