import type { SharedValue } from "react-native-reanimated";
import type { DawnMoment } from "@/constants/DawnCounter";
import type { DayInput } from "./sim";
import type { Glade, Stand } from "@/constants/Wildwood";
import type { Glow } from "@/constants/Glow";
import type { Season } from "./scenery";
import type { RideState } from "@/constants/CampWorld";
import type { MonarchState } from "@/constants/Monarch";
import type { Stride } from "@/constants/Stride";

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
	/** the inside of the camp, a stone quay once it is `paved` (grass grows on the bare earth), and the pier */
	village: readonly [number, number]; paved?: boolean; pier: number;
	/** the cell where the island ends in the west and the open sea begins; no sea without it */
	shore?: number;
	/** the cell where the road runs out at the foot of the rock: no grass grows on that */
	rock?: number;
	/** cells where nothing green may stand before what is there: the portal by the pier, the banners */
	clear?: readonly number[];
	/** what of UNDERGROWTH is gone: cut with its trees, or closed in by a wall (constants/Axe.ts) */
	gone?: readonly number[];
	/** the fog of the second island lies on the land at night */
	foggy?: boolean;
	/** the cell of a cursed place: the air is violet and thick round it, day and night */
	cursed?: number;
	/** the closed wood: a roof of boughs, a dark wall behind the trunks, dusk under it and light falling through */
	stands?: readonly Stand[];
	/** where the wood behind the road opens on the far land. Both lists keep their order: a change of one entry is shown slowly */
	glades?: readonly Glade[];
	/** what can be bought, built or felled now: the nearest one takes on a golden light */
	glow?: readonly Glow[];
	/** when the ship casts off (ms, as Date.now): from then on the rider stands on her deck */
	castOff?: number;
	hero: SharedValue<number>;
	/** how far below the road he stands at a place, cells: on the deck of the ship */
	sink?: (x: number) => number;
	/** the second rider of a camp for two (docs/siege-coop-2.0-plan.md): nobody yet, and nothing is drawn for him */
	peerMonarch?: MonarchState | null;
	/** how much lower than on a horse he sits, virtual pixels: his torch goes down with him */
	saddle?: number;
	/** cells to one turn of the legs of what he rides (constants/Stride.ts); the chestnut's when not given */
	legs?: Stride;
	/** his strength and gait as the rules know them: a tired mount breathes hard */
	ride?: SharedValue<RideState>;
	/** this scene is heard: the hub and the cave, not a picture of a camp */
	sound?: boolean;
	/** the crown is lost: the music is silent until a new reign begins */
	lost?: boolean;
	/** the camera looks here instead of at the rider (the strip over the board) */
	watch?: SharedValue<number>;
	/** while it is 0 or more the camera goes to this cell instead of to the rider: a crown that is away from him */
	gaze?: SharedValue<number>;
	/** the camera is at its next place at once, wherever that is; it is set back here */
	jump?: SharedValue<boolean>;
	/** cells between the rider and the middle of the picture, when the scene wants him off centre */
	offset?: number;
	/** the cave: the pictures of its three back planes, far, middle and near */
	cave?: { plates: readonly [string, string, string] };
	/** he has come out into the light, or it has caught up with him: the picture burns out to white */
	blinded?: boolean;
	/** what comes after him through the cave: where its front stands, cells */
	wave?: SharedValue<number>;
	/** reduced motion: a still picture, drawn again only when something changes */
	still: boolean;
	running: boolean;
	/** the number of the day in the sky of a new morning */
	dawn?: DawnMoment | null;
};
