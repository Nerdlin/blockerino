import { SIEGE_CONFIG } from "./config";
import type { Glade, Stand } from "@/constants/Wildwood";

/** How a far forest ends at the west shore. All in cells but what says px (virtual pixels of the canvas). */
export const FOREST_END = { /** inland of the water's edge */ margin: 5, /** how far inland the layer's own edge lies, so it drifts with its parallax */ inland: 70, /** the trees reach full height over this */ taper: 20, /** and at the side of a glade over this */ glade: 9 };

/**
 * The column of the screen where a layer of far forest begins, with the camera at `middle`. East of the shore it drifts at the
 * layer's own pace; looking out to sea it stops at the water, so no tree ever stands on it.
 */
export function forestEdge(shore: number, middle: number, parallax: number) {
	const { width, cell } = SIEGE_CONFIG.view;
	return width / 2 + Math.max(shore + FOREST_END.margin - middle, (shore - FOREST_END.inland - middle) * parallax) * cell;
}

/** The cell all the layers of the forest are pinned to. */
const WORLD_MIDDLE = 320;
const ease = (v: number) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };
/** A layer that drifts slower than the road has narrower glades, or they would run into one another. */
const narrower = (parallax: number) => 0.42 + 0.58 * parallax;

/**
 * How open the wood is at a column of the screen, 0 a closed wood to 1 a clear view, in a layer that follows `parallax` of the
 * camera. A glade stands straight before the rider in every layer when he stands in it.
 */
export function openAt(x: number, middle: number, parallax: number, glades: readonly Glade[]) {
	const { width, cell } = SIEGE_CONFIG.view, k = narrower(parallax);
	let open = 0;
	for (const g of glades) {
		if (!g.open) continue;
		const off = Math.abs(x - width / 2 - (g.x - middle) * cell * parallax) / cell - g.half * k;
		const edge = FOREST_END.glade * k;
		if (off < edge) open = Math.max(open, g.open * (off <= 0 ? 1 : 1 - ease(off / edge)));
	}
	return open;
}
/** How deep in the wood a column of the screen is: under a closed roof 1. `cells` replaces the width over which each wood closes. */
export function thickAt(x: number, middle: number, stands: readonly Stand[], glades: readonly Glade[], parallax = 1, cells?: number) {
	const { width, cell } = SIEGE_CONFIG.view;
	let deep = 0;
	for (const s of stands) {
		if (!s.dark) continue;
		const at = (x - width / 2) / cell / parallax + middle, fade = cells ?? s.fade;
		deep = Math.max(deep, s.dark * ease((at - s.from + fade) / fade) * (1 - ease((at - s.to) / fade)));
	}
	return deep && deep * (1 - 0.92 * openAt(x, middle, parallax, glades));
}

/** A number of its own for every tree, 0..1, that never changes. */
const luckOf = (id: number, salt: number) => Math.abs(Math.sin(Math.round(id) * salt) * 43758.5453) % 1;
/**
 * Whether a tree of a layer that drifts with `parallax` stands at all. `at` is the place of its trunk in the layer, in cells. The answer
 * depends on nothing but the tree and the land, never on where the camera is, so no tree changes or comes and goes while the rider rides.
 * `west` is as far west as the middle of the camera ever goes: a tree that would come to stand over the sea there does not grow.
 */
export function treeStands(at: number, parallax: number, id: number, glades: readonly Glade[], shore?: number, west = 0) {
	const drift = 1 - parallax;
	if (shore !== undefined) {
		const f = (at + (west - WORLD_MIDDLE) * drift - shore - FOREST_END.margin) / FOREST_END.taper;
		if (f <= 0 || luckOf(id, 12.9898) > f * 1.5) return false;
	}
	// judged where the rider sees it straight ahead
	const open = openAt(SIEGE_CONFIG.view.width / 2, (at - WORLD_MIDDLE * drift) / parallax, parallax, glades);
	return (1 - open) * 2.2 - luckOf(id, 78.233) * 0.8 > 0.5;
}
