import { EYE, eyeIn, foeSheet } from "./eyes";
import { ID, around, boxOf, cut, invert, mul, parseColor, parseOrigin, parseTransform, upright, type Box, type M } from "./matrix";
import { LAYERS, PIX, px, RES, SIEGE_CONFIG, type LightKind } from "./config";
import { FIELD_STEPS, SWAY, type Baker, type Crop } from "./baker";
import { EFFECT_POOLS } from "./effects";
import { grazingFrame } from "@/constants/Grazing";
import { richAt, strideFrame, windAt, type HeroMotion } from "./sim";
import type { Texture } from "pixi.js";

// The people, the monsters, the buildings and their rules live in the React components of the Siege, which keep running in a
// hidden layer. This file reads where they are, only what has changed since the last frame, and lists what to draw.

type Node = {
	/** what its place and size were read for */ box?: string;
	el: Element; children: Node[]; kind: "view" | "image" | "svg";
	x: number; y: number; w: number; h: number;
	m: M; alpha: number; clip: boolean;
	fill: ReturnType<typeof parseColor>; edge: ReturnType<typeof parseColor>; edgeWidth: number;
	url?: string; tag?: string; light?: LightKind; wind?: string; hit?: boolean; glow?: boolean; cold?: boolean; like?: number; smoke?: boolean;
	/** its own for as long as it lives, so its flame wavers the same wherever the camera is */ seed: number;
};
export type Item = { layer: number; texture: Texture | null; x: number; y: number; w: number; h: number; flip: boolean; tilt: M | null; tint: number; alpha: number; /** rows he has sunk into himself as he breathes: they are left out over his legs, nothing is squeezed */ dip?: number; /** a raider: out of the light he is a black shape */ foe?: boolean };
export type Lamp = { x: number; y: number; kind: LightKind; color: [number, number, number]; seed: number; size: number; /** 1 when not given */ power?: number };
export type Shot = {
	/** CSS pixels to virtual pixels */ k: number;
	/** left edge of the view in the world, whole virtual pixels */ camera: number;
	top: number; time: number; still: boolean; gust: number;
	/** how deep the snow lies on the roofs, whole pixels */ snow: number;
	/** how much people are lifted out of the dark, 0..1 */ night: number; /** how dark it is for the eye of a raider to be seen: the night, or a cave */ dark: number; /** the moon is red */ blood: boolean; /** warmth of the light, 0..1 */ warm: number;
	/** where the rider and what he carries stand on the screen, whole pixels */ heroScreen: number;
	hero: HeroMotion | null; /** his spent horse is at the bottom of a breath */ heaves?: boolean; /** where the rules have the rider, cells */ ruleX: number; forestShift: number;
	/** the whole canvas in virtual pixels */ width: number; height: number;
	/** the golden light: where on the screen, how strong (0 and up in whole steps), only on what is tagged for it */
	glow?: { at: number[]; step: number; mark: boolean } | null;
};
type Ctx = { layer: number; alpha: number; clips: { m: M; box: Box }[]; wind?: string; seed: number; light?: { kind: LightKind; done: boolean }; hero?: "hero-walk" | "hero-run" | "hero-idle" | "hero-graze" | "hero-flap"; forest: boolean; shade: number; hit?: boolean; glow?: boolean; cold?: boolean; /** the row whose light it takes, when that is not its own */ like?: number };

const UNITS = LAYERS.indexOf("units"), BUILD = LAYERS.indexOf("build");
/** the rows the buildings, the trees by the road and the stands are in */
const STANDING = ["back", "build", "fire"].map((id) => LAYERS.indexOf(id as (typeof LAYERS)[number]));
const snap = (v: number) => (Math.abs(v - Math.round(v)) < 0.05 ? Math.round(v) : v);
const WHITE: [number, number, number] = [1, 1, 1];
/** the colour of a light that shines without a picture, where it is not the gold of a lantern */
const BARE: Partial<Record<LightKind, [number, number, number]>> = { rift: [0.95, 0.4, 0.9], frost: [0.5, 0.82, 1], venom: [0.6, 0.95, 0.25], blast: [1, 0.8, 0.42] };

