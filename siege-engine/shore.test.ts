import { CELL, PIX, SIEGE_CONFIG } from "./config";
import { forestEdge, treeStands } from "./shore";

const shore = -16, toe = (middle: number) => SIEGE_CONFIG.view.width / 2 + (shore - middle) * CELL;

it("never lets a far forest begin over the sea", () => {
	for (let middle = -53; middle < 600; middle++) for (const k of [0.26, 0.46]) expect(forestEdge(shore, middle, k)).toBeGreaterThan(toe(middle));
});

it("drifts at its own parallax inland and is off the screen at home", () => {
	expect(forestEdge(shore, 100, 0.26) - forestEdge(shore, 110, 0.26)).toBeCloseTo(10 * CELL * 0.26);
	expect(forestEdge(shore, 200, 0.26)).toBeLessThan(-120 * PIX);
});

it("thins the trees toward the sea", () => {
	// `x`: cells inland of the bank as seen from the far west of the island
	const stands = (x: number) => Array.from({ length: 200 }, (_, i) => treeStands(shore + 5 + x, 0.74, i * 31, [], shore, 320)).filter(Boolean).length;
	expect(stands(-1)).toBe(0);
	expect(stands(5)).toBeLessThan(stands(12));
	expect(stands(20)).toBe(200);
});

it("lets no tree stand over the sea, however far west the camera looks", () => {
	const west = -53 + 40;
	for (let at = -60; at < 60; at++) if (treeStands(at, 0.74, at * 6, [], shore, west)) expect(at + (west - 320) * 0.26).toBeGreaterThan(shore);
});

it("decides about a tree once: a glade takes the trees in it and leaves those outside", () => {
	const glade = [{ x: 200, half: 12, open: 1 }], home = (x: number) => 320 * 0.26 + x * 0.74;
	expect(treeStands(home(200), 0.74, 5, glade)).toBe(false);
	expect(treeStands(home(240), 0.74, 5, glade)).toBe(true);
	expect(treeStands(home(200), 0.74, 5, [{ ...glade[0], open: 0 }])).toBe(true);
});
