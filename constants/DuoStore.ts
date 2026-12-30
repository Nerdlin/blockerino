import AsyncStorage from "@react-native-async-storage/async-storage";
import { readDuo, type DuoSave } from "./DuoSession";
import { RoomChannel } from "./RoomSocket";

// The village for two on this device, next to the player's own camp and never mixed with it (constants/DuoSession.ts).
const KEY = "SIEGE_DUO_V1", LEFT = "SIEGE_DUO_LEFT";
export const duoTopic = (code: string) => "more-games:duo:" + code;

type Writer = (raw: string) => void;
const onDevice: Writer = (raw) => void AsyncStorage.setItem(KEY, raw).catch(() => undefined);
let writer = onDevice;
/** The page of the Siege on a phone keeps nothing: it hands the save to the app around it (siege-engine/phone). */
export const setDuoWriter = (write: Writer) => { writer = write; };
export const writeDuo = (save: DuoSave) => writer(JSON.stringify(save));
/** What a page has sent, checked before it is written down. */
export const takeDuo = (raw: unknown) => { const save = typeof raw === "string" && raw.length < 100_000 ? readDuo(raw) : null; if (save) onDevice(JSON.stringify(save)); };
export const loadDuo = async (): Promise<DuoSave | null> => readDuo(await AsyncStorage.getItem(KEY).catch(() => null));

/** Tells the rooms that the seat is free again. Without a line it is told the next time. */
async function tellLeft(): Promise<void> {
	const codes = JSON.parse((await AsyncStorage.getItem(LEFT).catch(() => null)) ?? "[]") as string[];
	for (const code of codes) {
		const told = await new Promise<boolean>((resolve) => {
			const room = new RoomChannel(duoTopic(code));
			const done = (ok: boolean) => { clearTimeout(late); setTimeout(() => void room.unsubscribe(), 300); resolve(ok); };
			const late = setTimeout(() => done(false), 8000);
			room.onFull = () => done(true);
			room.subscribe((status) => { if (status === "SUBSCRIBED") { room.giveUp(); done(true); } });
		});
		if (!told) return;
		const left = JSON.parse((await AsyncStorage.getItem(LEFT).catch(() => null)) ?? "[]") as string[];
		await AsyncStorage.setItem(LEFT, JSON.stringify(left.filter((it) => it !== code))).catch(() => undefined);
	}
}
/** He leaves the village for good; it stays with the friend. */
export async function leaveDuo(): Promise<void> {
	const save = await loadDuo();
	await AsyncStorage.removeItem(KEY).catch(() => undefined);
	if (!save) return;
	const left = JSON.parse((await AsyncStorage.getItem(LEFT).catch(() => null)) ?? "[]") as string[];
	await AsyncStorage.setItem(LEFT, JSON.stringify([...left.filter((it) => it !== save.code), save.code].slice(-8))).catch(() => undefined);
	void tellLeft().catch(() => undefined);
}
export const finishLeaving = () => void tellLeft().catch(() => undefined);
