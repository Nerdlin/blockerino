import AsyncStorage from "@react-native-async-storage/async-storage";

// The three-line explanation shown once, before the first Siege run (components/game/SiegeIntroModal.tsx).
const KEY = "SIEGE_INTRO_SEEN_V1";

export async function wasSiegeIntroSeen(): Promise<boolean> {
	try {
		return (await AsyncStorage.getItem(KEY)) === "1";
	} catch {
		// storage broken: do not nag on every run
		return true;
	}
}

export async function markSiegeIntroSeen(): Promise<void> {
	try {
		await AsyncStorage.setItem(KEY, "1");
	} catch {
		// shown again next time, which is harmless
	}
}
