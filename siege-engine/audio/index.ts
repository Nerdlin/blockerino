// The Siege's procedural sound, for the web and the phone's page: no React, no Expo, no files. The WAV cues of the app
// (constants/Sound.tsx) are apart from it and stay as they are.

import { createDirector } from "./director";

export const siegeAudio = createDirector();
export { beats, surfaceAt, type Beat } from "./rhythm";
export type { Ambience } from "./director";
export { THEMES, type ThemeId } from "./scores";
