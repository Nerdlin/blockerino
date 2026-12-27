import { fieldAt, SYMBOLS, tincture, type Crest } from "@/constants/Crest";
import { CREST_CLOTH, type Cloth } from "@/constants/CrestCloth";
import { SYMBOLS_11, SYMBOLS_16, SYMBOLS_28, SYMBOLS_7 } from "@/constants/CrestSymbols";

// The coat of arms on the cloth of a picture. The field is dyed at the size of the art, fold by fold, before the picture is
// brought to the grid; the symbol is set afterwards, one pixel of it to one pixel of the grid, so it is never scaled.

export type Pixels = { data: Uint8ClampedArray; width: number; height: number };

const NAMES = Object.keys(CREST_CLOTH);
const FILE = new RegExp(`(${NAMES.join("|").replace(/\//g, "(?:[\\\\/_]|%2F)")})(\\.[0-9a-f]+)?\\.png`, "i");
/** The picture of the camp behind this address, if some of it is cloth. */
export const clothName = (url: string): string | undefined => (url.startsWith("data:") ? undefined : FILE.exec(url)?.[1].replace(/^grid(?:[\\_]|%2F)/i, "grid/"));

/** A bought look of the banner keeps the emblem it was sold with until the player makes a coat of arms of their own. */
export const bears = (name: string, own: boolean) => own || !/^flag-(?!classic)/.test(name);

const tone = (color: readonly number[], shade: number, c: number) => Math.min(255, Math.round(color[c] * shade));

/** Dyes the cloth in the picture itself; `map` is assets/camp/crest-cloth.png. */
export function dye(picture: Pixels, name: string, map: Pixels, crest: Crest) {
	const colors = [tincture(crest.a), tincture(crest.b)];
	for (const [left, top, w, h, mx, my, pair] of CREST_CLOTH[name] ?? [])
		for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
			const from = ((my + y) * map.width + mx + x) * 4;
			if (!map.data[from + 3]) continue;
			const u = map.data[from + 1] / 255, v = map.data[from + 2] / 255;
			// a shield four pixels wide has no room for a sign: a dab of its colour stands for it
			const color = pair === 4 && Math.abs(u - .5) < .3 && Math.abs(v - .45) < .2 ? tincture(crest.c) : colors[pair === 1 || pair === 5 ? (u < .5 ? 0 : 1) : fieldAt(crest.division, u, v)];
			const to = ((top + y) * picture.width + left + x) * 4;
			for (let c = 0; c < 3; c++) picture.data[to + c] = tone(color, map.data[from] / 100, c);
		}
}

/** The middle of the field in pixels of the piece: on a waving banner it goes with the wave. */
function middle([, , w, h, mx, my]: Cloth, map: Pixels): [number, number] {
	let n = 0, sx = 0, sy = 0;
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		const i = ((my + y) * map.width + mx + x) * 4;
		if (!map.data[i + 3] || Math.abs(map.data[i + 1] - 128) > 40 || Math.abs(map.data[i + 2] - 128) > 40) continue;
		n++; sx += x + .5; sy += y + .5;
	}
	return n ? [sx / n, sy / n] : [w / 2, h / 2];
}

/** The largest signs a cloth of this size has room for, with some of the field round them; none on a rag. */
const marks = (w: number, h: number) => w >= 32 && h >= 34 ? SYMBOLS_28 : w >= 21 && h >= 18 ? SYMBOLS_16 : w >= 13 && h >= 13 ? SYMBOLS_11 : w >= 7.5 && h >= 8 ? SYMBOLS_7 : undefined;

/** The sign on a cloth drawn one to one: every pixel of it knows its place on the still cloth, so the sign lies in the folds and goes with them. */
function laid(picture: Pixels, [left, top, w, h, mx, my, , sink = 1, first = 0, room = h]: Cloth, map: Pixels, sign: number, color: readonly number[], crop: { x: number; y: number }) {
	const still = h - sink, rows = marks(w, room)?.[sign], size = rows?.length ?? 0;
	if (!rows) return;
	// the last rows of the piece are those a column may sink by
	const x0 = Math.floor((w - size) / 2), y0 = first + Math.floor((room - size) / 2);
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		const from = ((my + y) * map.width + mx + x) * 4;
		if (!map.data[from + 3]) continue;
		const sx = Math.floor(map.data[from + 1] / 255 * w) - x0, sy = Math.floor(map.data[from + 2] / 255 * still) - y0;
		if (sx < 0 || sy < 0 || sx >= size || sy >= size || !((rows[sy] >> (size - 1 - sx)) & 1)) continue;
		const px = Math.round(left + x - crop.x), py = Math.round(top + y - crop.y);
		if (px < 0 || py < 0 || px >= picture.width || py >= picture.height) continue;
		const to = (py * picture.width + px) * 4, shade = (100 + map.data[from]) / 200;
		for (let c = 0; c < 3; c++) picture.data[to + c] = tone(color, shade, c);
		picture.data[to + 3] = 255;
	}
}

/** Sets the symbol on a picture already on the grid, cut from `crop` of the art. Too small a cloth shows only its colours. */
export function charge(picture: Pixels, name: string, map: Pixels, crest: Crest, crop: { x: number; y: number; w: number; h: number }) {
	const kx = picture.width / crop.w, ky = picture.height / crop.h;
	const color = tincture(crest.c), n = SYMBOLS.indexOf(crest.symbol);
	for (const piece of CREST_CLOTH[name] ?? []) {
		const [left, top, w, h, mx, my, pair] = piece;
		if (pair === 1 || pair === 3 || pair === 4 || left >= crop.x + crop.w || left + w <= crop.x || top >= crop.y + crop.h || top + h <= crop.y) continue;
		// a sail bears its stripes and one sign in the middle of them, no wider than a third of it
		const set = pair === 5 ? (w * kx >= 72 && h * ky >= 44 ? SYMBOLS_28 : SYMBOLS_16) : marks(w * kx, h * ky), size = set?.[n].length ?? 0;
		if (!set) continue;
		if (pair === 2) { laid(picture, piece, map, n, color, crop); continue; }
		const [cx, cy] = pair === 5 ? [w / 2, h * .45] : middle(piece, map);
		const x0 = Math.round((left + cx - crop.x) * kx - size / 2), y0 = Math.round((top + cy - crop.y) * ky - size / 2);
		const rows = set[n];
		for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
			if (!((rows[y] >> (size - 1 - x)) & 1)) continue;
			const px = x0 + x, py = y0 + y;
			if (px < 0 || py < 0 || px >= picture.width || py >= picture.height) continue;
			// the pixel of the cloth under it gives it its fold, and where there is no cloth there is no symbol
			const sx = Math.floor((px + .5) / kx + crop.x) - left, sy = Math.floor((py + .5) / ky + crop.y) - top;
			if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
			const from = ((my + sy) * map.width + mx + sx) * 4;
			if (!map.data[from + 3]) continue;
			const to = (py * picture.width + px) * 4;
			// half of the fold: a sign seven pixels high is lost in the whole of it
			const shade = (100 + map.data[from]) / 200;
			for (let c = 0; c < 3; c++) picture.data[to + c] = tone(color, shade, c);
			picture.data[to + 3] = 255;
		}
	}
}

