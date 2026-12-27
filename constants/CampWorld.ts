import {SIZE} from "./SceneScale";

import { ENGINE_ART, GRID, GRID_CELL } from "./GridArt";
import type { BuildingId, District } from "./Camp";
import type { ImageSourcePropType } from "react-native";
import { WOOD, plantSize } from "./Wildwood";
import type { Plant } from "./ForestArt";

/**
 * The wide camp, as in Kingdom Two Crowns: the old 64-cell scene is its middle, a wall closes each side, and outside the walls
 * lie the fields, the recruiting stands and the portals the monsters come from. Every number is a cell of the scene grid.
 */
export const WORLD_W = 640;
export const VILLAGE_OFFSET = (WORLD_W - 192) / 2;
export const RIFT_WIDTH = 12;
export const RIFT_HEIGHT = 10.75;
export const RIFT_WEST = 18;
export const RIFT_EAST = WORLD_W - RIFT_WEST;
export { DAY_MS, DUSK_MS, MARCH_MS } from "./CampClock";
// Keep the homestead clear of the west gate kill zone even with the deepest wall.
export const FARM_X = VILLAGE_OFFSET - 17;
export const FIRE_REACH = 17;
export const IMPACT_MS = 722;
export const ENGINE_X = 7.35;
/** Where the engine stands behind the wall at `west`: behind the outer one the stall of the pikemen comes first. */
export const engineAt = (west: number) => west + (west < VILLAGE_OFFSET ? 17.2 : ENGINE_X);
/** cells a second: raiders who have broken a wall and run for the next one; people who run for their lives; the engine on its wheels */
export const RAID_RUN = 9, FOLK_RUN = 14, ENGINE_ROLL = 5;
/** they climb over the rubble first */
export const BREAK_MS = 700;
/** from a wall that has fallen to the next one */
export const pursuitMs = (from: number, to: number) => BREAK_MS + Math.abs(to - from) / RAID_RUN * 1000;
/** The cup of the engine at the top of its swing: cells from its left edge and over the ground (scripts/grid_art.py). */
export const ENGINE_CUP = ENGINE_ART ?? { x: 5.9, up: 7.9 };
/** how wide the engine is, cells */
export const ENGINE_WIDE = ENGINE_ART?.wide ?? 9.9;
export function siegeProjectile(progress: number, from: number = ENGINE_X) {
	"worklet";
	const t = Math.max(0, Math.min(1, progress));
	// Coordinates relative to the outside of the wall and the ground.
	// it leaves the cup at the top of the swing (components/SiegeMachine.tsx)
	return { x: from + ENGINE_CUP.x - (from + ENGINE_CUP.x + FIRE_REACH / 2) * t,
		height: .75 + (ENGINE_CUP.up - .75) * (1 - t) + 52 * t * (1 - t) };
}

export const TENT_X = VILLAGE_OFFSET + 268;
export const RIFT_HP = 3;
export type Flank = "west" | "east";
export type RiftHealth = Record<Flank, number>;
export function nearbyRift(x: number, inset = 0): Flank | null {
	"worklet";
	if (Math.abs(x - RIFT_WEST - inset) <= 9) return "west";
	if (Math.abs(x - RIFT_EAST + inset) <= 9) return "east";
	return null;
}
export function hitRift(health: RiftHealth, x: number) {
	const side = nearbyRift(x);
	if (!side || !health[side]) return health;
	return { ...health, [side]: health[side] - 1 };
}
export const OPEN_MS = 1050;
export const SPAWN_GAP_MS = 1200;
/** The cell where the old scene starts. */
export const CORE_X = VILLAGE_OFFSET + 64;
/** The bank the things stand on. */
export const GROUND_Y = 24;

export type WorldProp = { /** a stall of the tools (components/camp/GridArt.tsx) */ stall?: "bow" | "hammer" | "scythe"; /** a plant of the seasons (constants/Wildwood.ts), drawn from their sheets instead of `src` */ plant?: Plant; src: ImageSourcePropType; x: number; w: number; h: number; flip?: boolean; motion?: "wind" | "portal" | "field"; /** earned stones needed for it to appear */ from?: number; /** the district that takes its place */ until?: District; /** the district it belongs to */ with?: District; };

