import type { PixelRect } from "./CampArt";
import type { CampState } from "./Camp";

// The people and the monsters of the camp (drawn and moved by components/CampLife.tsx). Sprites are small pixel pictures
// given as rows of letters; how many of each there are comes from how far the camp has come and how close the night is.

export interface Sprite {
	rows: readonly string[];
	palette: Readonly<Record<string, string>>;
}

/** The rectangles of a sprite, one per horizontal run of one colour. */
export function spriteRects(sprite: Sprite): PixelRect[] {
	const rects: PixelRect[] = [];
	sprite.rows.forEach((row, y) => {
		let x = 0;
		while (x < row.length) {
			const cell = row[x];
			const color = sprite.palette[cell];
			if (cell === "." || !color) {
				x += 1;
				continue;
			}
			let end = x + 1;
			while (end < row.length && row[end] === cell) end += 1;
			rects.push([x, y, end - x, 1, color]);
			x = end;
		}
	});
	return rects;
}

export function spriteSize(sprite: Sprite): { w: number; h: number } {
	return { w: Math.max(...sprite.rows.map((row) => row.length)), h: sprite.rows.length };
}

const TUNICS = ["#3B82F6", "#E8590C", "#4ADE80", "#B57CFF", "#FACC15", "#F472B6"] as const;

// Every figure has two frames: the legs apart and the legs together, shown in turn while it walks.

/** A villager (tunic colour by number): [legs apart, legs together]. */
export function villagerFrames(index: number): [Sprite, Sprite] {
	const palette = { h: "#F2C9A0", t: TUNICS[index % TUNICS.length], l: "#3B2A1E" };
	return [
		{ rows: [".hh.", ".hh.", "tttt", "tttt", ".tt.", "l..l", "l..l"], palette },
		{ rows: [".hh.", ".hh.", "tttt", "tttt", ".tt.", ".ll.", ".ll."], palette },
	];
}

export function villagerSprite(index: number): Sprite {
	return villagerFrames(index)[0];
}

const KNIGHT_PALETTE = { g: "#A9B1C4", s: "#F2C9A0", a: "#7A8294", l: "#3B2A1E", w: "#E2E8F0" };
/** A guard with a helmet and a sword. */
export const KNIGHT_FRAMES: [Sprite, Sprite] = [
	{ rows: [".gg..", "gggg.", ".ss.w", "aaaaw", "aaaa.", ".aa..", "l..l.", "l..l."], palette: KNIGHT_PALETTE },
	{ rows: [".gg..", "gggg.", ".ss.w", "aaaaw", "aaaa.", ".aa..", ".ll..", ".ll.."], palette: KNIGHT_PALETTE },
];
export const KNIGHT_SPRITE: Sprite = KNIGHT_FRAMES[0];

const ARCHER_PALETTE = { h: "#F2C9A0", t: "#2F9E5B", l: "#3B2A1E", b: "#B8793B" };
/** An archer with a bow, short enough to stand on the tower. */
export const ARCHER_SPRITE: Sprite = { rows: [".hh.b", ".hh.b", "tttb.", "tttb.", ".ll.b"], palette: ARCHER_PALETTE };

const MONSTER_PALETTE = { m: "#4B2A63", E: "#FF3B3B" };
/** A creature of the night: [legs apart, legs together]. */
export const MONSTER_FRAMES: [Sprite, Sprite] = [
	{ rows: [".m...m.", ".mmmmm.", "mmEmEmm", "mmmmmmm", ".mmmmm.", "m.m.m.m"], palette: MONSTER_PALETTE },
	{ rows: [".m...m.", ".mmmmm.", "mmEmEmm", "mmmmmmm", ".mmmmm.", ".m.m.m."], palette: MONSTER_PALETTE },
];
export const MONSTER_SPRITE: Sprite = MONSTER_FRAMES[0];

/** Villagers in a camp: one to start with, another for about every fifteen stones the camp has earned, three at most. */
export function residentCount(camp: Pick<CampState, "earned">): number {
	return Math.min(3, 1 + Math.floor(Math.max(0, camp.earned) / 15));
}

/** Knights on patrol by the wall: one from its first level, two from its fourth. */
export function knightCount(camp: Pick<CampState, "levels">): number {
	return camp.levels.wall <= 0 ? 0 : camp.levels.wall >= 4 ? 2 : 1;
}

/** Archers on top of the tower: one from its first level, two from its fourth. */
export function archerCount(camp: Pick<CampState, "levels">): number {
	return camp.levels.tower <= 0 ? 0 : camp.levels.tower >= 4 ? 2 : 1;
}

/** The row an archer stands on at the top of the tower, by tower level (the look changes with it, see CampArt). */
export function towerPerchRow(level: number): number {
	return level <= 1 ? 12 : level === 2 ? 9 : 6;
}

/** How close the next night is: 0 right after one, 1 on the move before the next. */
export function threatOf(movesToNight: number, interval: number): number {
	if (!(interval > 0) || !Number.isFinite(movesToNight)) return 0;
	return Math.max(0, Math.min(1, 1 - movesToNight / interval));
}

/** Monsters gathering at the wall: none until the night is half a wait away, then up to four. */
export function monsterCount(threat: number): number {
	if (!(threat > 0.5)) return 0;
	return Math.min(4, 1 + Math.floor((Math.min(1, threat) - 0.5) * 7));
}
