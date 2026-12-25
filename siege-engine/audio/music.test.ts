import { emitFx } from "../fx";
import { createDirector, type Ambience } from "./director";
import { Context, Gain, Source } from "./fakeContext";
import { MUSIC_AHEAD, VOICES, createBand } from "./music";
import { THEMES, broken, hertz, midi, readPart, scoreOf, themeFor, type Mood, type ThemeId } from "./scores";
import { makeNoise } from "./synth";

const IDS = Object.keys(THEMES) as ThemeId[];
const calm: Mood = { stage: "away", blood: false, night: 0, season: "summer", cave: false, chase: 0, lost: false };

test("notes are read as they are written", () => {
	expect([midi("A4"), midi("C4"), midi("Bb2"), midi("C#5")]).toEqual([69, 60, 46, 73]);
	expect(hertz(69)).toBe(440);
	expect(() => midi("H4")).toThrow();
	const { notes, beats } = readPart({ voice: "lute", gain: 1, notes: "A4:1.5 -:.5 C4+E4:2 | %" }, 4);
	expect(beats).toBe(8);
	expect(notes.map((n) => [n.at, n.beats, n.pitch])).toEqual([[0, 1.5, [69]], [2, 2, [60, 64]], [4, 1.5, [69]], [6, 2, [60, 64]]]);
	expect(readPart({ voice: "drum", gain: 1, steps: "X..x" }, 4).notes.map((n) => [n.at, n.vel])).toEqual([[0, 1], [3, 0.62]]);
	expect(broken(4, "01 .1", "C4 E4")).toBe("C4:1 E4:1 -:1 E4:1");
});

test.each(IDS)("%s: every part is as long as the theme, bar by bar", (id) => {
	const theme = THEMES[id];
	for (const part of theme.parts) {
		expect([part.voice, readPart(part, theme.meter).beats]).toEqual([part.voice, theme.bars * theme.meter]);
		// no note is tied over the end of the theme, and no bar of single notes is too long or too short
		for (const bar of (part.notes ?? "").split("|").map((b) => b.trim()).filter((b) => b && b !== "%")) {
			const long = bar.split(/\s+/).reduce((n, token) => n + Number(token.split(":")[1]), 0);
			expect([part.voice, bar, long % theme.meter]).toEqual([part.voice, bar, 0]);
		}
		if (part.turns) expect(part.turns).toMatch(/^[01]*1[01]*$/);
	}
});

test.each(IDS)("%s: long notes belong to the chord under them, and nothing rubs against the bass", (id) => {
	const theme = THEMES[id];
	const chords = readPart(theme.parts.find((p) => p.voice === "pad" || p.voice === "gloom")!, theme.meter).notes;
	const under = (at: number) => chords.find((c) => at >= c.at && at < c.at + c.beats)?.pitch.map((p) => p % 12);
	const wrong: string[] = [];
	theme.parts.forEach((part) => {
		// a bell in the cave is water, not a tune
		if (!part.notes || part.voice === "pad" || part.voice === "gloom" || id === "cave") return;
		for (const note of readPart(part, theme.meter).notes) {
			const chord = under(note.at);
			if (!chord || note.beats < 2) continue;
			for (const pitch of note.pitch) if (!chord.includes(pitch % 12)) wrong.push(`${part.voice} at ${note.at}: ${pitch}`);
		}
	});
	expect(wrong).toEqual([]);
});

test.each(IDS)("%s: the voices stay where they sound well", (id) => {
	const range: Partial<Record<string, [string, string]>> = { bass: ["C2", "D3"], flute: ["E4", "A5"], brass: ["C4", "A5"], pad: ["E3", "G4"], gloom: ["C3", "F4"] };
	for (const part of THEMES[id].parts) {
		const [low, high] = range[part.voice] ?? ["C2", "G6"];
		for (const note of readPart(part, 4).notes) for (const pitch of note.pitch) {
			if (id === "defeat" && part.voice === "flute") continue;
			expect([part.voice, note.at, pitch >= midi(low) && pitch <= midi(high)]).toEqual([part.voice, note.at, true]);
		}
	}
});

test("the scene chooses the theme", () => {
	expect(themeFor(calm)).toEqual({ id: "day", heat: 0 });
	expect(themeFor({ ...calm, season: "winter" }).id).toBe("winter");
	expect(themeFor({ ...calm, night: 0.9 })).toEqual({ id: "night", heat: 0 });
	expect(themeFor({ ...calm, stage: "walk" })).toEqual({ id: "night", heat: 0.5 });
	expect(themeFor({ ...calm, stage: "attack", season: "winter" })).toEqual({ id: "night", heat: 1 });
	expect(themeFor({ ...calm, stage: "attack", blood: true })).toEqual({ id: "blood", heat: 1 });
	// a blood moon that has not risen yet frightens nobody
	expect(themeFor({ ...calm, blood: true }).id).toBe("day");
	expect(themeFor({ ...calm, stage: "walk", cave: true }).id).toBe("cave");
	expect(themeFor({ ...calm, stage: "walk", cave: true, chase: 0.4 })).toEqual({ id: "escape", heat: 0.4 });
	expect(themeFor({ ...calm, stage: "attack", lost: true }).id).toBeNull();
});

