jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import { BOARD_MS, CAMERA_WEST, DOG_X, OPEN_SEA, GUIDE_HOME, RIDER_WEST, SHORE_SLOPE, SHORE_X, SITE, VOYAGE_MS, voyageX } from "./CampLayout";
import { districtWidth } from "@/components/camp/Districts";
import { DISTRICTS } from "./Camp";
import { DISTRICT_X } from "./DistrictArt";
import { borders, engineAt, ENGINE_WIDE, keepFor, KEEPS, KEEP_X, SCAFFOLD, constructionSites, STANDS, RIFT_EAST, RIFT_WEST, TENT_X, WORLD_PROPS } from "./CampWorld";
import { frontier, plots } from "./Frontier";
import { BANNER_OUT, CAVE_GAP, ISLANDS, landmark, posts, riftSites, stationAt } from "./CampFront";
import { altarX, cryptX, HALF, healerX, monolithX, placesOn } from "./Isles";
import { SPOTS } from "./SpotArt";
import { GRID, GRID_CELL } from "./GridArt";
import { SHIELD_TIER } from "./CampFront";
import { yardThings } from "./YardArt";
import { SIZE } from "./SceneScale";
import { FORT_CELL, WALL_FOOT, WALL_WIDE } from "./BuildingArt";

type Foot = { name: string; from: number; to: number };
const around = (name: string, x: number, w: number): Foot => ({ name, from: x - w / 2, to: x + w / 2 });
// the last painted column of each wall in the atlas, six pixels to a cell
const wallWidth = (level: number) => (level ? (WALL_FOOT + WALL_WIDE[level]) / FORT_CELL : 0);
const prop = (name: string, x: number) => {
	const p = WORLD_PROPS.filter((q) => q.motion !== "wind" || q.h < 7.5).sort((a, b) => Math.abs(a.x + a.w / 2 - x) - Math.abs(b.x + b.w / 2 - x))[0];
	return { name, from: p.x, to: p.x + p.w };
};

/** the four stalls are one drawing with other goods */
const STALL = GRID["stall-bow"]!.w / GRID_CELL;
/** Everything that stands on the ground of an island with this much built. People, bushes and trees may stand in front or behind. */
function footprints({ wall, built, district, engine, ring }: { wall: number; built: number; district: number; engine: boolean; ring: number }): Foot[] {
	const { west, east } = frontier(wall, ring), inner = borders(wall);
	const thick = wallWidth(wall);
	const things: Foot[] = [
		around("keep", KEEP_X, keepFor({ any: built }).w),
		around("tower", SITE.tower, 8.6),
		// with the outer western wall lost the engine is rolled back to the inner one, and stands before this tower
		...(engine && west > 200 ? [] : [around("yard tower", SITE.yard, 8.6)]),
		around("treasury", SITE.treasury, 6.4),
		around("anvil", SITE.anvil, 3.3), around("bomb", SITE.bomb, 3.3),
		around("bakery", SITE.bakery, SPOTS.bakery[2] / SPOTS.bakery[5]), 		// the shops of the outer ground stand once the outer wall does; the engine rolls with the line of the walls
		...(ring ? [around("pikes", SITE.pikes, SPOTS.pikestall[2] / SPOTS.pikestall[5]), around("workshop", SITE.workshop, SPOTS.workshop[2] / SPOTS.workshop[5]), around("barrel", SITE.barrel, 4)] : []),
		...(engine ? [{ name: "engine", from: engineAt(west), to: engineAt(west) + ENGINE_WIDE }] : []),
		around("stable", SITE.stable, SPOTS.stable[2] / SPOTS.stable[5]), around("shrine", SITE.shrine, 5),
		around("scythe", STANDS.scythe.x, STALL), around("hammer", STANDS.hammer.x, STALL), around("bow", STANDS.bow.x, STALL),
		around("caravan", SITE.caravan, 10.6), around("wild mount", SITE.wildMount, 5), around("chest", SITE.forestChest, 3.2),
		around("fire of the vagrants", SITE.hearth, 9.8), { name: "tent", from: TENT_X, to: TENT_X + 9.8 },
		// at the border, outside the walls
		around("west banner", west - BANNER_OUT, 4.4), around("east banner", east + BANNER_OUT, 4.4), around("gem chest", SITE.gemChest, 3.2),
		around("first chest", SITE.firstChest, 3.2), around("ship", SITE.stocks, 25), around("mine", SITE.mine, 14),
		prop("west flag", SITE.stable - 8.7),
		...(district ? DISTRICTS.map((id) => around(id, DISTRICT_X[id], districtWidth(id, district)))
			: [prop("target", 404), around("smithy", SITE.forge, SPOTS.smithy[2] / SPOTS.smithy[5])]),
		...plots.flatMap(({ x, type }, i) => (!(ring & (1 << i)) || type === "wall" ? [] : [around("plot " + i, x, type === "farm" ? 11.4 : 8.6)])),
	];
	if (wall) things.push({ name: "west wall", from: inner.west, to: inner.west + thick }, { name: "east wall", from: inner.east - thick, to: inner.east });
	if (wall) plots.forEach(({x,type},i) => {
		if (type !== "wall" || !(ring & (1 << i))) return;
		const from = x < SITE.keep ? x - 4 : x + 4 - thick;
		things.push({ name: "wall " + i, from, to: from + thick });
	});
	return things.sort((a, b) => a.from - b.from);
}

