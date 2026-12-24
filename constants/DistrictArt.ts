import type { District } from "./Camp";
import { SITE } from "./CampLayout";

export const DISTRICT_ART = {
	mill: [require("../assets/camp/mill-1.png"), require("../assets/camp/mill-2.png"), require("../assets/camp/mill-3.png")],
	forge: [require("../assets/camp/forge-1.png"), require("../assets/camp/forge-2.png"), require("../assets/camp/forge-3.png")],
	range: [require("../assets/camp/range-1.png"), require("../assets/camp/range-2.png"), require("../assets/camp/range-3.png")],
};
/** The middle of each district, in cells of the world. */
export const DISTRICT_X: Record<District, number> = { mill: SITE.mill, forge: SITE.forge, range: SITE.range };
