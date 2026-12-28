import { BUILDING_COSTS, CAMP_MAX_LEVEL, wallArchers, type BuildingId } from "./Camp";
import type { Front } from "./CampFront";
import { borders, KEEP_X } from "./CampWorld";
import { SITE } from "./CampLayout";
import { FARM_BITS, FARM_MASK, plots } from "./Frontier";

// Every wall and every tower of an island is raised by itself, at the place where it stands, as in Kingdom Two Crowns.
// `levels` of the camp is the best the builders have made so far (that is what the account keeps); how high each of them
// stands on this island is kept with the expedition, in `front.heights`.

/** The inner wall of either side, the tower of the castle, and what was built on a plot (its number in Frontier.plots). */
export type Site = "west" | "east" | "tower" | "p1" | "p2" | "p4" | "p5" | "p6" | "p8" | "p9" | "p10" | "p12" | "p13";
export type Heights = Partial<Record<Site, number>>;
export const SITES: readonly Site[] = ["west", "east", "tower", "p1", "p2", "p4", "p5", "p6", "p8", "p9", "p10", "p12", "p13"];
export const WALL_SITES: readonly Site[] = ["west", "east", "p2", "p5", "p8", "p12"], TOWER_SITES: readonly Site[] = ["tower", "p1", "p4", "p6", "p9", "p10", "p13"];
type Kind = "wall" | "tower";
export const kindOf = (site: Site): Kind => (WALL_SITES.includes(site) ? "wall" : "tower");
/** The plot a site stands on, or -1 for what belongs to the castle. */
export const plotOf = (site: Site) => (site[0] === "p" ? Number(site.slice(1)) : -1);
type Levels = Record<BuildingId, number>;
type Land = Pick<Front, "land" | "heights">;

/**
 * How high it stands. Nothing written down means "as high as the best": that is a camp from before the buildings were
 * raised one by one, and nobody loses a wall by it. 0 is bare ground.
 */
export function heightOf(front: Land, levels: Levels, site: Site): number {
	const plot = plotOf(site), best = levels[kindOf(site)];
	if (plot >= 0) {
		if (!((front.land?.built ?? 0) & (1 << plot))) return 0;
		// a lookout may go up in the wood before the tower of the castle does
		return Math.max(1, Math.min(front.heights?.[site] ?? best, Math.max(1, best)));
	}
	return Math.max(0, Math.min(front.heights?.[site] ?? best, best));
}
export const heightsOf = (front: Land, levels: Levels) => Object.fromEntries(SITES.map((site) => [site, heightOf(front, levels, site)])) as Record<Site, number>;

export type Sides = { west: number; east: number };
/** The inner walls, and the outermost whole ones: those that the raiders meet. */
/** An inside lookout is still on duty while its arrows can reach the wall. */
export const TOWER_REACH = 38;
export const onWatch = (x: number, line: Sides) => x <= line.west + TOWER_REACH || x >= line.east - TOWER_REACH;
export const innerWalls = (h: Record<Site, number>): Sides => ({ west: h.west, east: h.east });
export const frontWalls = (h: Record<Site, number>): Sides => ({ west: h.p8 || h.p2 || h.west, east: h.p12 || h.p5 || h.east });

/** Whoever has never been written down is, as he stands: the next level of the best must not lift him along. */
export function pinHeights<F extends Land>(front: F, levels: Levels): F {
	const now = heightsOf(front, levels), heights: Heights = { ...front.heights };
	// what is not built has no height of its own yet, but the walls and the tower of the castle do: bare ground
	for (const site of SITES) if (now[site] || plotOf(site) < 0) heights[site] = now[site];
	return { ...front, heights };
}
export function raiseSite<F extends Land>(front: F, levels: Levels, site: Site, to: number): F {
	const pinned = pinHeights(front, levels);
	return { ...pinned, heights: { ...pinned.heights, [site]: to } };
}

export type Step = { to: number; /** it is the first of its kind this high: the builders learn it, and the account keeps it */ lead: boolean; /** every one of them costs the same, whether the builders know this level already or not */ price: number };
/** What the next level of this one is and costs; null at the top. `first`: the tower of the castle has to stand before it. */
export function nextStep(front: Land, levels: Levels, site: Site): Step | "first" | null {
	const kind = kindOf(site), to = heightOf(front, levels, site) + 1;
	if (to > CAMP_MAX_LEVEL) return null;
	if (to > levels[kind] + 1) return "first";
	return { to, lead: to > levels[kind], price: BUILDING_COSTS[kind][to - 1] };
}

