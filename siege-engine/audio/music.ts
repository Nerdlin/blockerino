// The band of the Siege: it plays the themes of scores.ts on oscillators and noise. Notes are laid out a little ahead of
// the clock of the sound card, so a busy frame never makes the music stumble, and a theme gives way to the next one by
// fading. Who may play and how loud the music is as a whole is the director's business (director.ts).

import { hiss, tone, type Kit, type Noise } from "./synth";
import { hertz, scoreOf, type Note, type Score, type ThemeId, type VoiceId } from "./scores";

type Voice = {
	/** all notes of a part run through this */ tone?: [type: BiquadFilterType, freq: number, q?: number];
	/** share sent to the echo */ echo: number;
	play(k: Kit, t: number, freq: number, dur: number, vel: number): void;
};
/** A held note of two strings a little out of tune with each other. */
const pair = (k: Kit, t: number, freq: number, type: OscillatorType, peak: number, attack: number, hold: number, release: number) => {
	for (const cents of [-5, 5]) tone(k, { t, freq, cents, type, peak, attack, hold: Math.max(0, hold), release });
};
/** the instruments, each at about the same loudness for a gain of 1 */
export const VOICES: Record<VoiceId, Voice> = {
	pad: { tone: ["lowpass", 900], echo: 0.25, play: (k, t, f, d, v) => pair(k, t, f, "triangle", 0.05 * v, Math.min(0.7, d * 0.4), d - Math.min(0.7, d * 0.4), 0.8) },
	gloom: { tone: ["lowpass", 420, 1], echo: 0.3, play: (k, t, f, d, v) => pair(k, t, f, "sawtooth", 0.055 * v, Math.min(0.5, d * 0.3), d - Math.min(0.5, d * 0.3), 0.7) },
	lute: {
		tone: ["lowpass", 2600], echo: 0.3,
		play(k, t, f, _d, v) {
			tone(k, { t, freq: f, type: "triangle", peak: 0.13 * v, attack: 0.003, dur: 0.75 });
			tone(k, { t, freq: f * 2, peak: 0.04 * v, attack: 0.002, dur: 0.3 });
			hiss(k, { t, peak: 0.02 * v, attack: 0.001, dur: 0.012, filters: [["bandpass", 1800, 1]] });
		},
	},
	harp: {
		echo: 0.5,
		play(k, t, f, _d, v) {
			tone(k, { t, freq: f, peak: 0.11 * v, attack: 0.004, dur: 1.5 });
			tone(k, { t, freq: f * 2, peak: 0.025 * v, attack: 0.003, dur: 0.5 });
		},
	},
	// a music box: the higher partials of a small steel tongue, gone in a moment
	bell: {
		echo: 0.55,
		play(k, t, f, _d, v) {
			tone(k, { t, freq: f, peak: 0.075 * v, attack: 0.002, dur: 1.3 });
			tone(k, { t, freq: f * 3, peak: 0.014 * v, attack: 0.002, dur: 0.3 });
			tone(k, { t, freq: f * 5.4, peak: 0.006 * v, attack: 0.001, dur: 0.1 });
		},
	},
	flute: {
		tone: ["lowpass", 3200], echo: 0.4,
		play(k, t, f, d, v) {
			const attack = Math.min(0.07, d * 0.25), hold = Math.max(0, d * 0.92 - attack);
			tone(k, { t, freq: f, peak: 0.1 * v, attack, hold, release: 0.14, sway: { hz: 5.1, cents: 9, after: 0.25 } });
			tone(k, { t, freq: f * 2, peak: 0.016 * v, attack, hold, release: 0.1 });
			hiss(k, { t, peak: 0.012 * v, attack: 0.03, hold: hold * 0.6, release: 0.1, filters: [["bandpass", f * 2, 2]] });
		},
	},
	bass: {
		tone: ["lowpass", 700], echo: 0,
		play(k, t, f, d, v) {
			const long = Math.min(d, 1.6);
			tone(k, { t, freq: f, type: "triangle", peak: 0.17 * v, attack: 0.012, dur: Math.max(0.35, long * 1.3) });
			tone(k, { t, freq: f * 2, peak: 0.04 * v, attack: 0.01, dur: Math.max(0.2, long * 0.6) });
		},
	},
	strings: { tone: ["lowpass", 1500], echo: 0.15, play: (k, t, f, d, v) => tone(k, { t, freq: f, type: "sawtooth", peak: 0.09 * v, attack: 0.012, dur: Math.min(0.26, d * 0.8) }) },
	brass: { tone: ["lowpass", 1100, 0.9], echo: 0.3, play: (k, t, f, d, v) => pair(k, t, f, "sawtooth", 0.06 * v, 0.05, d * 0.85 - 0.05, 0.16) },
	// a great bell far away: its partials are not those of a string
	toll: {
		echo: 0.3,
		play(k, t, f, _d, v) {
			for (const [times, share, dur] of [[0.5, 0.5, 3.2], [1, 1, 2.6], [1.19, 0.5, 2], [1.5, 0.3, 1.5], [2, 0.5, 1.4], [2.74, 0.25, 0.7]]) tone(k, { t, freq: f * times, peak: 0.075 * v * share, attack: 0.004, dur });
		},
	},
	drum: {
		echo: 0.12,
		play(k, t, _f, _d, v) {
			tone(k, { t, freq: 105, to: 46, glide: 0.12, peak: 0.34 * v, attack: 0.003, dur: 0.34 });
			tone(k, { t, freq: 190, to: 90, glide: 0.06, type: "triangle", peak: 0.09 * v, dur: 0.09 });
			hiss(k, { t, peak: 0.1 * v, dur: 0.05, filters: [["lowpass", 900]] });
		},
	},
	tom: {
		echo: 0.12,
		play(k, t, _f, _d, v) {
			tone(k, { t, freq: 165, to: 95, glide: 0.08, peak: 0.2 * v, attack: 0.002, dur: 0.16 });
			hiss(k, { t, peak: 0.06 * v, dur: 0.03, filters: [["bandpass", 700, 1]] });
		},
	},
	tick: { echo: 0.2, play: (k, t, _f, _d, v) => hiss(k, { t, peak: 0.16 * v, attack: 0.001, dur: 0.03, filters: [["bandpass", 1900, 2]] }) },
	shake: { echo: 0.1, play: (k, t, _f, _d, v) => hiss(k, { t, peak: 0.07 * v, attack: 0.012, dur: 0.06, filters: [["highpass", 5200]] }) },
};

