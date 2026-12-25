import { textureOf } from "./baker";
import type { Texture } from "pixi.js";

// The torch the rider holds by night, drawn here pixel by pixel: a stick with a wrapped head, and a flame of four frames.

const INK: Record<string, string> = { w: "#fff6d0", y: "#ffd24a", o: "#ff8a22", r: "#c8401c", c: "#5a3a2c", C: "#8a6048", s: "#c08a4e", S: "#6a4228" };

const STICK = [
	"rCccr",
	".Ccc.",
	".cSc.",
	"..sS.",
	"..sS.",
	"..sS.",
	"..sS.",
	"..sS.",
	"..sS.",
	"..sS.",
];

const FLAMES = [
	["....o....", "....o....", "...oo....", "...oyo...", "..oyyoo..", ".ooywyo..", ".oywwyoo.", ".oywwwyo.", ".royywyor", "..rooyor."],
	["......r..", ".....o...", "....oo...", "...oyo.r.", "...oyyo..", "..oywyoo.", ".ooywwyo.", ".oywwwyo.", ".royywyor", "..royoor."],
	["..r......", "...o.....", "...oo....", "..ooyo...", "..oyyyo..", ".ooywyyo.", ".oyywwyo.", ".oywwwyo.", ".royywyor", "..rooyor."],
	[".........", ".....o...", "....oo...", ".r.oyo...", "..ooyyo..", "..oyywoo.", ".oywwyyo.", ".oywwwyo.", ".royywyor", "..royoor."],
];

function draw(rows: readonly string[]): Texture {
	const canvas = document.createElement("canvas");
	canvas.width = rows[0].length;
	canvas.height = rows.length;
	const ctx = canvas.getContext("2d")!;
	rows.forEach((row, y) => [...row].forEach((ink, x) => {
		if (ink === ".") return;
		ctx.fillStyle = INK[ink];
		ctx.fillRect(x, y, 1, 1);
	}));
	return textureOf(canvas);
}

/** How far in front of the middle of the rider the fist is, and how high above the ground on the chestnut's back, pixels. */
export const TORCH = { reach: 6, fist: 22 } as const;
export type TorchArt = { stick: Texture; flames: Texture[] };
export const torchArt = (): TorchArt => ({ stick: draw(STICK), flames: FLAMES.map(draw) });
