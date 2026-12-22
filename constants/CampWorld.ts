import {SIZE} from "./SceneScale";
import { siegeSeason } from "./Siege";
import type { BuildingId } from "./Camp";
import type { ImageSourcePropType } from "react-native";

/**
 * The wide camp, as in Kingdom Two Crowns: the old 64-cell scene is its middle, a wall closes each side, and outside the walls
 * lie the fields, the recruiting stands and the portals the monsters come from. Every number is a cell of the scene grid.
 */
export const WORLD_W = 640;
export const VILLAGE_OFFSET = (WORLD_W - 192) / 2;
export const RIFT_WIDTH = 12;
export const RIFT_HEIGHT = 10.8;
export const RIFT_WEST = 18;
export const RIFT_EAST = WORLD_W - RIFT_WEST;
export const MARCH_MS = 26000;
// Keep the homestead clear of the west gate kill zone even with the deepest wall.
export const FARM_X = VILLAGE_OFFSET - 17;
export const FIRE_REACH = 17;
export const IMPACT_MS = 722;
export const ENGINE_X = 13;
export function siegeProjectile(progress: number) {
	"worklet";
	const t = Math.max(0, Math.min(1, progress));
	// Coordinates relative to the outside of the wall and the ground.
	return { x: ENGINE_X + 2.25 - (ENGINE_X + 2.25 + FIRE_REACH / 2) * t,
		height: .75 + 6.75 * (1 - t) + 52 * t * (1 - t) };
}

export const TENT_X = VILLAGE_OFFSET + 254;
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

export type WorldProp = { woodlandIndex?: number; src: ImageSourcePropType; x: number; w: number; h: number; flip?: boolean; motion?: "wind" | "portal" | "field"; /** earned stones needed for it to appear */ from?: number; };

// art pixels per cell
const P = 6;
const K = (n: string): ImageSourcePropType =>
	({ portal: require("../assets/camp/forest-rift.png"), farm: require("../assets/camp/field.png"), oak: require("../assets/kingdom/oak.png"), pine: require("../assets/kingdom/pine.png"), bush: require("../assets/kingdom/bush.png"), bow: require("../assets/kingdom/stand-bow.png"), hammer: require("../assets/kingdom/stand-hammer.png"), scythe: require("../assets/kingdom/stand-scythe.png"), flag: require("../assets/kingdom/flag1.png"), shed: require("../assets/kingdom/shed.png"), target: require("../assets/kingdom/target.png"), scaffold: require("../assets/kingdom/scaffold.png"), hall: require("../assets/kingdom/hall1.png"), hall2: require("../assets/kingdom/hall2.png"), hall3: require("../assets/kingdom/hall3.png") } as Record<string, ImageSourcePropType>)[n];

/** Back to front. `w` and `h` are in cells. */
/** The keep at the middle of the camp: a hut, a house or a castle with a lit gate, by how much has been built. Size in cells. */
export function keepFor(levels: Record<string, number>): { src: ImageSourcePropType; w: number; h: number } {
	const built = Object.values(levels).reduce((a, b) => a + b, 0);
	if (!built) return { src: K("hall"), w: 13, h: 9 };
	const stage = Math.min(5, Math.floor((built - 1) / 4));
	const halls = [require("../assets/camp/keep-1.png"), require("../assets/camp/keep-2.png"), require("../assets/camp/keep-3.png"), require("../assets/camp/keep-4.png"), require("../assets/camp/keep-5.png"), require("../assets/camp/keep-6.png")];
	return { src: halls[stage], w: [14, 17, 18, 18, 20, 21][stage], h: stage<2?SIZE.house(stage+1):SIZE.castle(stage) };
}
/** Where the walls stand, in cells relative to CORE_X: the left one ends 2 cells before the old scene, the right one starts 66 cells in. */
export const TOWER_SCALE = 0.72;
export const WALL_SCALE = 0.60;
export const WALL_DECK = [0, 30, 39, 46, 55, 63, 71] as const;
export function siegeWeather(night: number) {
	const season = siegeSeason(night);
	return season === "winter" ? "snow" : season === "summer" || night % 2 ? "clear" : "rain";
}
export const MONSTER_SIZE = 64 / 21;
export const LEFT_WALL_BOX = -26;
export const RIGHT_WALL_BOX = 66;

/** The first palisade wraps the centre. Expanding both fronts never moves a portal. */
export function borders(level: number, engine = false) {
	const inset = [0, 1, 2, 3, 4, 5, 6].includes(level) ? 6 - level : 0;
	const west = level === 0 ? CORE_X + 1 : CORE_X + LEFT_WALL_BOX + 1 + inset * 3;
	const east = level === 0 ? CORE_X + 32 : CORE_X + RIGHT_WALL_BOX + 24 - inset * 1.5;
	// Reserve space behind the west gate for the loaded engine and its crew.
	return { west: engine ? Math.min(west, CORE_X - 23) : west, east };
}

