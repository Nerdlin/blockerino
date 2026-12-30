import { frost } from "./frost";
import { Image as Picture } from "react-native";
import { CanvasSource, Texture } from "pixi.js";
import { crestOf, crestSetting } from "@/constants/Crest";
import { PIX, px, RES, SIEGE_CONFIG, selOutFor } from "./config";
import { bears, charge, clothName, dye, type Pixels } from "./crest";
import { EYE } from "./eyes";
import { stackBox, stackKey, type Box } from "./matrix";
import { selOut } from "./selout";
import { shrink } from "./shrink";

// Brings every picture to the one pixel grid of the canvas. The art was drawn at several densities; here each frame is
// redrawn once at the exact size it has on the grid (siege-engine/shrink.ts), and the result is kept as a texture.

export type Crop = { x: number; y: number; w: number; h: number };
export type Spot = { /** 0..1 across the picture */ u: number; v: number };
type Source = { image: HTMLImageElement; /** the picture to draw from: with its black line recoloured, if it had one */ art: HTMLImageElement | HTMLCanvasElement; ready: boolean; soft: boolean; color: [number, number, number]; /** lit windows of each part of the picture that was asked about */ spots?: Map<string, Spot[]>; /** its name, if there is cloth in it that bears the coat of arms */ cloth?: string };
type Baked = { texture: Texture; used: number };

const CLOTH = require("../assets/camp/crest-cloth.png");

const LIMIT = 2600;
/** outfits put together from layers: a few outfits of eight frames */
const STACKS = 96;
export const SWAY = px(3); // pixels to each side
export const FIELD_STEPS = 12;

const canvasOf = (w: number, h: number) => {
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(1, w);
	canvas.height = Math.max(1, h);
	return canvas;
};
export function textureOf(canvas: HTMLCanvasElement, repeat = false, resolution = 1): Texture {
	return new Texture({ source: new CanvasSource({ resource: canvas, resolution, scaleMode: "nearest", addressMode: repeat ? "repeat" : "clamp-to-edge", autoGenerateMipmaps: false }) });
}

export class Baker {
	private sources = new Map<string, Source>();
	private baked = new Map<string, Baked>();
	/** oldest first */
	private stacks = new Map<string, { x: number; y: number; w: number; h: number; url: string }>();
	private frame = 0;
	/** goes up when a picture finishes loading: a still scene has to be drawn again */
	arrivals = 0;
	/** pictures asked for and still on their way */
	pending = 0;
	/** what is cloth in the pictures, and where: assets/camp/crest-cloth.png */
	private cloth?: Pixels;
	/** pictures that came before it did */
	private waiting: (() => void)[] = [];
	private crest = crestOf(crestSetting.get());
	private own = !!crestSetting.get();
	private still = crestSetting.subscribe(() => {
		if (!this.guest) this.arms(crestSetting.get());
	});
	private guest = false;

	constructor() {
		void crestSetting.load();
		const image = new Image();
		const done = () => { this.waiting.forEach((go) => go()); this.waiting = []; };
		image.onload = () => {
			const canvas = canvasOf(image.naturalWidth, image.naturalHeight);
			const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
			ctx.drawImage(image, 0, 0);
			this.cloth = ctx.getImageData(0, 0, canvas.width, canvas.height);
			done();
		};
		// without it the banners keep the colours they were drawn in
		image.onerror = () => { this.cloth = { data: new Uint8ClampedArray(0), width: 0, height: 0 }; done(); };
		image.src = Picture.resolveAssetSource?.(CLOTH)?.uri ?? CLOTH.uri ?? CLOTH;
	}

	/** The camp of another player: his arms are not known here, so his banners are those of the first camps. */
	foreign() {
		this.guest = true;
		this.arms("");
	}

	private arms(raw: string) {
		this.crest = crestOf(raw);
		this.own = !!raw;
		for (const [url, s] of this.sources) if (s.cloth && s.ready) this.outline(s, url);
		this.arrivals++;
	}

	source(url: string): Source | undefined {
		let s = this.sources.get(url);
		if (!s) {
			const image = new Image();
			const fresh: Source = { image, art: image, ready: false, soft: false, color: [1, 0.7, 0.35] };
			s = fresh;
			this.sources.set(url, fresh);
			this.pending++;
			image.onerror = () => { this.pending--; };
			const arrive = () => {
				this.pending--;
				this.inspect(fresh);
				this.outline(fresh, url);
				fresh.ready = true;
				this.arrivals++;
			};
			fresh.cloth = clothName(url);
			image.onload = () => { if (fresh.cloth && !this.cloth) this.waiting.push(arrive); else arrive(); };
			image.src = url;
		}
		return s.ready ? s : undefined;
	}

