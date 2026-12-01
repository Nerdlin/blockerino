import type { BuildingId } from "./Camp";

// The camp scene as a list of pixel rectangles on a 64 x 34 grid (drawn by components/CampScene.tsx). Every building
// has four looks, one per level 0..3, so a visit shows how far the camp has come.

export const CAMP_GRID_W = 64;
export const CAMP_GRID_H = 34;

export type PixelRect = readonly [x: number, y: number, w: number, h: number, color: string];

const SKY = "#0B1030";
const SKY_LOW = "#171B4A";
const GROUND = "#1E2B22";
const GROUND_TOP = "#2E4A34";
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

export function skyRects(earned: number): PixelRect[] {
	const rects: PixelRect[] = [[0, 0, CAMP_GRID_W, CAMP_GRID_H, SKY], [0, 14, CAMP_GRID_W, 10, SKY_LOW]];
	// a camp that has been fed more nights has more stars out over it
	const stars = Math.min(STARS.length, 4 + Math.floor(earned / 6));
	for (let i = 0; i < stars; i++) rects.push([STARS[i][0], STARS[i][1], 1, 1, "#FFFFFF"]);
	rects.push([54, 4, 5, 5, "#F4F1DE"], [56, 4, 3, 5, "#E9E4C8"]);
	rects.push([0, 24, CAMP_GRID_W, 10, GROUND], [0, 24, CAMP_GRID_W, 1, GROUND_TOP]);
	return rects;
}

export function tentRects(): PixelRect[] {
	const rects: PixelRect[] = [];
	// a tent 13 wide and 10 tall: rows narrow towards the top
	for (let row = 0; row < 10; row++) {
		const half = Math.round(1 + row * 0.6);
		rects.push([25 + 6 - half, 14 + row, half * 2 + 1, 1, row % 2 === 0 ? "#2F7F86" : "#38929A"]);
	}
	rects.push([25 + 5, 14 + 5, 3, 5, "#10272B"]);
	rects.push([25 + 6, 12, 1, 3, WOOD]);
	return rects;
}

export function wallRects(level: number): PixelRect[] {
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

export function towerRects(level: number): PixelRect[] {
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

export function fireRects(level: number): PixelRect[] {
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

export function flagRects(level: number): PixelRect[] {
	const x = 60;
	const base = 24;
	if (level <= 0) return [[x, base - 8, 1, 8, WOOD_DARK]];
	const pole: PixelRect[] = [[x, base - 14, 1, 14, WOOD], [x, base - 15, 1, 1, "#F5C542"]];
	if (level === 1) return [...pole, [x + 1, base - 14, 3, 3, "#3B6FD4"]];
	if (level === 2) return [...pole, [x + 1, base - 14, 3, 5, "#3B6FD4"], [x - 3, base - 14, 3, 5, "#2B4F9E"], [x + 1, base - 14, 3, 1, "#F5C542"]];
	return [...pole, [x + 1, base - 14, 3, 5, "#3B6FD4"], [x - 4, base - 14, 4, 5, "#2B4F9E"], [x - 4, base - 14, 8, 1, "#F5C542"], [x - 3, base - 12, 1, 1, "#FFFFFF"], [x - 2, base - 11, 1, 1, "#FFFFFF"], [x + 2, base - 12, 1, 1, "#FFFFFF"]];
}

const DRAW: Record<BuildingId, (level: number) => PixelRect[]> = { wall: wallRects, tower: towerRects, fire: fireRects, flag: flagRects };

/** Everything in the scene, back to front. */
export function campRects(levels: Record<BuildingId, number>, earned = 0): PixelRect[] {
	return [
		...skyRects(earned),
		...wallRects(levels.wall),
		...tentRects(),
		...fireRects(levels.fire),
		...towerRects(levels.tower),
		...flagRects(levels.flag),
	];
}

/** The rectangles of one building at a level (for its card). */
export function buildingRects(id: BuildingId, level: number): PixelRect[] {
	return DRAW[id](level);
}
