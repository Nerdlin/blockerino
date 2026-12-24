import { atom } from "jotai";

/**
 * True while an opaque full-screen window lies over the whole app. Nothing of the menu behind it can be seen, so its moving
 * background is taken down: on a phone it was drawn every frame under the scene and cost it one frame in ten.
 */
export const screenCoveredAtom = atom(false);
/** The window fades in; the menu is still seen through it for that long. */
export const COVER_MS = 400;
