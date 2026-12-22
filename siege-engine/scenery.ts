import type { Texture } from "pixi.js";
import { textureOf } from "./baker";

// Pictures the renderer draws for itself: mountains, far forests and grass. Everything is seeded, so the land never changes.

const seeded = (seed: number) => () => {
	seed = (seed * 1664525 + 1013904223) >>> 0;
	return seed / 4294967296;
};
const W = 1024, ROW = 128;
const sheet = (w: number, h: number) => {
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	return [canvas, canvas.getContext("2d")!] as const;
};
/** Noise along a line that joins up at both ends of the strip. */
function ridge(random: () => number, octaves: [number, number][]) {
	const waves = octaves.map(([count, size]) => ({ size, points: Array.from({ length: count }, random) }));
	return (x: number) => waves.reduce((sum, { size, points }) => {
		const at = (((x / W) * points.length) % points.length + points.length) % points.length, i = Math.floor(at), f = at - i;
		return sum + (points[i] + (points[(i + 1) % points.length] - points[i]) * f) * size;
	}, 0);
}

export function mountains(): Texture {
	const [canvas, ctx] = sheet(W, ROW * 2);
	const picture = ctx.createImageData(W, ROW * 2);
	const paint = (row: number, seed: number, base: number, peaks: [count: number, height: number, slope: number], octaves: [number, number][], tones: number[][], snow: number) => {
		const random = seeded(seed);
		// real peaks: the highest of many tents at every point, roughened by noise
		const tents = Array.from({ length: peaks[0] }, (_, i) => ({ x: ((i + random() * 0.8) * W) / peaks[0], h: peaks[1] * (0.45 + random() * 0.55), left: peaks[2] * (0.75 + random() * 0.6), right: peaks[2] * (0.75 + random() * 0.6) }));
		const rough = ridge(random, octaves);
		const top = (x: number) => tents.reduce((most, t) => {
			const away = ((((x - t.x + W / 2) % W) + W) % W) - W / 2;
			return Math.max(most, t.h - Math.abs(away) * (away < 0 ? t.left : t.right));
		}, 0) + rough(x);
		const facet = ridge(random, [[128, 7], [57, 9]]);
		for (let x = 0; x < W; x++) {
			const h = Math.round(base + top(x));
			for (let y = Math.max(0, ROW - h); y < ROW; y++) {
				const down = y - (ROW - h);
				// a face turned to the left catches the light; the border between faces runs down the slope
				const slope = top(x + 5 + facet(x + down) * 0.4) - top(x - 5);
				const cut = facet(x + down * 0.9) - 8 + slope * 0.9;
				let tone = cut > 2.5 ? 0 : cut > -2 ? 1 : 2;
				if ((x + y) % 2 && Math.abs(cut) < 1.2) tone = Math.min(2, tone + 1);
				let c = tones[tone];
				if (h > snow && down < (h - snow) * 0.55 + facet(x * 3) * 0.7) c = tone === 2 ? [150, 170, 205] : [226, 234, 244];
				picture.data.set([c[0], c[1], c[2], 255], ((y + row * ROW) * W + x) * 4);
			}
		}
	};
	paint(0, 41, 20, [9, 84, 0.72], [[23, 9], [61, 7], [170, 4]], [[132, 144, 166], [104, 116, 142], [80, 90, 118]], 74);
	paint(1, 97, 22, [15, 38, 0.42], [[37, 8], [90, 5]], [[104, 126, 122], [82, 104, 106], [62, 82, 90]], 999);
	ctx.putImageData(picture, 0, 0);
	return textureOf(canvas, true);
}

