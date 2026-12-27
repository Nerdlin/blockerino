import { createPersistedSetting, parseBoolean } from "./PersistedSetting";

/** A voice has been chosen for the herald (Narrator.ts) and its lines are in the bundle (siege-engine/audio/voice): until then the menu has no switch for it. */
export const HERALD: boolean = false;
/** The switch in the menu of the camp. */
export const voiceSetting = createPersistedSetting<boolean>("SIEGE_VOICE", true, parseBoolean);
