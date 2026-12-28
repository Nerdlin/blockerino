import { FLIGHT_CELLS, HARE, hopAt, hopsTo, HOP_CELLS, HOP_HIGH, outing, SIT_MS } from "./Hare";
import { GRID } from "./GridArt";

it("carries the hare in arcs: his feet move only while he is in the air", () => {
	const hop = { from: 10, to: 12, high: HOP_HIGH };
	let was = hop.from, top = 0;
	for (let t = 0; t <= 1; t += .01) {
		const { x, up, frame } = hopAt(hop, t);
		if (Math.abs(x - was) > .001) expect(Math.max(up, hopAt(hop, Math.max(0, t - .01)).up)).toBeGreaterThan(0);
		if (frame === HARE.crouches || frame === HARE.lands) expect(up).toBeLessThan(.12);
		expect(x).toBeGreaterThanOrEqual(was);
		was = x; top = Math.max(top, up);
	}
	expect(top).toBeCloseTo(HOP_HIGH, 1);
	expect([0, .2, .5, .75, .9, 1].map((t) => hopAt(hop, t).frame)).toEqual([HARE.crouches, HARE.pushes, HARE.flies, HARE.falls, HARE.lands, HARE.sits]);
	expect(hopAt(hop, 1)).toMatchObject({ x: 12, up: 0 });
});

it("comes home in whole hops, and goes out by one to three", () => {
	expect(hopsTo(5, 5, HOP_CELLS)).toEqual([]);
	for (const [x, goal, step] of [[0, 7, FLIGHT_CELLS], [9, 2.5, HOP_CELLS], [1, 1.4, HOP_CELLS]]) {
		const way = hopsTo(x, goal, step);
		expect(way.at(-1)).toBeCloseTo(goal);
		way.forEach((to, i) => expect(Math.abs(to - (i ? way[i - 1] : x))).toBeLessThanOrEqual(step * 1.16));
	}
	expect([0, .5, .99].map((c) => outing(100, -1, c).length)).toEqual([1, 2, 3]);
	expect(outing(100, -1, .99).every((x, i, all) => x < (i ? all[i - 1] : 100))).toBe(true);
	expect(SIT_MS).toEqual([800, 2200]);
	expect(GRID.hare).toMatchObject({ w: HARE.w, h: HARE.h, frames: HARE.frames });
});