/** how far ahead the notes are laid out; the director looks in ten times in this */
export const MUSIC_AHEAD = 0.9;
/** the last breath of a theme played once lies over the first of the next, seconds */
const OVERLAP = 1;
/** a pause longer than this (a stalled page) moves the music on instead of playing everything at once */
const LATE = 0.12;

type Deck = { id: ThemeId; score: Score; out: GainNode; send: GainNode; /** where each part plays into */ ways: AudioNode[]; /** all nodes, to be let go */ made: AudioNode[]; start: number; turn: number; next: number; fading?: number };

export function createBand(ctx: BaseAudioContext, noise: Noise, out: AudioNode, random: () => number) {
	let deck: Deck | null = null, wanted: ThemeId | null = null, heat = 0;
	let leaving: Deck[] = [];
	/** how many turns of a theme were heard: coming back to the day starts with another verse */
	const verses = new Map<ThemeId, number>();

	// one echo for the whole band, darker with every return
	const echo = ctx.createGain(), delay = ctx.createDelay(1), dull = ctx.createBiquadFilter(), back = ctx.createGain();
	delay.delayTime.value = 0.34;
	dull.type = "lowpass";
	dull.frequency.value = 1700;
	back.gain.value = 0.38;
	echo.connect(delay);
	delay.connect(dull);
	dull.connect(out);
	dull.connect(back);
	back.connect(delay);

	function seat(id: ThemeId, at: number): Deck {
		const score = scoreOf(id), { theme } = score;
		const bus = ctx.createGain(), made: AudioNode[] = [bus];
		const keep = <T extends AudioNode>(node: T) => {
			made.push(node);
			return node;
		};
		bus.gain.value = 0;
		bus.gain.setValueAtTime(0, at);
		bus.gain.linearRampToValueAtTime(theme.gain, at + theme.fade);
		bus.connect(out);
		const send = keep(ctx.createGain());
		send.gain.value = 0;
		send.gain.setValueAtTime(0, at);
		send.gain.linearRampToValueAtTime(theme.gain, at + theme.fade);
		send.connect(echo);
		// each part has its place: loudness, colour, side and its share of the echo
		const ways = theme.parts.map((part) => {
			const voice = VOICES[part.voice], way = keep(ctx.createGain());
			way.gain.value = part.gain;
			let tail: AudioNode = way;
			if (voice.tone) {
				const filter = keep(ctx.createBiquadFilter());
				filter.type = voice.tone[0];
				filter.frequency.value = voice.tone[1];
				filter.Q.value = voice.tone[2] ?? 0.6;
				tail.connect(filter);
				tail = filter;
			}
			if (voice.echo) {
				const share = keep(ctx.createGain());
				share.gain.value = voice.echo;
				tail.connect(share);
				share.connect(send);
			}
			if (part.pan && ctx.createStereoPanner) {
				const side = keep(ctx.createStereoPanner());
				side.pan.value = part.pan;
				tail.connect(side);
				tail = side;
			}
			tail.connect(bus);
			return way;
		});
		return { id, score, out: bus, send, ways, made, start: at + 0.03, turn: verses.get(id) ?? 0, next: 0 };
	}

	/** The theme goes: what it has laid out already dies away under the fade. */
	function dismiss(d: Deck, seconds: number) {
		const t = ctx.currentTime;
		for (const { gain } of [d.out, d.send]) {
			// it may still be coming in: from where it stands
			const level = gain.value;
			gain.cancelScheduledValues(t);
			gain.setValueAtTime(level, t);
			gain.setTargetAtTime(0, t, seconds / 4);
		}
		d.fading = t + seconds + MUSIC_AHEAD + 3.5;
		leaving.push(d);
	}
	function drop(d: Deck) {
		for (const node of d.made) node.disconnect();
	}
	function change(id: ThemeId | null, after = 0) {
		const quick = id === "escape" || id === "blood" || id === "victory" || id === "defeat";
		if (deck) dismiss(deck, quick ? 0.5 : 2.4);
		deck = id && seat(id, ctx.currentTime + 0.05 + after);
	}
	const once = () => !!deck?.score.theme.once;

	function lay(d: Deck, note: Note & { part: number }, t: number) {
		const { theme } = d.score, part = theme.parts[note.part];
		if (part.turns && part.turns[d.turn % part.turns.length] !== "1") return;
		if (heat < (part.from ?? 0) || (part.below !== undefined && heat >= part.below)) return;
		const k: Kit = { ctx, out: d.ways[note.part], noise, random, sources: [], end: 0 };
		// nobody plays like a machine: a hair late, a little softer or louder
		const at = t + random() * 0.008, vel = note.vel * (0.9 + 0.2 * random());
		const seconds = (note.beats * 60) / theme.bpm;
		if (note.pitch.length) for (const pitch of note.pitch) VOICES[part.voice].play(k, at, hertz(pitch), seconds, vel);
		else VOICES[part.voice].play(k, at, 0, seconds, vel);
	}

	return {
		/** What the scene calls for now; said as often as one likes. */
		play(id: ThemeId | null, danger: number) {
			heat = danger;
			if (wanted === id) return;
			const was = wanted;
			wanted = id;
			// an ending is heard out, unless something worse has begun
			if (once() && id !== "escape" && id !== "blood" && id !== "night" && !(id === null && deck?.id === "dawn")) return;
			// the night is over: the morning has its own few bars before the day
			if ((was === "night" || was === "blood") && (id === "day" || id === "winter")) change("dawn", 0.45);
			else change(id, deck && id !== "escape" && id !== "blood" ? 0.8 : 0);
		},
		/** A theme played once to its end, over whatever there was. */
		crown(id: "victory" | "defeat" | "dawn") {
			if (deck?.id === id) return;
			change(id, 0.15);
			// what comes after it is told by the scene
			wanted = null;
		},
		/** Whatever is played fades, an ending too. */
		hush() {
			change(null);
			wanted = null;
		},
		/** Lays out the notes of the next moment. */
		tick() {
			const now = ctx.currentTime;
			leaving = leaving.filter((d) => {
				if (now < d.fading!) return true;
				drop(d);
				return false;
			});
			while (deck) {
				const { score, next } = deck, beat = 60 / score.theme.bpm;
				if (next >= score.notes.length) {
					const end = deck.start + score.beats * beat;
					if (score.theme.once) {
						// the next one comes in under its last chord
						if (now < end - OVERLAP) return;
						deck.fading = now + OVERLAP + 4;
						leaving.push(deck);
						deck = wanted && seat(wanted, now + 0.05);
						continue;
					}
					if (end > now + MUSIC_AHEAD) return;
					deck.start = end;
					deck.next = 0;
					deck.turn++;
					verses.set(deck.id, deck.turn);
					continue;
				}
				const note = score.notes[next];
				let t = deck.start + note.at * beat;
				if (t > now + MUSIC_AHEAD) return;
				if (t < now - LATE) {
					// the page stood still: go on from here
					deck.start += now + 0.02 - t;
					t = now + 0.02;
				}
				deck.next++;
				lay(deck, note, Math.max(now, t));
			}
		},
		/** Silence, at once; only for when nothing of it is heard any more. */
		stop() {
			for (const d of [...leaving, ...(deck ? [deck] : [])]) drop(d);
			leaving = [];
			deck = null;
			wanted = null;
		},
		get playing() {
			return deck?.id ?? null;
		},
	};
}
export type Band = ReturnType<typeof createBand>;