// art pixels per cell
const P = 6;
const K = (n: string): ImageSourcePropType =>
	({ portal: require("../assets/camp/forest-rift.png"), farm: require("../assets/camp/field.png"), flag: require("../assets/kingdom/flag1.png"), shed: require("../assets/kingdom/shed.png"), target: require("../assets/kingdom/target.png"), scaffold: require("../assets/kingdom/scaffold.png"), hall2: require("../assets/kingdom/hall2.png"), hall3: require("../assets/kingdom/hall3.png") } as Record<string, ImageSourcePropType>)[n];

/** So far the east of the yard has moved out: the face of the castle stands free, with the stalls of the shields beside it and not before it. The west wall keeps its place, for the fire of the engine must not reach the farm. */
export const YARD = 13.9;
/** The stalls of the hammers and of the bows, west and east of the castle: between each and the castle a stall of shields finds room. */
export const HAMMER_X = CORE_X - 6.72, BOW_X = CORE_X + 31.95, SCYTHE_X = FARM_X + 33.85;
/** The tower of the castle and its banner. */
export const TOWER_X = CORE_X + 52.5 + YARD, BANNER_X = CORE_X + 59 + YARD;
/** Back to front. `w` and `h` are in cells. */
// Height in cells and proportions of the picture (width / height in its own pixels): the width always follows from them.
export const KEEPS = [[56 / 6, 74 / 56], [9.8, 124 / 69], [12.6, 111 / 88], [121 / 8, 107 / 121], [16.4, 118 / 109], [21, 120 / 188]] as const;
/** The middle of the keep. */
export const KEEP_X = CORE_X + 12.5;
/** The camp of the first day (scripts/camp-start.py): the king's tent and a hearth, `fire` cells from its left edge. */
export const START = { src: require("../assets/camp/camp-start.png") as ImageSourcePropType, w: 109 / 8, h: 77 / 8, fire: 14 / 6 };
/** The cold hearth before the king's tent. The first coins of a campaign light it. */
export const HEARTH_X = KEEP_X - START.w / 2 + START.fire;
/** Coins in the chest on the road to the vagrants. */
export const STARTER_CHEST = 7;
/** The keep at the middle of the camp: a hut, a house or a castle with a lit gate, by how much has been built. Size in cells. */
export function keepFor(levels: Record<string, number>): { src: ImageSourcePropType; w: number; h: number } {
	const built = Object.values(levels).reduce((a, b) => a + b, 0);
	if (!built) return { src: START.src, w: START.w, h: START.h };
	const stage = Math.min(5, Math.floor((built - 1) / 4));
	const halls = [require("../assets/camp/keep-1.png"), require("../assets/camp/keep-2.png"), require("../assets/camp/keep-3.png"), require("../assets/camp/keep-4.png"), require("../assets/camp/keep-5.png"), require("../assets/camp/keep-6.png")];
	const [h, aspect] = KEEPS[stage];
	return { src: halls[stage], w: h * aspect, h };
}
export const TOWER_SCALE = 0.72;
export const WALL_SCALE = 0.60;
export { WALL_DECK } from "./BuildingArt";

export const MONSTER_SIZE = 64 / 21;
/** Where the walls stand, in cells relative to CORE_X. */
export const LEFT_WALL_BOX = -26;
export const RIGHT_WALL_BOX = 66 + YARD;
/** The trodden ground of the village: no grass, no tall trees; the walls may stand nearer than its ends. */
export const VILLAGE = [CORE_X - 27, CORE_X + 91 + YARD] as const;

/** The first palisade wraps the centre. Expanding both fronts never moves a portal. */
export function borders(level: number | { west: number; east: number }) {
	const [left, right] = typeof level === "number" ? [level, level] : [level.west, level.east];
	const inset = [0, 1, 2, 3, 4, 5, 6].includes(right) ? 6 - right : 0;
	// The yard behind either wall is as wide from the first palisade on: the engine, the treasury and the workshops need it.
	const west = left === 0 ? CORE_X - 6 : CORE_X + LEFT_WALL_BOX - 2;
	const east = right === 0 ? CORE_X + 32 + YARD : CORE_X + RIGHT_WALL_BOX + 24 - inset * .5;
	return { west, east };
}

const wood = (plant: Plant, x: number, flip?: boolean): WorldProp => {
	const { w, h } = plantSize(plant);
	return { plant, src: 0, x: x - w / 2, w, h, flip, motion: "wind" };
};

