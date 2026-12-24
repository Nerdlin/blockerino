import { SIEGE_CONFIG } from "./config";

/** How a far forest ends at the west shore. All in cells but what says px (virtual pixels of the canvas). */
export const FOREST_END = { /** inland of the water's edge */ margin: 5, /** how far inland the layer's own edge lies, so it drifts with its parallax */ inland: 70, /** the trees reach full height over this */ taper: 20 };

/**
 * The column of the screen where a layer of far forest begins, with the camera at `middle`. East of the shore it drifts at the
 * layer's own pace; looking out to sea it stops at the water, so no tree ever stands on it.
 */
export function forestEdge(shore: number, middle: number, parallax: number) {
	const { width, cell } = SIEGE_CONFIG.view;
	return width / 2 + Math.max(shore + FOREST_END.margin - middle, (shore - FOREST_END.inland - middle) * parallax) * cell;
}

/** How tall a single tree of the forest layer stands, 0 gone to 1 whole: lower and sparser toward the sea. `id` never changes for a tree. */
export function treeKeep(x: number, edge: number, id: number) {
	const f = (x - edge) / (FOREST_END.taper * SIEGE_CONFIG.view.cell);
	if (f >= 1) return 1;
	const luck = Math.abs(Math.sin(Math.round(id) * 12.9898) * 43758.5453) % 1;
	return f <= 0 || luck > f * 1.5 ? 0 : 0.35 + 0.65 * f;
}
