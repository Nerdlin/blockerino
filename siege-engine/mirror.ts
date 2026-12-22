import { ID, around, boxOf, cut, invert, mul, parseColor, parseOrigin, parseTransform, upright, type Box, type M } from "./matrix";
import { LAYERS, SIEGE_CONFIG, type LightKind } from "./config";
import { FIELD_STEPS, SWAY, type Baker, type Crop } from "./baker";
import { strideFrame, windAt, type HeroMotion } from "./sim";
import type { Texture } from "pixi.js";

// The people, the monsters, the buildings and their rules live in the React components of the Siege, which keep running in a
// hidden layer. This file reads where they are, only what has changed since the last frame, and lists what to draw.

type Node = {
	/** what its place and size were read for */ box?: string;
	el: Element; children: Node[]; kind: "view" | "image" | "svg";
	x: number; y: number; w: number; h: number;
	m: M; alpha: number; clip: boolean;
	fill: ReturnType<typeof parseColor>; edge: ReturnType<typeof parseColor>; edgeWidth: number;
	url?: string; tag?: string; light?: LightKind; wind?: string;
};
export type Item = { layer: number; texture: Texture | null; x: number; y: number; w: number; h: number; flip: boolean; tilt: M | null; tint: number; alpha: number };
export type Lamp = { x: number; y: number; kind: LightKind; color: [number, number, number]; seed: number; size: number };
export type Shot = {
	/** CSS pixels to virtual pixels */ k: number;
	/** left edge of the view in the world, whole virtual pixels */ camera: number;
	top: number; time: number; still: boolean; gust: number;
	/** people are drawn with a moonlit rim */ moonlit: boolean;
	hero: HeroMotion | null; /** where the rules have the rider, cells */ ruleX: number; forestShift: number;
	/** the whole canvas in virtual pixels */ width: number; height: number;
};
type Ctx = { layer: number; alpha: number; clips: { m: M; box: Box }[]; wind?: string; seed: number; light?: { kind: LightKind; done: boolean }; hero?: "hero-walk" | "hero-run" | "hero-idle"; forest: boolean; shade: number };

const UNITS = LAYERS.indexOf("units");
const WHITE: [number, number, number] = [1, 1, 1];

export class Mirror {
	private nodes = new Map<Element, Node>();
	private restyled = new Set<Element>();
	private rebuilt = new Set<Element>();
	private observer: MutationObserver;
	private root: Node;
	items: Item[] = [];
	lamps: Lamp[] = [];
	/** something moved since the last reading */
	changed = true;
	/** the way the rules want the rider to look while he stands */
	facing: 1 | -1 | 0 = 0;

