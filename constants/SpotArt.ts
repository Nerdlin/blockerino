// Made by scripts/spots-art.py: where each piece lies on assets/camp/spots.png, in pixels. Frames stand side by side, two
// pixels apart; each season is one row lower.
export const SPOT_SHEET = [512, 416] as const, SPOT_ROW = 104;
/** left, top, width, height, frames */
export const SPOTS = {
	mound: [376, 58, 44, 15, 1],
	boulder: [252, 58, 32, 25, 1],
	stream: [0, 58, 34, 32, 6],
	tuft: [312, 58, 30, 17, 2],
	cross: [452, 58, 11, 11, 1],
	stump: [465, 58, 18, 10, 1],
	post: [72, 0, 46, 50, 4],
	shield: [422, 58, 13, 15, 1],
	banner: [216, 58, 15, 27, 1],
	sword: [233, 58, 17, 27, 1],
	ring: [80, 92, 9, 9, 1],
	house: [0, 0, 70, 56, 1],
	hare: [0, 92, 14, 10, 5],
	scaffold: [286, 58, 24, 24, 1],
	smithy: [264, 0, 50, 42, 3],
	alarm: [437, 58, 13, 13, 1],
} as const;
export type Spot = keyof typeof SPOTS;