const overlaps = (things: Foot[], slack: number) => things.slice(1).flatMap((t, i) => {
	const before = things[i];
	return before.to - t.from > slack ? [`${before.name} covers ${(before.to - t.from).toFixed(1)} of ${t.name}`] : [];
});

it("never puts one structure on top of another, whatever has been built", () => {
	const found = new Set<string>();
	for (let wall = 0; wall <= 6; wall++) for (const built of [0, 1, 5, 9, 13, 17, 24]) for (let district = 0; district <= 3; district++)
		for (const engine of wall >= 3 ? [false, true] : [false]) for (const ring of [0, 63, 16383, 16383 & ~256, 16383 & ~4096, 16383 & ~36])
			// a village without a wall has nothing but its keep and its stands yet
			overlaps(footprints({ wall, built, district, engine, ring }).filter((t) => wall || !["workshop", "treasury", "barrel", "bomb", "anvil", "pikes", "caravan", "west banner", "east banner"].includes(t.name)), .35).forEach((o) => found.add(o));
	expect([...found]).toEqual([]);
});

it("keeps the door of the keep free between the stalls of the shields, and each of them clear of its neighbour", () => {
	expect(SITE.westShield - STALL / 2).toBeGreaterThan(STANDS.hammer.x + STALL / 2 - .1);
	expect(SITE.eastShield + STALL / 2).toBeLessThan(STANDS.bow.x - STALL / 2 + .1);
	expect(SITE.eastShield - SITE.westShield - STALL).toBeGreaterThan(3);
	expect(Math.abs((SITE.eastShield + SITE.westShield) / 2 - KEEP_X)).toBeLessThan(.2);
});

it("gives the keeper of the gems a place of his own on every level and island, and takes his gems where he stands", () => {
	const man = around("keeper", SITE.gems, 1.7), covers = (t: Foot) => t.to > man.from && t.from < man.to;
	for (let wall = 0; wall <= 6; wall++) for (const built of [0, 1, 5, 9, 13, 17, 24]) for (let district = 0; district <= 3; district++) for (const engine of [false, true]) for (const ring of [0, 63, 16383, 16383 & ~256, 16383 & ~4096, 16383 & ~36]) {
		const things = [...footprints({ wall, built, district, engine, ring }), around("west shields", SITE.westShield, STALL), around("east shields", SITE.eastShield, STALL)];
		expect(things.filter(covers).map((t) => t.name)).toEqual([]);
	}
	for (const { inset } of ISLANDS) {
		expect(landmark(SITE.gems, inset, false)).toBe("vault");
		expect(landmark(SITE.gems + 3.1, inset, false)).not.toBe("vault");
		// once the ship lies at the pier: between the lighthouse and the western portal
		expect(landmark(SITE.keeper + inset, inset, true)).toBe("vault");
		expect(landmark(SITE.gems, inset, true)).not.toBe("vault");
		expect(SITE.keeper - .85).toBeGreaterThan(SITE.beacon + 3.2);
	}
	// no station of the yard is within reach of him, and bread is still asked for before the door of the bakery
	expect(SITE.gems - 3).toBeGreaterThan(SITE.bakery + 3);
	for (let wall = 1; wall <= 6; wall++) { const { west, east } = borders(wall); expect(stationAt(SITE.gems, posts(west, east))).toBeNull(); }
});

it("sets the small things of the yard on ground where nothing is built yet, and never one on another", () => {
	const found = new Set<string>(), seen = new Set<string>();
	for (let wall = 1; wall <= 6; wall++) for (const tier of [1, 2, 3, 4, 5, 6]) for (let district = 0; district <= 3; district++) for (const engine of [false, true]) for (const ring of [0, 63, 16383, 16383 & ~36]) {
		const things = yardThings({ tier, land: { cleared: 0, built: ring }, walls: borders(wall), mill: !!district, forge: !!district });
		things.forEach((it) => seen.add(it.name));
		const ground = footprints({ wall, built: tier * 4, district, engine, ring }).filter((t) => !["smithy", "anvil"].includes(t.name) || tier >= 5);
		if (tier >= SHIELD_TIER) ground.push(around("west shields", SITE.westShield, STALL), around("east shields", SITE.eastShield, STALL));
		ground.push(around("keeper", SITE.gems, 1.7));
		const small = things.map((it) => around(it.name, it.x, GRID[it.name]!.w / GRID_CELL));
		overlaps([...ground, ...small].sort((a, b) => a.from - b.from), .4).filter((it) => it.includes("yard-")).forEach((it) => found.add(it));
	}
	expect([...found]).toEqual([]);
	expect(seen.size).toBe(6);
});