	/**
	 * One frame of a figure made of several sheets, put together at the size of the art and outlined once, so no layer has
	 * a line, a rounding or an edge of its own. `dx`, `dy` move each frame of `fw` x `fh` art pixels; bottom layer first.
	 * The picture is then asked for like any other, by the name returned. Facing is the sprite's mirroring, not another picture.
	 */
	stack(urls: readonly string[], dx: readonly number[], dy: readonly number[], fw: number, fh: number, frame: number, /** the frame of the layers above the first */ rest = frame, /** each layer's own frame, when one sheet is larger than the others */ wide?: readonly number[], high?: readonly number[]): (Box & { url: string }) | undefined {
		const url = stackKey(urls, dx, dy, frame) + (rest === frame ? "" : "|" + rest);
		const known = this.stacks.get(url);
		if (known) {
			this.stacks.delete(url);
			this.stacks.set(url, known);
			return known;
		}
		const layers = urls.map((u) => this.source(u));
		if (layers.some((s) => !s)) return undefined;
		const box = stackBox(dx, dy, fw, fh);
		const canvas = canvasOf(box.w, box.h);
		const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
		ctx.imageSmoothingEnabled = false;
		layers.forEach((s, i) => {
			const w = wide?.[i] ?? fw, h = high?.[i] ?? fh;
			ctx.drawImage(s!.image, (i ? rest : frame) * w, 0, w, h, dx[i] - box.x, dy[i] - box.y, w, h);
		});
		const soft = layers.some((s) => s!.soft);
		if (!soft) {
			const picture = ctx.getImageData(0, 0, box.w, box.h);
			if (selOut(picture.data, box.w, box.h, selOutFor(urls[0]))) ctx.putImageData(picture, 0, 0);
		}
		const image = { naturalWidth: box.w, naturalHeight: box.h } as HTMLImageElement;
		this.sources.set(url, { image, art: canvas, ready: true, soft, color: layers[0]!.color });
		const made = { ...box, url };
		this.stacks.set(url, made);
		if (this.stacks.size > STACKS) {
			const oldest = this.stacks.keys().next().value!;
			this.stacks.delete(oldest);
			this.sources.delete(oldest);
		}
		return made;
	}

	/** Is the edge of the art hard or soft, and what colour does it give off? */
	private inspect(s: Source) {
		const w = Math.min(256, s.image.naturalWidth), h = Math.min(256, s.image.naturalHeight);
		const canvas = canvasOf(w, h);
		const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
		ctx.imageSmoothingEnabled = false;
		ctx.drawImage(s.image, 0, 0, w, h);
		const { data } = ctx.getImageData(0, 0, w, h);
		let solid = 0, half = 0, r = 0, g = 0, b = 0, sum = 0;
		for (let i = 0; i < data.length; i += 4) {
			if (data[i + 3] > 235) solid++;
			else if (data[i + 3] > 20) half++;
			// bright, colourful pixels are the ones that shine
			const top = Math.max(data[i], data[i + 1], data[i + 2]), low = Math.min(data[i], data[i + 1], data[i + 2]);
			const weight = data[i + 3] > 60 ? (top / 255) ** 3 * (0.15 + (top - low) / 255) : 0;
			r += data[i] * weight; g += data[i + 1] * weight; b += data[i + 2] * weight; sum += weight;
		}
		s.soft = half > solid * 0.6;
		if (sum > 0.5) {
			const peak = Math.max(r, g, b);
			s.color = [r / peak, g / peak, b / peak];
		}
	}

	/** Once per picture, at its own size: every frame of a strip and every scale is then cut from the corrected art. */
	private outline(s: Source, url: string) {
		const w = s.image.naturalWidth, h = s.image.naturalHeight;
		if (!w || !h || s.soft) return;
		const canvas = canvasOf(w, h);
		const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
		ctx.drawImage(s.image, 0, 0);
		const picture = ctx.getImageData(0, 0, w, h);
		const dyed = this.crested(s);
		if (dyed) dye(picture, s.cloth!, this.cloth!, this.crest);
		if (!selOut(picture.data, w, h, selOutFor(url)) && !dyed) { s.art = s.image; return; }
		ctx.putImageData(picture, 0, 0);
		s.art = canvas;
	}

	private crested = (s: Source) => !!s.cloth && !!this.cloth?.width && !s.soft && bears(s.cloth, this.own);

