// Made by scripts/spots-art.py: where each piece lies on assets/camp/spots.png, in pixels. Frames stand side by side, two
// pixels apart; each season is one row lower.
export const SPOT_SHEET = [512, 436] as const, SPOT_ROW = 109;
/** left, top, width, height, frames */
export const SPOTS = {
	workshop: [264, 0, 58, 44, 1],
	pikestall: [0, 58, 32, 36, 1],
	firebarrel: [471, 58, 12, 14, 1],
	splinters: [0, 96, 26, 11, 3],
	mound: [410, 58, 44, 15, 1],
	boulder: [286, 58, 32, 25, 1],
	stream: [34, 58, 34, 32, 6],
	tuft: [346, 58, 30, 17, 2],
	cross: [84, 96, 11, 11, 1],
	stump: [97, 96, 18, 10, 1],
	post: [72, 0, 46, 50, 4],
	shield: [456, 58, 13, 15, 1],
	banner: [250, 58, 15, 27, 1],
	sword: [267, 58, 17, 27, 1],
	ring: [197, 96, 9, 9, 1],
	house: [0, 0, 70, 56, 1],
	hare: [117, 96, 14, 10, 5],
	scaffold: [320, 58, 24, 24, 1],
	smithy: [324, 0, 50, 42, 3],
	alarm: [485, 58, 13, 13, 1],
} as const;
export type Spot = keyof typeof SPOTS;
