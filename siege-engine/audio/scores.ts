// The music of the Siege as notes: nothing here makes a sound (music.ts plays it), so a wrong note is caught by a test.
//
// A part is written bar by bar, bars parted by "|": "D5:1.5 B4:.5 -:2" is a note of a beat and a half, one of half a beat
// and a rest; "G3+B3+D4:4" is a chord; "%" says the bar before it once more. Beats of the drums are drawn as steps:
// "X..x" is one bar in four, X strong, x softer.

export type ThemeId = "day" | "dawn" | "winter" | "night" | "blood" | "cave" | "escape" | "victory" | "defeat";
export type VoiceId = "pad" | "gloom" | "lute" | "harp" | "bell" | "flute" | "bass" | "strings" | "brass" | "toll" | "drum" | "tom" | "tick" | "shake";

export type Part = {
	voice: VoiceId;
	gain: number;
	/** the notes, or for a drum its steps */ notes?: string; steps?: string;
	/** heard once the danger is at least this, 0..1 */ from?: number;
	/** and only while it is below this */ below?: number;
	/** in which turns of the theme it plays, "101" is the first and the third of every three */ turns?: string;
	/** -1 left, 1 right */ pan?: number;
};
export type Theme = {
	/** beats in a minute, in a bar */ bpm: number; meter: number; bars: number;
	/** loudness of the whole, so that the themes stand level with each other */ gain: number;
	/** how long it takes to come in, seconds */ fade: number;
	/** played to its end one time, not over and over */ once?: boolean;
	parts: Part[];
};

/** A broken chord: `pattern` picks the tones of each chord in turn, "." is a rest, all steps of a bar equally long. */
export function broken(meter: number, pattern: string, ...chords: string[]): string {
	const steps = pattern.replace(/ /g, ""), each = meter / steps.length;
	return chords.map((chord) => {
		const tones = chord.split(" ");
		return [...steps].map((s) => `${s === "." ? "-" : tones[Number(s)]}:${each}`).join(" ");
	}).join(" | ");
}

