import type { SharedValue } from "react-native-reanimated";
import type { DawnMoment } from "@/constants/DawnCounter";
import type { DayInput } from "./sim";
import type { Season } from "./scenery";

/** What the scene tells the renderer. Everything in world cells; the rules stay in React, the renderer only looks. */
export type SiegeWorld = {
	/** the row of the ground and of the waterline, counted from the top of the window; no water in the cave */
	ground: number; water: number | null;
	/** size of the window in virtual pixels */
	width: number; height: number;
	day: Omit<DayInput, "age">;
	season: Season; weather: "clear" | "rain" | "snow";
	/** ends of the land the camera may show */
	bounds: readonly [number, number];
	/** paved part of the bank, and the pier: no grass there */
	village: readonly [number, number]; pier: number;
	hero: SharedValue<number>;
	/** the camera looks here instead of at the rider (the strip over the board) */
	watch?: SharedValue<number>;
	/** cells between the rider and the middle of the picture, when the scene wants him off centre */
	offset?: number;
	/** reduced motion: a still picture, drawn again only when something changes */
	still: boolean;
	running: boolean;
	/** the number of the day in the sky of a new morning */
	dawn?: DawnMoment | null;
};
