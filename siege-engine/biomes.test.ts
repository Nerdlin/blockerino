import { SIEGE_CONFIG } from "./config";
import { biomeIndex, biomeOf, hueTowards, lookOf, type PhaseId } from "./sim";
import { MOUNTAIN_SIZE, mountainPixels } from "./scenery";

jest.mock("./baker", () => ({ textureOf: () => null }));

const ISLANDS = [1, 2, 3, 4, 5];
const lum = (c: readonly number[]) => 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2];
const PHASES: PhaseId[] = ["dawn", "day", "dusk", "night", "blood"];

it("knows five islands and takes anything else for the first", () => {
	expect(SIEGE_CONFIG.biomes.list.length).toBe(5);
	expect([undefined, 0, 1, 3, 5, 6, -2, NaN].map(biomeIndex)).toEqual([1, 1, 1, 3, 5, 1, 1, 1]);
	expect(biomeOf(2)).toBe(SIEGE_CONFIG.biomes.list[1]);
});

it("moves a hue and keeps how bright the colour is", () => {
	const c = [0.2, 0.3, 0.5];
	expect(hueTowards(c, 0xff8000, 0)).toEqual(c);
	const warm = hueTowards(c, 0xc08040, 1);
	expect(warm[0]).toBeGreaterThan(warm[2]);
	expect(lum(warm)).toBeCloseTo(lum(c), 2);
	expect(lum(hueTowards(c, 0xc08040, 1, 0.5))).toBeCloseTo(lum(c) / 2, 2);
});

it("tints every hour without turning night into day, and leaves the cave alone", () => {
	for (const phase of PHASES) {
		const skies = ISLANDS.map((island) => lookOf(phase, "summer", island));
		expect(new Set(skies.map((l) => l.mid.join())).size).toBe(5);
		for (const look of skies) {
			for (const key of ["top", "mid", "low", "haze", "ambient", "water"] as const) for (const n of look[key]) expect(n).toBeGreaterThanOrEqual(0);
			expect(look.day).toBe(skies[0].day);
		}
	}
	for (const island of ISLANDS) {
		for (const season of ["spring", "summer", "autumn", "winter"] as const) expect(lum(lookOf("night", season, island).ambient)).toBeGreaterThan(0.38);
		expect(lum(lookOf("night", "summer", island).mid)).toBeLessThan(lum(lookOf("day", "summer", island).mid) / 2);
		expect(lookOf("cave", "summer", island)).toEqual(lookOf("cave"));
	}
	expect(lookOf("day", "summer")).toEqual(lookOf("day", "summer", 1));
});

it("draws five different lands, the same every time, solid along the foot", () => {
	const [w, h] = MOUNTAIN_SIZE;
	const lands = ISLANDS.map((n) => mountainPixels(n));
	const skylines = lands.map((pixels) => Array.from({ length: w }, (_, x) => {
		let y = 0;
		while (y < h && !pixels[(y * w + x) * 4 + 3]) y++;
		return h - y;
	}));
	expect(new Set(skylines.map((s) => s.join())).size).toBe(5);
	for (const pixels of lands) {
		for (let row = 0; row < 2; row++) for (let x = 0; x < w; x++) expect(pixels[(((row + 1) * h - 1) * w + x) * 4 + 3]).toBe(255);
		// hard edges: a pixel is there or it is not
		expect(pixels.every((v, i) => i % 4 !== 3 || v === 0 || v === 255)).toBe(true);
	}
	expect(mountainPixels(4)).toEqual(lands[3]);
}, 30000);
