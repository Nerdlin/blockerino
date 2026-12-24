import { forestEdge, treeKeep } from "./shore";

const shore = -16, toe = (middle: number) => 240 + (shore - middle) * 6;

it("never lets a far forest begin over the sea", () => {
	for (let middle = -53; middle < 600; middle++) for (const k of [0.26, 0.46]) expect(forestEdge(shore, middle, k)).toBeGreaterThan(toe(middle));
});

it("drifts at its own parallax inland and is off the screen at home", () => {
	expect(forestEdge(shore, 100, 0.26) - forestEdge(shore, 110, 0.26)).toBeCloseTo(10 * 6 * 0.26);
	expect(forestEdge(shore, 200, 0.26)).toBeLessThan(-120);
});

it("thins the trees toward the sea", () => {
	const stands = (x: number) => Array.from({ length: 200 }, (_, i) => treeKeep(x, 0, i * 31)).filter(Boolean).length;
	expect(stands(-1)).toBe(0);
	expect(stands(30)).toBeLessThan(stands(70));
	expect(stands(120)).toBe(200);
	expect(treeKeep(30, 0, 0)).toBeLessThan(1);
});
