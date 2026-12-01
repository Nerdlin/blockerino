import AsyncStorage from "@react-native-async-storage/async-storage";
import { getSiegeLeaderboard, submitSiegeNights, type SiegeBoardRow } from "./Supabase";
import { loadBestNights } from "./SiegeRecord";

// Sends the best Siege run to the nights board. The server keeps the greatest, so sending twice is harmless; this only
// remembers what was sent so a quiet launch costs no request.
const SYNCED_KEY = "SIEGE_NIGHTS_SYNCED";

export async function syncSiegeNights(submit: (nights: number) => Promise<boolean> = submitSiegeNights): Promise<"synced" | "skipped" | "failed"> {
	try {
		const best = await loadBestNights();
		if (best <= 0) return "skipped";
		const synced = Number(await AsyncStorage.getItem(SYNCED_KEY)) || 0;
		if (best <= synced) return "skipped";
		if (!(await submit(best))) return "failed";
		await AsyncStorage.setItem(SYNCED_KEY, String(best));
		return "synced";
	} catch {
		return "failed";
	}
}

export async function loadSiegeBoard(limit = 10, load: (limit: number) => Promise<SiegeBoardRow[]> = getSiegeLeaderboard): Promise<SiegeBoardRow[]> {
	try {
		return await load(limit);
	} catch {
		return [];
	}
}
