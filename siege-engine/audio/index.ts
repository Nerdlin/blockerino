// The Siege's procedural sound, for the web and the phone's page: no React, no Expo, no files. The WAV cues of the app
// (constants/Sound.tsx) are apart from it and stay as they are.

import { onCampHush } from "@/constants/CampTime";
import { createDirector } from "./director";

export const siegeAudio = createDirector();
// while the island stands still nothing of it is heard, but for a scene of its own that has stopped the hour
onCampHush((hushed) => (hushed ? siegeAudio.suspend() : siegeAudio.resume()));
export { beats, surfaceAt, type Beat } from "./rhythm";
export type { Ambience } from "./director";
export { THEMES, type ThemeId } from "./scores";