const DAY_LUTE = "0212 3212";
export const THEMES: Record<ThemeId, Theme> = {
	// G major, unhurried: a lute, a warm chord under it and a flute that comes and goes
	day: {
		bpm: 80, meter: 4, bars: 16, gain: 1, fade: 1.6,
		parts: [
			{ voice: "pad", gain: 0.5, notes: "G3+B3+D4:4 | G3+B3+E4:4 | G3+C4+E4:4 | F#3+A3+D4:4 | G3+B3+D4:4 | F#3+B3+D4:4 | G3+C4+E4:4 | F#3+A3+D4:4 | G3+B3+E4:4 | G3+C4+E4:4 | G3+B3+D4:4 | F#3+A3+D4:4 | G3+B3+E4:4 | G3+C4+E4:4 | E3+A3+C4:2 F#3+A3+D4:2 | G3+B3+D4:4" },
			{ voice: "bass", gain: 0.55, notes: "G2:3 D3:1 | E2:4 | C3:3 G2:1 | D3:4 | G2:3 D3:1 | B2:4 | C3:3 G2:1 | D3:4 | E2:4 | C3:4 | G2:4 | D3:4 | E2:4 | C3:4 | A2:2 D3:2 | G2:4" },
			{ voice: "lute", gain: 0.62, pan: -0.25, notes: [
				broken(4, DAY_LUTE, "G3 D4 G4 B4", "E3 B3 E4 G4", "C4 E4 G4 C5", "D4 F#4 A4 D5", "G3 D4 G4 B4", "B3 D4 F#4 B4", "C4 E4 G4 C5", "D4 F#4 A4 D5", "E3 B3 E4 G4", "C4 E4 G4 C5", "G3 D4 G4 B4", "D4 F#4 A4 D5", "E3 B3 E4 G4", "C4 E4 G4 C5"),
				"A3:.5 E4:.5 C4:.5 E4:.5 F#4:.5 D4:.5 A3:.5 D4:.5", broken(4, DAY_LUTE, "G3 D4 G4 B4"),
			].join(" | ") },
			{ voice: "flute", gain: 0.62, pan: 0.15, turns: "101", notes: "D5:1.5 B4:.5 A4:1 G4:1 | E4:1 G4:1 B4:2 | G4:1.5 A4:.5 B4:1 C5:1 | A4:3 -:1 | D5:1.5 E5:.5 D5:1 B4:1 | D5:1 B4:1 F#4:2 | E4:1 G4:1 C5:1.5 B4:.5 | A4:3 -:1 | E5:1.5 D5:.5 B4:2 | C5:1 E5:1 D5:1 C5:1 | B4:1.5 A4:.5 G4:2 | A4:3 -:1 | B4:1 E5:1 D5:1 B4:1 | C5:1 B4:1 G4:2 | A4:1 C5:1 B4:1 A4:1 | G4:3 -:1" },
			{ voice: "harp", gain: 0.5, pan: 0.35, turns: "010", notes: "-:2 B4:.5 D5:.5 G5:1 | -:4 | -:2 C5:.5 E5:.5 G5:1 | -:2 A5:1 F#5:1 | -:2 B4:.5 D5:.5 G5:1 | -:4 | -:2 G4:.5 C5:.5 E5:1 | -:2 D5:1 A4:1 | -:2 G4:.5 B4:.5 E5:1 | -:2 E5:1 C5:1 | -:2 B4:.5 D5:.5 B5:1 | -:2 A5:1 F#5:1 | -:2 B4:.5 E5:.5 G5:1 | -:2 G5:1 E5:1 | -:4 | B4:.5 D5:.5 G5:3" },
			{ voice: "shake", gain: 0.3, turns: "011", steps: "..x...x. | % | % | % | % | % | % | % | % | % | % | % | % | % | % | %" },
			{ voice: "tom", gain: 0.3, turns: "011", steps: "x....... | % | % | % | % | % | % | % | % | % | % | % | % | % | % | %" },
		],
	},
	// the same morning before anybody is up: it ends open, and the day answers it
	dawn: {
		bpm: 76, meter: 4, bars: 6, gain: 1, fade: 0.8, once: true,
		parts: [
			{ voice: "pad", gain: 0.55, notes: "G3+B3+D4:4 | G3+B3+E4:4 | G3+C4+E4:4 | G3+B3+D4:4 | G3+C4+E4:4 | F#3+A3+D4:4" },
			{ voice: "bass", gain: 0.5, notes: "-:4 | E2:4 | C3:4 | G2:4 | C3:4 | D3:4" },
			{ voice: "harp", gain: 0.6, pan: 0.3, notes: "G4:.5 B4:.5 D5:.5 G5:.5 B5:2 | E4:.5 G4:.5 B4:.5 E5:.5 G5:2 | C4:.5 E4:.5 G4:.5 C5:.5 E5:2 | G4:.5 B4:.5 D5:.5 G5:.5 B5:2 | C4:.5 E4:.5 G4:.5 C5:.5 E5:2 | D4:.5 F#4:.5 A4:.5 D5:.5 F#5:.5 A5:1.5" },
			{ voice: "flute", gain: 0.6, pan: -0.15, notes: "-:4 | G4:1 B4:1 E5:2 | D5:1 C5:1 G4:2 | B4:1 D5:1 G5:2 | E5:1 D5:1 C5:2 | D5:3 -:1" },
			{ voice: "bell", gain: 0.35, pan: 0.4, notes: "-:3 D6:1 | -:4 | -:3 G5:1 | -:4 | -:3 E6:1 | -:4" },
		],
	},
	// E minor in three: a music box over the snow
	winter: {
		bpm: 88, meter: 3, bars: 16, gain: 1, fade: 2,
		parts: [
			{ voice: "pad", gain: 0.5, notes: "G3+B3+E4:3 | F#3+A3+D4:3 | G3+C4+E4:3 | F#3+B3+D4:3 | G3+B3+E4:3 | G3+B3+D4:3 | A3+C4+E4:3 | F#3+B3+D4:3 | G3+C4+E4:3 | G3+B3+D4:3 | A3+C4+E4:3 | G3+B3+E4:3 | G3+C4+E4:3 | F#3+A3+D4:3 | G3+B3+E4:3 | %" },
			{ voice: "bass", gain: 0.5, notes: "E2:3 | D3:3 | C3:3 | B2:3 | E2:3 | G2:3 | A2:3 | B2:3 | C3:3 | G2:3 | A2:3 | E2:3 | C3:3 | D3:3 | E2:3 | %" },
			{ voice: "bell", gain: 0.62, pan: 0.2, turns: "110", notes: "B5:2 G5:1 | A5:2 F#5:1 | G5:1 E5:1 C5:1 | D5:2 B4:1 | E5:1 G5:1 B5:1 | D6:2 B5:1 | C6:1 B5:1 A5:1 | B5:3 | E5:1 G5:1 C6:1 | B5:2 G5:1 | A5:1 C6:1 B5:1 | G5:3 | E5:1 G5:1 E5:1 | F#5:1 A5:1 D5:1 | E5:3 | -:3" },
			{ voice: "flute", gain: 0.5, pan: -0.15, turns: "011", notes: "E5:3 | D5:3 | C5:2 E5:1 | D5:3 | G5:2 F#5:1 | D5:3 | E5:2 C5:1 | B4:3 | C5:2 G4:1 | B4:3 | C5:2 E5:1 | B4:3 | E5:2 G5:1 | F#5:3 | E5:3 | -:3" },
			{ voice: "lute", gain: 0.42, pan: -0.3, notes: broken(3, "0 . 1 2 1 .", "E3 B3 G4", "D3 A3 F#4", "C3 G3 E4", "B2 F#3 D4", "E3 B3 G4", "G2 D3 B3", "A2 E3 C4", "B2 F#3 D4", "C3 G3 E4", "G2 D3 B3", "A2 E3 C4", "E3 B3 G4", "C3 G3 E4", "D3 A3 F#4", "E3 B3 G4", "E3 B3 G4") },
			{ voice: "shake", gain: 0.34, turns: "011", steps: "x...x. | % | % | % | % | % | % | % | % | % | % | % | % | % | % | %" },
		],
	},
	// D minor: before the raid only the dark and a harp, then the march, then the fight at the wall
	night: {
		bpm: 96, meter: 4, bars: 16, gain: 0.95, fade: 1.2,
		parts: [
			{ voice: "gloom", gain: 0.6, notes: "D3+A3+F4:4 | % | F3+Bb3+D4:4 | % | D3+G3+Bb3:4 | % | E3+A3+C#4:4 | % | D3+A3+F4:4 | E3+G3+C4:4 | F3+Bb3+D4:4 | E3+A3+C#4:4 | D3+G3+Bb3:4 | F3+Bb3+D4:4 | E3+A3+C#4:4 | %" },
			{ voice: "bass", gain: 0.55, below: 0.3, notes: "D2:4 | % | Bb2:4 | % | G2:4 | % | A2:4 | % | D2:4 | C3:4 | Bb2:4 | A2:4 | G2:4 | Bb2:4 | A2:4 | %" },
			{ voice: "harp", gain: 0.45, pan: 0.3, below: 0.3, notes: "-:1 A4:.5 D5:.5 F5:2 | -:4 | -:1 F4:.5 Bb4:.5 D5:2 | -:4 | -:1 G4:.5 Bb4:.5 D5:2 | -:4 | -:1 E4:.5 A4:.5 C#5:2 | -:4 | -:1 A4:.5 D5:.5 F5:2 | -:1 G4:.5 C5:.5 E5:2 | -:1 F4:.5 Bb4:.5 D5:2 | -:1 E4:.5 A4:.5 C#5:2 | -:1 G4:.5 Bb4:.5 D5:2 | -:1 F4:.5 Bb4:.5 D5:2 | -:1 E4:.5 A4:.5 C#5:2 | -:4" },
			{ voice: "bass", gain: 0.6, from: 0.3, notes: broken(4, "0.00 0.0.", "D2", "D2", "Bb2", "Bb2", "G2", "G2", "A2", "A2", "D2", "C3", "Bb2", "A2", "G2", "Bb2", "A2", "A2") },
			{ voice: "strings", gain: 0.42, pan: -0.25, from: 0.3, notes: broken(4, "0010 2010", "D4 F4 A4", "D4 F4 A4", "D4 F4 Bb4", "D4 F4 Bb4", "D4 G4 Bb4", "D4 G4 Bb4", "C#4 E4 A4", "C#4 E4 A4", "D4 F4 A4", "C4 E4 G4", "D4 F4 Bb4", "C#4 E4 A4", "D4 G4 Bb4", "D4 F4 Bb4", "C#4 E4 A4", "C#4 E4 A4") },
			{ voice: "brass", gain: 0.5, pan: 0.15, from: 0.9, notes: "D4:3 E4:1 | F4:4 | F4:3 E4:1 | D4:4 | G4:3 A4:1 | Bb4:2 G4:2 | A4:3 G4:1 | E4:4 | A4:3 G4:1 | G4:2 E4:2 | F4:3 D4:1 | C#4:4 | D4:2 G4:2 | F4:2 D4:2 | E4:3 D4:1 | C#4:3 -:1" },
			{ voice: "drum", gain: 0.75, from: 0.3, steps: "X.....x.X..x.... | % | % | % | % | % | % | X.....x.X.x.x.xx | X.....x.X..x.... | % | % | % | % | % | % | X.x.x.x.X.xxX.xx" },
			{ voice: "tom", gain: 0.5, pan: 0.3, from: 0.9, steps: "..x.x..x..x.x.x. | % | % | % | % | % | % | % | % | % | % | % | % | % | % | %" },
			{ voice: "tick", gain: 0.35, pan: -0.35, from: 0.3, steps: "..x...x...x...x. | % | % | % | % | % | % | % | % | % | % | % | % | % | % | %" },
		],
	},
	// C with a flat second and heavy drums: the night that counts
	blood: {
		bpm: 112, meter: 4, bars: 16, gain: 0.95, fade: 0.5,
		parts: [
			{ voice: "gloom", gain: 0.65, notes: "C3+G3+Eb4:4 | C3+G3+C4:4 | Db3+Ab3+F4:4 | C3+G3+Eb4:4 | C3+F3+Ab3:4 | Db3+F3+Ab3:4 | D3+G3+B3:4 | D3+G3+B3:4 | C3+G3+Eb4:4 | C3+Ab3+Eb4:4 | Db3+Ab3+F4:4 | C3+G3+C4:4 | C3+F3+Ab3:4 | Db3+F3+Ab3:4 | D3+G3+B3:4 | %" },
			{ voice: "bass", gain: 0.65, notes: broken(4, "0.00 0.00", "C2", "C2", "Db2", "C2", "F2", "Db2", "G2", "G2", "C2", "Ab2", "Db2", "C2", "F2", "Db2", "G2", "G2") },
			{ voice: "strings", gain: 0.45, pan: -0.25, notes: broken(4, "0010 0212", "C4 Eb4 G4", "C4 Eb4 G4", "Db4 F4 Ab4", "C4 Eb4 G4", "C4 F4 Ab4", "Db4 F4 Ab4", "B3 D4 G4", "B3 D4 G4", "C4 Eb4 G4", "C4 Eb4 Ab4", "Db4 F4 Ab4", "C4 Eb4 G4", "C4 F4 Ab4", "Db4 F4 Ab4", "B3 D4 G4", "B3 D4 G4") },
			{ voice: "brass", gain: 0.5, pan: 0.15, notes: "C4:3 Db4:1 | C4:4 | Ab4:2 F4:2 | G4:4 | Ab4:2 C5:2 | Db5:2 Ab4:2 | B4:4 | G4:3 -:1 | C5:2 G4:2 | Ab4:2 Eb4:2 | F4:2 Db4:2 | C4:4 | F4:2 Ab4:2 | Ab4:2 F4:2 | G4:2 B4:2 | D5:3 -:1" },
			{ voice: "toll", gain: 0.6, notes: "C3:4 | -:4 | -:4 | -:4 | C3:4 | -:4 | G2:4 | -:4 | C3:4 | -:4 | -:4 | -:4 | C3:4 | -:4 | G2:4 | -:4" },
			{ voice: "drum", gain: 0.85, steps: "X..xx.x.X..xx... | % | % | X..xx.x.X.x.x.xx | X..xx.x.X..xx... | % | % | X.x.X.x.X.xxXxxx | X..xx.x.X..xx... | % | % | X..xx.x.X.x.x.xx | X..xx.x.X..xx... | % | % | X.x.X.x.X.xxXxxx" },
			{ voice: "tom", gain: 0.55, pan: 0.3, from: 0.9, steps: "..x.x.xx..x.x.xx | % | % | % | % | % | % | % | % | % | % | % | % | % | % | %" },
			{ voice: "shake", gain: 0.35, pan: -0.35, from: 0.9, steps: "x.x.x.x.x.x.x.x. | % | % | % | % | % | % | % | % | % | % | % | % | % | % | %" },
		],
	},
	// E phrygian: rock, water and something that breathes; the notes fall one by one into the dark
	cave: {
		bpm: 60, meter: 4, bars: 12, gain: 1.05, fade: 1.5,
		parts: [
			{ voice: "gloom", gain: 0.7, notes: "E3+G3+B3:8 | F3+A3+C4:8 | E3+G3+B3:8 | D3+F3+A3:8 | E3+G3+B3:4 | F3+A3+C4:4 | E3+G3+B3:8" },
			{ voice: "bass", gain: 0.5, notes: "E2:8 | F2:8 | E2:8 | D2:8 | E2:4 | F2:4 | E2:8" },
			{ voice: "bell", gain: 0.42, pan: 0.35, notes: "-:1 B4:1 E5:2 | -:4 | -:2 A4:1 C5:1 | -:4 | -:1 G4:1 B4:2 | -:3 E5:1 | D5:2 A4:2 | -:4 | B4:1 -:3 | -:1 C5:3 | -:4 | G4:2 -:2" },
			{ voice: "harp", gain: 0.35, pan: -0.4, turns: "01", notes: "-:4 | -:2 G4:2 | -:4 | F4:1 -:1 C5:2 | -:4 | -:2 B4:2 | -:4 | F4:1 -:1 A4:2 | -:4 | -:4 | -:1 E4:1 B4:2 | -:4" },
			{ voice: "drum", gain: 0.45, steps: "x.x............. | ................ | % | % | x.x............. | ................ | % | % | x.x............. | ................ | x.x............. | ................" },
		],
	},
	// the fire behind and the light ahead: hooves for drums
	escape: {
		bpm: 152, meter: 4, bars: 16, gain: 0.9, fade: 0.25,
		parts: [
			{ voice: "gloom", gain: 0.45, notes: "D3+A3+F4:8 | F3+A3+C4:4 | E3+G3+C4:4 | D3+A3+F4:8 | F3+Bb3+D4:4 | E3+A3+C#4:4 | D3+A3+F4:4 | E3+G3+C4:4 | F3+Bb3+D4:4 | F3+A3+C4:4 | D3+G3+Bb3:4 | F3+Bb3+D4:4 | E3+A3+C#4:8" },
			{ voice: "bass", gain: 0.65, notes: broken(4, "0000 0000", "D2", "D2", "F2", "C2", "D2", "D2", "Bb2", "A2", "D2", "C2", "Bb2", "F2", "G2", "Bb2", "A2", "A2") },
			{ voice: "strings", gain: 0.5, pan: -0.25, notes: broken(4, "0212 0212", "D4 F4 A4", "D4 F4 A4", "C4 F4 A4", "C4 E4 G4", "D4 F4 A4", "D4 F4 A4", "D4 F4 Bb4", "C#4 E4 A4", "D4 F4 A4", "C4 E4 G4", "D4 F4 Bb4", "C4 F4 A4", "D4 G4 Bb4", "D4 F4 Bb4", "C#4 E4 A4", "C#4 E4 A4") },
			{ voice: "brass", gain: 0.55, pan: 0.15, notes: "D5:2 A4:2 | D5:1 E5:1 F5:2 | F5:2 C5:2 | E5:3 D5:1 | D5:2 F5:2 | A5:3 F5:1 | D5:2 F5:2 | E5:4 | D5:1 D5:1 F5:2 | E5:2 C5:2 | D5:2 Bb4:2 | C5:2 A4:2 | Bb4:2 D5:2 | F5:2 D5:2 | E5:2 C#5:2 | A4:4" },
			{ voice: "drum", gain: 0.8, steps: "X...x...X...x... | % | % | X...x...X.x.x.x. | X...x...X...x... | % | % | X...x...X.x.x.x. | X...x...X...x... | % | % | X...x...X.x.x.x. | X...x...X...x... | % | X.x.X.x.X.x.X.x. | X.x.X.x.XxxxXxxx" },
			{ voice: "tom", gain: 0.42, pan: 0.3, steps: "x.xxx.xxx.xxx.xx | % | % | % | % | % | % | % | % | % | % | % | % | % | % | %" },
			{ voice: "shake", gain: 0.35, pan: -0.35, from: 0.6, steps: "x.x.x.x.x.x.x.x. | % | % | % | % | % | % | % | % | % | % | % | % | % | % | %" },
		],
	},
	victory: {
		bpm: 112, meter: 4, bars: 7, gain: 1, fade: 0.05, once: true,
		parts: [
			{ voice: "brass", gain: 0.6, notes: "D4+G4+B4:.75 D4+G4+B4:.25 D4+G4+B4:1 G4+B4+D5:2 | G4+C5+E5:2 F#4+A4+D5:2 | E4+G4+C5:1 F#4+A4+D5:1 G4+C5+E5:2 | A4+D5+F#5:4 | G4+B4+D5+G5:4 | -:4 | -:4" },
			{ voice: "pad", gain: 0.5, notes: "G3+B3+D4:4 | G3+C4+E4:2 F#3+A3+D4:2 | G3+C4+E4:4 | F#3+A3+D4:4 | G3+B3+D4:8 | -:4" },
			{ voice: "bass", gain: 0.65, notes: "G2:2 D3:2 | C3:2 D3:2 | C3:4 | D3:4 | G2:8 | -:4" },
			{ voice: "harp", gain: 0.5, pan: 0.3, notes: "-:4 | -:4 | -:4 | D4:.5 F#4:.5 A4:.5 D5:.5 F#5:.5 A5:.5 D6:1 | G4:.5 B4:.5 D5:.5 G5:.5 B5:.5 D6:.5 G6:1 | -:4 | -:4" },
			{ voice: "bell", gain: 0.5, pan: -0.3, notes: "-:4 | -:4 | -:4 | -:4 | G5:1 D5:1 B5:1 G5:1 | D6:4 | -:4" },
			{ voice: "drum", gain: 0.8, steps: "X..xX...X.x.X... | X...X...X...X... | X.......X....... | X.x.x.x.xxxxxxxx | X............... | ................ | %" },
		],
	},
	defeat: {
		bpm: 66, meter: 4, bars: 5, gain: 1, fade: 0.05, once: true,
		parts: [
			{ voice: "gloom", gain: 0.7, notes: "D3+A3+F4:4 | F3+Bb3+D4:4 | D3+G3+Bb3:2 E3+A3+C#4:2 | D3+A3+D4:8" },
			{ voice: "bass", gain: 0.55, notes: "D2:4 | Bb2:4 | G2:2 A2:2 | D2:8" },
			{ voice: "flute", gain: 0.6, notes: "A4:1.5 G4:.5 F4:1 E4:1 | D4:2 F4:2 | G4:1 F4:1 E4:2 | D4:6 -:2" },
			{ voice: "toll", gain: 0.5, notes: "D3:4 | -:4 | -:4 | D3:4 | -:4" },
			{ voice: "drum", gain: 0.5, steps: "x............... | % | % | % | ................" },
		],
	},
};

