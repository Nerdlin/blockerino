import { BUILDING_IDS, CAMP_MAX_LEVEL, type BuildingId } from "./Camp";
import { CAMP_GRID_H, CAMP_GRID_W, buildingRects, campRects, type PixelRect } from "./CampArt";

const levelsOf = (level: number): Record<BuildingId, number> => ({ wall: level, tower: level, fire: level, flag: level });
const area = (rects: PixelRect[]) => rects.reduce((sum, [, , w, h]) => sum + w * h, 0);

describe("camp scene art", () => {
	it("keeps every rectangle on the grid, whole and visible", () => {
		for (let level = 0; level <= CAMP_MAX_LEVEL; level++) {
			for (const [x, y, w, h, color] of campRects(levelsOf(level), 40)) {
				expect(Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(w) && Number.isInteger(h)).toBe(true);
				expect(w).toBeGreaterThan(0);
				expect(h).toBeGreaterThan(0);
				expect(x).toBeGreaterThanOrEqual(0);
				expect(y).toBeGreaterThanOrEqual(0);
				expect(x + w).toBeLessThanOrEqual(CAMP_GRID_W);
				expect(y + h).toBeLessThanOrEqual(CAMP_GRID_H);
				expect(color).toMatch(/^#[0-9A-F]{6}$/i);
			}
		}
	});

	it("shows more of a building with every level", () => {
		for (const id of BUILDING_IDS) {
			if (id === "flag") continue;
			let last = 0;
			for (let level = 0; level <= CAMP_MAX_LEVEL; level++) {
				const size = area(buildingRects(id, level));
				expect(size).toBeGreaterThan(last);
				last = size;
			}
		}
	});

	it("gives the flag a banner from level 1 and a richer one after", () => {
		const sizes = [0, 1, 2, 3].map((level) => area(buildingRects("flag", level)));
		expect(sizes[1]).toBeGreaterThan(sizes[0]);
		expect(sizes[3]).toBeGreaterThan(sizes[1]);
	});

	it("draws every level differently", () => {
		for (const id of BUILDING_IDS) {
			const looks = new Set([0, 1, 2, 3].map((level) => JSON.stringify(buildingRects(id, level))));
			expect(looks.size).toBe(4);
		}
	});

	it("puts out more stars over a camp that has earned more", () => {
		const few = campRects(levelsOf(0), 0).length;
		const many = campRects(levelsOf(0), 60).length;
		expect(many).toBeGreaterThan(few);
	});
});

describe("camp looks", () => {
	const looks = ["dark", "frost"] as const;

	it("give every building every level its own art: whole, visible and inside the scene", () => {
		for (const id of BUILDING_IDS) {
			for (const style of looks) {
				for (let level = 0; level <= CAMP_MAX_LEVEL; level++) {
					const rects = buildingRects(id, level, style);
					expect(rects.length).toBeGreaterThan(0);
					for (const [x, y, w, h, color] of rects) {
						expect(Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(w) && Number.isInteger(h)).toBe(true);
						expect(x).toBeGreaterThanOrEqual(0);
						expect(y).toBeGreaterThanOrEqual(0);
						expect(x + w).toBeLessThanOrEqual(CAMP_GRID_W);
						expect(y + h).toBeLessThanOrEqual(CAMP_GRID_H);
						expect(color).toMatch(/^#[0-9A-F]{6}$/i);
					}
				}
			}
		}
	});

	it("look different from classic at every level of every building, and from each other", () => {
		const key = (rects: PixelRect[]) => JSON.stringify(rects);
		for (const id of BUILDING_IDS) {
			for (let level = 1; level <= CAMP_MAX_LEVEL; level++) {
				const classic = key(buildingRects(id, level));
				const dark = key(buildingRects(id, level, "dark"));
				const frost = key(buildingRects(id, level, "frost"));
				expect(new Set([classic, dark, frost]).size).toBe(3);
			}
		}
	});

	it("have a silhouette of their own, not the classic art recoloured", () => {
		// the cells a building covers, ignoring colour
		const cells = (rects: PixelRect[]) => {
			const set = new Set<string>();
			for (const [x, y, w, h] of rects) for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) set.add(xx + "," + yy);
			return set;
		};
		const overlap = (a: Set<string>, b: Set<string>) => [...a].filter((cell) => b.has(cell)).length / Math.max(a.size, b.size);
		for (const id of BUILDING_IDS) {
			for (let level = 3; level <= CAMP_MAX_LEVEL; level++) {
				const classic = cells(buildingRects(id, level));
				for (const style of looks) expect(overlap(classic, cells(buildingRects(id, level, style)))).toBeLessThan(0.9);
				expect(overlap(cells(buildingRects(id, level, "dark")), cells(buildingRects(id, level, "frost")))).toBeLessThan(0.9);
			}
		}
	});

	it("grow with the level: a higher level covers more than a lower one", () => {
		const area = (rects: PixelRect[]) => rects.reduce((sum, [, , w, h]) => sum + w * h, 0);
		for (const id of BUILDING_IDS) {
			for (const style of looks) {
				for (let level = 1; level < CAMP_MAX_LEVEL; level++) {
					expect(area(buildingRects(id, level + 1, style))).toBeGreaterThanOrEqual(area(buildingRects(id, level, style)));
				}
			}
		}
	});

	it("dress only the buildings that wear them", () => {
		const levels = levelsOf(4);
		const plain = campRects(levels, 10);
		const dressed = campRects(levels, 10, { wall: "classic", tower: "dark", fire: "classic", flag: "classic" });
		expect(dressed).not.toEqual(plain);
		// the sky is first in both and stays the same
		expect(dressed[0]).toEqual(plain[0]);
		expect(campRects(levels, 10, { wall: "classic", tower: "classic", fire: "classic", flag: "classic" })).toEqual(plain);
	});
});