/** the flag of the farm, cells high */
export const FARM_FLAG = SIZE.rider * 1.296;
/** A thing that has been drawn one to one, if it has. */
const drawn = (name: string, x: number, more: Partial<WorldProp> = {}): WorldProp | undefined => {
	const art = GRID[name];
	return art && { src: art.src, x: x - art.w / GRID_CELL / 2, w: art.w / GRID_CELL, h: art.h / GRID_CELL, ...more };
};
/** A stall as wide and as high as it is drawn, its middle at `x`. */
const stall = (tool: NonNullable<WorldProp["stall"]>, x: number, more: Partial<WorldProp> = {}): WorldProp => {
	const art = GRID["stall-" + tool]!;
	return { stall: tool, src: art.src, x: x - art.w / GRID_CELL / 2, w: art.w / GRID_CELL, h: art.h / GRID_CELL, ...more };
};

export const WORLD_PROPS: readonly WorldProp[] = [
	{ src: K("portal"), motion: "portal", x: RIFT_WEST - RIFT_WIDTH / 2, w: RIFT_WIDTH, h: RIFT_HEIGHT },
	{ src: K("portal"), motion: "portal", x: RIFT_EAST - RIFT_WIDTH / 2, w: RIFT_WIDTH, h: RIFT_HEIGHT, flip: true },
	...WOOD.map(({ plant, x, flip }) => wood(plant, x, flip)),
	// the left side
	// Nothing is ploughed until somebody has paid for the farm by the brook (the mill, CampLayout.ts): its field and its scythes
	// come with it. The target grows into the range.
	{ src: K("farm"), with: "mill", motion: "field", x: FARM_X + 12, w: 19, h: 40 / P },
	stall("scythe", SCYTHE_X, { with: "mill" }),
	drawn("prop-farm-flag", FARM_X - 2.7, { motion: "wind" }) ?? { src: K("flag"), motion: "wind", x: FARM_X - 2.7-0.25*FARM_FLAG, w: 32/64*FARM_FLAG, h: FARM_FLAG },
	wood("bush-berry", FARM_X + 39.7),
	// the two stalls of the tools stand on either side of the fire, before the castle: twelve or thirteen cells from it, as there
	stall("hammer", HAMMER_X),
	stall("bow", BOW_X),
	wood("bush-box", VILLAGE_OFFSET + 168.7, true),
	drawn("prop-target", VILLAGE_OFFSET + 180, { until: "range" }) ?? { src: K("target"), until: "range", x: VILLAGE_OFFSET + 176+4-0.42857142857142855*SIZE.target, w: 48/56*SIZE.target, h: SIZE.target },
];

export const SCAFFOLD = { src: K("scaffold"), w: 107 / 8, h: 149 / 8 };

/** Scaffolds and builders share the same left edge in world cells. */
export function constructionSites(id: BuildingId, levels: Record<BuildingId, number>): number[] {
	const mid = SCAFFOLD.w / 2;
	switch (id) {
		case "wall": {
			const { west, east } = borders(levels.wall);
			return [west + 3 - mid, east - 3 - mid];
		}
		case "fire": return [KEEP_X - mid];
		case "tower": return [TOWER_X - mid];
		case "flag": return [BANNER_X - mid];
	}
}

/**
 * The monarch's round, in cells: from the keep out to the fields, back through the camp to the stands beyond the far wall, and home.
 * Each stop is a place he pays at, so he waits there a moment.
 */
export const HERO_ROUTE: readonly { x: number; wait: number }[] = [
	{ x: CORE_X + 24, wait: 600 },
	{ x: FARM_X + 34, wait: 2200 }, // the scythe stand and the field
	{ x: CORE_X + 14, wait: 900 },
	{ x: TOWER_X, wait: 1200 },
	{ x: BOW_X, wait: 2200 }, // the stalls by the fire
	{ x: HAMMER_X, wait: 1800 },
	{ x: TENT_X - 10, wait: 2100 },
	{ x: BOW_X + 11, wait: 900 },
];
export const STANDS = {
	scythe: { x: SCYTHE_X, building: "fire", role: "farmer" },
	hammer: { x: HAMMER_X, building: "wall", role: "builder" },
	bow: { x: BOW_X, building: "tower", role: "archer" },
} as const;
export type Stand = keyof typeof STANDS;
/** Where the levels that the account keeps are asked for. The hall and the banner are paid for right there; `hammer` and `bow` stand for the next level of the walls and of the towers, each of which is paid for at its own foot (Works.ts). */
export const BOOTHS = { hall: { x: KEEP_X, building: "fire" }, hammer: STANDS.hammer, bow: STANDS.bow, banner: { x: BANNER_X, building: "flag" } } as const;
export type Booth = keyof typeof BOOTHS;

