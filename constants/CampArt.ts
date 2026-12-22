import { defaultStyles, type BuildingId, type CampStyles, type StyleId } from "./Camp";

// The camp scene as a list of pixel rectangles on a 64 x 34 grid (drawn by components/CampScene.tsx). Every building
// has four looks, one per level 0..3, so a visit shows how far the camp has come.

export const CAMP_GRID_W = 64;
export const CAMP_GRID_H = 34;
/** The first row of water; what stands on the bank is mirrored in it (components/CampScene.tsx). */
export const WATER_TOP = 27;

export type PixelRect = readonly [x: number, y: number, w: number, h: number, color: string];

const WOOD = "#8B5A2B";
const WOOD_DARK = "#5C3A1C";
const WOOD_LIGHT = "#B8793B";
const STONE = "#7A8294";
const STONE_DARK = "#4F5666";
const STONE_LIGHT = "#A9B1C4";
const FLAME_OUTER = "#E8590C";
const FLAME_MID = "#FFA62B";
const FLAME_CORE = "#FFE066";

const STARS: ReadonlyArray<readonly [number, number]> = [
	[4, 3], [11, 6], [17, 2], [23, 8], [30, 3], [38, 6], [45, 2], [49, 9], [58, 4], [61, 11], [8, 12], [34, 11],
];

/** The stars that come out over the camp as it earns more; the rest of the night (sky, moon, mountain, forest, bank and water) is the picture assets/images/camp-night.png under the scene. */
export function skyRects(earned: number): PixelRect[] {
	const stars = Math.min(STARS.length, 4 + Math.floor(earned / 6));
	return STARS.slice(0, stars).map(([x, y]) => [x, y, 1, 1, "#FFFFFF"] as PixelRect);
}

function wallBase(level: number): PixelRect[] {
	const base = 24;
	if (level <= 0) return [[3, base - 2, 3, 2, STONE_DARK], [6, base - 3, 3, 3, STONE], [9, base - 1, 3, 1, STONE_DARK]];
	if (level >= 3) {
		const rects: PixelRect[] = [[2, base - 9, 21, 9, STONE], [2, base - 9, 21, 1, STONE_LIGHT], [2, base - 1, 21, 1, STONE_DARK]];
		for (let x = 2; x < 23; x += 4) rects.push([x, base - 11, 2, 2, STONE]);
		for (let x = 5; x < 22; x += 6) rects.push([x, base - 6, 2, 3, STONE_DARK]);
		return rects;
	}
	const stakes = level === 1 ? 4 : 6;
	const height = level === 1 ? 6 : 8;
	const rects: PixelRect[] = [];
	for (let i = 0; i < stakes; i++) {
		const x = 3 + i * 3;
		rects.push([x, base - height, 2, height, i % 2 ? WOOD : WOOD_LIGHT], [x + 1, base - height, 1, height, WOOD_DARK], [x, base - height - 1, 1, 1, WOOD_LIGHT]);
	}
	if (level === 2) rects.push([3, base - 4, stakes * 3 - 1, 1, WOOD_DARK]);
	return rects;
}

function towerBase(level: number): PixelRect[] {
	const x = 46;
	const base = 24;
	if (level <= 0) return [[x + 1, base - 2, 3, 2, STONE_DARK], [x + 4, base - 3, 3, 3, STONE]];
	if (level === 1) {
		return [
			[x, base - 11, 1, 11, WOOD_DARK], [x + 6, base - 11, 1, 11, WOOD_DARK],
			[x - 1, base - 12, 9, 2, WOOD], [x, base - 15, 7, 3, WOOD_DARK], [x + 1, base - 17, 5, 2, "#A0462E"],
		];
	}
	if (level === 2) {
		return [
			[x, base - 14, 2, 14, WOOD_DARK], [x + 6, base - 14, 2, 14, WOOD_DARK], [x + 2, base - 7, 4, 1, WOOD],
			[x - 1, base - 15, 10, 2, WOOD], [x, base - 19, 8, 4, WOOD_DARK], [x + 1, base - 22, 6, 3, "#A0462E"],
			[x + 8, base - 17, 1, 3, WOOD], [x + 9, base - 18, 1, 2, FLAME_MID], [x + 9, base - 19, 1, 1, FLAME_CORE],
		];
	}
	return [
		[x - 1, base - 18, 10, 18, STONE], [x - 1, base - 18, 10, 1, STONE_LIGHT], [x - 1, base - 1, 10, 1, STONE_DARK],
		[x - 2, base - 20, 3, 3, STONE], [x + 2, base - 20, 3, 3, STONE], [x + 6, base - 20, 3, 3, STONE],
		[x + 2, base - 14, 4, 5, "#10172A"], [x + 3, base - 13, 2, 3, FLAME_MID], [x + 3, base - 12, 2, 1, FLAME_CORE],
		[x + 1, base - 6, 2, 3, STONE_DARK], [x + 6, base - 8, 2, 3, STONE_DARK],
		[x + 3, base - 24, 1, 5, WOOD], [x + 4, base - 24, 4, 3, "#3B6FD4"],
	];
}

