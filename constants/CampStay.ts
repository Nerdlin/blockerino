import { atom } from "jotai";
import { DAY_MS } from "./CampClock";

// Where the rider stopped and what hour it was. The small window, the full screen and the next start of the app all open the
// camp from here, so it looks the way it was left. Kept next to the expedition (constants/FrontStorage.ts) and written about
// once a second: apart from the expedition itself, or every step of the horse would draw the whole scene again.

export interface CampStay {
	/** cells of the world */ x: number;
	/** it counts only on the same day of the same island */ island: number; day: number;
	/** ms of this day that are over; the night is one moment: whoever leaves in the middle of it meets it from its beginning */ ms: number;
	night?: boolean;
}
export const stayAtom = atom<CampStay | null>(null);
/** The save of this player is still being read: a camp opened now would begin a new campaign on top of his. */
export const campLoadingAtom = atom(false);

export function readStay(raw: unknown): CampStay | null {
	const it = raw as CampStay | null | undefined;
	if (!it || typeof it !== "object" || ![it.x, it.island, it.day, it.ms].every(Number.isFinite)) return null;
	return { x: it.x, island: it.island, day: it.day, ms: Math.max(0, Math.min(DAY_MS, it.ms)), ...(it.night ? { night: true } : {}) };
}
export const stayHere = (stay: CampStay | null, island: number, day: number) => (stay && stay.island === island && stay.day === day ? stay : null);

// A scene keeps some things to itself between two saves (the step of the horse, the fight in the cave). Before it is taken
// down, or the app goes away, it is asked to write them.
const savers = new Set<() => void>();
export function onFlush(save: () => void): () => void {
	savers.add(save);
	return () => void savers.delete(save);
}
export const flushScene = () => [...savers].forEach((save) => save());
