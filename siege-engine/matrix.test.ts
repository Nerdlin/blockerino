import { around, boxOf, cut, invert, mul, parseColor, parseOrigin, parseTransform, upright, type M, stackBox, stackKey } from "./matrix";

const close = (a: M, b: M) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 5));

describe("the CSS the scene is written in, read as matrices", () => {
	it("applies a list of transforms left to right", () => {
		close(parseTransform("translateX(10px) scaleX(-1)"), [-1, 0, 0, 1, 10, 0]);
		close(parseTransform("matrix(1, 0, 0, 1, 7, -3)"), [1, 0, 0, 1, 7, -3]);
		close(parseTransform("rotate(90deg)"), [0, 1, -1, 0, 0, 0]);
		close(parseTransform("none"), [1, 0, 0, 1, 0, 0]);
	});
	it("turns around the origin the style names", () => {
		expect(parseOrigin("50% 100%", 20, 10)).toEqual([10, 10]);
		expect(parseOrigin("left top", 20, 10)).toEqual([0, 0]);
		const flipped = around(parseTransform("scaleX(-1)"), 10, 5);
		expect(boxOf(flipped, { x: 0, y: 0, w: 20, h: 10 })).toEqual({ x: 0, y: 0, w: 20, h: 10 });
	});
	it("undoes itself and knows a turned picture from an upright one", () => {
		const m = mul([2, 0, 0, 3, 5, 7], parseTransform("rotate(30deg)"));
		close(mul(m, invert(m)), [1, 0, 0, 1, 0, 0]);
		expect(upright(m)).toBe(false);
		expect(upright([-1, 0, 0, 1, 4, 0])).toBe(true);
	});
	it("cuts a box by a window and drops what is outside", () => {
		expect(cut({ x: 0, y: 0, w: 10, h: 10 }, { x: 4, y: 2, w: 10, h: 3 })).toEqual({ x: 4, y: 2, w: 6, h: 3 });
		expect(cut({ x: 0, y: 0, w: 4, h: 4 }, { x: 4, y: 0, w: 4, h: 4 })).toBeNull();
	});
	it("reads colours", () => {
		expect(parseColor("rgba(255, 0, 16, 0.5)")).toEqual({ color: 0xff0010, alpha: 0.5 });
		expect(parseColor("#fc8d2e")).toEqual({ color: 0xfc8d2e, alpha: 1 });
		expect(parseColor("transparent")).toBeNull();
	});
});

describe("a figure of layers", () => {
	it("holds every layer, however they sit", () => {
		expect(stackBox([0, 0, 0], [0, 5, -2], 80, 80)).toEqual({ x: 0, y: -2, w: 80, h: 87 });
	});
	it("is another picture when a sheet, a place or the frame changes", () => {
		const key = (urls: string[], dy: number, frame: number) => stackKey(urls, [0, 0], [0, dy], frame);
		const same = key(["mount", "cape"], 2, 3);
		expect(key(["mount", "cape"], 2, 3)).toBe(same);
		for (const other of [key(["mount", "blue"], 2, 3), key(["mount", "cape"], 5, 3), key(["mount", "cape"], 2, 4)]) expect(other).not.toBe(same);
	});
});
