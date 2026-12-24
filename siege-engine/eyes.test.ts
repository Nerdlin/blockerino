import { findEyes, lightEyes } from "./eyes";

const COLORS: Record<string, number[]> = { ".": [0, 0, 0, 0], "#": [20, 16, 26, 255], o: [255, 130, 10, 255], t: [170, 130, 80, 255], y: [250, 210, 90, 255] };
const paint = (rows: string[]) => new Uint8ClampedArray(rows.flatMap((row) => [...row].flatMap((c) => COLORS[c])));

test("a hot spot in the dark is an eye, a glint on the sack is not", () => {
	const eyes = findEyes(paint(["##########", "#ooo##tttt", "#oo###tyyt", "######tyyt", "######tttt"]), 10, 5);
	expect(eyes).toHaveLength(1);
	expect(eyes[0]).toMatchObject({ x: 2.5, y: 2, w: 3, h: 2, color: [255, 130, 10] });
});

test("the eye is lit in the reduced picture at its place and nowhere else", () => {
	const dim = paint(["####", "####"]);
	lightEyes(dim, 4, 2, [{ x: 22, y: 6, w: 4, h: 3, color: [255, 130, 10] }], { x: 16, y: 0, w: 16, h: 8 }, 1);
	expect(Array.from(dim.slice(4 * (4 + 1), 4 * (4 + 1) + 3))).toEqual([255, 130, 10]);
	expect(Array.from(dim.slice(0, 4 * 4))).toEqual(Array.from(paint(["####"])));
	const other = paint(["####", "####"]);
	lightEyes(other, 4, 2, [{ x: 40, y: 6, w: 4, h: 3, color: [255, 130, 10] }], { x: 16, y: 0, w: 16, h: 8 }, 1);
	expect(other).toEqual(paint(["####", "####"]));
});

test("every living frame of a raider has eyes to light", () => {
	for (const name of ["greed-walk", "greed-attack"]) {
		const png = require("pngjs").PNG.sync.read(require("fs").readFileSync(`assets/kingdom/${name}.png`));
		const eyes = findEyes(new Uint8ClampedArray(png.data), png.width, png.height);
		// the face is in the upper half of the 64 px frame
		for (let frame = 0; frame < 8; frame++) expect(eyes.some((e) => Math.floor(e.x / 64) === frame && e.y < 34 && e.x % 64 > 30)).toBe(true);
	}
});