/** Where the rider stops to pay for it, and how near he has to be. */
export function siteX(site: Site, walls: Sides): number {
	const plot = plotOf(site);
	if (plot >= 0) return plots[plot].x;
	if (site === "tower") return SITE.tower;
	const { west, east } = borders({ west: Math.max(1, walls.west), east: Math.max(1, walls.east) });
	return site === "west" ? west + 3.7 : east - 3.7;
}
export const SITE_REACH = 2.9;

// ---- the bonus of a kind ------------------------------------------------------------------------------------------------

export interface KindState {
	/** the best level of this kind */ best: number;
	/** the level whose bonus counts: every one of them that stands is at least this high */ active: number;
	/** how many stand, and how many of them are lower than the best */ count: number; behind: number;
}
export function kindState(front: Land, levels: Levels, kind: Kind): KindState {
	const all = (kind === "wall" ? WALL_SITES : TOWER_SITES).map((site) => heightOf(front, levels, site)).filter((n) => n > 0);
	const best = levels[kind];
	return { best, active: all.length ? Math.min(best, ...all) : 0, count: all.length, behind: all.filter((n) => n < best).length };
}
/** The camp as its bonuses see it: a wall or a tower that lags holds the bonus of all of them down to its own level. */
export function activeLevels(front: Land, levels: Levels): Levels {
	return { ...levels, wall: kindState(front, levels, "wall").active, tower: kindState(front, levels, "tower").active };
}

/** The farms as their bonus sees them: the mill by the castle and all outer farms. */
export function farmState(front: Pick<Front, "land">, mill: number): KindState {
	const built = front.land?.built ?? 0, manor = front.land?.manor ?? 0;
	// a farm that does not exist holds nothing down; a stone house makes an outer farm a farm of level 3
	const all = [Math.min(3, mill), ...FARM_BITS.map((bit) => (built & bit ? (manor & bit ? 3 : 1) : 0))].filter((n) => n > 0);
	const best = all.length ? Math.max(...all) : 0;
	return { best, active: all.length ? Math.min(...all) : 0, count: all.length, behind: all.filter((n) => n < best).length };
}
/** The level of the farms whose bonus counts, 0..3. */
export const activeFarm = (front: Pick<Front, "land">, mill: number) => farmState(front, mill).active;

/** The same for a whole camp: what every payout and every run reads its bonuses from. */
export const bonusCamp = <C extends { levels: Levels }>(camp: C, front: Land): C => ({ ...camp, levels: activeLevels(front, camp.levels) });

// ---- the two stalls by the fire -------------------------------------------------------------------------------------------

export type Tool = "bow" | "hammer";
export const TOOL_COST: Record<Tool, number> = { bow: 2, hammer: 3 };
/** Men the village has room for with each tool: more archers as the castle grows, and a second builder. */
export const toolRoom = (tool: Tool, tier: number) => (tool === "hammer" ? 2 : Math.min(4, 1 + Math.floor(tier / 2)));
/** How many hold one. A camp from before the tools were sold has them by what is built there. */
export function toolsOf(front: Pick<Front, "tools">, levels: Levels, tool: Tool): number {
	return front.tools?.[tool] ?? (tool === "hammer" ? Number(levels.wall > 0) : wallArchers(levels));
}
export function buyTool(front: Front, levels: Levels, tool: Tool, tier: number): Front {
	const now = toolsOf(front, levels, tool);
	if (now >= toolRoom(tool, tier)) return front;
	return { ...front, tools: { bow: toolsOf(front, levels, "bow"), hammer: toolsOf(front, levels, "hammer"), [tool]: now + 1 } };
}

// ---- farms --------------------------------------------------------------------------------------------------------------

/** The castle has to be a house before anybody ploughs, and larger still for the farmhouse of stone. */
export const FARM_TIER = 2, MANOR_TIER = 3;
/** Anybody to hold a scythe: the mill by the castle, or a wheel in one of the outer brooks. */
export const farmed = (front: Pick<Front, "land">, mill = 0) => mill > 0 || !!((front.land?.built ?? 0) & FARM_MASK);

/** What the hunter brings down in a day, a coin each: more as the wood is opened, and with a tower to look out from. */
export const catchesOf = (clearings: number, tower: number) => 2 + clearings + Math.min(2, tower);

/** Is he before the door of the hall? */
export const atHall = (x: number) => Math.abs(x - KEEP_X) < 9;
