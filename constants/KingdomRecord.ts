import AsyncStorage from "@react-native-async-storage/async-storage";

// The longest realm held in Kingdom, in days, kept on the device.
const BEST_DAY_KEY = "KINGDOM_BEST_DAY";

export async function loadBestDay(): Promise<number> {
	try {
		const value = Number(await AsyncStorage.getItem(BEST_DAY_KEY));
		return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
	} catch {
		return 0;
	}
}

/** Remembers a finished realm; returns whether it is a new record. */
export async function recordDay(day: number): Promise<boolean> {
	const days = Math.floor(day);
	if (!(days > 0)) return false;
	try {
		const best = await loadBestDay();
		if (days <= best) return false;
		await AsyncStorage.setItem(BEST_DAY_KEY, String(days));
		return true;
	} catch {
		return false;
	}
}