	/** Lit windows: small warm bright patches of a building, at most four. For a strip of frames, those of the frame shown. */
	windows(url: string, part: Crop): Spot[] {
		const s = this.source(url);
		if (!s) return [];
		const x0 = Math.max(0, Math.round(part.x)), y0 = Math.max(0, Math.round(part.y));
		const w = Math.max(1, Math.min(Math.round(part.w), s.image.naturalWidth - x0)), h = Math.max(1, Math.min(Math.round(part.h), s.image.naturalHeight - y0));
		const key = `${x0},${y0},${w},${h}`;
		const known = (s.spots ??= new Map()).get(key);
		if (known) return known;
		const canvas = canvasOf(w, h);
		const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
		ctx.drawImage(s.art, x0, y0, w, h, 0, 0, w, h);
		const { data } = ctx.getImageData(0, 0, w, h);
		const bins = new Map<string, { n: number; x: number; y: number }>();
		for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
			const i = (y * w + x) * 4;
			const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
			if (a < 200 || r < 205 || g < 120 || b > g * 0.72 || r < b * 1.7) continue;
			const bin = bins.get(Math.floor(x / 18) + ":" + Math.floor(y / 18)) ?? { n: 0, x: 0, y: 0 };
			bin.n++; bin.x += x; bin.y += y;
			bins.set(Math.floor(x / 18) + ":" + Math.floor(y / 18), bin);
		}
		const spots = [...bins.values()].filter((bin) => bin.n >= 3).sort((a, b) => b.n - a.n).slice(0, 4)
			.map((bin) => ({ u: bin.x / bin.n / w, v: bin.y / bin.n / h }));
		s.spots.set(key, spots);
		return spots;
	}

	color(url: string): [number, number, number] {
		return this.sources.get(url)?.color ?? [1, 0.7, 0.35];
	}

	/** The part `crop` of a picture at exactly `w` x `h` grid pixels, bent by the wind if asked. */
	get(url: string, crop: Crop, w: number, h: number, wind = 0, field = false, lift = 1, rim = 0, rich = 1, rimColor: number = SIEGE_CONFIG.moonlit.rim, /** depth of the snow on it, 0..3 */ snow = 0, hit = false): Texture | undefined {
		const s = this.source(url);
		if (!s) return undefined;
		const srcRatio = Math.max(crop.w / w, crop.h / h);
		const density = !s.soft && srcRatio > 1.12 ? RES : 1;
		const bw = Math.max(1, Math.round(w * density));
		const bh = Math.max(1, Math.round(h * density));
		const key = `${hit ? "hit:" : ""}${url}|${crop.x.toFixed(1)},${crop.y.toFixed(1)},${crop.w.toFixed(1)},${crop.h.toFixed(1)}|${bw}x${bh}@${density}|${field ? "f" : ""}${wind}|${lift}${rim ? "r" + rim + "," + rimColor : ""}|${rich}${snow ? "s" + snow : ""}${s.cloth ? "c" + this.own + Object.values(this.crest).join() : ""}`;
		const known = this.baked.get(key);
		if (known) {
			known.used = this.frame;
			return known.texture;
		}
		const pad = field ? px(2) : wind ? SWAY + 1 : 0;
		let canvas = this.resample(s, crop, bw, bh);
		if (this.crested(s)) {
			const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
			const picture = ctx.getImageData(0, 0, bw, bh);
			charge(picture, s.cloth!, this.cloth!, this.crest, crop);
			ctx.putImageData(picture, 0, 0);
		}
		if (snow) whiten(canvas, snow, density);
		if (lift !== 1 || rim || rich !== 1) brighten(canvas, lift, rim, rich, rimColor);
		if (hit) {
			const ctx = canvas.getContext("2d")!;
			ctx.save();
			ctx.globalCompositeOperation = "source-atop";
			ctx.fillStyle = "rgba(255,237,202,.78)";
			ctx.fillRect(0, 0, bw, bh);
			ctx.restore();
		}
		if (pad) canvas = bend(canvas, wind, field, pad, density);
		const texture = textureOf(canvas, false, density);
		this.baked.set(key, { texture, used: this.frame });
		return texture;
	}

	/** The one bright dot of a raider by night. */
	eye(): Texture {
		if (this.dot) return this.dot;
		const canvas = canvasOf(EYE.w, EYE.h), ctx = canvas.getContext("2d")!;
		ctx.fillStyle = "#" + SIEGE_CONFIG.moonlit.foe.eye.toString(16).padStart(6, "0");
		ctx.fillRect(0, 0, EYE.w, EYE.h);
		return (this.dot = textureOf(canvas));
	}
	private dot?: Texture;

	private resample(s: Source, c: Crop, w: number, h: number): HTMLCanvasElement {
		const canvas = canvasOf(w, h);
		const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
		const ratio = Math.max(c.w / w, c.h / h);
		const x = Math.max(0, c.x), y = Math.max(0, c.y);
		const cw = Math.min(c.w, s.image.naturalWidth - x), ch = Math.min(c.h, s.image.naturalHeight - y);
		// art already on the grid is copied as it is; denser art is redrawn on it, soft art (smoke, glows) is averaged
		if (ratio > 1.12 && !s.soft && cw >= 1 && ch >= 1) {
			const fw = Math.max(1, Math.round(cw)), fh = Math.max(1, Math.round(ch));
			const whole = canvasOf(fw, fh), from = whole.getContext("2d", { willReadFrequently: true })!;
			from.imageSmoothingEnabled = false;
			from.drawImage(s.art, x, y, cw, ch, 0, 0, fw, fh);
			const picture = ctx.createImageData(w, h);
			picture.data.set(shrink(from.getImageData(0, 0, fw, fh).data, fw, fh, w, h));
			ctx.putImageData(picture, 0, 0);
			return canvas;
		}
		ctx.imageSmoothingEnabled = ratio > 1.12;
		ctx.imageSmoothingQuality = "high";
		ctx.drawImage(s.art, x, y, cw, ch, 0, 0, w, h);
		return canvas;
	}

	async svg(markup: string): Promise<string> {
		return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(markup);
	}

	/** Once a frame: old frames of animations nobody shows any more are let go. */
	tick() {
		this.frame++;
		if (this.baked.size <= LIMIT || this.frame % 120) return;
		for (const [key, value] of this.baked) {
			if (this.frame - value.used < 900) continue;
			value.texture.destroy(true);
			this.baked.delete(key);
			if (this.baked.size <= LIMIT * 0.8) return;
		}
	}
	get size() { return this.baked.size; }
	destroy() {
		this.still();
		for (const { texture } of this.baked.values()) texture.destroy(true);
		this.baked.clear();
		this.stacks.clear();
		this.sources.clear();
	}
}

