import AsyncStorage from "@react-native-async-storage/async-storage";

// The most nights survived in a Siege run, kept on the device (Siege has no server board yet).
const BEST_NIGHTS_KEY = "SIEGE_BEST_NIGHTS";

export async function loadBestNights(): Promise<number> {
	try {
		const value = Number(await AsyncStorage.getItem(BEST_NIGHTS_KEY));
		return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
	} catch {
		return 0;
	}
}

/** Remembers a finished run; returns whether it is a new record. */
export async function recordNights(nights: number): Promise<boolean> {
	const survived = Math.floor(nights);
	if (!(survived > 0)) return false;
	try {
		const best = await loadBestNights();
		if (survived <= best) return false;
		await AsyncStorage.setItem(BEST_NIGHTS_KEY, String(survived));
		return true;
	} catch {
		return false;
	}
}