function fireBase(level: number): PixelRect[] {
	const x = 39;
	const base = 24;
	const logs: PixelRect[] = [[x, base - 2, 6, 2, WOOD_DARK], [x + 1, base - 3, 4, 1, WOOD], [x - 1, base - 1, 8, 1, STONE_DARK]];
	if (level <= 0) return logs;
	if (level === 1) return [...logs, [x + 2, base - 6, 2, 3, FLAME_OUTER], [x + 2, base - 5, 2, 2, FLAME_MID]];
	if (level === 2) return [...logs, [x + 1, base - 8, 4, 5, FLAME_OUTER], [x + 2, base - 7, 2, 4, FLAME_MID], [x + 2, base - 5, 2, 2, FLAME_CORE]];
	return [
		...logs,
		[x, base - 10, 6, 7, FLAME_OUTER], [x + 1, base - 9, 4, 6, FLAME_MID], [x + 2, base - 7, 2, 4, FLAME_CORE],
		[x + 2, base - 12, 2, 2, FLAME_OUTER], [x - 2, base - 11, 1, 1, FLAME_MID], [x + 8, base - 9, 1, 1, FLAME_CORE], [x + 6, base - 14, 1, 1, FLAME_MID],
	];
}

function flagBase(level: number): PixelRect[] {
	const x = 60;
	const base = 24;
	if (level <= 0) return [[x, base - 8, 1, 8, WOOD_DARK]];
	const pole: PixelRect[] = [[x, base - 14, 1, 14, WOOD], [x, base - 15, 1, 1, "#F5C542"]];
	if (level === 1) return [...pole, [x + 1, base - 14, 3, 3, "#3B6FD4"]];
	if (level === 2) return [...pole, [x + 1, base - 14, 3, 5, "#3B6FD4"], [x - 3, base - 14, 3, 5, "#2B4F9E"], [x + 1, base - 14, 3, 1, "#F5C542"]];
	return [...pole, [x + 1, base - 14, 3, 5, "#3B6FD4"], [x - 4, base - 14, 4, 5, "#2B4F9E"], [x - 4, base - 14, 8, 1, "#F5C542"], [x - 3, base - 12, 1, 1, "#FFFFFF"], [x - 2, base - 11, 1, 1, "#FFFFFF"], [x + 2, base - 12, 1, 1, "#FFFFFF"]];
}

const GOLD = "#F5C542";
const GOLD_DARK = "#B8860B";
const DARK = "#10172A";

// Levels 4 to 6 build on the look of level 3: the stone wall gets torches, a gate and a gilded top; the tower a second
// window, a side turret and a golden banner; the campfire a ring of stones, a second fire and sparks; the banner more cloth.
function wallBuilt(level: number): PixelRect[] {
	const rects = wallBase(Math.min(level, 3));
	const base = 24;
	if (level >= 4) rects.push([4, base - 13, 1, 2, WOOD], [4, base - 14, 1, 1, FLAME_MID], [12, base - 13, 1, 2, WOOD], [12, base - 14, 1, 1, FLAME_MID], [20, base - 13, 1, 2, WOOD], [20, base - 14, 1, 1, FLAME_MID]);
	if (level >= 5) rects.push([10, base - 7, 5, 7, DARK], [11, base - 6, 3, 6, "#1B2440"], [12, base - 15, 1, 1, FLAME_CORE]);
	if (level >= 6) rects.push([2, base - 9, 21, 1, GOLD], [2, base - 11, 2, 1, GOLD], [10, base - 11, 2, 1, GOLD], [18, base - 11, 2, 1, GOLD], [2, base - 1, 21, 1, GOLD_DARK]);
	return rects;
}