function forestRoad(east: number): WorldProp[] {
	// The camp and both approaches have separate clearings. Leave the rift mouth unobstructed.
	const offsets = east
		? [30, 41, 55, 63, 77, 89, 104, 117, 131, 178, 188, 222, 232]
		: [29, 38, 52, 62, 78, 88, 101, 113, 126, 142, 153, 169, 181, 195, 204];
	return offsets.flatMap((x, i) => {
		const h = 15 + (i * 13 + east * 7) % 9;
		const w = h * (i % 3 === 1 ? .58 : .86);
		const left = east ? WORLD_W - x - w : x;
		return [
			{ woodlandIndex: i + east * 3, src: K(i % 3 === 1 ? "pine" : "oak"), x: left, w, h, flip: !!east, motion: "wind" as const },
			{ woodlandIndex: i + east * 3, src: K("bush"), x: left + w * .27, w: 5.3, h: 3.7, flip: i % 2 === 1 },
		];
	});
}

export const WORLD_PROPS: readonly WorldProp[] = [
	{ src: K("portal"), motion: "portal", x: RIFT_WEST - RIFT_WIDTH / 2, w: RIFT_WIDTH, h: RIFT_HEIGHT },
	{ src: K("portal"), motion: "portal", x: RIFT_EAST - RIFT_WIDTH / 2, w: RIFT_WIDTH, h: RIFT_HEIGHT, flip: true },
	...forestRoad(0), ...forestRoad(1),
	// the left side
	{ src: K("oak"), motion: "wind", x: FARM_X + 12, w: 96 / P, h: 112 / P },
	{ src: K("pine"), motion: "wind", x: FARM_X + 11, w: 64 / P, h: 112 / P },
	{ src: K("pine"), motion: "wind", x: FARM_X + 27, w: 64 / P, h: 112 / P },
	{ src: K("shed"), x: FARM_X + 15+8-0.75*SIZE.house(2), w: 96/64*SIZE.house(2), h: SIZE.house(2), from: 15 },
	{ src: K("farm"), motion: "field", x: FARM_X + 12, w: 19, h: 40 / P, from: 15 },
	{ src: K("scythe"), x: FARM_X + 32+2.6666666666666665-0.4*SIZE.stand, w: 32/40*SIZE.stand, h: SIZE.stand },
	{ src: K("flag"), motion: "wind", x: FARM_X + 29+2.6666666666666665-0.25*SIZE.banner(3), w: 32/64*SIZE.banner(3), h: SIZE.banner(3) },
	{ src: K("flag"), motion: "wind", x: VILLAGE_OFFSET + 157+2.6666666666666665-0.25*SIZE.banner(3), w: 32/64*SIZE.banner(3), h: SIZE.banner(3) },
	{ src: K("bush"), motion: "wind", x: FARM_X + 9, w: 32 / P, h: 24 / P },
		// the right side, past the second wall (which stands at CORE_X + 65)
	{ src: K("oak"), motion: "wind", x: VILLAGE_OFFSET + 194, w: 96 / P, h: 112 / P },
	{ src: K("pine"), motion: "wind", x: VILLAGE_OFFSET + 198, w: 64 / P, h: 112 / P },
	{ src: K("hammer"), x: VILLAGE_OFFSET + 162+2.6666666666666665-0.4*SIZE.stand, w: 32/40*SIZE.stand, h: SIZE.stand },
	{ src: K("bow"), x: VILLAGE_OFFSET + 170+2.6666666666666665-0.4*SIZE.stand, w: 32/40*SIZE.stand, h: SIZE.stand },
	{ src: K("bush"), motion: "wind", x: VILLAGE_OFFSET + 166, w: 32 / P, h: 24 / P },
	{ src: K("target"), x: VILLAGE_OFFSET + 176+4-0.42857142857142855*SIZE.target, w: 48/56*SIZE.target, h: SIZE.target },
];

export const SCAFFOLD = { src: K("scaffold"), w: 80 / P, h: 112 / P };

/** Scaffolds and builders share the same left edge in world cells. */
export function constructionSites(id: BuildingId, levels: Record<BuildingId, number>): number[] {
	const mid = SCAFFOLD.w / 2;
	switch (id) {
		case "wall": {
			const { west, east } = borders(levels.wall);
			return [west + 6 - mid, east - 6 - mid];
		}
		case "fire": return [CORE_X + 2 + keepFor(levels).w / 2 - mid];
		case "tower": return [CORE_X + 52.5 - mid];
		case "flag": return [CORE_X + 59 - mid];
	}
}

