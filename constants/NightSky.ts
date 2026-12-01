// "Time of day" of a long run: in Classic and Chaos the background slowly darkens and stars come out as the score
// grows, so a good run feels like staying up deep into the night. Purely visual, never touches scoring.
import { GameModeType } from "@/hooks/useAppState";

/** Score at which the sky is fully dark, per mode (a long Classic run is a few thousand points, Chaos pays more). */
const CLASSIC_FULL_NIGHT = 8000;
const CHAOS_FULL_NIGHT = 14000;

/** The steps the depth moves in; small enough to look smooth, coarse enough to update the screen rarely. */
export const NIGHT_STEPS = 20;

/** 0 (day) .. 1 (deep night), in steps of 1/NIGHT_STEPS. Modes without a night always read 0. */
export function nightDepth(mode: GameModeType, score: number): number {
	"worklet";
	const full = mode === GameModeType.Classic ? CLASSIC_FULL_NIGHT : mode === GameModeType.Chaos ? CHAOS_FULL_NIGHT : 0;
	if (full <= 0 || !(score > 0)) return 0;
	const linear = Math.min(1, score / full);
	// quick at first so the change is noticeable early, slow near the end
	const eased = 1 - (1 - linear) * (1 - linear);
	return Math.round(eased * NIGHT_STEPS) / NIGHT_STEPS;
}

export function hasNight(mode: GameModeType): boolean {
	return mode === GameModeType.Classic || mode === GameModeType.Chaos;
}

/** How dark the overlay is at a depth (never fully black: the board must stay readable). */
export function nightOverlayOpacity(depth: number): number {
	return Math.max(0, Math.min(1, depth)) * 0.5;
}

/** How many stars are out at a depth. */
export function starCount(depth: number, light: boolean): number {
	const max = light ? 8 : 22;
	return Math.round(Math.max(0, Math.min(1, depth)) * max);
}
