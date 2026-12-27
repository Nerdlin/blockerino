// Written by scripts/chronicle_art.py: the pictures of the chronicle on one sheet, and where each of them is, in pixels of the game.
export const CHRONICLE_SHEET = { src: require("../assets/camp/chronicle.png"), w: 256, h: 458 };
export const CHRONICLE_CUTS = {
	raider: [193, 388, 18, 24],
	mask: [144, 388, 19, 25],
	flyer: [47, 388, 31, 41],
	brute: [0, 388, 46, 47],
	hunter: [79, 388, 49, 38],
	colossus: [85, 115, 98, 105],
	fire: [223, 388, 16, 22],
	ice: [240, 388, 16, 22],
	bolt: [0, 436, 16, 22],
	gold: [17, 436, 16, 22],
	watch: [164, 388, 15, 25],
	guard: [129, 388, 14, 28],
	baker: [212, 388, 10, 24],
	groom: [180, 388, 12, 25],
	altar: [0, 310, 144, 77],
	crypt: [0, 0, 180, 114],
	monolith: [0, 115, 84, 106],
	healer: [145, 310, 109, 64],
	dock: [0, 222, 114, 87],
} as const;
