import { BANNER_X, CORE_X, FARM_X, KEEP_X, TENT_X, TOWER_X, VILLAGE_OFFSET, YARD } from "./CampWorld";

// Where everything on the island stands: the middle of each thing, in cells of the world, from west to east. One list, so
// that a new building cannot end up on top of an old one (CampLayout.test.ts measures every level of every building).
/** How far the shore, the pier and all that stands by them lie west of where the first island ended: a rider never sees the portal of the wood and the one on the pier in one picture. */
const SHORE_OUT = 78;
export const SITE = {
	// the ship lies out on open water, west of the island's end; the lighthouse stands on the shore behind her
	pier: -56 - SHORE_OUT,
	bell: -38 - SHORE_OUT,
	/** the keeper of the gems, once the ship is at the pier: beside its bell */ keeper: -25 - SHORE_OUT,
	/** the lighthouse, on the grass behind the pier */ beacon: -31 - SHORE_OUT,
	/** the portal with the tentacles: out on the planks of the pier, over the water */ dock: -52.5 - SHORE_OUT,
	// where the ship is built, in the wood between the western portal and the outer wall
	stocks: 80,
	outerWestWall: 119,
	westWatch: 127.5, coastFarm: -36, farWestWall: 102, coastWatch: 63.25,
	westTower: 148,
	// the stall of the pikemen, past the tower: the road between the wall and the engine belongs to the squads
	pikes: 155,
	wildMount: 160.2,
	forestChest: 164.6,
	westFarm: 175,
	// the workshop of the engine, with its fire barrels stacked against its western side
	barrel: 183.2,
	workshop: 191.1,
	shrine: 199,
	stable: FARM_X + 6,
	mill: FARM_X + 22.8,
	// inside the walls: the engine stands behind the west gate, the banker and the workshops between the keep and the east gate
	keep: KEEP_X,
	// the stalls of the shields, on either side of the castle: even the widest one shows its whole face between them
	westShield: KEEP_X - 12.3,
	eastShield: KEEP_X + 12.3,
	// the banker beside the stall of the bows
	treasury: CORE_X + 38.75,
	forge: CORE_X + 34.3 + YARD,
	anvil: CORE_X + 42 + YARD,
	bomb: CORE_X + 46.2 + YARD,
	tower: TOWER_X,
	/** the tower behind the western gate, as the other one stands behind the eastern: between the wall and the stall of the scythes */ yard: CORE_X - 22.6,
	banner: BANNER_X,
	bakery: CORE_X + 67 + YARD,
	/** the keeper of the gems while there is no ship: the first ground from the castle on which nothing ever stands, in the shelter of the east wall */ gems: CORE_X + 73.2 + YARD,
	// past the east gate: the range, the caravan and the second ring
	range: VILLAGE_OFFSET + 182.4,
	caravan: VILLAGE_OFFSET + 194.8,
	eastFarm: 432,
	eastTower: 452,
	outerEastWall: 476,
	eastWatch: 566, brookFarm: 542, farEastWall: 588, mineWatch: 646,
	// the first coins of a campaign, on the road to the vagrants (first island only)
	firstChest: 490,
	hearth: TENT_X - 5.2,
	tent: TENT_X + 4.9,
	// deep in the eastern wood, on a glade of his own: the hut of the hermit of this island
	hermit: 554.5,
	gemChest: 576,
	mine: 606,
} as const;
/** Where the first coins of a campaign lie on the glade around the tent. */
export const STREWN = [304.5, 325, 328.4, 331.8, 335.2, 338.6] as const;
/**
 * Where a hermit waits who has got down in the camp: on the free ground west of the stalls, or past the banner when they
 * stopped at the tower. Nothing is sold there, so the coin he asks for is the only one the rider can mean.
 */
