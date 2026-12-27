import { createPersistedSetting, parseBoolean } from "./PersistedSetting";

/** The herald (Narrator.ts) has a voice, Nester in Russian and Silas in English, and its lines are in the bundle (siege-engine/audio/voice). Without them the menu has no switch for it. */
export const HERALD: boolean = true;
/** The switch in the menu of the camp. */
export const voiceSetting = createPersistedSetting<boolean>("SIEGE_VOICE", true, parseBoolean);