const STEPS: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
/** "F#4" as a MIDI number; A4 is 69. */
export function midi(name: string): number {
	const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(name);
	if (!m) throw new Error(`Not a note: ${name}`);
	return STEPS[m[1].toLowerCase()] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + 12 * (Number(m[3]) + 1);
}
export const hertz = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

/** One stroke of one part: when, for how long (beats) and how hard. */
export type Note = { at: number; beats: number; pitch: readonly number[]; vel: number };

export function readPart(part: Part, meter: number): { notes: Note[]; beats: number } {
	const notes: Note[] = [];
	let at = 0, bar = "";
	for (const raw of (part.steps ?? part.notes ?? "").split("|")) {
		const text = raw.trim();
		if (text !== "%") bar = text;
		if (part.steps !== undefined) {
			const each = meter / bar.length;
			[...bar].forEach((s, i) => { if (s !== ".") notes.push({ at: at + i * each, beats: each, pitch: [], vel: s === "X" ? 1 : 0.62 }); });
			at += meter;
			continue;
		}
		for (const token of bar.split(/\s+/)) {
			const [names, length] = token.split(":");
			const beats = Number(length ?? 1);
			if (!(beats > 0)) throw new Error(`No length: ${token}`);
			if (names !== "-") notes.push({ at, beats, pitch: names.split("+").map(midi), vel: 1 });
			at += beats;
		}
	}
	return { notes, beats: at };
}

