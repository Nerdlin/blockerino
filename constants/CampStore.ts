import AsyncStorage from "@react-native-async-storage/async-storage";
import { atom, useAtom } from "jotai";
import { useCallback, useEffect } from "react";
import { type BuildingId, type CampState, earnStones, emptyCamp, normalizeCamp, stonesForRun, upgradeBuilding, type UpgradeResult } from "./Camp";

// The camp on this device (Siege has no account board). One writer at a time: updates read the latest saved camp first.
const CAMP_KEY = "CAMP_STATE_V1";

export async function loadCamp(): Promise<CampState> {
	try {
		const raw = await AsyncStorage.getItem(CAMP_KEY);
		return raw ? normalizeCamp(JSON.parse(raw)) : emptyCamp();
	} catch {
		return emptyCamp();
	}
}

export async function saveCamp(camp: CampState): Promise<void> {
	try {
		await AsyncStorage.setItem(CAMP_KEY, JSON.stringify(camp));
	} catch {
		// the camp is a bonus: a failed save is not worth interrupting a game
	}
}

let queue: Promise<unknown> = Promise.resolve();
function serialize<T>(task: () => Promise<T>): Promise<T> {
	const next = queue.then(task, task);
	queue = next.catch(() => undefined);
	return next;
}

const campAtom = atom<CampState | null>(null);

/** Pays the stones of a finished Siege run into the saved camp; returns the stones earned. */
export function earnRunStones(nights: number): Promise<number> {
	const amount = stonesForRun(nights);
	if (amount <= 0) return Promise.resolve(0);
	return serialize(async () => {
		const camp = earnStones(await loadCamp(), amount);
		await saveCamp(camp);
		return amount;
	});
}

export function upgradeSavedBuilding(id: BuildingId): Promise<UpgradeResult> {
	return serialize(async () => {
		const result = upgradeBuilding(await loadCamp(), id);
		if (result.ok) await saveCamp(result.camp);
		return result;
	});
}

/** The camp for a screen: loads once, and follows upgrades made through it. */
export function useCamp() {
	const [camp, setCamp] = useAtom(campAtom);
	useEffect(() => {
		let alive = true;
		void loadCamp().then((loaded) => alive && setCamp(loaded));
		return () => {
			alive = false;
		};
	}, [setCamp]);
	const upgrade = useCallback(
		async (id: BuildingId) => {
			const result = await upgradeSavedBuilding(id);
			setCamp(result.camp);
			return result;
		},
		[setCamp]
	);
	return { camp, upgrade };
}
