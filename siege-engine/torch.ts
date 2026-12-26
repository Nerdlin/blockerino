import { textureOf } from "./baker";
import { flame } from "./brush";
import { px } from "./grid";
import { Rectangle, Texture } from "pixi.js";

// The torch the rider holds by night: a stick with a wrapped head, drawn here pixel by pixel, and a flame of the brush. While he
// stands it burns straight up and black strokes of smoke curl off it; the faster he goes, the further it is blown back behind
// him, and at a gallop it is a slanting rag of fire that leaves no smoke.

const INK: Record<string, string> = { r: "#c8401c", c: "#5a3a2c", C: "#8a6048", s: "#c08a4e", S: "#6a4228" };

const STICK = [
	".r.Cc.r",
	"rCCcccr",
	".CCccS.",
	".CccSc.",
	"..csS..",
	"..ssS..",
	"..ssS..",
	"..ssS..",
	"..ssS..",
	"..ssS..",
	"..ssS..",
	"..ssS..",
	"..sSS..",
];

/** pixels the tip of the flame is blown back, one strip for each */
const BLOWN = [0, 3, 6, 9].map(px);
const FRAMES = 8;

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
export const TORCH = { reach: px(6), fist: px(22), /** from the fist up to where the flame begins */ wick: px(9) } as const;
/** `flames` by how far they are blown back, drawn for a rider who goes east; `foot` is the column of a strip its flame stands on. */
export type TorchArt = { stick: Texture; flames: { frames: Texture[]; foot: number }[] };
export const torchArt = (): TorchArt => ({ stick: draw(STICK), flames: BLOWN.map((back, i) => {
	const s = flame(px(back ? 6 : 7), px(back ? 13 : 12), FRAMES, 11 + i, { lean: -back, soot: i < 2 });
	const canvas = document.createElement("canvas");
	canvas.width = s.w * s.frames;
	canvas.height = s.h;
	canvas.getContext("2d")!.putImageData(new ImageData(s.data as Uint8ClampedArray<ArrayBuffer>, canvas.width, canvas.height), 0, 0);
	const { source } = textureOf(canvas);
	return { frames: Array.from({ length: s.frames }, (_, f) => new Texture({ source, frame: new Rectangle(f * s.w, 0, s.w, s.h) })), foot: (s.w - 1) / 2 };
}) });
/** Which strip goes with a speed, cells a second. */
export const blownBy = (speed: number) => Math.min(BLOWN.length - 1, Math.max(0, (Math.abs(speed) - 1.5) / 3));
