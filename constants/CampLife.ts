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

/** How a walking figure is dressed. The figures are built from limbs that swing (components/CampLife.tsx), not from frames. */
export type WalkerLook = {
	skin: string;
	hair: string;
	cloak: string;
	cloakDark: string;
	legs: string;
	legsDark: string;
	boots: string;
	/** hair: bare head; hood: pulled over it; hat: wide brim; helm: a knight's helmet with a plume */
	head: "hair" | "hood" | "hat" | "helm";
	headColor: string;
	tool: "none" | "staff" | "spear" | "lantern" | "bow";
	/** the tabard or sash over the cloak */
	trim: string;
};

const SKIN = "#E8B88A";
// Wanderers in the dress of the night: a hooded traveller, a woodcutter, a lantern bearer, a pilgrim, a builder, a herder.
const VILLAGERS: readonly WalkerLook[] = [
	{ skin: SKIN, hair: "#3A2A1E", cloak: "#6E5E4C", cloakDark: "#4A3F32", legs: "#3A3A44", legsDark: "#26262E", boots: "#1B1410", head: "hood", headColor: "#574A3B", tool: "staff", trim: "#B89B5E" },
	{ skin: SKIN, hair: "#5A3A22", cloak: "#8A6B4A", cloakDark: "#5E4731", legs: "#4A3A2E", legsDark: "#2F241C", boots: "#1B1410", head: "hat", headColor: "#4E3A26", tool: "none", trim: "#C9A55A" },
	{ skin: "#D9A67A", hair: "#2B2118", cloak: "#5F6B58", cloakDark: "#424B3E", legs: "#3B3A2E", legsDark: "#26251C", boots: "#1B1410", head: "hair", headColor: "#2B2118", tool: "lantern", trim: "#9CAF6A" },
	{ skin: "#C98F63", hair: "#1C1612", cloak: "#6A5A6E", cloakDark: "#473D4B", legs: "#2E2A44", legsDark: "#1D1A2E", boots: "#150F12", head: "hood", headColor: "#4F4256", tool: "staff", trim: "#C8B4D8" },
	{ skin: SKIN, hair: "#B07A2B", cloak: "#9A8458", cloakDark: "#6E5E3C", legs: "#46382A", legsDark: "#2D241A", boots: "#1B1410", head: "hat", headColor: "#6E5E3C", tool: "none", trim: "#E8D9A0" },
	{ skin: "#C98F63", hair: "#2B1B12", cloak: "#7A5A5A", cloakDark: "#523C3C", legs: "#3A2C3C", legsDark: "#251B27", boots: "#1B1410", head: "hair", headColor: "#2B1B12", tool: "none", trim: "#E6C6C6" },
];

export function villagerLook(index: number): WalkerLook {
	return VILLAGERS[((index % VILLAGERS.length) + VILLAGERS.length) % VILLAGERS.length];
}

/** An archer of the tower: a green hood and a bow. */
export const ARCHER_LOOK: WalkerLook = {
	skin: SKIN, hair: "#3A2A1E", cloak: "#A5D283", cloakDark: "#628F4E", legs: "#3B3A2E", legsDark: "#26251C", boots: "#1B1410",
	head: "hood", headColor: "#86C65F", tool: "bow", trim: "#F6EFB4",
};

/** A guard of the wall: a white surcoat with a red stripe, a plumed helmet and a spear. */
export const GUARD_LOOK: WalkerLook = {
	skin: SKIN, hair: "#4A3222", cloak: "#D9D6D0", cloakDark: "#9A968F", legs: "#5B6479", legsDark: "#3E4659", boots: "#2A2F3C",
	head: "helm", headColor: "#B8C0D4", tool: "spear", trim: "#B8343A",
};

const ARCHER_PALETTE = { h: "#F2C9A0", t: "#2F9E5B", l: "#3B2A1E", b: "#B8793B" };
/** An archer with a bow, short enough to stand on the tower. */
export const ARCHER_SPRITE: Sprite = { rows: [".hh.b", ".hh.b", "tttb.", "tttb.", ".ll.b"], palette: ARCHER_PALETTE };

const MONSTER_PALETTE = { p: "#3A1B5B", n: "#24113F", m: "#C9BEE6", E: "#FFB02E" };
/** A greedling of the night: a hooded creature with a pale mask and burning eyes. Its legs are drawn apart and swing. */
export const MONSTER_SPRITE: Sprite = {
	rows: ["p.......p", "pp.nnn.pp", ".pnnnnnp.", ".pmmmmmp.", ".pmEmEmp.", ".pmmmmmp.", "..ppppp.."],
	palette: MONSTER_PALETTE,
};

/** Villagers in a camp: one to start with, a second after about twenty-five stones; the scene is small, so no more. */
export function residentCount(camp: Pick<CampState, "earned">): number {
	return Math.min(2, 1 + Math.floor(Math.max(0, camp.earned) / 25));
}

/** A guard on patrol by the wall, from its first level. */
export function knightCount(camp: Pick<CampState, "levels">): number {
	return camp.levels.wall <= 0 ? 0 : 1;
}

/** An archer on top of the tower, from its first level. */
export function archerCount(camp: Pick<CampState, "levels">): number {
	return camp.levels.tower <= 0 ? 0 : 1;
}

/** The row an archer stands on at the top of the tower, by tower level (the look changes with it, see CampArt). */
export function towerPerchRow(level: number): number {
	return [12, 13, 12, 12, 11, 11, 10][Math.max(0, Math.min(6, level))];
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
