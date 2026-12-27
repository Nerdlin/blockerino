// Made by scripts/grid_art.py from scripts/art/siege/grid: pictures drawn one to one, a pixel of theirs is a pixel of the grid.
import type { ImageSourcePropType } from "react-native";
import { CELL } from "@/siege-engine/grid";

export type GridPicture = { src: ImageSourcePropType; /** one frame, pixels */ w: number; h: number; frames: number };
export const GRID: Readonly<Record<string, GridPicture | undefined>> = {
	"catapult": { src: require("../assets/camp/catapult.png"), w: 90, h: 83, frames: 7 },
	"drop-bow": { src: require("../assets/camp/drop-bow.png"), w: 26, h: 26, frames: 2 },
	"drop-hammer": { src: require("../assets/camp/drop-hammer.png"), w: 16, h: 16, frames: 2 },
	"drop-scythe": { src: require("../assets/camp/drop-scythe.png"), w: 33, h: 33, frames: 2 },
	"flag-bone-1": { src: require("../assets/camp/flag-bone-1.png"), w: 31, h: 52, frames: 6 },
	"flag-bone-2": { src: require("../assets/camp/flag-bone-2.png"), w: 34, h: 63, frames: 6 },
	"flag-bone-3": { src: require("../assets/camp/flag-bone-3.png"), w: 34, h: 68, frames: 6 },
	"flag-bone-4": { src: require("../assets/camp/flag-bone-4.png"), w: 34, h: 77, frames: 6 },
	"flag-bone-5": { src: require("../assets/camp/flag-bone-5.png"), w: 35, h: 99, frames: 6 },
	"flag-bone-6": { src: require("../assets/camp/flag-bone-6.png"), w: 37, h: 103, frames: 6 },
	"flag-classic-1": { src: require("../assets/camp/flag-classic-1.png"), w: 31, h: 52, frames: 6 },
	"flag-classic-2": { src: require("../assets/camp/flag-classic-2.png"), w: 34, h: 63, frames: 6 },
	"flag-classic-3": { src: require("../assets/camp/flag-classic-3.png"), w: 34, h: 68, frames: 6 },
	"flag-classic-4": { src: require("../assets/camp/flag-classic-4.png"), w: 34, h: 77, frames: 6 },
	"flag-classic-5": { src: require("../assets/camp/flag-classic-5.png"), w: 35, h: 99, frames: 6 },
	"flag-classic-6": { src: require("../assets/camp/flag-classic-6.png"), w: 37, h: 103, frames: 6 },
	"flag-crystal-1": { src: require("../assets/camp/flag-crystal-1.png"), w: 31, h: 52, frames: 6 },
	"flag-crystal-2": { src: require("../assets/camp/flag-crystal-2.png"), w: 34, h: 63, frames: 6 },
	"flag-crystal-3": { src: require("../assets/camp/flag-crystal-3.png"), w: 34, h: 68, frames: 6 },
	"flag-crystal-4": { src: require("../assets/camp/flag-crystal-4.png"), w: 34, h: 77, frames: 6 },
	"flag-crystal-5": { src: require("../assets/camp/flag-crystal-5.png"), w: 35, h: 99, frames: 6 },
	"flag-crystal-6": { src: require("../assets/camp/flag-crystal-6.png"), w: 37, h: 103, frames: 6 },
	"flag-ember-1": { src: require("../assets/camp/flag-ember-1.png"), w: 31, h: 52, frames: 6 },
	"flag-ember-2": { src: require("../assets/camp/flag-ember-2.png"), w: 34, h: 63, frames: 6 },
	"flag-ember-3": { src: require("../assets/camp/flag-ember-3.png"), w: 34, h: 68, frames: 6 },
	"flag-ember-4": { src: require("../assets/camp/flag-ember-4.png"), w: 34, h: 77, frames: 6 },
	"flag-ember-5": { src: require("../assets/camp/flag-ember-5.png"), w: 35, h: 99, frames: 6 },
	"flag-ember-6": { src: require("../assets/camp/flag-ember-6.png"), w: 37, h: 103, frames: 6 },
	"flag-jade-1": { src: require("../assets/camp/flag-jade-1.png"), w: 31, h: 52, frames: 6 },
	"flag-jade-2": { src: require("../assets/camp/flag-jade-2.png"), w: 34, h: 63, frames: 6 },
	"flag-jade-3": { src: require("../assets/camp/flag-jade-3.png"), w: 34, h: 68, frames: 6 },
	"flag-jade-4": { src: require("../assets/camp/flag-jade-4.png"), w: 34, h: 77, frames: 6 },
	"flag-jade-5": { src: require("../assets/camp/flag-jade-5.png"), w: 35, h: 99, frames: 6 },
	"flag-jade-6": { src: require("../assets/camp/flag-jade-6.png"), w: 37, h: 103, frames: 6 },
	"flag-royal-1": { src: require("../assets/camp/flag-royal-1.png"), w: 31, h: 52, frames: 6 },
	"flag-royal-2": { src: require("../assets/camp/flag-royal-2.png"), w: 34, h: 63, frames: 6 },
	"flag-royal-3": { src: require("../assets/camp/flag-royal-3.png"), w: 34, h: 68, frames: 6 },
	"flag-royal-4": { src: require("../assets/camp/flag-royal-4.png"), w: 34, h: 77, frames: 6 },
	"flag-royal-5": { src: require("../assets/camp/flag-royal-5.png"), w: 35, h: 99, frames: 6 },
	"flag-royal-6": { src: require("../assets/camp/flag-royal-6.png"), w: 37, h: 103, frames: 6 },
	"prop-blossom-1": { src: require("../assets/camp/grid-prop-blossom-1.png"), w: 128, h: 108, frames: 1 },
	"prop-blossom-2": { src: require("../assets/camp/grid-prop-blossom-2.png"), w: 112, h: 106, frames: 1 },
	"ship-foam": { src: require("../assets/camp/ship-foam.png"), w: 196, h: 9, frames: 8 },
	"ship-hull": { src: require("../assets/camp/ship-hull.png"), w: 196, h: 125, frames: 1 },
	"ship-side": { src: require("../assets/camp/ship-side.png"), w: 196, h: 125, frames: 1 },
	"ship-sail": { src: require("../assets/camp/ship-sail.png"), w: 196, h: 125, frames: 8 },
	"stall-bow": { src: require("../assets/camp/stall-bow.png"), w: 56, h: 54, frames: 3 },
	"stall-hammer": { src: require("../assets/camp/stall-hammer.png"), w: 56, h: 54, frames: 3 },
	"stall-scythe": { src: require("../assets/camp/stall-scythe.png"), w: 56, h: 54, frames: 1 },
	"stall-shield": { src: require("../assets/camp/stall-shield.png"), w: 56, h: 54, frames: 3 },
};
/** pixels of the grid to a cell: the one density of the renderer */
export const GRID_CELL = CELL;
/** The engine: the cup at the top of its swing, from its left edge and over the ground, and how wide it is; cells. */
export const ENGINE_ART: { x: number; up: number; wide: number } | undefined = { x: 5.51, up: 9.24, wide: 10.75 };
/** The lanterns of the ship: across her hull and down, pixels. */
export const SHIP_LANTERNS: readonly (readonly [number, number])[] = [[9, 87], [182, 53]];
/** The height of the banner of each level that has been drawn, rows. */
export const BANNER_ROWS: Readonly<Record<number, number | undefined>> = { 1: 52, 2: 63, 3: 68, 4: 77, 5: 99, 6: 103 };