function band() {
	const ctx = new Context(), real = ctx as unknown as BaseAudioContext, out = new Gain();
	const b = createBand(real, makeNoise(real), out as unknown as AudioNode, () => 0.5);
	const sources = () => ctx.nodes.filter((n): n is Source => n instanceof Source);
	/** plays for so many seconds, looking in ten times a second */
	const run = (seconds: number) => {
		const from = sources().length;
		for (let i = 0; i < seconds * 10; i++) { ctx.currentTime += 0.1; b.tick(); }
		return sources().slice(from);
	};
	return { ctx, b, run, sources };
}

test("notes are laid out ahead of time, never in the past and never all at once", () => {
	const { ctx, b, sources } = band();
	b.play("escape", 1);
	for (let i = 0; i < 300; i++) {
		const before = sources().length;
		b.tick();
		const fresh = sources().slice(before);
		expect(fresh.length).toBeLessThan(i ? 40 : 110);
		for (const s of fresh) {
			expect(s.started!).toBeGreaterThanOrEqual(ctx.currentTime);
			expect(s.started!).toBeLessThan(ctx.currentTime + MUSIC_AHEAD + 0.1);
			expect(s.stopped!).toBeGreaterThan(s.started!);
		}
		ctx.currentTime += 0.1;
	}
});

test.each(IDS)("%s keeps few sounds going at a time", (id) => {
	const { b, ctx, run } = band();
	if (id === "victory" || id === "defeat" || id === "dawn") b.crown(id);
	else b.play(id, 1);
	const all = run(20);
	let most = 0;
	for (let t = 1; t < ctx.currentTime; t += 0.05) most = Math.max(most, all.filter((s) => s.started! <= t && s.stopped! > t).length);
	expect(all.length).toBeGreaterThan(10);
	expect(most).toBeLessThan(64);
});

test("a page that stood still goes on from where it was, without a burst", () => {
	const { ctx, b, run, sources } = band();
	b.play("night", 1);
	run(5);
	ctx.currentTime += 60;
	const before = sources().length;
	b.tick();
	expect(sources().length - before).toBeLessThan(60);
	expect(b.playing).toBe("night");
});

test("the danger brings the drums in", () => {
	const { b, run } = band();
	b.play("night", 0);
	const quiet = run(12).length;
	b.play("night", 1);
	expect(run(12).length).toBeGreaterThan(quiet * 3);
});

test("after a night comes the dawn, and then the day", () => {
	const { b, run } = band();
	b.play("night", 1);
	run(3);
	b.play("day", 0);
	run(1);
	expect(b.playing).toBe("dawn");
	b.play("day", 0);
	run(6 * 4 * (60 / 76) + 4);
	expect(b.playing).toBe("day");
});

test("a fanfare is heard out, but not over a new raid", () => {
	const { b, run } = band();
	b.play("day", 0);
	run(2);
	b.crown("victory");
	b.play("day", 0);
	run(5);
	expect(b.playing).toBe("victory");
	run(14);
	expect(b.playing).toBe("day");
	b.crown("victory");
	b.play("day", 0);
	b.play("blood", 0.5);
	expect(b.playing).toBe("blood");
});

test("the stand can cut an ending short", () => {
	const { b, run } = band();
	b.crown("defeat");
	run(2);
	b.hush();
	expect(b.playing).toBeNull();
	b.play("winter", 0);
	expect(b.playing).toBe("winter");
});

test("a theme that has gone leaves nothing connected", () => {
	const { ctx, b, run } = band();
	b.play("day", 0);
	const mine = ctx.nodes.filter((n): n is Gain => n instanceof Gain && n.to.length > 0);
	run(1);
	b.play("cave", 0);
	run(9);
	// only the echo and its feedback are left of what stood before the change
	expect(mine.filter((n) => n.to.length).length).toBeLessThanOrEqual(2);
	b.stop();
	expect(b.playing).toBeNull();
});