function towerBuilt(level: number): PixelRect[] {
	const rects = towerBase(Math.min(level, 3));
	const x = 46;
	const base = 24;
	if (level >= 4) rects.push([x + 6, base - 14, 2, 3, DARK], [x + 6, base - 13, 2, 1, FLAME_MID]);
	if (level >= 5) rects.push([x + 9, base - 13, 4, 13, STONE], [x + 9, base - 13, 4, 1, STONE_LIGHT], [x + 9, base - 15, 1, 2, STONE], [x + 12, base - 15, 1, 2, STONE], [x + 10, base - 9, 2, 2, DARK], [x + 10, base - 10, 2, 1, FLAME_MID]);
	if (level >= 6) rects.push([x + 4, base - 24, 4, 3, GOLD], [x + 4, base - 23, 4, 1, GOLD_DARK], [x - 1, base - 18, 10, 1, GOLD], [x + 10, base - 17, 2, 2, GOLD]);
	return rects;
}

function fireBuilt(level: number): PixelRect[] {
	const rects = fireBase(Math.min(level, 3));
	const x = 39;
	const base = 24;
	if (level >= 4) rects.push([x - 3, base - 1, 12, 1, STONE], [x - 2, base - 2, 1, 1, STONE_LIGHT], [x + 7, base - 2, 1, 1, STONE_LIGHT], [x + 2, base - 14, 1, 1, FLAME_CORE], [x + 4, base - 13, 1, 1, FLAME_MID]);
	if (level >= 5) rects.push([x + 9, base - 6, 3, 4, FLAME_OUTER], [x + 10, base - 5, 1, 3, FLAME_MID], [x + 8, base - 2, 5, 2, WOOD_DARK]);
	if (level >= 6) rects.push([x - 5, base - 5, 2, 2, FLAME_MID], [x - 4, base - 6, 1, 1, FLAME_CORE], [x + 12, base - 11, 1, 1, FLAME_CORE], [x - 1, base - 16, 1, 1, FLAME_CORE], [x + 7, base - 16, 1, 1, FLAME_MID], [x + 3, base - 18, 1, 1, "#FFFFFF"]);
	return rects;
}

function flagBuilt(level: number): PixelRect[] {
	const rects = flagBase(Math.min(level, 3));
	const x = 60;
	const base = 24;
	if (level >= 4) rects.push([x - 4, base - 9, 8, 1, GOLD], [x - 4, base - 14, 1, 5, GOLD]);
	if (level >= 5) rects.push([x - 2, base - 10, 1, 1, GOLD], [x - 3, base - 11, 1, 1, "#FFFFFF"], [x - 1, base - 12, 1, 1, "#FFFFFF"]);
	if (level >= 6) rects.push([x - 1, base - 18, 3, 1, GOLD], [x - 1, base - 19, 1, 1, GOLD], [x + 1, base - 19, 1, 1, GOLD], [x, base - 20, 1, 1, GOLD], [x - 4, base - 9, 1, 3, GOLD_DARK]);
	return rects;
}

// ---- Looks ------------------------------------------------------------------------------------------------------
// A bought look keeps the shapes above and dresses them in its own palette and details (scripts/camp-builders.js bakes the sprites).

function styled(_building: BuildingId, _style: StyleId, _level: number, classic: PixelRect[]): PixelRect[] {
	return classic;
}

export const wallRects = (level: number, style: StyleId = "classic"): PixelRect[] => styled("wall", style, level, wallBuilt(level));
export const towerRects = (level: number, style: StyleId = "classic"): PixelRect[] => styled("tower", style, level, towerBuilt(level));
export const fireRects = (level: number, style: StyleId = "classic"): PixelRect[] => styled("fire", style, level, fireBuilt(level));
export const flagRects = (level: number, style: StyleId = "classic"): PixelRect[] => styled("flag", style, level, flagBuilt(level));

const DRAW: Record<BuildingId, (level: number, style?: StyleId) => PixelRect[]> = { wall: wallRects, tower: towerRects, fire: fireRects, flag: flagRects };

/** The tent and the buildings, back to front (what the water mirrors). */
export function sceneRects(levels: Record<BuildingId, number>, styles: CampStyles = defaultStyles()): PixelRect[] {
	return [
		...wallRects(levels.wall, styles.wall),
		...fireRects(levels.fire, styles.fire),
		...towerRects(levels.tower, styles.tower),
		...flagRects(levels.flag, styles.flag),
	];
}

/** Everything in the scene, back to front. */
export function campRects(levels: Record<BuildingId, number>, earned = 0, styles: CampStyles = defaultStyles()): PixelRect[] {
	return [...skyRects(earned), ...sceneRects(levels, styles)];
}

/** The rectangles of one building at a level in a look (for its card). */
export function buildingRects(id: BuildingId, level: number, style: StyleId = "classic"): PixelRect[] {
	return DRAW[id](level, style);
}
