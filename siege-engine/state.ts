import type { SharedValue } from "react-native-reanimated";
import type { DawnMoment } from "@/constants/DawnCounter";
import type { DayInput } from "./sim";
import type { Season } from "./scenery";
import type { RideState } from "@/constants/CampWorld";

/** What the scene tells the renderer. Everything in world cells; the rules stay in React, the renderer only looks. */
export type SiegeWorld = {
	/** the row of the ground and of the waterline, counted from the top of the window; no water in the cave */
	ground: number; water: number | null;
	/** size of the window in virtual pixels */
	width: number; height: number;
	day: Omit<DayInput, "age">;
	season: Season; weather: "clear" | "rain" | "snow";
	/** which island of the campaign, 1..5: the look of the far land (SIEGE_CONFIG.biomes); 1 when not given */
	island?: number;
	/** ends of the land the camera may show */
	bounds: readonly [number, number];
	/** paved part of the bank, and the pier: no grass there */
	village: readonly [number, number]; pier: number;
	/** the cell where the island ends in the west and the open sea begins; no sea without it */
	shore?: number;
	/** the two thickets, from-to-from-to: a closed roof of boughs, dusk under it and light falling through */
	woods?: readonly [number, number, number, number];
	/** when the ship casts off (ms, as Date.now): from then on the rider stands on her deck */
	castOff?: number;
	hero: SharedValue<number>;
	/** his strength and gait as the rules know them: a tired mount breathes hard */
	ride?: SharedValue<RideState>;
	/** this scene is heard: the hub and the cave, not a picture of a camp */
	sound?: boolean;
	/** the camera looks here instead of at the rider (the strip over the board) */
	watch?: SharedValue<number>;
	/** cells between the rider and the middle of the picture, when the scene wants him off centre */
	offset?: number;
	/** the cave: the pictures of its three back planes, far, middle and near */
	cave?: { plates: readonly [string, string, string] };
	/** the fire rolling through the cave: where its front stands, cells; it burns everything east of that */
	wave?: SharedValue<number>;
	/** reduced motion: a still picture, drawn again only when something changes */
	still: boolean;
	running: boolean;
	/** the number of the day in the sky of a new morning */
	dawn?: DawnMoment | null;
};
