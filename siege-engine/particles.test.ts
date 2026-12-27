import { Particles, type AirInput } from "./particles";

const ride = (over: Partial<AirInput> = {}): AirInput => ({ dt: 1 / 30, time: 0, left: 0, width: 480, ground: 220, day: 1, dark: false, season: "summer", weather: "clear", wind: 0, cave: false, fires: [], wood: 1, hoof: { x: 240, speed: 8, turns: 0, gait: "gallop" }, ...over });
const flocks = (over: Partial<AirInput>, seconds = 60) => {
	const air = new Particles(() => 0.2);
	let count = 0;
	for (let i = 0; i < seconds * 30; i++) {
		air.step(ride(over));
		if (air.flushed !== null) count++;
	}
	return count;
};

test("birds burst out of the wood by day, not too often, and never by night or in the open", () => {
	expect(flocks({})).toBeGreaterThan(0);
	expect(flocks({})).toBeLessThanOrEqual(4);
	for (const over of [{ day: 0.1 }, { wood: 0.2 }, { weather: "rain" }, { blood: true }, { cave: true }] as Partial<AirInput>[]) expect(flocks(over)).toBe(0);
});

test("fireflies glow by night and in the deep wood, not in winter or under a blood moon", () => {
	const lit = (over: Partial<AirInput>) => {
		const air = new Particles(() => 0.2);
		for (let i = 0; i < 300; i++) air.step(ride({ hoof: undefined, ...over }));
		return air.air.glow.filter((s) => s.color !== 0xfff3cc).length;
	};
	expect(lit({ day: 0.1, dark: true })).toBeGreaterThan(lit({}));
	expect(lit({})).toBeGreaterThan(0);
	for (const over of [{ season: "winter" }, { blood: true }, { wood: 0 }] as Partial<AirInput>[]) expect(lit(over)).toBe(0);
});
