import { createPersistedSetting, parseBoolean } from "./PersistedSetting";

/** Big square buttons over the scene of the Siege, for whoever wants them. Without them the screen is clean and one finger does it all (Reins.ts). */
export const buttonsSetting = createPersistedSetting<boolean>("SIEGE_BUTTONS", false, parseBoolean);
