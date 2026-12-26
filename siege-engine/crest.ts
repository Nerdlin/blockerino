import { fieldAt, SYMBOLS, tincture, type Crest } from "@/constants/Crest";
import { CREST_CLOTH, type Cloth } from "@/constants/CrestCloth";
import { SYMBOLS_16, SYMBOLS_7 } from "@/constants/CrestSymbols";

// The coat of arms on the cloth of a picture. The field is dyed at the size of the art, fold by fold, before the picture is
// brought to the grid; the symbol is set afterwards, one pixel of it to one pixel of the grid, so it is never scaled.

export type Pixels = { data: Uint8ClampedArray; width: number; height: number };

const NAMES = Object.keys(CREST_CLOTH);
const FILE = new RegExp(`(${NAMES.join("|")})(\\.[0-9a-f]+)?\\.png`);
/** The picture of the camp behind this address, if some of it is cloth. */
export const clothName = (url: string): string | undefined => (url.startsWith("data:") ? undefined : FILE.exec(url)?.[1]);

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
			const color = colors[pair ? (u < .5 ? 0 : 1) : fieldAt(crest.division, u, v)];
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

/** Sets the symbol on a picture already on the grid, cut from `crop` of the art. Too small a cloth shows only its colours. */
export function charge(picture: Pixels, name: string, map: Pixels, crest: Crest, crop: { x: number; y: number; w: number; h: number }) {
	const kx = picture.width / crop.w, ky = picture.height / crop.h;
	const color = tincture(crest.c), n = SYMBOLS.indexOf(crest.symbol);
	for (const piece of CREST_CLOTH[name] ?? []) {
		const [left, top, w, h, mx, my, pair] = piece;
		if (pair || left >= crop.x + crop.w || left + w <= crop.x || top >= crop.y + crop.h || top + h <= crop.y) continue;
		const size = w * kx >= 18 && h * ky >= 18 ? 16 : w * kx >= 7.5 && h * ky >= 8 ? 7 : 0;
		if (!size) continue;
		const [cx, cy] = middle(piece, map);
		const x0 = Math.round((left + cx - crop.x) * kx - size / 2), y0 = Math.round((top + cy - crop.y) * ky - size / 2);
		const rows = (size === 16 ? SYMBOLS_16 : SYMBOLS_7)[n];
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

