import { caveX, ISLANDS, islandNumber, mineOf, riftSites, SHRINE_X, type Front } from "./CampFront";
import { SITE } from "./CampLayout";
import { FARM_X, KEEP_X, VILLAGE, WORLD_PROPS, type WorldProp } from "./CampWorld";
import { campTree } from "./Camps";
import { lastGuard } from "./Edge";
import { CUT_MS, emptyLand, frontier, MARKS_MOST, marksOf, overlapsPlot, plots, treeOf, type Clearing } from "./Frontier";
import { hidesPlace } from "./Isles";
import { WOOD } from "./Wildwood";
import { UNDERGROWTH } from "./Undergrowth";

// The axe at the edge of the wood. The two nearest trees on either side of the village can always be marked for a coin, and so can the
// two that stand right outside the outermost wall: tree by tree the clearing grows as far as the rider wants it. The trees on the
// plots have rules of their own (Frontier.ts), and two trees guard the camp of the vagrants (Edge.ts).

type Isle = Pick<Front, "island" | "hp" | "deep" | "dock" | "beacon" | "boat">;
export type Road = { west: number; east: number };
/** A tree is as high as this, cells; what is lower grows again by itself. */
export const TALL = 9;
/** Is there room for something green here, on this island? `own`: the camp of whoever looks, with its ship and its mine. */
export function clearOfThings(x: number, tall: boolean, isle: Isle, road: Road, own = true): boolean {
	const island = islandNumber(isle.island), sites = riftSites(isle), pier = SITE.pier + ISLANDS[island - 1].inset;
	// what hides a camp of the vagrants stands whatever is near it, until the axe or a wall comes; nothing else grows in a camp
	const camp = campTree(x, island, tall);
	if (camp) return camp === "stays" && !(x > road.west - 5 && x < road.east + 5);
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
/** All the ground between the outermost walls. What an outer wall has once closed in stays cleared, even when that wall falls. */
export function roadOf(line: Road, land: Pick<Clearing, "built" | "fallen"> = emptyLand): Road {
	const far = frontier(0, land.built | (land.fallen ?? 0)), none = frontier(0);
	return { west: far.west === none.west ? line.west : Math.min(line.west, far.west), east: far.east === none.east ? line.east : Math.max(line.east, far.east) };
}

export type EdgeTree = { tree: number; x: number };
/** How many trees of an edge can be marked at once. */
export const EDGE = 2;
/** Every tree of the front row that still stands, but for those on the plots. */
export function standing(front: Isle & Pick<Front, "land">, line: Road): EdgeTree[] {
	const land = front.land ?? emptyLand, road = roadOf(line, land);
	return TREES.filter((prop) => !land.felled?.includes(prop.tree!) && clearOfThings(middle(prop), true, front, road) && !overlapsPlot(prop, land.cleared)).map((prop) => ({ tree: prop.tree!, x: middle(prop) }));
}
/** The wood behind the road opens over the whole yard an outer wall closes in: a glade every so many cells, from the wall to the village. */
export function yardGlades(road: Road): number[] {
	const out: number[] = [];
	for (let x = VILLAGE[0] - 6; x > road.west + 4; x -= 11) out.push(x);
	for (let x = VILLAGE[1] + 6; x < road.east - 4; x += 11) out.push(x);
	return out;
}
/** Plots where the wood is not closed any more: those that are cleared, and those behind an outer wall, whose own tree stands alone there. */
export const openPlots = (cleared: number, road: Road): number => plots.reduce((bits, { x }, i) => (x > road.west && x < road.east ? bits | (1 << i) : bits), cleared);

/** The trees of the front row a new outer wall has closed in: they go down with it. */
export function enclosedTrees(front: Isle & Pick<Front, "land">, was: Road, now: Road): EdgeTree[] {
	const land = front.land ?? emptyLand;
	return TREES.filter((prop) => !land.felled?.includes(prop.tree!) && !overlapsPlot(prop, land.cleared) && clearOfThings(middle(prop), true, front, was) && !clearOfThings(middle(prop), true, front, now)).map((prop) => ({ tree: prop.tree!, x: middle(prop) }));
}

// ---- the bushes ----
// They belong to the wood. A bush grows by the trees that stand round it and goes with the last of them, and between the walls there are
// none at all: neither berries nor the tufts of the hares.

/** So far from a trunk a bush still belongs to it, cells. */
const ROOTS = 9;
/** Places where a wood stood and nothing of it is left. */
export function bareGround(front: Isle & Pick<Front, "land">, line: Road): (x: number) => boolean {
	const land = front.land ?? emptyLand;
	const trunks = (it: Isle & Pick<Front, "land">, cleared: number) => [...standing(it, line).map(({ x }) => x), ...plots.flatMap((_, i) => (cleared & (1 << i) ? [] : [treeOf(i)]))];
	const wood = trunks({ ...front, land: { ...land, cleared: 0, felled: undefined } }, 0), left = trunks(front, land.cleared);
	const near = (all: number[], x: number) => all.some((at) => Math.abs(at - x) < ROOTS);
	return (x) => plots.some((p, i) => (land.cleared & (1 << i)) && Math.abs(p.x - x) < 4) || (near(wood, x) && !near(left, x));
}
/** What is left between the walls of what grows by itself, and what is left on bare ground. */
const YARD_KEEPS = /^(grass-low|flowers|stones)/, BARE_KEEPS = /^(grass-low|flowers|stones|boulder|stump)/;
/** What of the undergrowth is gone, by its place in UNDERGROWTH. The bank of the water keeps its reeds. */
export function goneGrowth(front: Isle & Pick<Front, "land">, line: Road): number[] {
	const road = roadOf(line, front.land), bare = bareGround(front, line);
	return UNDERGROWTH.flatMap((g, i) => !g.shore && (campTree(g.x, front.island, false) || (g.x > road.west - 3 && g.x < road.east + 3 && !YARD_KEEPS.test(g.plant)) || (!BARE_KEEPS.test(g.plant) && bare(g.x))) ? [i] : []);
}
/** Offset from the feeding place to its bush. */
export const DEN = 4;
export function warrensOf(front: Isle & Pick<Front, "land">, line: Road, workshop: boolean): number[] {
	const land = front.land ?? emptyLand, road = roadOf(line, land);
	const trees = standing(front, line);
	const homes: number[] = [];
	const cuts = (land.felled ?? []).flatMap(id => WOOD[id] ? [WOOD[id].x] : []);
	const fields = plots.flatMap(({ x }, i) => (land.cleared & ~land.built) & (1 << i) ? [x] : []);
	// The original pasture stays productive. Elsewhere a cut must leave a sunlit gap.
	const pasture = FARM_X - 1 + DEN;
	for (const bush of [pasture, ...fields, ...cuts]) {
		if (!(bush < road.west - 4 || bush > road.east + DEN + 4)) continue;
		if (workshop && Math.abs(bush - (FARM_X - 23 + DEN)) < 8) continue;
		if (bush !== pasture && (!clearOfThings(bush, false, front, road) || trees.some(t => Math.abs(t.x - bush) < 4))) continue;
		if (plots.some(({ x }, i) => land.built & (1 << i) && Math.abs(x - bush) < 8)) continue;
		if (homes.every(x => Math.abs(x + DEN - bush) >= 12)) homes.push(bush - DEN);
	}
	return homes;
}

/** The wood as it will be when every marked tree is down. */
export const afterAxe = (land: Clearing = emptyLand): Clearing => (land.axe || land.queue ? { ...land, felled: [...(land.felled ?? []), ...marksOf(land).map(({ tree }) => tree)] } : land);
/** Those that may be marked now: the ones that are marked already open the way to the next. `line`: the outermost whole walls. */
export function edgeTrees(front: Isle & Pick<Front, "land">, line: Road): EdgeTree[] {
	if (marksOf(front.land).length >= MARKS_MOST) return [];
	const all = standing({ ...front, land: afterAxe(front.land) }, line), out: EdgeTree[] = [];
	for (const way of [-1, 1]) {
		const side = all.filter((it) => (it.x - KEEP_X) * way > 0).sort((a, b) => (a.x - b.x) * way);
		const wall = way < 0 ? line.west : line.east;
		for (const it of [...side.slice(0, EDGE), ...side.filter((t) => (t.x - wall) * way > 0).slice(0, EDGE)]) if (!out.includes(it)) out.push(it);
	}
	return out;
}
/** The nearest of them the rider means. */
export const TREE_REACH = 2.8;

/** A coin has been paid: the tree is marked, and the builders come to the marked ones in their turn (Builder.ts). */
export function orderAxe(front: Front, tree: number, x: number): Front {
	const land = front.land ?? emptyLand, marks = marksOf(land), mark = { tree, x, left: CUT_MS };
	if (marks.length >= MARKS_MOST || marks.some((it) => it.tree === tree) || land.felled?.includes(tree) || front.bomb || front.sailing || front.assault) return front;
	return { ...front, land: land.job || land.axe ? { ...land, queue: [...(land.queue ?? []), mark] } : { ...land, axe: mark } };
}
export { lastGuard };
