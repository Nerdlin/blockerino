import { shrink } from "./shrink";

const picture = (rows: string[], inks: Record<string, [number, number, number]>) => {
	const out = new Uint8ClampedArray(rows.length * rows[0].length * 4);
	rows.forEach((row, y) => [...row].forEach((c, x) => { if (inks[c]) out.set([...inks[c], 255], (y * row.length + x) * 4); }));
	return out;
};

test("a cell takes a colour that was in the art, never a mixture of two", () => {
	const inks = { r: [200, 0, 0], b: [0, 0, 200] } as Record<string, [number, number, number]>;
	const small = shrink(picture(["rrrb", "rrbb", "bbbr", "bbbb"], inks), 4, 4, 2, 2);
	expect([...small.slice(0, 4)]).toEqual([200, 0, 0, 255]);
	expect([...small.slice(4, 8)]).toEqual([0, 0, 200, 255]);
	expect([...small.slice(8, 12)]).toEqual([0, 0, 200, 255]);
});
test("a cell that is mostly air stays air", () => {
	const small = shrink(picture(["r...", "....", "rrr.", "rr.."], { r: [9, 9, 9] }), 4, 4, 2, 2);
	expect([small[3], small[7], small[11], small[15]]).toEqual([0, 0, 255, 0]);
});
test("an uneven scale reads every pixel within the picture", () => {
	const small = shrink(new Uint8ClampedArray(7 * 5 * 4).fill(255), 7, 5, 3, 2);
	expect([...small].every((v) => v === 255)).toBe(true);
});
