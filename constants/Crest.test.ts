import { crestOf, DEFAULT_CREST, DIVISIONS, fieldAt, randomCrest, readable, readCrest, recolor, SYMBOLS, TINCTURES, turn, writeCrest } from "./Crest";
import { CREST_CLOTH } from "./CrestCloth";
import { GRID, GRID_CELL } from "./GridArt";
import { SYMBOLS_11, SYMBOLS_16, SYMBOLS_7 } from "./CrestSymbols";
import { bears, charge, clothName, dye, type Pixels } from "@/siege-engine/crest";

jest.mock("@react-native-async-storage/async-storage", () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined) }));

it("is read back as it was written, and junk gives the arms of the first camps", () => {
	const crest = { division: "chevron", symbol: "stag", a: 3, b: 11, c: 0 } as const;
	expect(readCrest(writeCrest(crest))).toEqual(crest);
	for (const junk of ["", "chevron", "chevron stag 3 11", "chevron stag 3 11 12", "chevron stag 3 -1 0", "chevron cat 3 1 0", "x stag 1 2 3", "chevron stag 1 2 3 4", "{}"]) {
		expect(readCrest(junk)).toBeNull();
		expect(crestOf(junk)).toBe(DEFAULT_CREST);
	}
});

it("goes round all the fields, symbols and colours", () => {
	expect(turn(DIVISIONS, DIVISIONS[0], -1)).toBe(DIVISIONS[DIVISIONS.length - 1]);
	expect(turn(SYMBOLS, "moon", 1)).toBe("tower");
	expect(recolor({ ...DEFAULT_CREST, b: TINCTURES.length - 1 }, "b").b).toBe(0);
});

it("shows both colours on every field but the plain one", () => {
	for (const division of DIVISIONS) {
		let second = 0;
		for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) second += fieldAt(division, (x + .5) / 10, (y + .5) / 10);
		if (division === "plain") expect(second).toBe(0);
		else { expect(second).toBeGreaterThan(9); expect(second).toBeLessThan(75); }
	}
});

it("never throws a symbol that is lost on its field", () => {
	let seed = 7;
	const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	for (let i = 0; i < 500; i++) {
		const crest = randomCrest(random);
		expect(readCrest(writeCrest(crest))).toEqual(crest);
		expect(crest.a).not.toBe(crest.b);
		expect(readable(crest.c, crest.a) && readable(crest.c, crest.b)).toBe(true);
	}
	expect(readCrest(writeCrest(randomCrest(() => 1)))).not.toBeNull();
});

it("has a big and a small picture of every symbol", () => {
	expect([SYMBOLS_16.length, SYMBOLS_7.length]).toEqual([SYMBOLS.length, SYMBOLS.length]);
	expect(SYMBOLS_11.length === SYMBOLS.length && SYMBOLS_11.every((s) => s.length === 11 && s.some(Boolean))).toBe(true);
	expect(SYMBOLS_16.every((s) => s.length === 16 && s.some(Boolean)) && SYMBOLS_7.every((s) => s.length === 7 && s.some(Boolean))).toBe(true);
});

const read = (file: string): Pixels => {
	const png = require("pngjs").PNG.sync.read(require("fs").readFileSync(file === "expedition" ? "scripts/art/siege/expedition.png" : `assets/camp/${file}.png`));
	return { data: new Uint8ClampedArray(png.data), width: png.width, height: png.height };
};

it("lies inside the pictures it was made for", () => {
	const map = read("crest-cloth");
	for (const [name, pieces] of Object.entries(CREST_CLOTH)) {
		const art = read(name);
		for (const [x, y, w, h, mx, my] of pieces) {
			expect(x + w).toBeLessThanOrEqual(art.width); expect(y + h).toBeLessThanOrEqual(art.height);
			expect(mx + w).toBeLessThanOrEqual(map.width); expect(my + h).toBeLessThanOrEqual(map.height);
		}
	}
});

