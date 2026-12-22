import type { District } from "./Camp";

export const DISTRICT_ART = {
	mill: [require("../assets/camp/mill-1.png"), require("../assets/camp/mill-2.png"), require("../assets/camp/mill-3.png")],
	forge: [require("../assets/camp/forge-1.png"), require("../assets/camp/forge-2.png"), require("../assets/camp/forge-3.png")],
	range: [require("../assets/camp/range-1.png"), require("../assets/camp/range-2.png"), require("../assets/camp/range-3.png")],
};
export const DISTRICT_X: Record<District, number> = { mill: -1, forge: 91, range: 209 };
