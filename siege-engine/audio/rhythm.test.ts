import { beats, surfaceAt } from "./rhythm";
import type { HoofGait } from "../fx";

/** Rides `cells` in steps of `step` and collects every footfall. */
function ride(cells: number, gait: HoofGait, step = 0.2) {
	const all = [];
	for (let i = 0; i < Math.round(cells / step); i++) all.push(...beats(i * step, (i + 1) * step, gait));
	return all;
}

test("over 42 cells a walk lands 40 times, a trot 20, a gallop 24", () => {
	for (const step of [0.05, 0.2, 0.3]) {
		expect(ride(42, "walk", step)).toHaveLength(40);
		expect(ride(42, "trot", step)).toHaveLength(20);
		expect(ride(42, "gallop", step)).toHaveLength(24);
	}
});

test("a gallop is four falls, the last the hardest, then the horse flies", () => {
	const one = beats(6.9, 9.9, "gallop").concat(beats(9.9, 10.5, "gallop"));
	expect(one).toEqual([{ offset: 0, gain: 0.26 }, { offset: 0.14, gain: 0.24 }, { offset: 0.28, gain: 0.28 }, { offset: 0.44, gain: 0.34 }]);
	expect(beats(10.5, 13.5, "gallop")).toEqual([]);
});

test("a reset, a jump or standing still gives no footfall", () => {
	expect(beats(40, 0, "gallop")).toEqual([]);
	expect(beats(0, 20, "walk")).toEqual([]);
	expect(beats(8.4, 8.4, "trot")).toEqual([]);
	expect(beats(1, NaN, "walk")).toEqual([]);
});

test("the ground changes at the borders of the village and the pier", () => {
	const s = { village: [100, 200] as const, pier: 300, season: "summer", cave: false };
	expect([97.9, 98, 150, 202, 202.1].map((x) => surfaceAt(x, s))).toEqual(["grass", "stone", "stone", "stone", "grass"]);
	expect([282.9, 283, 315.9, 316].map((x) => surfaceAt(x, s))).toEqual(["grass", "wood", "wood", "grass"]);
	const winter = { ...s, season: "winter" };
	expect([surfaceAt(20, winter), surfaceAt(150, winter), surfaceAt(300, winter)]).toEqual(["snow", "stone", "wood"]);
	expect(surfaceAt(150, { ...winter, cave: true })).toBe("cave");
});
