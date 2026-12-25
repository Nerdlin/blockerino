import type AsyncStorage from "@react-native-async-storage/async-storage";
import type { PackedFront } from "@/siege-engine/phone/bridge";
import { normalizeCamp, type CampState } from "./Camp";
import type { MonarchState } from "./Monarch";

// The whole camp in one piece of plain data: the village and its purse, the expedition with its islands, and who rides there.
// On the device it is the second copy: should one of the two saves be damaged, the camp comes back from here. It is also what
// a host will send to a guest one day (docs/siege-coop-2.0-plan.md), so nothing goes into it that JSON would change.

export const CAMP_SNAPSHOT_VERSION = 1;
export interface CampSnapshot {
	v: typeof CAMP_SNAPSHOT_VERSION;
	/** when it was made, ms */ at: number;
	camp: CampState;
	expedition: PackedFront;
	monarch: MonarchState;
	/** the second rider: nobody yet */ peerMonarch?: MonarchState | null;
}

type Storage = Pick<typeof AsyncStorage, "getItem" | "setItem">;
const key = (owner: string | null) => "SIEGE_SNAPSHOT:" + (owner ? "player:" + owner : "guest");

export const writeSnapshot = (snapshot: CampSnapshot): string => JSON.stringify(snapshot);

/** Null for anything that is not a snapshot this version of the game understands: a newer one is left alone. */
export function readSnapshot(raw: string | null | undefined): CampSnapshot | null {
	if (!raw) return null;
	try {
		const it = JSON.parse(raw) as CampSnapshot;
		if (it?.v !== CAMP_SNAPSHOT_VERSION || !it.camp || !it.expedition?.front || !it.monarch) return null;
		return { ...it, camp: normalizeCamp(it.camp), peerMonarch: it.peerMonarch ?? null };
	} catch {
		return null;
	}
}

export async function keepSnapshot(storage: Storage, owner: string | null, snapshot: CampSnapshot): Promise<void> {
	try {
		await storage.setItem(key(owner), writeSnapshot(snapshot));
	} catch {
		// the first copy is there
	}
}
export async function recallSnapshot(storage: Pick<Storage, "getItem">, owner: string | null): Promise<CampSnapshot | null> {
	try {
		return readSnapshot(await storage.getItem(key(owner)));
	} catch {
		return null;
	}
}