	constructor(private host: HTMLElement, private baker: Baker) {
		this.root = this.make(host);
		this.observer = new MutationObserver((list) => {
			this.changed = true;
			for (const { type, target } of list) {
				const el = target as Element;
				const art = el.closest?.("svg");
				if (art) this.restyled.add(art);
				else if (type === "childList") this.rebuilt.add(el);
				else this.restyled.add(el);
			}
		});
		this.observer.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "class", "src", "d", "fill", "data-siege", "data-siege-light", "data-siege-wind"] });
	}

	private make(el: Element): Node {
		const node: Node = { el, children: [], kind: "view", x: 0, y: 0, w: 0, h: 0, m: ID, alpha: 1, clip: false, fill: null, edge: null, edgeWidth: 0 };
		this.nodes.set(el, node);
		this.read(node);
		this.fillIn(node);
		return node;
	}
	private fillIn(node: Node) {
		if (node.kind !== "view") { node.children = []; return; }
		node.children = [];
		for (const child of Array.from(node.el.children)) node.children.push(this.nodes.get(child) ?? this.make(child));
	}
	private drop(node: Node) {
		for (const child of node.children) this.drop(child);
		this.nodes.delete(node.el);
	}

	private read(node: Node) {
		const el = node.el as HTMLElement;
		const css = el.style;
		const px = (v: string) => (v.endsWith("px") ? parseFloat(v) : NaN);
		if (el.tagName.toLowerCase() === "svg") {
			node.kind = "svg";
			const svg = el as unknown as SVGSVGElement;
			node.w = parseFloat(svg.getAttribute("width") ?? "0");
			node.h = parseFloat(svg.getAttribute("height") ?? "0");
			node.x = node.y = 0;
			if (css.position === "absolute") { node.x = px(css.left) || 0; node.y = px(css.top) || 0; }
			const copy = svg.cloneNode(true) as SVGSVGElement;
			copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
			copy.setAttribute("shape-rendering", "crispEdges");
			copy.removeAttribute("style");
			copy.removeAttribute("class");
			// large enough to be brought down to the grid by the same averaging as the other art
			copy.setAttribute("width", String(Math.max(1, Math.round(node.w * 2))));
			copy.setAttribute("height", String(Math.max(1, Math.round(node.h * 2))));
			node.url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(copy.outerHTML);
			return;
		}
		const picture = Array.from(el.children).find((c) => c.tagName === "IMG") as HTMLImageElement | undefined;
		node.kind = picture ? "image" : "view";
		node.url = picture?.src;
		const w = px(css.width), h = px(css.height), left = px(css.left), top = px(css.top);
		// sizes in per cent and things laid out by flexbox are asked from the browser
		// (a slow question: it is asked again only when the element's own box could have changed)
		const box = `${css.left}|${css.top}|${css.width}|${css.height}|${el.className}`;
		if (node.box !== box) {
			node.box = box;
			node.w = Number.isNaN(w) ? el.offsetWidth : w;
			node.h = Number.isNaN(h) ? el.offsetHeight : h;
			node.x = Number.isNaN(left) ? el.offsetLeft : left;
			node.y = Number.isNaN(top) ? el.offsetTop : top;
		}
		// the window itself does not cut: the things in it are placed in the world, not on the screen
		if (el === this.host) node.x = node.y = 0;
		const own = parseTransform(css.transform);
		const [ox, oy] = own === ID ? [0, 0] : parseOrigin(css.transformOrigin, node.w, node.h);
		node.m = mul([1, 0, 0, 1, node.x, node.y], around(own, ox, oy));
		node.alpha = css.opacity === "" ? 1 : Math.max(0, Math.min(1, parseFloat(css.opacity)));
		node.clip = (css.overflow || css.overflowX) === "hidden" && !picture && el !== this.host;
		node.fill = picture ? null : parseColor(css.backgroundColor);
		node.edgeWidth = px(css.borderTopWidth || css.borderWidth) || 0;
		node.edge = node.edgeWidth ? parseColor(css.borderTopColor || css.borderColor) : null;
		node.tag = el.dataset.siege;
		node.light = el.dataset.siegeLight as LightKind | undefined;
		node.wind = el.dataset.siegeWind;
	}

	private flush() {
		for (const el of this.rebuilt) {
			const node = this.nodes.get(el);
			if (!node) continue;
			const before = node.children;
			node.box = undefined;
			this.read(node);
			this.fillIn(node);
			for (const child of before) if (child.el.parentElement !== node.el) this.drop(child);
		}
		this.rebuilt.clear();
		for (const el of this.restyled) {
			const node = this.nodes.get(el);
			if (node) this.read(node);
		}
		this.restyled.clear();
	}

	/** The scale of the scene changed: every size has to be read again. */
	reset() {
		this.nodes.clear();
		this.rebuilt.clear();
		this.restyled.clear();
		this.root = this.make(this.host);
		this.changed = true;
	}

	/** Lists everything in view for this frame. */
	collect(shot: Shot) {
		this.flush();
		this.changed = false;
		this.items = [];
		this.lamps = [];
		const world: M = [shot.k, 0, 0, shot.k, -shot.camera, shot.top];
		this.walk(this.root, world, { layer: LAYERS.indexOf("build"), alpha: 1, clips: [], seed: 0, forest: false, shade: 1 }, shot);
	}

	private walk(node: Node, parent: M, from: Ctx, shot: Shot) {
		if (node.tag === "skip" || node.alpha <= 0.004 && !node.tag?.startsWith("hero-")) return;
		let ctx = from;
		let m = mul(parent, node.m);
		if (node.tag || node.light || node.wind) {
			ctx = { ...ctx };
			const layer = LAYERS.indexOf(node.tag as (typeof LAYERS)[number]);
			if (layer >= 0) ctx.layer = layer;
			if (node.tag === "forest") { ctx.forest = true; m = mul([1, 0, 0, 1, shot.forestShift, 0], m); }
			if (node.wind) { ctx.wind = node.wind; ctx.seed = node.x * 0.37 + node.w; }
			if (node.light) ctx.light = { kind: node.light, done: false };
			if (node.tag === "held") {
				// what he carries moves with the rider on the screen
				ctx.layer = LAYERS.indexOf("hero");
				if (shot.hero) m = mul([1, 0, 0, 1, (shot.hero.x - shot.ruleX) * SIEGE_CONFIG.view.cell, -Math.round(shot.hero.bob)], m);
			}
			if (node.tag === "rider") {
				ctx.layer = LAYERS.indexOf("hero");
				this.facing = node.m[0] < 0 ? -1 : 1;
				if (shot.hero) {
					// the place and the turn come from the spring, not from the rules
					const h = shot.hero;
					const thin = SIEGE_CONFIG.hero.turnThin;
					const face = Math.abs(h.face) < thin ? thin * Math.sign(h.face || h.way) : h.face;
					const x = Math.round((h.x * SIEGE_CONFIG.view.cell) - shot.camera);
					const half = (node.w * shot.k) / 2;
					m = [shot.k * face, 0, 0, shot.k, x - half * face, parent[3] * node.y + parent[5] - Math.round(h.bob)];
				}
			}
			if (node.tag?.startsWith("hero-")) {
				ctx.hero = node.tag as Ctx["hero"];
				const has = (name: string) => Array.from(node.el.parentElement?.children ?? []).some((c) => (c as HTMLElement).dataset.siege === name);
				const gait = shot.hero?.gait ?? "idle";
				const show = gait === "idle" && has("hero-idle") ? "hero-idle" : gait === "gallop" && has("hero-run") ? "hero-run" : "hero-walk";
				if (node.tag !== show) return;
				ctx.alpha = from.alpha;
			}
		}
		// trees further off are darker, never see-through
		if (ctx.forest && node.alpha < 1) ctx = { ...ctx, shade: node.alpha };
		const alpha = ctx.forest || (ctx.hero && node.tag?.startsWith("hero-")) ? ctx.alpha : ctx.alpha * node.alpha;
		if (node.fill && node.w && node.h) {
			const box = { x: 0, y: 0, w: node.w, h: node.h };
			if (node.edge) {
				this.rect(m, box, node.edge.color, alpha * node.edge.alpha, ctx, shot);
				const e = node.edgeWidth;
				this.rect(m, { x: e, y: e, w: node.w - 2 * e, h: node.h - 2 * e }, node.fill.color, alpha * node.fill.alpha, ctx, shot);
			} else this.rect(m, box, node.fill.color, alpha * node.fill.alpha, ctx, shot);
		}
		if (node.kind !== "view") {
			if (node.url && node.w > 0 && node.h > 0) this.picture(node, m, alpha, ctx, shot);
			return;
		}
		const inner = node.clip || alpha !== ctx.alpha ? { ...ctx, alpha, clips: node.clip ? [...ctx.clips, { m, box: { x: 0, y: 0, w: node.w, h: node.h } }] : ctx.clips } : ctx;
		for (const child of node.children) this.walk(child, m, inner, shot);
	}

	/** What is left of a box inside every window around it, in the box's own coordinates. */
	private visible(m: M, box: Box, clips: Ctx["clips"]): Box | null {
		let left: Box | null = box;
		if (!clips.length) return left;
		const back = invert(m);
		for (const clip of clips) {
			const relative = mul(back, clip.m);
			if (!upright(relative)) continue;
			left = left && cut(left, boxOf(relative, clip.box));
			if (!left) return null;
		}
		return left;
	}

	private rect(m: M, box: Box, color: number, alpha: number, ctx: Ctx, shot: Shot) {
		const part = this.visible(m, box, ctx.clips);
		if (!part) return;
		if (!upright(m)) {
			this.items.push({ layer: ctx.layer, texture: null, x: 0, y: 0, w: 1, h: 1, flip: false, tilt: mul(m, [part.w, 0, 0, part.h, part.x, part.y]), tint: color, alpha });
			return;
		}
		const r = boxOf(m, part);
		if (r.x > shot.width || r.x + r.w < 0) return;
		const w = Math.max(1, Math.round(r.w)), h = Math.max(1, Math.round(r.h));
		this.items.push({ layer: ctx.layer, texture: null, x: Math.round(r.x), y: Math.round(r.y + r.h) - h, w, h, flip: false, tilt: null, tint: color, alpha });
	}

	private picture(node: Node, matrix: M, alpha: number, ctx: Ctx, shot: Shot) {
		let m = matrix;
		const shade = Math.round(255 * Math.min(1, 0.42 + 0.7 * ctx.shade));
		const tint = ctx.forest ? (shade << 16) | (shade << 8) | shade : 0xffffff;
		const url = node.url!;
		const source = this.baker.source(url);
		if (!source) return;
		if (ctx.hero && shot.hero && ctx.clips.length) {
			// the window shows one frame; slide the strip to the frame of the distance ridden
			const frameWidth = ctx.clips[ctx.clips.length - 1].box.w;
			const frames = Math.max(1, Math.round(node.w / frameWidth));
			const h = shot.hero, C = SIEGE_CONFIG.hero;
			const index = ctx.hero === "hero-run" ? strideFrame(h.ridden, C.strideRun, frames)
				: ctx.hero === "hero-idle" ? Math.floor(shot.time * 6) % frames
				: h.gait === "idle" ? 0 : strideFrame(h.ridden, h.gait === "gallop" ? C.strideRun * 0.62 : C.strideWalk, frames);
			m = mul(ctx.clips[ctx.clips.length - 1].m, [1, 0, 0, 1, -index * frameWidth, node.y]);
		}
		const part = this.visible(m, { x: 0, y: 0, w: node.w, h: node.h }, ctx.clips);
		if (!part) return;
		const sx = source.image.naturalWidth / node.w, sy = source.image.naturalHeight / node.h;
		const crop: Crop = { x: part.x * sx, y: part.y * sy, w: part.w * sx, h: part.h * sy };
		if (!upright(m)) {
			const kx = Math.hypot(m[0], m[1]), ky = Math.hypot(m[2], m[3]);
			const w = Math.max(1, Math.round(part.w * kx)), h = Math.max(1, Math.round(part.h * ky));
			const middle = [m[0] * (part.x + part.w / 2) + m[2] * (part.y + part.h / 2) + m[4], m[1] * (part.x + part.w / 2) + m[3] * (part.y + part.h / 2) + m[5]];
			if (middle[0] < -90 || middle[0] > shot.width + 90) return;
			const texture = this.baker.get(url, crop, w, h);
			if (texture) this.items.push({ layer: ctx.layer, texture, x: 0, y: 0, w, h, flip: false, tilt: mul(m, [part.w / w, 0, 0, part.h / h, part.x, part.y]), tint, alpha });
			this.lamp(ctx, url, middle[0], middle[1], Math.max(w, h), shot);
			return;
		}
		const r = boxOf(m, part);
		const reach = ctx.light ? 170 : 8;
		if (r.x > shot.width + reach || r.x + r.w < -reach || r.y > shot.height) return;
		const w = Math.max(1, Math.round(r.w)), h = Math.max(1, Math.round(r.h));
		const x = Math.round(r.x + (r.w - w) / 2), y = Math.round(r.y + r.h) - h;
		const field = ctx.wind === "field";
		let wind = 0;
		if (ctx.wind && !shot.still) {
			const W = SIEGE_CONFIG.wind;
			if (field) wind = Math.floor(shot.time * 7) % FIELD_STEPS;
			else wind = Math.max(-SWAY, Math.min(SWAY, Math.round((ctx.wind === "bush" ? W.bushPixels : W.treePixels) * shot.gust * windAt(shot.time, x + shot.camera, ctx.seed))));
		}
		if (r.x <= shot.width + 4 && r.x + r.w >= -4) {
			const N = SIEGE_CONFIG.moonlit, living = ctx.hero || ctx.layer === UNITS;
			const lift = shot.moonlit && living ? N.lift : ctx.hero ? SIEGE_CONFIG.hero.lift : 1;
			const texture = this.baker.get(url, crop, w, h, wind, field, lift, !!living && shot.moonlit && h >= N.minHeight);
			const pad = texture ? (texture.width - w) / 2 : 0;
			if (texture) this.items.push({ layer: ctx.layer, texture, x: x - pad, y, w: texture.width, h, flip: m[0] < 0, tilt: null, tint, alpha });
		}
		if (ctx.light?.kind === "window") {
			if (ctx.light.done) return;
			for (const spot of this.baker.windows(url)) {
				const u = (spot.u * node.w - part.x) / part.w, v = (spot.v * node.h - part.y) / part.h;
				if (u < 0 || u > 1 || v < 0 || v > 1) continue;
				ctx.light.done = true;
				this.lamps.push({ x: x + (m[0] < 0 ? 1 - u : u) * w, y: y + v * h, kind: "window", color: [1, 0.72, 0.34], seed: x + shot.camera + u * 40, size: 1 });
			}
			return;
		}
		// the lamp of a lighthouse is at its top
		this.lamp(ctx, url, x + w / 2, y + h * (ctx.light?.kind === "beacon" ? 0.14 : 0.6), Math.max(w, h), shot);
	}

	private lamp(ctx: Ctx, url: string, x: number, y: number, size: number, shot: Shot) {
		if (!ctx.light || ctx.light.done) return;
		ctx.light.done = true;
		const color = ctx.light.kind === "cave" || ctx.light.kind === "beacon" ? [1, 0.78, 0.46] as [number, number, number] : this.baker.color(url) ?? WHITE;
		this.lamps.push({ x, y, kind: ctx.light.kind, color, seed: Math.round(x + shot.camera), size });
	}

	get count() { return this.nodes.size; }
	destroy() {
		this.observer.disconnect();
		this.nodes.clear();
	}
}
