import { SIEGE_CONFIG } from "./config";
import { blendLook, daySky, lookOf, overcast, phasePace, type Look, type PhaseId } from "./sim";

const HOURS = ["dawn", "day", "dusk", "night"] as const, ISLANDS = [1, 2, 3, 4, 5];
const lum = (c: readonly number[]) => 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2];
const apart = (a: Look, b: Look) => (["top", "mid", "low", "haze"] as const).reduce((sum, key) => sum + a[key].reduce((d, c, i) => d + Math.abs(c - b[key][i]), 0), 0);
const at = (phase: PhaseId, island: number, n: number, wet = false) => lookOf(phase, "summer", island, daySky(island, n, wet));

describe("the sky of a day", () => {
	it("is the same whenever it is asked for", () => {
		for (const n of [0, 3, 17, 240]) expect(daySky(3, n, false)).toEqual(daySky(3, n, false));
		expect(daySky(undefined, undefined, false)).toEqual(daySky(1, 0, false));
	});
	it("does not come back before two others have been", () => {
		for (const island of ISLANDS) for (let n = 2; n < 80; n++) {
			const own = daySky(island, n, false).own;
			expect([daySky(island, n - 1, false).own, daySky(island, n - 2, false).own]).not.toContain(own);
		}
	});
	it("tells one day from the next on every island at noon and at night", () => {
		for (const island of ISLANDS) for (let n = 1; n < 24; n++) for (const phase of ["day", "night"] as const) expect(apart(at(phase, island, n), at(phase, island, n - 1))).toBeGreaterThan(phase === "day" ? 0.12 : 0.04);
	});
	it("keeps the islands apart under any sky", () => {
		for (let n = 0; n < 16; n++) for (const a of ISLANDS) for (const b of ISLANDS) if (a < b) {
			const sky = daySky(1, n, false);
			expect(apart(lookOf("day", "summer", a, sky), lookOf("day", "summer", b, sky))).toBeGreaterThan(0.15);
		}
	});
	it("keeps a night dark and a day light", () => {
		for (const island of ISLANDS) for (let n = 0; n < 24; n++) for (const wet of [false, true]) {
			expect(lum(at("night", island, n, wet).mid)).toBeLessThan(0.24);
			expect(lum(at("day", island, n, wet).mid)).toBeGreaterThan(lum(at("night", island, n, wet).mid) + 0.15);
		}
	});
	it("greys a day of rain and leaves the red moon and the cave alone", () => {
		const wet = overcast(at("day", 1, 5, true), 1, SIEGE_CONFIG.skies.rain.wet), spread = Math.max(...wet.mid) - Math.min(...wet.mid);
		expect(spread).toBeLessThan(0.1);
		for (const phase of ["blood", "wrath", "cave"] as const) expect(at(phase, 5, 9)).toEqual(lookOf(phase, "summer", 5));
	});
	it("turns into the next one without a jump", () => {
		let look = at("dawn", 1, 4);
		for (let n = 5; n < 12; n++) for (const phase of HOURS) for (let i = 0; i < 240; i++) {
			const next = blendLook(look, at(phase, 1, n), phasePace(phase, false, 1 / 60));
			for (const key of ["top", "mid", "low", "haze"] as const) next[key].forEach((c, k) => expect(Math.abs(c - look[key][k])).toBeLessThan(0.012));
			look = next;
		}
	});
});

/** WCAG contrast of two colours. */
const contrast = (a: readonly number[], b: readonly number[]) => {
	const light = (c: readonly number[]) => c.map((v) => (v <= 0.04 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
	const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
	return (x + 0.05) / (y + 0.05);
};
it("lets the number of the day be read on every morning", () => {
	const ink = [0x15 / 255, 0x11 / 255, 0x1c / 255];
	for (const island of ISLANDS) for (let n = 0; n < 24; n++) for (const wet of [false, true]) {
		const look = overcast(at("dawn", island, n, wet), wet ? 1 : 0, SIEGE_CONFIG.skies.rain.wet), behind = look.top.map((c, i) => c + (look.mid[i] - c) * 0.36);
		expect(contrast(ink, behind)).toBeGreaterThan(2);
	}
});