it("knows the pictures by their address, on a dev server and in a build", () => {
	expect(clothName("/assets/assets/camp/flag-classic-4.de589c3c5e05f95a6d0109c52bcbe07c.png")).toBe("flag-classic-4");
	expect(clothName("http://localhost:8081/assets/?unstable_path=.%2Fassets%2Fcamp%2Fspots.png&platform=web")).toBe("spots");
	expect(clothName("/assets/assets/camp/keep-4.1234.png")).toBeUndefined();
	expect([bears("flag-ember-4", false), bears("flag-ember-4", true), bears("flag-classic-4", false), bears("spots", false)]).toEqual([false, true, true, true]);
});

it("dyes only the cloth and keeps its folds", () => {
	const map = read("crest-cloth"), before = read("flag-classic-6"), art = read("flag-classic-6");
	dye(art, "flag-classic-6", map, { division: "pale", symbol: "crown", a: 3, b: 0, c: 2 });
	const changed: number[] = [], pieces = CREST_CLOTH["flag-classic-6"];
	for (let i = 0; i < art.data.length; i += 4) {
		expect(art.data[i + 3]).toBe(before.data[i + 3]);
		if (art.data[i] !== before.data[i]) changed.push(i / 4);
	}
	expect(changed.every((i) => pieces.some(([left, top, w, h]) => i % art.width >= left && i % art.width < left + w && Math.floor(i / art.width) >= top && Math.floor(i / art.width) < top + h))).toBe(true);
	expect(new Set(changed.map((i) => art.data[i * 4])).size).toBeGreaterThan(12);
});

it("sets a sign pixel to pixel on a picture of old that is brought to the grid, and none on a rag", () => {
	const map = read("crest-cloth"), [left, top, w, h] = CREST_CLOTH.spots[0];
	const crest = { division: "plain", symbol: "tower", a: 3, b: 3, c: 2 } as const;
	const inked = (k: number) => {
		const small: Pixels = { data: new Uint8ClampedArray(Math.round(w * k) * Math.round(h * k) * 4), width: Math.round(w * k), height: Math.round(h * k) };
		charge(small, "spots", map, crest, { x: left, y: top, w, h });
		return Array.from({ length: small.width * small.height }, (_, i) => i).filter((i) => small.data[i * 4 + 3]).length;
	};
	expect(inked(GRID_CELL / 6)).toBeGreaterThan(20);
	expect(inked(.3)).toBe(0);
	// the pennant of the first level takes the colours and no sign
	const flag = GRID["flag-classic-1"]!, rag: Pixels = { data: new Uint8ClampedArray(flag.w * flag.h * 4), width: flag.w, height: flag.h };
	charge(rag, "flag-classic-1", map, crest, { x: 0, y: 0, w: flag.w, h: flag.h });
	expect(rag.data.some(Boolean)).toBe(false);
});

it("lays the sign into the folds of a banner drawn one to one, whole in every frame", () => {
	const map = read("crest-cloth"), pieces = CREST_CLOTH["flag-classic-4"];
	const crest = { division: "plain", symbol: "tower", a: 3, b: 3, c: 2 } as const;
	const inked = SYMBOLS_16[SYMBOLS.indexOf("tower")].reduce((n, row) => n + row.toString(2).replace(/0/g, "").length, 0);
	const { w: W, h: H, frames } = GRID["flag-classic-4"]!;
	expect(pieces.length).toBe(frames);
	const shapes = pieces.map(([left, top, w, h]) => {
		const small: Pixels = { data: new Uint8ClampedArray(W * H * 4), width: W, height: H };
		const x = Math.floor(left / W) * W;
		charge(small, "flag-classic-4", map, crest, { x, y: 0, w: W, h: H });
		const set = Array.from({ length: W * H }, (_, i) => i).filter((i) => small.data[i * 4 + 3]);
		expect(set.length).toBe(inked);
		expect(set.every((i) => i % W >= left - x && i % W < left - x + w && Math.floor(i / W) >= top && Math.floor(i / W) < top + h)).toBe(true);
		return set.join();
	});
	// it waves
	expect(new Set(shapes).size).toBeGreaterThan(2);
});
