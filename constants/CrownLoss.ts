import AsyncStorage from "@react-native-async-storage/async-storage";
import { getAccountSession } from "./AccountSession";
import { SIEGE_ENABLED } from "./SiegeFlag";
import { supabase } from "./Supabase";

// Scope deferred losses to the account that played, including when a device is shared.
const key = (owner: string) => "SIEGE_LOSS_V1:" + owner;
export async function queueCrownLoss(owner: string) {
	if (owner) await AsyncStorage.setItem(key(owner), "v2-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2));
}

export async function settleCrownLoss(): Promise<boolean> {
	if (!SIEGE_ENABLED) return true;
	try {
		const owner = (await getAccountSession()).data.session?.user?.id;
		if (!owner) return true;
		const pending = await AsyncStorage.getItem(key(owner));
		if (!pending) return true;
		// Older queued events predate wallet forfeiture and must retain their original rules.
		const { data, error } = await supabase.rpc(pending.startsWith("v2-") ? "siege_forfeit_crown" : "siege_reset_buildings", { p_owner: owner, p_event: pending });
		if (error || data !== true || await AsyncStorage.getItem(key(owner)) !== pending) return false;
		await AsyncStorage.removeItem(key(owner));
		return true;
	} catch {
		return false;
	}
}
