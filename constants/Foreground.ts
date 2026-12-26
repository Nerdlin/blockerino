import { AppState, Platform } from "react-native";

// Is the game what the player is looking at? Behind another app, on a locked phone or in a tab out of sight nothing may
// sound, and the Siege stands still (constants/CampTime.ts).

export function appInFront(): boolean {
	if (Platform.OS === "web") return typeof document === "undefined" || !document.hidden;
	// "unknown" is an app that has only just been started
	return AppState.currentState !== "background" && AppState.currentState !== "inactive";
}