/** Each row moves by whole pixels, the foot stays where it is. A field moves in a wave that runs along it. */
function bend(from: HTMLCanvasElement, wind: number, field: boolean, pad: number, density = 1): HTMLCanvasElement {
	const { width: w, height: h } = from;
	const padPx = pad * density;
	const canvas = canvasOf(w + padPx * 2, h);
	const ctx = canvas.getContext("2d")!;
	ctx.imageSmoothingEnabled = false;
	const step = px(3) * density;
	const unit = PIX * density;
	for (let y = 0; y < h; y++) {
		const lift = 1 - y / h;
		if (!field) ctx.drawImage(from, 0, y, w, 1, padPx + Math.round(wind * density * lift ** 1.5), y, w, 1);
		else for (let x = 0; x < w; x += step)
			ctx.drawImage(from, x, y, step, 1, padPx + x + Math.round(1.7 * unit * lift * Math.sin((wind / FIELD_STEPS) * Math.PI * 2 - x / unit * 0.13)), y, step, 1);
	}
	return canvas;
}

export const CELL = SIEGE_CONFIG.view.cell;

function whiten(canvas: HTMLCanvasElement, depth: number, density = 1) {
	const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
	const picture = ctx.getImageData(0, 0, canvas.width, canvas.height);
	frost(picture.data, canvas.width, canvas.height, depth, density);
	ctx.putImageData(picture, 0, 0);
}

function brighten(canvas: HTMLCanvasElement, by: number, rim: number, rich: number, color: number) {
	const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
	const picture = ctx.getImageData(0, 0, canvas.width, canvas.height);
	const d = picture.data;
	for (let i = 0; i < d.length; i += 4) {
		const grey = d[i] * 0.3 + d[i + 1] * 0.55 + d[i + 2] * 0.15;
		for (let c = i; c < i + 3; c++) d[c] = Math.min(255, (grey + (d[c] - grey) * rich) * by);
	}
	if (rim) {
		// the moon is above: a pixel with nothing over it catches the light
		const w = canvas.width;
		const light = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
		for (let y = 0; y < canvas.height; y++) for (let x = 0; x < w; x++) {
			const i = (y * w + x) * 4;
			if (d[i + 3] < 128 || (y > 0 && d[i - w * 4 + 3] >= 128)) continue;
			for (let c = 0; c < 3; c++) d[i + c] += (light[c] - d[i + c]) * rim;
		}
	}
	ctx.putImageData(picture, 0, 0);
}
