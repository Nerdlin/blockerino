import { atom } from "jotai";
import { AppState, MenuStateType } from "@/hooks/useAppState";

/** Ends the sortie that is being played, with everything it has earned; null while there is none. The game puts it here, the settings call it. */
export const leaveSortieAtom = atom<{ leave: () => void } | null>(null);

/** Where every sortie ends: the Siege, with the menu behind it. */
export const siegeState = () => new AppState(MenuStateType.SIEGE_CAMP, new AppState(MenuStateType.MENU));