/** Everything of a theme in the order it is played. */
export type Score = { theme: Theme; beats: number; notes: (Note & { part: number })[] };
const read = new Map<ThemeId, Score>();
export function scoreOf(id: ThemeId): Score {
	let score = read.get(id);
	if (!score) {
		const theme = THEMES[id];
		const notes = theme.parts.flatMap((part, i) => readPart(part, theme.meter).notes.map((note) => ({ ...note, part: i })));
		read.set(id, (score = { theme, beats: theme.bars * theme.meter, notes: notes.sort((a, b) => a.at - b.at) }));
	}
	return score;
}

/** Which theme the scene calls for, and how near the danger is, 0..1. */
export type Mood = { stage: "away" | "walk" | "attack" | "die"; blood: boolean; /** 0 by day, 1 deep in the night */ night: number; season: string; cave: boolean; /** how close the fire is behind him, 0 when there is none */ chase: number; /** the crown is gone */ lost: boolean };
export function themeFor(m: Mood): { id: ThemeId | null; heat: number } {
	if (m.lost) return { id: null, heat: 0 };
	if (m.cave) return m.chase > 0 ? { id: "escape", heat: m.chase } : { id: "cave", heat: 0 };
	const heat = m.stage === "attack" ? 1 : m.stage === "walk" ? 0.5 : 0;
	if (m.stage !== "away") return { id: m.blood ? "blood" : "night", heat };
	if (m.night > 0.6) return { id: "night", heat: 0 };
	return { id: m.season === "winter" ? "winter" : "day", heat: 0 };
}