it("puts the hut of the hermit deep in the wood, clear of the dog, the chest, the mine and every portal", () => {
	const hut = { from: SITE.hermit - 7.5, to: SITE.hermit + 7.5 };
	expect(hut.from).toBeGreaterThan(DOG_X + 2);
	expect(hut.to).toBeLessThan(SITE.gemChest - 1.5);
	// beyond the outer wall and the fire of the vagrants
	expect(hut.from).toBeGreaterThan(SITE.outerEastWall + 30);
	for (const island of [1, 2, 3, 4, 5]) for (const { x } of riftSites({ island, hp: { west: 3, east: 3 } })) expect(Math.abs(x - SITE.hermit)).toBeGreaterThan(20);
});

it("keeps the shape of every keep: as wide as its own picture says", () => {
	const { PNG } = require("pngjs");
	const read = (n: number) => PNG.sync.read(require("fs").readFileSync(`assets/camp/keep-${n}.png`));
	KEEPS.forEach(([h, aspect], i) => {
		const art = read(i + 1), keep = keepFor({ any: i * 4 + 1 });
		expect(aspect).toBeCloseTo(art.width / art.height, 3);
		expect(keep.w / keep.h).toBeCloseTo(art.width / art.height, 2);
		expect(keep.h).toBe(h);
	});
	// a castle of the last stage towers over everything else, and still leaves sky above it
	expect(keepFor({ any: 24 }).h).toBeGreaterThan(SIZE.tower(6) * 1.5);
	expect(keepFor({ any: 24 }).h).toBeLessThan(28);
});

it("raises the walls level by level without squeezing their bricks", () => {
	const heights = [1, 2, 3, 4, 5, 6].map((l) => SIZE.wall(l));
	expect(heights[5]).toBeGreaterThan(SIZE.rider * 2);
	expect(heights[0]).toBeGreaterThan(SIZE.rider);
	for (let l = 2; l <= 6; l++) expect(wallWidth(l)).toBeGreaterThan(wallWidth(1));
	for (let level = 1; level <= 6; level++) {
		const { west, east } = borders(level);
		const [left, right] = constructionSites("wall", { wall: level, tower: 0, fire: 0, flag: 0 });
		expect(left + SCAFFOLD.w).toBeGreaterThan(west);
		expect(right).toBeLessThan(east);
	}
});

it("has a tower behind either gate of the village, each at a man's distance from its wall", () => {
	for (let wall = 1; wall <= 6; wall++) {
		const { west, east } = borders(wall);
		const gaps = [SITE.yard - 4.3 - (west + wallWidth(wall)), east - wallWidth(wall) - (SITE.tower + 4.3)];
		for (const gap of gaps) { expect(gap).toBeGreaterThan(-.35); expect(gap).toBeLessThan(30); }
	}
	// he pays for the wall and for the tower at places of their own, and the scythes are a third one
	expect(SITE.yard - (borders(6).west + 3.7)).toBeGreaterThan(5.8);
	expect(STANDS.scythe.x - SITE.yard).toBeGreaterThan(5.8);
});

it("lets the rider reach every station of the yard on its own", () => {
	const map = posts(260, 378);
	for (const slot of ["deposit", "westShield", "eastShield", "forge", "barrel", "bomb", "pikes", "engine", "caravan"] as const) expect(stationAt(map[slot], map)).toBe(slot);
	const places = [map.forge, map.barrel, map.bomb].sort((a, b) => a - b);
	for (let i = 1; i < places.length; i++) expect(places[i] - places[i - 1]).toBeGreaterThan(3);
});

