import { caveX, islandNumber, mineOf, riftSites, SHRINE_X, type Front } from "./CampFront";
import { SITE } from "./CampLayout";
import { KEEP_X, VILLAGE, WORLD_PROPS, type WorldProp } from "./CampWorld";
import { lastGuard } from "./Edge";
import { CUT_MS, emptyLand, overlapsPlot, walkMs } from "./Frontier";
import { hidesPlace } from "./Isles";

// The axe at the edge of the wood. The two nearest trees on either side of the village can always be marked for a coin, and so can the
// two that stand right outside the outermost wall: tree by tree the clearing grows as far as the rider wants it. The trees on the
// plots have rules of their own (Frontier.ts), and two trees guard the camp of the vagrants (Edge.ts).

type Isle = Pick<Front, "island" | "hp" | "deep" | "dock" | "beacon" | "boat">;
export type Road = { west: number; east: number };
/** A tree is as high as this, cells; what is lower grows again by itself. */
export const TALL = 9;
/** Is there room for something green here, on this island? `own`: the camp of whoever looks, with its ship and its mine. */
export function clearOfThings(x: number, tall: boolean, isle: Isle, road: Road, own = true): boolean {
	const island = islandNumber(isle.island), sites = riftSites(isle), pier = SITE.pier + (sites[sites.length - 1].x - SITE.beacon);
	// no roots in the sea
	if (x < pier + 26 || sites.some((it) => Math.abs(x - it.x) <= 9)) return false;
	if (tall && x > road.west - 5 && x < road.east + 5) return false;
	// the rock of the cave stands free
	if (x > caveX(isle) - 10) return false;
	if (Math.abs(x - SHRINE_X) < 8 || (tall && Math.abs(x - SITE.hermit) < 11)) return false;
	// the altar, the crypt and the monolith, the clearing of the shipwrights, and the hillside with the mine
	return !own || !(hidesPlace({ island }, x, tall) || Math.abs(x - SITE.stocks) < (tall ? 16 : 12) || (!!mineOf({ island }) && Math.abs(x - SITE.mine) < (tall ? 11 : 8)));
}
const middle = (prop: WorldProp) => prop.x + prop.w / 2;
const TREES = WORLD_PROPS.filter((prop) => prop.tree !== undefined && prop.h > TALL);
/** The road of the village between the outermost walls of a camp. */
export const roadOf = (line: Road): Road => ({ west: Math.max(line.west, VILLAGE[0]), east: Math.min(line.east, VILLAGE[1]) });

export type EdgeTree = { tree: number; x: number };
/** How many trees of an edge can be marked at once. */
export const EDGE = 2;
/** Every tree of the front row that still stands, but for those on the plots. */
export function standing(front: Isle & Pick<Front, "land">, line: Road): EdgeTree[] {
	const land = front.land ?? emptyLand, road = roadOf(line);
	return TREES.filter((prop) => !land.felled?.includes(prop.tree!) && clearOfThings(middle(prop), true, front, road) && !overlapsPlot(prop, land.cleared)).map((prop) => ({ tree: prop.tree!, x: middle(prop) }));
}
/** Those the axe may go to now. `line`: the outermost whole walls. */
export function edgeTrees(front: Isle & Pick<Front, "land">, line: Road): EdgeTree[] {
	const all = standing(front, line), out: EdgeTree[] = [];
	for (const way of [-1, 1]) {
		const side = all.filter((it) => (it.x - KEEP_X) * way > 0).sort((a, b) => (a.x - b.x) * way);
		const wall = way < 0 ? line.west : line.east;
		for (const it of [...side.slice(0, EDGE), ...side.filter((t) => (t.x - wall) * way > 0).slice(0, EDGE)]) if (!out.includes(it)) out.push(it);
	}
	return out;
}
/** The nearest of them the rider means. */
export const TREE_REACH = 2.8;

/** A coin has been paid: the builder goes there and cuts it. */
export function orderAxe(front: Front, tree: number, x: number, now: number): Front {
	const land = front.land ?? emptyLand;
	if (land.job || land.axe || land.felled?.includes(tree) || front.bomb || front.sailing || front.assault) return front;
	return { ...front, land: { ...land, axe: { tree, x, due: now + walkMs(x) + CUT_MS } } };
}
export { lastGuard };
