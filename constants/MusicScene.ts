import { type AppState, GameModeType, MenuStateType } from "@/hooks/useAppState";

/** Where the player is, as far as the music cares (constants/Sound.tsx picks the songs and the level by it). */
export type MusicScene = "menu" | "action" | "board" | "siege";

/** Screens opened on top (a profile, the options) keep the music of the game under them. */
export function musicSceneOf(state: AppState): MusicScene {
	if (state.containsState(GameModeType.Siege) || state.containsState(MenuStateType.SIEGE_CAMP)) return "siege";
	if (state.containsGameMode() || state.containsState(MenuStateType.MULTIPLAYER_GAME)) return "action";
	if (state.containsState(MenuStateType.MORE_GAMES)) return "board";
	return "menu";
}
