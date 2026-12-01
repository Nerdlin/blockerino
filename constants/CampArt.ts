import { defaultStyles, type BuildingId, type CampStyles, type StyleId } from "./Camp";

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
// A look is one set of art for a building at all six levels: the level's own shapes, recoloured, with a few extra pixels of
// its own from level 3 on (spikes on the dark wall, icicles on the frost one). The same code draws every level, so a look
// cannot lose a level.

const STONE_C = STONE;
const SWAPS: Record<Exclude<StyleId, "classic">, Record<string, string>> = {
	// dark fantasy: black stone, violet fire, blood-red cloth, silver where there was gold
	dark: {
		[STONE_C]: "#3A2F4A", [STONE_DARK]: "#241C33", [STONE_LIGHT]: "#5A4A75",
		[WOOD]: "#3B2A2A", [WOOD_DARK]: "#241818", [WOOD_LIGHT]: "#5A3A3A",
		[FLAME_OUTER]: "#6D28D9", [FLAME_MID]: "#A855F7", [FLAME_CORE]: "#E9D5FF",
		"#A0462E": "#4A1D5C", "#3B6FD4": "#9B1C1C", "#2B4F9E": "#4C0F0F",
		"#F5C542": "#C7CAD6", "#B8860B": "#6B7280", "#10172A": "#0A0612", "#1B2440": "#1A1026",
	},
	// frost: pale ice, cyan fire, white-blue cloth
	frost: {
		[STONE_C]: "#9CC5E8", [STONE_DARK]: "#5B86B0", [STONE_LIGHT]: "#DDF1FF",
		[WOOD]: "#B6CFE3", [WOOD_DARK]: "#7390AB", [WOOD_LIGHT]: "#DDF1FF",
		[FLAME_OUTER]: "#38BDF8", [FLAME_MID]: "#7DD3FC", [FLAME_CORE]: "#F0F9FF",
		"#A0462E": "#7DD3FC", "#3B6FD4": "#22D3EE", "#2B4F9E": "#0E7490",
		"#F5C542": "#E0F2FE", "#B8860B": "#7DD3FC", "#10172A": "#0B2540", "#1B2440": "#12335A",
	},
};

/** The extra pixels a look adds to a building at a level (the shapes of the level itself are drawn first). */
function extras(building: BuildingId, style: Exclude<StyleId, "classic">, level: number): PixelRect[] {
	const base = 24;
	const rects: PixelRect[] = [];
	if (style === "dark") {
		const spike = "#241C33";
		const glow = "#A855F7";
		if (building === "wall") {
			if (level >= 3) for (const x of [2, 6, 10, 14, 18]) rects.push([x, base - 13, 1, 2, spike]);
			if (level >= 5) rects.push([6, base - 5, 1, 2, glow], [16, base - 5, 1, 2, glow], [11, base - 4, 1, 1, "#E9D5FF"]);
		} else if (building === "tower") {
			const x = 46;
			if (level >= 3) rects.push([x - 2, base - 23, 1, 3, spike], [x + 8, base - 23, 1, 3, spike]);
			if (level >= 5) rects.push([x + 3, base - 9, 1, 1, "#E9D5FF"], [x + 5, base - 9, 1, 1, "#E9D5FF"]);
		} else if (building === "fire") {
			const x = 39;
			if (level >= 4) rects.push([x + 2, base - 15, 1, 1, "#E9D5FF"], [x + 5, base - 12, 1, 1, glow]);
		} else if (level >= 1) {
			const x = 60;
			rects.push([x + 1, base - 13, 3, 2, "#E5E7EB"], [x + 1, base - 12, 1, 1, "#4C0F0F"], [x + 3, base - 12, 1, 1, "#4C0F0F"]);
		}
	} else {
		const ice = "#DDF1FF";
		const snow = "#F0F9FF";
		if (building === "wall") {
			if (level >= 3) for (const x of [4, 8, 12, 16, 20]) rects.push([x, base - 8, 1, 2, ice]);
			if (level >= 5) rects.push([2, base - 10, 21, 1, snow]);
		} else if (building === "tower") {
			const x = 46;
			if (level >= 3) for (const dx of [0, 3, 6, 8]) rects.push([x + dx, base - 17, 1, 2, ice]);
			if (level >= 5) rects.push([x - 2, base - 21, 3, 1, snow], [x + 6, base - 21, 3, 1, snow]);
		} else if (building === "fire") {
			const x = 39;
			if (level >= 4) rects.push([x - 3, base - 3, 1, 2, ice], [x + 8, base - 3, 1, 2, ice]);
		} else if (level >= 3) {
			const x = 60;
			rects.push([x - 4, base - 8, 1, 2, ice], [x - 1, base - 8, 1, 2, ice]);
		}
	}
	return rects;
}

function styled(building: BuildingId, style: StyleId, level: number, rects: PixelRect[]): PixelRect[] {
	if (style === "classic" || !SWAPS[style]) return rects;
	const swaps = SWAPS[style];
	return [...rects.map((rect) => (swaps[rect[4]] ? ([rect[0], rect[1], rect[2], rect[3], swaps[rect[4]]] as const) : rect)), ...extras(building, style, level)];
}

export const wallRects = (level: number, style: StyleId = "classic"): PixelRect[] => styled("wall", style, level, wallBuilt(level));
export const towerRects = (level: number, style: StyleId = "classic"): PixelRect[] => styled("tower", style, level, towerBuilt(level));
export const fireRects = (level: number, style: StyleId = "classic"): PixelRect[] => styled("fire", style, level, fireBuilt(level));
export const flagRects = (level: number, style: StyleId = "classic"): PixelRect[] => styled("flag", style, level, flagBuilt(level));

const DRAW: Record<BuildingId, (level: number, style?: StyleId) => PixelRect[]> = { wall: wallRects, tower: towerRects, fire: fireRects, flag: flagRects };

/** Everything in the scene, back to front. */
export function campRects(levels: Record<BuildingId, number>, earned = 0, styles: CampStyles = defaultStyles()): PixelRect[] {
	return [
		...skyRects(earned),
		...wallRects(levels.wall, styles.wall),
		...tentRects(),
		...fireRects(levels.fire, styles.fire),
		...towerRects(levels.tower, styles.tower),
		...flagRects(levels.flag, styles.flag),
	];
}

/** The rectangles of one building at a level in a look (for its card). */
export function buildingRects(id: BuildingId, level: number, style: StyleId = "classic"): PixelRect[] {
	return DRAW[id](level, style);
}
