import { SIEGE_CONFIG } from "./config";
import { nextSeason, phasePace, skyAt, type DayInput } from "./sim";
import { frost } from "./frost";
import { rockTones } from "./scenery";

jest.mock("./baker", () => ({ textureOf: () => null }));

const day = (age: number, stage: DayInput["stage"] = "away"): DayInput => ({ stage, age, blood: false, dark: stage !== "away" });
const lum = (c: readonly number[]) => 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2];

describe("the sun, the moon and the seasons", () => {
	it("leads the sun over the sky without a jump, highest at noon", () => {
		const C = SIEGE_CONFIG, way = Array.from({ length: C.daySeconds + 1 }, (_, s) => skyAt(day(s), false));
		way.slice(1).forEach((p, i) => {
			expect(p.x).toBeGreaterThan(way[i].x);
			expect(p.x - way[i].x).toBeLessThan(0.02);
			expect(Math.abs(p.y - way[i].y)).toBeLessThan(0.04);
		});
		const noon = way[Math.round(C.daySeconds / 2)];
		expect(noon.y).toBeLessThan(way[0].y - 0.3);
		expect(noon.y).toBeLessThan(way[C.daySeconds].y - 0.3);
	});
	it("carries the moon on from the march into the attack", () => {
		const before = skyAt(day(SIEGE_CONFIG.marchSeconds, "walk"), true), after = skyAt(day(0, "attack"), true);
		expect(after.x).toBeCloseTo(before.x, 5);
		expect(after.y).toBeCloseTo(before.y, 5);
	});
	it("changes the light by degrees", () => {
		for (const phase of ["dawn", "day", "dusk", "night"] as const) {
			expect(phasePace(phase, false, 1 / 60)).toBeLessThan(0.03);
			expect(phasePace(phase, true, 1 / 60)).toBeGreaterThan(phasePace(phase, false, 1 / 60));
			expect(phasePace(phase, true, 10)).toBe(1);
		}
	});
	it("goes round the four seasons", () => {
		expect(nextSeason(nextSeason(nextSeason(nextSeason("spring"))))).toBe("spring");
	});
	it("whitens the hills of the first island in winter and leaves them alone in summer", () => {
		const mean = (tones: number[][]) => tones.reduce((sum, c) => sum + lum(c), 0) / tones.length;
		expect(mean(rockTones(1, "winter", true))).toBeGreaterThan(mean(rockTones(1, "summer", true)) + 20);
		expect(rockTones(1, "autumn", true)).not.toEqual(rockTones(1, "summer", true));
	});
	it("lays snow on a roof and none on the wall under it", () => {
		const W = 12, H = 14, d = new Uint8ClampedArray(W * H * 4);
		for (let y = 5; y < H; y++) for (let x = 0; x < W; x++) d.set([90, 60, 50, 255], (y * W + x) * 4);
		frost(d, W, H, 3);
		const at = (x: number, y: number) => lum([...d.slice((y * W + x) * 4, (y * W + x) * 4 + 3)]);
		expect(at(6, 5)).toBeGreaterThan(200);
		expect(at(6, 11)).toBeLessThan(100);
		expect(d[(2 * W + 6) * 4 + 3]).toBe(0);
	});
});