export const HIRE_MS = 3900;
export const COIN_LAND_MS = 650;
export const HIRE_CHANGE_MS = 1350;

/** Position the exchange beside the rider so the mount cannot cover the new worker. */
export function hireRoute(id: Stand, rider: number) {
	const stand = STANDS[id].x;
	const side = rider < stand ? 1 : -1;
	const exchange = stand + side * 3.8;
	return { from: exchange + side * 4, exchange, job: stand - 8 };
}

/** Height in world cells. Each impact halves the vertical speed. */
export function coinHeight(ms: number): number {
	"worklet";
	if (ms < 0 || ms >= 787.5) return 0;
	const start = ms < 450 ? 0 : ms < 675 ? 450 : 675;
	const duration = start === 0 ? 450 : start === 450 ? 225 : 112.5;
	const time = ms - start;
	return 10 * time * (duration - time) / (450 * 450);
}

/** Position and tangent of a shot in screen coordinates, where down is positive. */
export function arrowFlight(dx: number, dy: number, progress: number, /** cells it has to climb over */ over = 0) {
	"worklet";
	const t = Math.max(0, Math.min(1, progress));
	const arc = Math.max(Math.min(15, 6 + Math.abs(dx) * 0.35), over * 4);
	return {
		x: dx * t,
		y: dy * t - arc * t * (1 - t),
		degrees: Math.atan2(dy + arc * (2 * t - 1), Math.abs(dx)) * 180 / Math.PI * (dx < 0 ? -1 : 1),
	};
}

/** Where to loose at a walker so that the arrow meets it: `speed` in cells a second, signed; never past the ends of its walk. */
export function leadTarget(x: number, speed: number, flightMs: number, from: number, to: number) {
	return Math.max(Math.min(from, to), Math.min(Math.max(from, to), x + speed * flightMs / 1000));
}

/** How long a coin lies on the road, ms: long enough to ride to it from the other wall. */
export const DROP_MS = 28000;
export function canCollectDrop(manual: number, rider: number, coin: number, elapsed: number, life = DROP_MS) {
	"worklet";
	return manual === 1 && elapsed >= 450 && elapsed < life && Math.abs(rider - coin) <= 3.5;
}
/** `cold`: nobody has lit the fire yet, and the hearth before the tent is where it is bought. */
export function standAt(x: number, cold = false): Booth | null {
	"worklet";
	if (cold && Math.abs(x - HEARTH_X) < 4.5) return "hall";
	if (Math.abs(x - KEEP_X) < 3.1) return "hall";
	if (Math.abs(x - STANDS.hammer.x) < 3.1) return "hammer";
	if (Math.abs(x - STANDS.bow.x) < 3.1) return "bow";
	if (Math.abs(x - BOOTHS.banner.x) < 2.6) return "banner";
	return null;
}

export const HERO_SPEED = 4.6;
/** How fast he rides when you steer him, in cells a second. */
export const HERO_RUN = 12;
export const HERO_TROT = 5;
/** Seconds of holding before the trot becomes a gallop. */
export const HERO_GALLOP_AFTER = 0.7;
/** Seconds of a walk before he breaks into a trot. */
export const HERO_WALK_FOR = 0.45;
/** The push of the first step: a button answers at once, and the weight shows in what follows. */
export const HERO_FIRST_STEP = 1.8;
export const HERO_TIRED = 3.4;

export type RideState = { held: number; stamina: number; tired: boolean; speed: number };
export const freshRide = (): RideState => ({ held: 0, stamina: 1, tired: false, speed: 0 });

// Speed in cells/s, continuous sprint and full recovery in seconds.
const mounts: Record<string, { speed: number; sprint: number; rest: number }> = {
	chestnut: { speed: HERO_RUN, sprint: 9, rest: 4 },
	bone: { speed: 11, sprint: 13, rest: 5 },
	unicorn: { speed: 12, sprint: 8, rest: 2.5 },
	wolf: { speed: 14, sprint: 7, rest: 3 },
	fire: { speed: 16, sprint: 6, rest: 5 },
	crocodile: { speed: 10, sprint: 16, rest: 3 },
	stag: { speed: 13, sprint: 9, rest: 3 },
	griffin: { speed: 13, sprint: 10, rest: 4 },
};
export function mountStats(id: string) {
	return mounts[id] ?? mounts.chestnut;
}

