import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import type { Front } from "./CampFront";
import { scoreOf, VOWS, type Vow } from "./Endless";

// The best reign of the Endless Siege, kept on this device: the board of the server knows nights only, and neither vows nor their score.

export type EndlessRecord = { nights: number; score: number; round: number; vows: Vow[] };
const KEY = "SIEGE_ENDLESS_BEST_V1";
const whole = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0;

export async function loadEndless(): Promise<EndlessRecord | null> {
	try {
		const it = JSON.parse((await AsyncStorage.getItem(KEY)) ?? "null") as EndlessRecord | null;
		if (!it || !whole(it.nights) || !it.nights || !whole(it.round) || !Array.isArray(it.vows)) return null;
		const vows = VOWS.filter((vow) => it.vows.includes(vow));
		return { nights: it.nights, round: it.round, vows, score: scoreOf(it.nights, vows) };
	} catch {
		return null;
	}
}

const listeners = new Set<(best: EndlessRecord) => void>();
let queue: Promise<unknown> = Promise.resolve();
/** Every morning of such a reign is written down at once, so a crown lost later, or an app closed, takes nothing back. */
export function noteEndless(was: Front, now: Front): Promise<boolean> {
	const reign = now.endless, nights = now.days ?? 0;
	if (!reign || now.defeated || nights !== (was.days ?? 0) + 1) return Promise.resolve(false);
	const next: EndlessRecord = { nights, round: reign.round, vows: reign.vows, score: scoreOf(nights, reign.vows) };
	const task = async () => {
		const best = await loadEndless();
		if (best && (best.score > next.score || (best.score === next.score && best.nights >= next.nights))) return false;
		await AsyncStorage.setItem(KEY, JSON.stringify(next));
		listeners.forEach((tell) => tell(next));
		return true;
	};
	const done = queue.then(task, task).catch(() => false);
	queue = done;
	return done;
}

export function useEndlessRecord(): EndlessRecord | null {
	const [best, setBest] = useState<EndlessRecord | null>(null);
	useEffect(() => {
		let alive = true;
		void loadEndless().then((it) => { if (alive && it) setBest((now) => (now && now.score > it.score ? now : it)); });
		listeners.add(setBest);
		return () => { alive = false; listeners.delete(setBest); };
	}, []);
	return best;
}