export class Mirror {
	private nodes = new Map<Element, Node>();
	private restyled = new Set<Element>();
	private rebuilt = new Set<Element>();
	private observer: MutationObserver;
	private root: Node;
	items: Item[] = [];
	/** masks and eyes that the night does not put out */
	shines: { texture: Texture; x: number; y: number; w: number; h: number; flip: boolean; alpha: number }[] = [];
	lamps: Lamp[] = [];
	/** tops of the chimneys in view, sixths of a cell on the screen: the first `chimneys` places of the list */
	readonly smokes = Array.from({ length: EFFECT_POOLS.chimneys }, () => ({ x: 0, y: 0 }));
	chimneys = 0;
	/** the rider was in the last reading */
	mounted = false;
	/** something moved since the last reading */
	changed = true;
	/** the way the rules want the rider to look while he stands */
	facing: 1 | -1 | 0 = 0;
	/** the rider is put together from layers (his mount has no gallop sheet) */
	layered = false;
	/** when the mount put its head down to eat, engine seconds */
	private grazedFrom: number | null = null;
	private grazing = false;
	/** the same for the beat of the wings */
	private flappedFrom: number | null = null;
	private flapping = false;
	private wide: number[] = [];
	private high: number[] = [];
	private made = 0;
	private urls: string[] = [];
	private dx: number[] = [];
	private dy: number[] = [];