export function coast(velocity: number, target: number, dt: number) {
	"worklet";
	// out of a gallop he skids a little further; at a walk or a trot he stops short
	const braking = Math.abs(target) < Math.abs(velocity) && Math.abs(velocity) > 7;
	const step = Math.max(0, Math.min(dt, 0.064)) * (braking ? 26 : 52);
	return velocity + Math.min(step, Math.max(-step, target - velocity));
}

/** Stopped on the grass he lowers his head at once, and is fresh again in this many seconds. */
export const GRAZE_AFTER = 0.35, GRAZE_S = 1.5;
/** A tired horse eats where there is grass; in the snow there is none, but a griffin finds mice in it. */
export const canGraze = (mount: string, winter: boolean) => !winter || mount === "griffin";
/** Where grass grows for him: on the open glades (Wildwood.ts), not on the road of the village nor by the water. */
export function onGrass(x: number, glades: readonly { x: number; half: number; open: number }[], [west, east]: readonly [number, number]) {
	"worklet";
	if (x > west && x < east) return false;
	for (const glade of glades) if (glade.open > .4 && Math.abs(x - glade.x) < glade.half) return true;
	return false;
}

// ---- the wings of the griffin ---------------------------------------------------------------------------------------

/** How far a beat of them reaches, how far it throws whoever stands there, how long the flight is, and the rest before the next. */
export const GUST_REACH = 18, GUST_CELLS = 11, GUST_MS = 420, GUST_REST_MS = 6000;
/** What it takes out of him. */
export const GUST_STAMINA = .3;
export type Gust = { at: number; x: number; /** a weaker one than the griffin's */ reach?: number; cells?: number };
/** Where a raider at `x` lands, or null when it does not reach him. He is never thrown behind his own portal. */
export function gustLanding(x: number, gust: Pick<Gust, "x" | "reach" | "cells">, portal: number): number | null {
	"worklet";
	const d = x - gust.x, reach = gust.reach ?? GUST_REACH;
	if (Math.abs(d) > reach) return null;
	const to = x + (d < 0 || (d === 0 && portal < x) ? -1 : 1) * (gust.cells ?? GUST_CELLS) * (1.25 - .5 * Math.abs(d) / reach);
	return portal < gust.x ? Math.max(portal, to) : Math.min(portal, to);
}

export function rideStep(prev: RideState, riding: boolean, seconds: number, sprint = true, stats = mounts.chestnut): RideState {
	"worklet";
	const dt = Math.min(0.064, Math.max(0, seconds));
	const held = riding ? prev.held + dt : 0;
	const running = sprint && !prev.tired && held >= HERO_GALLOP_AFTER;
	const stamina = Math.min(1, Math.max(0, prev.stamina + dt * (!riding ? 1 / stats.rest : running ? -1 / stats.sprint : 0.4 / stats.rest)));
	const tired = stamina === 0 || (prev.tired && stamina < 0.5);
	const target = sprint && held >= HERO_GALLOP_AFTER && !tired ? stats.speed : held < HERO_WALK_FOR ? 2.6 : tired ? HERO_TIRED : HERO_TROT;
	const from = Math.max(prev.speed, Math.min(HERO_FIRST_STEP, target));
	// a heavy horse gathers speed step by step; a winded one lets it run out slowly
	const delta = (target > from ? (from < HERO_TROT ? 9 : 10) : tired ? 8 : 28) * dt;
	const speed = riding ? from + Math.max(-delta, Math.min(delta, target - from)) : 0;
	return { held, stamina, tired, speed };
}

/** The camera's sweep over the camp: where its left edge stands, in cells, as it pans from the middle to each end and back. */
/** The camera never goes closer than this to either end of the world: the portals are out there, not in the village. */
export const CAMERA_MARGIN = 4;
export function cameraStops(viewCells: number): number[] {
	const middle = CORE_X + (64 - viewCells) / 2;
	return [middle, CAMERA_MARGIN, middle, WORLD_W - CAMERA_MARGIN - viewCells, middle];
}
