import { selOut, type SelOut } from "./selout";
import { SIEGE_CONFIG, selOutFor } from "./config";

const plain: SelOut = { strength: 1, darken: 0.5, threshold: 0.25, width: 1, reach: 2, spread: 0, eyes: 0, eyeLight: 0.8 };
const COLORS: Record<string, number[]> = { ".": [0, 0, 0, 0], "#": [0, 0, 0, 255], g: [80, 160, 40, 255], r: [200, 60, 40, 255], w: [255, 255, 255, 255] };
const paint = (rows: string[]) => new Uint8ClampedArray(rows.flatMap((row) => [...row].flatMap((c) => COLORS[c])));
const pixel = (d: Uint8ClampedArray, w: number, x: number, y: number) => Array.from(d.slice((y * w + x) * 4, (y * w + x) * 4 + 4));

const LEAF = [".......", ".#####.", ".#ggg#.", ".#g#g#.", ".#ggg#.", ".#####.", "......."];

test("the black line takes the colour of the thing, at half its brightness", () => {
	const d = paint(LEAF);
	expect(selOut(d, 7, 7, plain)).toBe(16);
	expect(pixel(d, 7, 3, 1)).toEqual([40, 80, 20, 255]);
	expect(pixel(d, 7, 1, 1)).toEqual([40, 80, 20, 255]);
});

test("nothing inside, outside or along the border of the sheet changes", () => {
	const d = paint(LEAF);
	selOut(d, 7, 7, plain);
	expect(pixel(d, 7, 3, 3)).toEqual([0, 0, 0, 255]);
	expect(pixel(d, 7, 2, 2)).toEqual([80, 160, 40, 255]);
	expect(pixel(d, 7, 0, 0)).toEqual([0, 0, 0, 0]);
	const tile = paint(["###", "ggg", "###"]);
	expect(selOut(tile, 3, 3, plain)).toBe(0);
});

test("a line two pixels thick is recoloured only as deep as it is allowed", () => {
	const rows = [".......", "#######", "#######", "rrrrrrr", "rrrrrrr"];
	const thin = paint(rows), thick = paint(rows);
	selOut(thin, 7, 5, plain);
	selOut(thick, 7, 5, { ...plain, width: 2 });
	expect(pixel(thin, 7, 3, 1)).toEqual([100, 30, 20, 255]);
	expect(pixel(thin, 7, 3, 2)).toEqual([0, 0, 0, 255]);
	expect(pixel(thick, 7, 3, 2)).toEqual([100, 30, 20, 255]);
});

test("black next to a glowing eye stays black, and strength mixes", () => {
	const rows = [".....", ".###.", ".#w#.", ".ggg."];
	const kept = paint(rows);
	selOut(kept, 5, 4, { ...plain, eyes: 1 });
	expect(pixel(kept, 5, 2, 1)).toEqual([0, 0, 0, 255]);
	const half = paint(LEAF);
	selOut(half, 7, 7, { ...plain, strength: 0.5 });
	expect(pixel(half, 7, 3, 1)).toEqual([20, 40, 10, 255]);
	const off = paint(LEAF);
	expect(selOut(off, 7, 7, { ...plain, strength: 0 })).toBe(0);
	expect(off).toEqual(paint(LEAF));
});

test("a black rod out of reach borrows the colour along the line, a limited way", () => {
	const rows = ["...", ".#.", ".#.", ".#.", ".#.", ".#.", "ggg", "ggg"];
	const short = paint(rows), long = paint(rows);
	selOut(short, 3, 8, plain);
	selOut(long, 3, 8, { ...plain, spread: 2 });
	expect(pixel(short, 3, 1, 3)).toEqual([0, 0, 0, 255]);
	expect(pixel(long, 3, 1, 3)).toEqual([40, 80, 20, 255]);
	expect(pixel(long, 3, 1, 2)).toEqual([40, 80, 20, 255]);
	expect(pixel(long, 3, 1, 1)).toEqual([0, 0, 0, 255]);
});

test("a wholly black figure stays as it is", () => {
	const d = paint([".....", ".###.", ".###.", "....."]);
	expect(selOut(d, 5, 4, plain)).toBe(0);
});

test("enemies have their own, weaker setting", () => {
	const base = SIEGE_CONFIG.selOut;
	expect(selOutFor("/assets/kingdom/oak.1a2b.png").strength).toBe(base.selOutStrength);
	for (const name of ["greed-walk", "people-monster", "fiends", "nest"]) {
		const enemy = selOutFor(`/assets/x/${name}.1a2b.png`);
		expect(enemy.strength).toBe(base.enemies.selOutStrength);
		expect(enemy.strength).toBeLessThan(base.selOutStrength);
		expect(enemy.eyes).toBeGreaterThan(0);
		expect(enemy.spread).toBe(0);
	}
	expect(selOutFor("data:image/svg+xml;charset=utf-8,greed").strength).toBe(base.selOutStrength);
});