test("no voice clicks: from 0, and back at 0 before it stops", () => {
	for (const [name, voice] of Object.entries(VOICES)) {
		const ctx = new Context(), real = ctx as unknown as BaseAudioContext, out = new Gain();
		for (const seconds of [0.2, 0.75, 3]) {
			const k = { ctx: real, out: out as unknown as AudioNode, noise: makeNoise(real), random: () => 0.5, sources: [], end: 0 };
			voice.play(k, 2, 440, seconds, 1);
			expect([name, k.sources.length > 0]).toEqual([name, true]);
		}
		for (const { gain } of ctx.nodes.filter((n): n is Gain => n instanceof Gain)) {
			expect([name, gain.events[0].slice(0, 2), gain.events.at(-1)!.slice(0, 2)]).toEqual([name, ["set", 0], ["linear", 0]]);
			expect(gain.events.every((e, i) => !i || e[2] >= gain.events[i - 1][2] - 1e-9)).toBe(true);
		}
	}
});

describe("the director and the music", () => {
	const day: Ambience = { wind: 0, rain: 0, night: 0, season: "summer", cave: false, fire: 0, attack: false, stage: "away" };
	const doc = { visibilityState: "visible", addEventListener: (_: string, f: () => void) => void (seen = f), removeEventListener: () => undefined };
	let seen: () => void;
	const setup = () => {
		const audio = createDirector({ Context: Context as unknown as new () => AudioContext, doc, activated: () => true, random: () => 0.5 }), scene = {};
		const told: boolean[] = [];
		audio.onClaim((on) => told.push(on));
		return { audio, scene, told, ctx: () => Context.made.at(-1)! };
	};
	beforeEach(() => { jest.useFakeTimers(); Context.made = []; doc.visibilityState = "visible"; });
	afterEach(() => { jest.runOnlyPendingTimers(); jest.useRealTimers(); });

	test("plays with the effects off, and is silent with the music off", () => {
		const { audio, scene, told } = setup();
		audio.setVolume(0);
		audio.start(scene);
		audio.stay(scene);
		expect(Context.made).toHaveLength(0);
		expect(told).toEqual([]);
		audio.setMusicVolume(0.5);
		audio.ambience(day, scene);
		jest.advanceTimersByTime(100);
		audio.ambience(day, scene);
		expect(audio.stats).toMatchObject({ theme: "day", beds: 0, voices: 0 });
		expect(told).toEqual([true]);
		audio.setMusicVolume(0);
		jest.advanceTimersByTime(500);
		expect(audio.stats.theme).toBeNull();
		expect(told).toEqual([true, false]);
		audio.release(scene);
		audio.depart(scene);
	});

	test("sleeps behind another page but keeps its claim, and gives the music back when the scene is closed", () => {
		const { audio, scene, told, ctx } = setup();
		audio.setMusicVolume(1);
		audio.start(scene);
		audio.stay(scene);
		doc.visibilityState = "hidden";
		seen();
		jest.advanceTimersByTime(2000);
		expect(ctx().state).toBe("suspended");
		expect(told).toEqual([true]);
		const before = ctx().nodes.length;
		jest.advanceTimersByTime(2000);
		expect(ctx().nodes).toHaveLength(before);
		doc.visibilityState = "visible";
		seen();
		expect(ctx().state).toBe("running");
		// the way into the cave: one scene goes, the next comes a moment later
		audio.release(scene);
		audio.depart(scene);
		jest.advanceTimersByTime(500);
		const cave = {};
		audio.stay(cave);
		jest.advanceTimersByTime(3000);
		expect(told).toEqual([true]);
		audio.depart(cave);
		jest.advanceTimersByTime(3000);
		expect(told).toEqual([true, false]);
		expect(ctx().state).toBe("suspended");
	});

	test("a scene scrolled away loses its effects, not its music", () => {
		const { audio, scene, told } = setup();
		audio.setMusicVolume(1);
		audio.start(scene);
		audio.stay(scene);
		audio.ambience(day, scene);
		jest.advanceTimersByTime(100);
		audio.ambience(day, scene);
		audio.release(scene);
		jest.advanceTimersByTime(3000);
		expect(audio.stats).toMatchObject({ theme: "day", owners: 0 });
		emitFx({ t: "bell", x: 0 });
		expect(audio.stats.voices).toBe(0);
		expect(told).toEqual([true]);
		audio.depart(scene);
	});

	test("the stand has the sound for itself", () => {
		const { audio, scene } = setup(), stand = {};
		audio.setMusicVolume(1);
		audio.start(scene);
		audio.stay(scene);
		audio.start(stand);
		audio.only(stand);
		emitFx({ t: "bell", x: 0 });
		expect(audio.stats.voices).toBe(0);
		// wherever the scene has its camera, what the stand plays is near
		audio.listen(400);
		audio.hear({ t: "coinPick", x: 0 });
		expect(audio.stats.voices).toBe(1);
		jest.advanceTimersByTime(100);
		audio.ambience(day, scene);
		expect(audio.stats.theme).toBeNull();
		audio.ambience({ ...day, tune: "winter" }, stand);
		expect(audio.stats.theme).toBe("winter");
		audio.only(null);
		audio.release(stand);
		audio.release(scene);
		audio.depart(scene);
	});
});
