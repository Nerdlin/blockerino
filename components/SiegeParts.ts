// Everything of the Siege in one piece that is loaded when the Siege is first needed (constants/SiegeLoader.ts). One
// module on purpose: code shared by several pieces loaded on demand would go back into what the page loads at start.
import type { ComponentType } from "react";

export { default as SiegeHud } from "./game/SiegeHud";
export { default as SiegeCampStrip } from "./game/SiegeCampStrip";
export { default as SiegePerkModal } from "./game/SiegePerkModal";
export { default as SiegeIntroModal } from "./game/SiegeIntroModal";
export { default as ProfileCamp } from "./ProfileCamp";

// The variable is spelled out so that a build without the switch leaves these screens and their pictures out.
const siege = process.env.EXPO_PUBLIC_SIEGE === "1";
export const SiegeHub: ComponentType = siege ? require("./SiegeHub").default : () => null;
export const KingdomGame: ComponentType = siege ? require("./kingdom/KingdomGame").default : () => null;
export const CaveRewardsHost: ComponentType = siege ? require("./CaveRewardsHost").default : () => null;
