import { beats, surfaceAt } from "./rhythm";
import type { HoofGait } from "../fx";

/** Goes through so many turns of the legs in steps of `step` and collects every footfall. */
function ride(turns: number, gait: HoofGait, step = 0.05) {
	const all = [];
	for (let i = 0; i < Math.round(turns / step); i++) all.push(...beats(i * step, (i + 1) * step, gait));
	return all;
}

test("in ten turns of the legs a walk lands 40 times, a trot 20, a gallop 40", () => {
	for (const step of [0.01, 0.05, 0.1]) {
		expect(ride(10, "walk", step)).toHaveLength(40);
		expect(ride(10, "trot", step)).toHaveLength(20);
		expect(ride(10, "gallop", step)).toHaveLength(40);
	}
});

test("a gallop flies first, then lands four times, the last the hardest", () => {
	// the second picture of five is the one with no hoof on the ground
	expect(beats(3, 3.4, "gallop")).toEqual([]);
	expect(beats(3.4, 3.88, "gallop")).toEqual([{ offset: 0.42, gain: 0.26 }, { offset: 0.56, gain: 0.24 }, { offset: 0.7, gain: 0.28 }, { offset: 0.86, gain: 0.34 }]);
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