it("leaves the pier, the lighthouse and the second ring apart on every island", () => {
	for (const { inset } of ISLANDS) {
		expect(SITE.beacon + inset + 3.2).toBeLessThan(SITE.outerWestWall - 4);
		// the bell stands on the shore between the ship and the lighthouse; the stocks lie inland of the portal
		expect(SITE.bell - 2.2).toBeGreaterThan(SHORE_X + 5);
		expect(SITE.bell + 2.2).toBeLessThan(SITE.beacon - 3.2);
		expect(SITE.stocks - 12.5).toBeGreaterThan(RIFT_WEST + inset + 6);
		expect(RIFT_EAST - CAVE_GAP - 20 - inset - 6).toBeGreaterThan(SITE.mine + 7);
		// from the west: open sea, the ship, the shore, the lighthouse, the portal
		expect(SITE.pier + inset + 12).toBeLessThanOrEqual(SHORE_X + inset + 2);
		expect(SHORE_X + SHORE_SLOPE).toBeLessThan(SITE.beacon - 3.2);
		expect(SITE.beacon + 3.2).toBeLessThan(RIFT_WEST - 6);
		// a rider never sees the portal of the wood and the one on the pier in one picture
		expect(RIFT_WEST - SITE.dock).toBeGreaterThan(110);
		// the eastern portal never reaches the crystal chest
		expect(RIFT_EAST - inset - CAVE_GAP - 6).toBeGreaterThan(SITE.gemChest + 3);
	}
	for (const x of Object.values(GUIDE_HOME)) expect(x).toBeGreaterThan(0);
});

it("leaves nothing that stands on the ground in the sea, and nothing but water west of the ship", () => {
	for (const { inset } of ISLANDS) {
		const land = SHORE_X + inset + SHORE_SLOPE;
		// (the portal and the lighthouse move in with the island's end)
		for (const p of WORLD_PROPS) if (p.tree === undefined) expect(p.x + p.w / 2 + (p.motion === "portal" && !p.flip ? inset : 0)).toBeGreaterThan(land);
		for (const { x, type } of plots) expect(x - (type === "farm" ? 11.4 : 8.6) / 2).toBeGreaterThan(land);
		const { west, east } = frontier(6, 63);
		for (const x of Object.values(posts(west, east))) expect(x).toBeGreaterThan(land);
		for (const [name, x] of Object.entries(SITE)) if (name !== "pier" && name !== "dock") expect(x + (name === "beacon" || name === "bell" || name === "keeper" ? inset : 0)).toBeGreaterThan(land);
		// forty cells of open sea beyond her bow are within the camera's reach
		expect(CAMERA_WEST).toBeLessThanOrEqual(SITE.pier - 12 - 40);
		expect(RIDER_WEST).toBeGreaterThan(SITE.pier - 12);
	}
});

it("sails from the deck westward, and the camera goes with her", () => {
	for (const { inset } of ISLANDS) {
		const deck = voyageX(0, inset);
		expect(deck).toBeGreaterThan(SITE.pier + inset - 12);
		expect(deck).toBeLessThan(SITE.pier + inset + 12);
		expect(voyageX(BOARD_MS, inset)).toBe(deck);
		let before = deck, step = 0;
		for (let age = BOARD_MS + 100; age <= VOYAGE_MS; age += 100) {
			const x = voyageX(age, inset), way = before - x;
			expect(way).toBeGreaterThan(step);
			before = x; step = way;
		}
		// whatever the width of the view, the bound under way never holds the camera back, and the shore is long out of sight
		for (let view = 54; view <= 80; view++) {
			const left = voyageX(VOYAGE_MS, inset) - view / 2;
			expect(left).toBeGreaterThan(CAMERA_WEST - OPEN_SEA + inset);
			expect(left + view).toBeLessThan(SHORE_X + inset);
		}
	}
});

it("puts the house for hire where the tent stood, clear of its neighbours", () => {
	const half = SPOTS.house[2] / SPOTS.house[5] / 2;
	expect(SITE.tent - half).toBeGreaterThan(SITE.outerEastWall + 16);
	expect(SITE.tent + half).toBeLessThan(DOG_X);
});

it("finds free ground for the altar, the crypt, the monolith and the tent of the healer on every island that has them", () => {
	for (const island of [2, 3, 4, 5]) {
		const rifts = riftSites({ island, hp: { west: 3, east: 3 } }).map(({ x, side }) => around("portal " + side + x, x, 12));
		const own = placesOn({ island }).map(({ id, x }) => around(id, x, HALF[id] * 2)).concat(around("healer", healerX, HALF.healer * 2));
		for (let wall = 1; wall <= 6; wall++) for (const ring of [0, 63, 16383, 16383 & ~256, 16383 & ~4096, 16383 & ~36]) {
			const things = footprints({ wall, built: 24, district: 3, engine: wall >= 3, ring }).filter((t) => (t.name !== "mine" || island === 2 || island === 4) && (t.name !== "first chest" || island <= 3));
			expect(overlaps([...things, ...rifts, ...own].sort((a, b) => a.from - b.from), 1)).toEqual([]);
		}
	}
	expect([altarX, monolithX, cryptX(3)]).toEqual([50, 491.6, 613]);
	// the pictures are as wide as it is told here
	for (const [name, id] of [["altar", "altar"], ["crypt", "crypt"], ["monolith", "monolith"]] as const) expect(GRID[name]!.w / GRID_CELL).toBeCloseTo(HALF[id] * 2, 1);
});
