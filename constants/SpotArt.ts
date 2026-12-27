// Made by scripts/grid_pass.py (from what scripts/spots-art.py paints): where each piece lies on its sheet, in pixels. Frames
// stand side by side, two pixels apart; each season is one row lower. All of it is eight pixels to a cell.
export const SPOT_SHEET = [512, 1160] as const, SPOT_ROW = 290;
export const HOUSE_SHEET = [512, 1048] as const, HOUSE_ROW = 262;
/** left, top, width, height, frames, pixels to a cell */
export const SPOTS = {
	workshop: [336, 145, 92, 55, 1, 8],
	pikestall: [372, 71, 43, 48, 1, 8],
	firebarrel: [0, 258, 16, 19, 1, 8],
	splinters: [141, 258, 35, 15, 3, 8],
	mound: [358, 221, 59, 20, 1, 8],
	boulder: [52, 221, 43, 33, 1, 8],
	stream: [0, 176, 45, 43, 6, 8],
	tuft: [257, 221, 40, 23, 2, 8],
	cross: [252, 258, 15, 15, 1, 8],
	stump: [269, 258, 24, 13, 1, 8],
	post: [168, 0, 45, 53, 4, 8],
	shield: [341, 221, 15, 21, 1, 8],
	banner: [419, 221, 13, 20, 1, 8],
	sword: [480, 176, 23, 36, 1, 8],
	ring: [101, 205, 9, 9, 1, 8],
	house: [0, 0, 96, 82, 1, 8],
	hare: [295, 258, 19, 13, 5, 8],
	scaffold: [97, 221, 32, 32, 1, 8],
	smithy: [98, 0, 98, 75, 3, 8],
	alarm: [122, 258, 17, 17, 1, 8],
	waterwheel: [0, 126, 48, 48, 6, 8],
	farmhouse: [0, 84, 88, 59, 2, 8],
	bakery: [0, 145, 82, 58, 4, 8],
	loaf: [112, 205, 11, 7, 1, 8],
	stable: [0, 205, 99, 55, 1, 8],
	tradercamp: [0, 71, 85, 53, 3, 8],
	fish: [430, 258, 17, 12, 2, 8],
	spearline: [452, 176, 12, 37, 2, 8],
	spearbreak: [0, 279, 24, 9, 2, 8],
	rock: [400, 258, 13, 13, 2, 8],
	redbell: [261, 71, 35, 53, 3, 8],
	brokenpier: [282, 176, 83, 40, 1, 8],
	pierwork: [367, 176, 83, 40, 1, 8],
	runes: [0, 0, 40, 69, 4, 8],
	ballista: [131, 221, 40, 32, 3, 8],
	bolt: [52, 279, 21, 9, 1, 8],
	mouse: [75, 279, 15, 9, 2, 8],
	zzz: [434, 221, 19, 20, 3, 8],
	barkmark: [18, 258, 28, 19, 2, 8],
	torch: [78, 258, 9, 19, 4, 8],
	warhorn: [0, 221, 24, 35, 2, 8],
} as const;
export type Spot = keyof typeof SPOTS;
/** what lies on assets/camp/houses.png; the rest is on assets/camp/spots.png */
export const ON_HOUSES: readonly Spot[] = ["workshop", "ring", "house", "smithy", "farmhouse", "bakery", "loaf", "stable"];
