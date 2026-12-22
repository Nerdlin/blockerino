import { BUILDING_IDS, CAMP_MAX_LEVEL, STYLE_IDS, type BuildingId } from "./Camp";
import { campFlame } from "./CampFlames";
import { campSprite } from "./CampSprites";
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
	const looks = STYLE_IDS.filter((style) => style !== "classic");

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

	it("have a baked sprite for every building, level and look, and a flame for every lit fire", () => {
		for (const id of BUILDING_IDS) {
			for (const style of STYLE_IDS) {
				for (let level = 1; level <= CAMP_MAX_LEVEL; level++) {
					expect(campSprite(id, style, level)).toBeDefined();
					if (id === "fire") expect(campFlame(style, level)).toBeDefined();
				}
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

});
