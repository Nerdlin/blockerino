import AsyncStorage from "@react-native-async-storage/async-storage";
import { atom } from "jotai";

// The very first launch skips the menu: it drops the player straight into Classic, whose board
// shows the first move itself. Anyone who has played before is not a new player, whatever the
// app version: finished games or a saved nickname mean "already seen it".

const DONE_KEY = "FIRST_RUN_DONE";
const EXISTING_PLAYER_KEYS = ["HIGH_SCORES", "PLAYER_NAME"];

/** True from the launch until the first figure is put down: the game that starts then begins with the lesson (FirstLesson.ts). */
export const firstRunCoachAtom = atom(false);

export async function shouldRunFirstRun(): Promise<boolean> {
	try {
		if (await AsyncStorage.getItem(DONE_KEY)) return false;
		for (const key of EXISTING_PLAYER_KEYS) {
			if (await AsyncStorage.getItem(key)) {
				await AsyncStorage.setItem(DONE_KEY, "true");
				return false;
			}
		}
		return true;
	} catch {
		// If storage is unreadable do not trap the player in a first-run flow.
		return false;
	}
}

/**
 * Who has a nickname but no game behind him opens the menu as anybody else (a sign-in by Discord gives the name before the first
 * game, and an invitation leads straight to a duel). The lesson waits for him in the first Classic he starts.
 */
export async function lessonWaits(): Promise<boolean> {
	try {
		return !(await AsyncStorage.getItem("HIGH_SCORES"));
	} catch {
		return false;
	}
}

const FINISHED_KEY = "FIRST_GAME_FINISHED";

/** True until a game was played to its end: the menu shows such a player where to begin. */
export async function isNewcomer(): Promise<boolean> {
	try {
		// results of any other game, and players from before this mark: a record is added when a game starts, so one alone
		// may be the first try that was left
		const [finished, records, scores] = await Promise.all([FINISHED_KEY, "GAME_RECORDS_V1", "HIGH_SCORES"].map((key) => AsyncStorage.getItem(key)));
		return !finished && !records && (JSON.parse(scores ?? "[]") as unknown[]).length < 2;
	} catch {
		return false;
	}
}

export async function markGameFinished(): Promise<void> {
	try {
		await AsyncStorage.setItem(FINISHED_KEY, "true");
	} catch {
		// the mark in the menu stays a little longer
	}
}

/** Has the player put down a figure at least once on this device? */
export async function hasPlayed(): Promise<boolean> {
	try {
		return Boolean(await AsyncStorage.getItem(DONE_KEY));
	} catch {
		return false;
	}
}

export async function markFirstRunDone(): Promise<void> {
	try {
		await AsyncStorage.setItem(DONE_KEY, "true");
	} catch {
		// Worst case the hint shows once more.
	}
}