/** Two rows of trees stamped from the game's own oak and pine. */
export function forests(pine: HTMLImageElement, oak: HTMLImageElement): Texture {
	const [canvas, ctx] = sheet(W, ROW * 2);
	const stamp = (row: number, seed: number, step: number, size: [number, number], dark: string, floor: number) => {
		const random = seeded(seed);
		const [layer, to] = sheet(W, ROW);
		to.imageSmoothingEnabled = true;
		to.imageSmoothingQuality = "high";
		for (let x = -30; x < W; x += step * (0.6 + random() * 0.8)) {
			const art = random() < 0.68 ? pine : oak;
			const h = Math.round(size[0] + random() * size[1]), w = Math.round((h * art.naturalWidth) / art.naturalHeight);
			// a tree over the seam is stamped at both ends
			for (const at of [x, x + W, x - W]) if (at > -w && at < W) to.drawImage(art, Math.round(at), ROW - h - floor + Math.round(random() * 2), w, h);
		}
		const picture = to.getImageData(0, 0, W, ROW);
		for (let i = 3; i < picture.data.length; i += 4) picture.data[i] = picture.data[i] > 110 ? 255 : 0;
		to.putImageData(picture, 0, 0);
		to.globalCompositeOperation = "source-atop";
		to.fillStyle = dark;
		to.fillRect(0, 0, W, ROW);
		to.globalCompositeOperation = "destination-over";
		to.fillStyle = row ? "#22352f" : "#33494a";
		to.fillRect(0, ROW - floor - 12, W, floor + 12);
		ctx.drawImage(layer, 0, row * ROW);
	};
	stamp(0, 7, 13, [34, 26], "rgba(48,74,78,0.62)", 6);
	stamp(1, 23, 21, [52, 36], "rgba(26,46,44,0.5)", 6);
	return textureOf(canvas, true);
}

export type Season = "spring" | "summer" | "autumn" | "winter";
const GRASS: Record<Season, string[]> = {
	spring: ["#2f5a35", "#4b8240", "#79ab4c", "#a9cc62"],
	summer: ["#2c5230", "#4a7a3a", "#7a9c42", "#b5b653"],
	autumn: ["#5a4326", "#8a6430", "#b58a3c", "#d3ac55"],
	winter: ["#5f7488", "#8fa6b8", "#c4d3df", "#eef4f8"],
};
export const GRASS_BENDS = [-2, -1, 0, 1, 2];
/** Tufts of the foreground: [kind][bend]. Tall kinds come first. */
export function grass(season: Season): Texture[][] {
	const random = seeded(311);
	const tones = GRASS[season] ?? GRASS.summer;
	return Array.from({ length: 8 }, (_, kind) => {
		const tall = kind < 3 ? 11 : kind < 6 ? 7 : 5;
		const blades = Array.from({ length: 5 + Math.floor(random() * 5) }, () => ({ x: 4 + random() * 10, h: Math.max(2, tall * (0.45 + random() * 0.55)), lean: (random() - 0.5) * 3, tone: Math.floor(random() * 3) }));
		return GRASS_BENDS.map((bend) => {
			const [canvas, ctx] = sheet(18, 14);
			for (const b of [...blades].sort((p, q) => p.tone - q.tone)) for (let y = 0; y < b.h; y++) {
				const up = y / b.h;
				ctx.fillStyle = tones[Math.min(3, b.tone + (up > 0.7 ? 1 : 0))];
				ctx.fillRect(Math.round(b.x + b.lean * up * up + bend * up ** 1.6 * (b.h / 8)), 13 - y, 1, 1);
			}
			return textureOf(canvas);
		});
	});
}

/** A soft vertical veil: the air between the near forest and the village. */
export function veil(): Texture {
	const [canvas, ctx] = sheet(4, 128);
	for (let y = 0; y < 128; y++) for (let x = 0; x < 4; x++) {
		const dither = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]][y % 4][x] / 16;
		const alpha = Math.floor((y / 128) ** 1.4 * 7 + dither) / 7;
		ctx.fillStyle = `rgba(255,255,255,${alpha})`;
		ctx.fillRect(x, y, 1, 1);
	}
	return textureOf(canvas, true);
}
