import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { gameAlert } from "./GameDialog";
import { playReviewUrl } from "./PlayStore";
import { track } from "./Analytics";
import { openExternalLink } from "@/hooks/useDiscordSDK";
import { canAskPlayReview, preparePlayReview, showPlayReview } from "@/modules/install-source";

// In the game from Google Play the rating card of Play itself comes up over the end of a game with a new record. Play asks
// for no question of our own before it ("do you like the game?"), and no reward for it, so there is neither.
//
// Elsewhere (the site, an APK, older builds) there is one polite request with a link to Play: after the 6th finished game, and once more after the 30th if the player
// said "later". Never after they went to Play. iPhones and iPads (the game is Android) never see it.

const COUNT_KEY = "RATE_PROMPT_GAMES";
const DONE_KEY = "RATE_PROMPT_DONE";
const ASK_AT = [6, 30];
const CARD_KEY = "RATE_CARD_ASKED_AT";
/** The first games are for getting to know the game. */
const CARD_FROM = 6;
/** Play has a limit of its own; this keeps us from asking it after every record. */
const CARD_REST_MS = 60 * 24 * 60 * 60 * 1000;

export function shouldAskForRating(games: number, done: boolean): boolean {
	return !done && ASK_AT.includes(games);
}

/** `askedAt`: when the card was asked for the last time, 0 if never. */
export function shouldShowCard(games: number, record: boolean, askedAt: number, now: number): boolean {
	return record && games >= CARD_FROM && (askedAt === 0 || now - askedAt >= CARD_REST_MS);
}

async function askByCard(games: number, record: boolean, stillHere: () => boolean): Promise<void> {
	const askedAt = Number(await AsyncStorage.getItem(CARD_KEY)) || 0;
	if (!shouldShowCard(games, record, askedAt, Date.now())) return;
	// the card must never fall over a game that has already begun
	if (!(await preparePlayReview()) || !stillHere()) return;
	await AsyncStorage.setItem(CARD_KEY, String(Date.now()));
	track("rate_card_asked", { games });
	await showPlayReview();
}

/** `record`: this game has beaten the best one; `stillHere`: the end of the game is still on the screen. */
export async function noteFinishedGame(text: (key: string) => string, record: boolean, stillHere: () => boolean): Promise<void> {
	if (Platform.OS === "web" && typeof navigator !== "undefined" && /iPhone|iPad|iPod/i.test(navigator.userAgent)) return;
	try {
		const games = (parseInt((await AsyncStorage.getItem(COUNT_KEY)) ?? "0", 10) || 0) + 1;
		await AsyncStorage.setItem(COUNT_KEY, String(games));
		const done = (await AsyncStorage.getItem(DONE_KEY)) === "1";
		if (canAskPlayReview()) {
			if (!done) await askByCard(games, record, stillHere);
			return;
		}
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
