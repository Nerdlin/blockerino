import { crestOf, DEFAULT_CREST, DIVISIONS, fieldAt, randomCrest, readable, readCrest, recolor, SYMBOLS, TINCTURES, turn, writeCrest } from "./Crest";
import { CREST_CLOTH } from "./CrestCloth";
import { SYMBOLS_16, SYMBOLS_7 } from "./CrestSymbols";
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

it("dyes only the cloth, keeps its folds, and sets the symbol pixel to pixel", () => {
	const map = read("crest-cloth"), before = read("flag-classic-6"), art = read("flag-classic-6");
	const crest = { division: "pale", symbol: "crown", a: 3, b: 0, c: 2 } as const;
	dye(art, "flag-classic-6", map, crest);
	const changed: number[] = [];
	for (let i = 0; i < art.data.length; i += 4) {
		expect(art.data[i + 3]).toBe(before.data[i + 3]);
		if (art.data[i] !== before.data[i]) changed.push(i / 4);
	}
	const [left, top, w, h] = CREST_CLOTH["flag-classic-6"][0];
	expect(changed.every((i) => i % art.width >= left && i % art.width < left + w && Math.floor(i / art.width) >= top && Math.floor(i / art.width) < top + h)).toBe(true);
	expect(new Set(changed.map((i) => art.data[i * 4])).size).toBeGreaterThan(12);

	// as on the canvas: 24 x 48
	const small: Pixels = { data: new Uint8ClampedArray(24 * 48 * 4), width: 24, height: 48 };
	charge(small, "flag-classic-6", map, crest, { x: 0, y: 0, w: 60, h: 120 });
	const set = Array.from({ length: 24 * 48 }, (_, i) => i).filter((i) => small.data[i * 4 + 3]);
	const xs = set.map((i) => i % 24), ys = set.map((i) => Math.floor(i / 24));
	expect([Math.max(...xs) - Math.min(...xs) + 1, Math.max(...ys) - Math.min(...ys) + 1]).toEqual([7, 6]);
	expect(set.length).toBe(SYMBOLS_7[SYMBOLS.indexOf("crown")].join().split(",").reduce((n, row) => n + Number(row).toString(2).replace(/0/g, "").length, 0));
});
