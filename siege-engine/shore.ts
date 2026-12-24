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

/** How tall a single tree of the forest layer stands, 0 gone to 1 whole: lower and sparser toward the sea. `id` never changes for a tree. */
export function treeKeep(x: number, edge: number, id: number) {
	const f = (x - edge) / (FOREST_END.taper * SIEGE_CONFIG.view.cell);
	if (f >= 1) return 1;
	const luck = Math.abs(Math.sin(Math.round(id) * 12.9898) * 43758.5453) % 1;
	return f <= 0 || luck > f * 1.5 ? 0 : 0.35 + 0.65 * f;
}