export const WAITS = { hall: CORE_X - 19.2, tower: CORE_X + 63.4 + YARD } as const;
/** Where a hermit who has moved into the village stands. */
/** the log the dog is caught under */
export const DOG_X = 534;
/** Where the merchant stops with his cart: on the road by the fire of the village, between the west gate and the stalls. */
export const TRADE_X = KEEP_X - 10.5;
export const GUIDE_HOME = { watch: SITE.tower + 3, guard: SITE.tower + 3, baker: SITE.bakery - 2.6, groom: SITE.stable - 2.8 } as const;

/** The west end of the island: the cell where the sloping shore meets the water. Open sea beyond; add the island's inset. */
export const SHORE_X = -46 - SHORE_OUT;
/** How far in from the water the grass reaches its full height. */
export const SHORE_SLOPE = 6;
/** As far west as the camera looks: more than forty cells of sea past the ship's bow (plus the inset). */
export const CAMERA_WEST = SITE.pier - 54;
/** As far west as the rider goes: along the jetty onto her deck (plus the inset). */
export const RIDER_WEST = SITE.pier - 5;

/** The crew boards, then she casts off; the whole crossing. */
export const BOARD_MS = 2200;
export const VOYAGE_MS = 10500;
/** How far she goes before the picture goes dark, and how far off she is when the next island comes into sight. */
const VOYAGE_CELLS = 118, LANDFALL_CELLS = 72;
/** While she is under way the camera goes with her, so many cells further out: the shore slides away and the sea rolls by. */
export const OPEN_SEA = VOYAGE_CELLS + 20;
/** Where the rider sits on her deck, cells east of her middle: behind the mast, and his horse clear of the tower at the stern. */
export const ABOARD = 2.3;
/** How far her planks lie under the road, cells: in the waist, where the horse stands, and on the raised bow. */
export const DECK = { waist: .75, bow: -.25 } as const;
/** The crew stands along her far side, so much higher in the picture than the horse in the middle. */
const FAR_SIDE = .4;
/** How far below the road somebody stands who is `dx` cells from her middle: he comes aboard over the stern and goes down into her. */
export function deckDrop(dx: number, crew = false) {
	"worklet";
	if (dx > 12 || dx < -12) return 0;
	const up = crew ? FAR_SIDE : 0, waist = DECK.waist - up;
	if (dx > 4.4) return waist * Math.max(0, 1 - (dx - 4.4) / 4);
	return dx > -4.6 ? waist : dx < -5.4 ? DECK.bow - up : DECK.bow - up + (DECK.waist - DECK.bow) * (dx + 5.4) / .8;
}
/** Where the rider stands, `age` ms after the order to sail. The ship moves by the same amount. */
export function voyageX(age: number, inset = 0) {
	"worklet";
	const u = Math.max(0, Math.min(1, (age - BOARD_MS) / (VOYAGE_MS - BOARD_MS)));
	// slowly at first, gathering way
	return SITE.pier + ABOARD + inset - VOYAGE_CELLS * u * u;
}

/** She comes in from the west, lies to, and the rider goes ashore. */
export const DOCK_MS = 4200;
export const LANDING_MS = 6400;
/** Where the rider steps onto the grass, cells from the pier. */
export const ASHORE = 32;
/** Where the rider on her deck is, `age` ms after she came into sight. */
export function landingX(age: number, inset = 0) {
	"worklet";
	const u = 1 - Math.max(0, Math.min(1, age / DOCK_MS));
	// slower and slower, the last cells on the rope
	return SITE.pier + ABOARD + inset - LANDFALL_CELLS * u * u;
}
/** The way of the finished ship from the stocks to the pier, 0..1: a heavy start, then the slope takes her. */
export function launchX(u: number, inset = 0) {
	"worklet";
	const t = Math.max(0, Math.min(1, u));
	return SITE.stocks + (SITE.pier + inset - SITE.stocks) * t * t * (3 - 2 * t);
}
/** From the bell to the last of the crew on deck. */
export const CREW_MS = 7000;