/** A back row of dim trees along the whole bank, so the camp stands in a forest. Deterministic. */
export const FOREST: readonly { src: ImageSourcePropType; x: number; w: number; h: number; dim: number }[] = Array.from({ length: Math.ceil(WORLD_W / 5.3) + 1 }, (_, i) => {
	const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
	const pine = i % 3 !== 1;
	const k = 0.7 + r * 0.35;
	return { src: pine ? K("pine") : K("oak"), x: i * 5.3 - 4 + r * 2, w: ((pine ? 64 : 96) / P) * k, h: (112 / P) * k, dim: 0.35 + r * 0.25 };
});

/**
 * The monarch's round, in cells: from the keep out to the fields, back through the camp to the stands beyond the far wall, and home.
 * Each stop is a place he pays at, so he waits there a moment.
 */
export const HERO_ROUTE: readonly { x: number; wait: number }[] = [
	{ x: CORE_X + 24, wait: 600 },
	{ x: FARM_X + 34, wait: 2200 }, // the scythe stand and the field
	{ x: CORE_X + 14, wait: 900 },
	{ x: CORE_X + 52, wait: 1200 },
	{ x: VILLAGE_OFFSET + 164, wait: 2200 }, // the stands past the right wall
	{ x: VILLAGE_OFFSET + 172, wait: 1800 },
	{ x: TENT_X - 10, wait: 2100 },
	{ x: CORE_X + 36, wait: 900 },
];
export const STANDS = {
	scythe: { x: FARM_X + 34.7, building: "fire", role: "farmer" },
	hammer: { x: VILLAGE_OFFSET + 164.7, building: "wall", role: "builder" },
	bow: { x: VILLAGE_OFFSET + 172.7, building: "tower", role: "archer" },
} as const;
export type Stand = keyof typeof STANDS;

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
export function arrowFlight(dx: number, dy: number, progress: number) {
	"worklet";
	const t = Math.max(0, Math.min(1, progress));
	const arc = Math.min(15, 6 + Math.abs(dx) * 0.35);
	return {
		x: dx * t,
		y: dy * t - arc * t * (1 - t),
		degrees: Math.atan2(dy + arc * (2 * t - 1), Math.abs(dx)) * 180 / Math.PI * (dx < 0 ? -1 : 1),
	};
}

export function canCollectDrop(manual: number, rider: number, coin: number, elapsed: number) {
	"worklet";
	return manual === 1 && elapsed >= 450 && elapsed < 4200 && Math.abs(rider - coin) <= 3.5;
}
export function standAt(x: number): Stand | null {
	"worklet";
	if (Math.abs(x - STANDS.scythe.x) < 3.6) return "scythe";
	if (Math.abs(x - STANDS.hammer.x) < 3.6) return "hammer";
	if (Math.abs(x - STANDS.bow.x) < 3.6) return "bow";
	return null;
}

export const HERO_SPEED = 4.6;
/** How fast he rides when you steer him, in cells a second. */
export const HERO_RUN = 12;
export const HERO_TROT = 5;
/** Seconds of holding before the trot becomes a gallop. */
export const HERO_GALLOP_AFTER = 0.7;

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
};
export function mountStats(id: string) {
	return mounts[id] ?? mounts.chestnut;
}

export function coast(velocity: number, target: number, dt: number) {
	"worklet";
	const step = Math.max(0, Math.min(dt, 0.064)) * 52;
	return velocity + Math.min(step, Math.max(-step, target - velocity));
}

export function rideStep(prev: RideState, riding: boolean, seconds: number, sprint = true, stats = mounts.chestnut): RideState {
	"worklet";
	const dt = Math.min(0.064, Math.max(0, seconds));
	const held = riding ? prev.held + dt : 0;
	const running = sprint && !prev.tired && held >= HERO_GALLOP_AFTER;
	const stamina = Math.min(1, Math.max(0, prev.stamina + dt * (!riding ? 1 / stats.rest : running ? -1 / stats.sprint : 0.4 / stats.rest)));
	const tired = stamina === 0 || (prev.tired && stamina < 0.5);
	const target = sprint && held >= HERO_GALLOP_AFTER && !tired ? stats.speed : held < 0.22 ? 2.6 : HERO_TROT;
	const delta = (target > prev.speed ? 20 : 28) * dt;
	const speed = riding ? prev.speed + Math.max(-delta, Math.min(delta, target - prev.speed)) : 0;
	return { held, stamina, tired, speed };
}

/** The camera's sweep over the camp: where its left edge stands, in cells, as it pans from the middle to each end and back. */
/** The camera never goes closer than this to either end of the world: the portals are out there, not in the village. */
export const CAMERA_MARGIN = 4;
export function cameraStops(viewCells: number): number[] {
	const middle = CORE_X + (64 - viewCells) / 2;
	return [middle, CAMERA_MARGIN, middle, WORLD_W - CAMERA_MARGIN - viewCells, middle];
}