	constructor(private host: HTMLElement, private baker: Baker) {
		if (host.closest("[data-siege-guest]")) baker.foreign();
		this.root = this.make(host);
		this.observer = new MutationObserver((list) => {
			this.changed = true;
			for (const { type, target } of list) {
				// a new picture for an image is read by the box that shows it
				const el = ((target as Element).tagName === "IMG" ? (target as Element).parentElement ?? target : target) as Element;
				const art = el.closest?.("svg");
				if (art) this.restyled.add(art);
				else if (type === "childList") this.rebuilt.add(el);
				else this.restyled.add(el);
			}
		});
		this.observer.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "class", "src", "d", "fill", "data-siege", "data-siege-light", "data-siege-wind", "data-siege-hit", "data-siege-glow", "data-siege-cold", "data-siege-like", "data-siege-smoke"] });
	}

	private make(el: Element): Node {
		const node: Node = { el, children: [], kind: "view", seed: ++this.made * 7.31, x: 0, y: 0, w: 0, h: 0, m: ID, alpha: 1, clip: false, fill: null, edge: null, edgeWidth: 0 };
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
		node.hit = el.dataset.siegeHit === "yes";
		node.glow = el.dataset.siegeGlow === "yes";
		node.cold = el.dataset.siegeCold ? el.dataset.siegeCold === "yes" : undefined;
		const like = LAYERS.indexOf(el.dataset.siegeLike as (typeof LAYERS)[number]);
		node.like = like < 0 ? undefined : like;
		node.smoke = el.dataset.siegeSmoke === "chimney";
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
		this.shines = [];
		this.lamps = [];
		this.chimneys = 0;
		this.mounted = false;
		this.grazing = this.flapping = false;
		const world: M = [shot.k, 0, 0, shot.k, -shot.camera, shot.top];
		this.walk(this.root, world, { layer: LAYERS.indexOf("build"), alpha: 1, clips: [], seed: 0, forest: false, shade: 1 }, shot);
		if (!this.grazing) this.grazedFrom = null;
		if (!this.flapping) this.flappedFrom = null;
	}

	private walk(node: Node, parent: M, from: Ctx, shot: Shot) {
		if (node.tag === "skip" || node.alpha <= 0.004 && !node.tag?.startsWith("hero-")) {
			// a picture that is held ready is fetched now: asked for in the frame it is needed, it would be missing from that frame
			if (node.url && node.tag !== "skip") this.baker.source(node.url);
			return;
		}
		let ctx = from;
		let m = mul(parent, node.m);
		if (node.tag === "rider") this.mounted = true;
		if (node.smoke) this.chimney(mul(parent, node.m), node.w, shot);
		if (node.tag || node.light || node.wind || node.hit || node.glow || node.cold !== undefined || node.like !== undefined) {
			ctx = { ...ctx };
			if (node.glow) ctx.glow = true;
			if (node.hit && !shot.still) ctx.hit = true;
			if (node.cold !== undefined) ctx.cold = node.cold;
			if (node.like !== undefined) ctx.like = node.like;
			const layer = LAYERS.indexOf(node.tag as (typeof LAYERS)[number]);
			if (layer >= 0) ctx.layer = layer;
			if (node.tag === "forest") { ctx.forest = true; m = mul([1, 0, 0, 1, shot.forestShift, 0], m); }
			if (node.wind) { ctx.wind = node.wind; ctx.seed = node.x * 0.37 + node.w; }
			if (node.light) ctx.light = { kind: node.light, done: false };
			if (node.tag === "held") {
				// what he carries moves with the rider on the screen
				ctx.layer = LAYERS.indexOf("hero");
				if (shot.hero) m = mul([1, 0, 0, 1, shot.heroScreen - (shot.ruleX * SIEGE_CONFIG.view.cell - shot.camera), -Math.round(shot.hero.bob)], m);
			}
			if (node.tag === "rider") {
				ctx.layer = LAYERS.indexOf("hero");
				this.facing = node.m[0] < 0 ? -1 : 1;
				if (shot.hero) {
					// the place and the turn come from the spring, not from the rules
					const h = shot.hero;
					const x = shot.heroScreen;
					const half = (node.w * shot.k) / 2;
					m = [shot.k * h.way, 0, 0, shot.k, x - half * h.way, parent[3] * node.y + parent[5] - Math.round(h.bob)];
				}
			}
			if (node.tag?.startsWith("hero-")) {
				ctx.hero = node.tag as Ctx["hero"];
				const pose = (name: string) => Array.from(node.el.parentElement?.children ?? []).find((c) => (c as HTMLElement).dataset.siege === name);
				const has = (name: string) => !!pose(name);
				// a pose met for the first time is still loading: until it has come he keeps the one he had, or he would be gone for a moment
				const come = (name: string) => {
					const el = pose(name);
					const layers = el && this.nodes.get(el)?.children;
					// On a pose change the wrappers may mount before their strips. Check the
					// same dimensions and sources that stacked() will actually draw.
					return !!layers?.length && layers.every(layer => {
						const window = layer.children[0], strip = window?.children[0];
						return window?.w > 0 && strip?.kind === "image" && strip.w > 0 && strip.h > 0 && !!strip.url && !!this.baker.source(strip.url);
					});
				};
				const gait = shot.hero?.gait ?? "idle";
				// a beat of the wings is seen whatever he is doing
				const show = come("hero-flap") ? "hero-flap" : gait === "idle" && come("hero-graze") ? "hero-graze" : gait === "idle" && come("hero-idle") ? "hero-idle" : gait === "gallop" && come("hero-run") ? "hero-run" : "hero-walk";
				if (node.tag !== show) return;
				if (show === "hero-flap") {
					this.flapping = true;
					this.flappedFrom ??= shot.time;
				}
				if (show === "hero-graze") {
					this.grazing = true;
					this.grazedFrom ??= shot.time;
				}
				ctx.alpha = from.alpha;
				if (node.tag === "hero-walk") this.layered = node.children.length > 1 && !has("hero-run");
				// over the sheet of the meal or of the wings the saddle and the outfit keep still
				if (node.children.length > 1 && this.stacked(node, m, ctx.alpha, ctx, shot)) return;
			}
		}
		// trees further off are darker, never see-through
		if (ctx.forest && node.alpha < 1) ctx = { ...ctx, shade: node.alpha };
		// a light with no picture of its own: a lantern painted on the ship, the skill of the rider; its opacity is how strong it is
		if (node.light && node.kind === "view" && !node.children.length) {
			const at = [m[0] * node.w / 2 + m[4], m[3] * node.h / 2 + m[5]];
			this.lamps.push({ x: at[0], y: at[1], kind: node.light, color: BARE[node.light] ?? [1, 0.78, 0.46], seed: node.seed, size: 1, power: node.alpha });
			return;
		}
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

	/** The middle of the top edge of a box that smokes. */
	private chimney(m: M, width: number, shot: Shot) {
		const x = m[0] * (width / 2) + m[4], y = m[1] * (width / 2) + m[5];
		if (x < -px(12) || x > shot.width + px(12) || this.chimneys >= this.smokes.length) return;
		const at = this.smokes[this.chimneys++];
		at.x = Math.round(x) / PIX;
		at.y = Math.round(y) / PIX;
	}

	/** Which frame of the hero's sheet goes with the distance ridden. */
	private heroFrame(kind: Ctx["hero"], frames: number, shot: Shot, layered: boolean) {
		const h = shot.hero!;
		if (kind === "hero-run") return strideFrame(h.turns, frames);
		if (kind === "hero-idle") return Math.floor(shot.time * 6) % frames;
		// once through, and the last frame stays until the element is gone
		if (kind === "hero-flap") return Math.min(frames - 1, Math.floor((shot.time - (this.flappedFrom ?? shot.time)) / (0.62 / frames)));
		if (kind === "hero-graze") {
			// the head goes down once, then it crops the grass round and round
			const age = shot.time - (this.grazedFrom ?? shot.time);
			const frame = shot.still ? 3 : grazingFrame(age * 1000);
			return Math.min(frames - 1, frame);
		}
		if (h.gait === "idle") return 0;
		return strideFrame(h.turns, frames);
	}

	/** A rider dressed from layers is one picture: see Baker.stack. Each layer is a box, a window and a strip inside it. */
	private stacked(node: Node, m: M, alpha: number, ctx: Ctx, shot: Shot): boolean {
		if (!shot.hero) return false;
		let frames = 0, fw = 0, fh = 0, k = 0, ready = true;
		const { urls, dx, dy } = this;
		const { wide, high } = this;
		urls.length = dx.length = dy.length = wide.length = high.length = 0;
		for (const layer of node.children) {
			const window = layer.children[0], strip = window?.children[0];
			if (!window || strip?.kind !== "image" || !strip.url || !window.w) return false;
			const source = this.baker.source(strip.url);
			if (!source) { ready = false; continue; }
			if (!frames) {
				frames = Math.max(1, Math.round(strip.w / window.w));
				fw = Math.round(source.image.naturalWidth / frames);
				fh = source.image.naturalHeight;
				k = window.w / fw;
			}
			urls.push(strip.url);
			wide.push(Math.round(window.w / k));
			high.push(Math.round(window.h / k));
			dx.push(Math.round((layer.m[4] + window.m[4]) / k));
			dy.push(Math.round((layer.m[5] + window.m[5]) / k));
		}
		// nothing is shown until every layer has loaded: a head without a body is worse than a blink
		const whole = ready && this.baker.stack(urls, dx, dy, fw, fh, ctx.hero === "hero-idle" ? Math.floor(shot.time * 4) % frames : this.heroFrame(ctx.hero, frames, shot, this.layered), ctx.hero === "hero-graze" || ctx.hero === "hero-flap" || ctx.hero === "hero-idle" ? 0 : undefined, wide, high);
		if (whole) this.picture({ ...node, url: whole.url, w: whole.w * k, h: whole.h * k }, mul(m, [1, 0, 0, 1, whole.x * k, whole.y * k]), alpha, ctx, shot, false);
		return true;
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

	/** Does the golden light fall on a picture of this place on the screen? */
	private golden(x: number, w: number, ctx: Ctx, shot: Shot): boolean {
		const g = shot.glow;
		if (!g || !g.step || ctx.forest || ctx.hero) return false;
		if (g.mark ? !ctx.glow : !ctx.glow && !STANDING.includes(ctx.like ?? ctx.layer)) return false;
		if (w > SIEGE_CONFIG.glow.widest * SIEGE_CONFIG.view.cell) return false;
		const slack = px(ctx.glow ? 12 : 3);
		return g.at.some((at) => at >= x - slack && at <= x + w + slack);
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

	private picture(node: Node, matrix: M, alpha: number, ctx: Ctx, shot: Shot, strip = true) {
		let m = matrix;
		const shade = Math.round(255 * Math.min(1, 0.42 + 0.7 * ctx.shade));
		let tint = ctx.forest ? (shade << 16) | (shade << 8) | shade : 0xffffff;
		const url = node.url!;
		const source = this.baker.source(url);
		if (!source) return;
		if (strip && ctx.hero && shot.hero && ctx.clips.length) {
			// the window shows one frame; slide the strip to the frame of the distance ridden
			const frameWidth = ctx.clips[ctx.clips.length - 1].box.w;
			const frames = Math.max(1, Math.round(node.w / frameWidth));
			const index = this.heroFrame(ctx.hero, frames, shot, false);
			m = mul(ctx.clips[ctx.clips.length - 1].m, [1, 0, 0, 1, -index * frameWidth, node.y]);
		}
		const part = this.visible(m, { x: 0, y: 0, w: node.w, h: node.h }, ctx.clips);
		if (!part) return;
		const sx = source.image.naturalWidth / node.w, sy = source.image.naturalHeight / node.h;
		// every frame of a strip is cut at exactly the same place in it, or it shimmers against what stands still
		const crop: Crop = { x: snap(part.x * sx), y: snap(part.y * sy), w: snap(part.w * sx), h: snap(part.h * sy) };
		const N = SIEGE_CONFIG.moonlit, kin = ctx.like ?? ctx.layer, living = !!ctx.hero || kin === UNITS;
		const base = ctx.hero ? SIEGE_CONFIG.hero.lift : 1;
		const foe = living && !ctx.hero && !!foeSheet(url);
		let lift = living ? base + (foe ? 0 : N.lift - base) * shot.night : base;
		const G = SIEGE_CONFIG.glow, gold = shot.glow ? shot.glow.step / G.steps : 0;
		const warm = (color: number) => {
			lift *= 1 + G.lift * gold;
			const part = (shift: number) => Math.round(255 + (((G.tint >> shift) & 255) - 255) * gold) << shift;
			return color === 0xffffff ? part(16) | part(8) | part(0) : color;
		};
		const rich = richAt(SIEGE_CONFIG.air.rich[LAYERS[kin]], shot.warm);
		const reach = SIEGE_CONFIG.view.ahead;
		if (!upright(m)) {
			const kx = Math.hypot(m[0], m[1]), ky = Math.hypot(m[2], m[3]);
			const w = Math.max(1, Math.round(part.w * kx)), h = Math.max(1, Math.round(part.h * ky));
			const middle = [m[0] * (part.x + part.w / 2) + m[2] * (part.y + part.h / 2) + m[4], m[1] * (part.x + part.w / 2) + m[3] * (part.y + part.h / 2) + m[5]];
			if (middle[0] + Math.max(w, h) < -reach || middle[0] - Math.max(w, h) > shot.width + reach) return;
			const lit = this.golden(middle[0] - w / 2, w, ctx, shot);
			if (lit) tint = warm(tint);
			const texture = this.baker.get(url, crop, w, h, 0, false, lit || kin === UNITS ? lift : 1, 0, rich);
			if (texture) this.items.push({ layer: ctx.layer, texture, x: 0, y: 0, w, h, flip: false, tilt: mul(m, [part.w / w, 0, 0, part.h / h, part.x, part.y]), tint, alpha });
			this.lamp(ctx, node, url, middle[0], middle[1], Math.max(w, h));
			return;
		}
		// a body that is drawn a little lower than it is wide breathes: it keeps its size here and loses whole rows instead
		const full = Math.abs(m[0]), squash = !ctx.light && !ctx.forest && full ? m[3] / full : 1, breathes = squash > 0.8 && squash < 0.99;
		const r = boxOf(breathes ? [m[0], m[1], m[2], full, m[4], m[5] + (m[3] - full) * (part.y + part.h)] : m, part);
		if (r.x > shot.width + reach || r.x + r.w < -reach || r.y > shot.height) return;
		const step = !source.soft && Math.max(crop.w / Math.max(0.5, r.w), crop.h / Math.max(0.5, r.h)) > 1.12 ? RES : 1;
		const w = Math.max(1 / step, Math.round(r.w * step) / step);
		const h = Math.max(1 / step, Math.round(r.h * step) / step);
		const x = Math.round((r.x + (r.w - w) / 2) * step) / step;
		const y = Math.round((r.y + r.h) * step) / step - h;
		const field = ctx.wind === "field";
		let wind = 0;
		if (ctx.wind && !shot.still) {
			const W = SIEGE_CONFIG.wind;
			if (field) wind = Math.floor(shot.time * 7) % FIELD_STEPS;
			else wind = Math.max(-SWAY, Math.min(SWAY, Math.round(W.bushPixels * (shot.gust * .72 + windAt(shot.time, x + shot.camera, ctx.seed) * .32))));
		}
		{
			const lit = this.golden(x, w, ctx, shot);
			if (lit) tint = warm(tint);
			const rim = lit ? G.rimAmount * gold : living && h >= N.minHeight ? Math.max(N.rimAmount * shot.night * (foe ? 0.48 : 1), ctx.hero || foe ? 0 : N.sun.amount * (1 - shot.night)) : 0;
			// a building cut off by its scaffold has no roof yet: snow lies only on a top that is there
			const snow = (ctx.cold ?? kin === BUILD) && w >= px(9) && h >= px(9) && !field ? shot.snow : 0;
			const texture = this.baker.get(url, crop, w, h, wind, field, lift, rim, rich, lit ? G.rim : shot.night < 0.3 ? N.sun.rim : shot.blood ? N.bloodRim : N.rim, snow, ctx.hit);
			const pad = texture ? (texture.width - w) / 2 : 0;
			if (foe && shot.dark > 0.05) {
				const at = eyeIn(url, crop);
				if (at) {
					const kx = w / crop.w, ky = h / crop.h;
					const ew = EYE.w, eh = EYE.h;
					const ex = at[0] * kx, ey = at[1] * ky;
					this.shines.push({
						texture: this.baker.eye(),
						x: x + (m[0] < 0 ? w - ex - ew : ex),
						y: y + ey,
						w: ew,
						h: eh,
						flip: false,
						alpha: alpha * shot.dark,
					});
				}
			}
			if (texture) this.items.push({ layer: ctx.layer, texture, x: x - pad, y, w: texture.width, h, flip: m[0] < 0, tilt: null, tint, alpha, foe: foe && !ctx.hit, ...(ctx.hero === "hero-graze" && !shot.still && Math.sin(shot.time * 2.3) > .55 ? { dip: 1 } : breathes || (ctx.hero && shot.heaves) ? { dip: Math.max(1, Math.round(h * (1 - squash))) } : {}) });
		}
		if (ctx.light?.kind === "window") {
			if (ctx.light.done) return;
			for (const spot of this.baker.windows(url, crop)) {
				ctx.light.done = true;
				this.lamps.push({ x: x + (m[0] < 0 ? 1 - spot.u : spot.u) * w, y: y + spot.v * h, kind: "window", color: [1, 0.72, 0.34], seed: node.seed + spot.u * 40, size: 1 });
			}
			return;
		}
		// the lamp of a lighthouse is at its top
		this.lamp(ctx, node, url, x + w / 2, y + h * (ctx.light?.kind === "beacon" ? 0.14 : 0.6), Math.max(w, h));
	}

	private lamp(ctx: Ctx, node: Node, url: string, x: number, y: number, size: number) {
		if (!ctx.light || ctx.light.done) return;
		ctx.light.done = true;
		const color = ctx.light.kind === "crown" ? [1, 0.82, 0.3] as [number, number, number] : ctx.light.kind === "cave" || ctx.light.kind === "beacon" || ctx.light.kind === "door" || ctx.light.kind === "lantern" ? [1, 0.78, 0.46] as [number, number, number] : this.baker.color(url) ?? WHITE;
		this.lamps.push({ x, y, kind: ctx.light.kind, color, seed: node.seed, size });
	}

	get count() { return this.nodes.size; }
	destroy() {
		this.observer.disconnect();
		this.nodes.clear();
	}
}
