import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { gameAlert } from "./GameDialog";
import { playReviewUrl } from "./PlayStore";
import { track } from "./Analytics";
import { openExternalLink } from "@/hooks/useDiscordSDK";

// One polite request for a Google Play rating: after the 6th finished game, and once more after the 30th if the player
// said "later". Never after they went to Play. iPhones and iPads (the game is Android) never see it.

const COUNT_KEY = "RATE_PROMPT_GAMES";
const DONE_KEY = "RATE_PROMPT_DONE";
const ASK_AT = [6, 30];

export function shouldAskForRating(games: number, done: boolean): boolean {
	return !done && ASK_AT.includes(games);
}

export async function noteFinishedGame(text: (key: string) => string): Promise<void> {
	if (Platform.OS === "web" && typeof navigator !== "undefined" && /iPhone|iPad|iPod/i.test(navigator.userAgent)) return;
	try {
		const games = (parseInt((await AsyncStorage.getItem(COUNT_KEY)) ?? "0", 10) || 0) + 1;
		await AsyncStorage.setItem(COUNT_KEY, String(games));
		const done = (await AsyncStorage.getItem(DONE_KEY)) === "1";
		if (!shouldAskForRating(games, done)) return;
		track("rate_prompt_shown", { games });
		gameAlert(text("rate.title"), text("rate.body"), [
			{
				text: text("rate.yes"),
				onPress: () => {
					void AsyncStorage.setItem(DONE_KEY, "1");
					track("rate_prompt_yes", { games });
					void openExternalLink(playReviewUrl("review_prompt"));
				},
			},
			{ text: text("rate.later"), style: "cancel" },
		]);
	} catch {
		// the request is optional
	}
}
