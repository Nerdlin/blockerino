import * as Notifications from "expo-notifications";
import { loadStoredLanguage, translate } from "./Localization";
import { isPushEnabled, isPushSupported, PUSH_CHANNEL } from "./Notifications";
import { getHighScores } from "./Storage";
import { GameModeType } from "@/hooks/useAppState";

// Reminders the phone shows by itself: no server and no account, so they reach guests too. They are set when the player leaves the
// game and taken back when the player returns, so somebody who plays every day never sees one. Three in two weeks, then silence.

const IDS = ["reminder-1", "reminder-2", "reminder-3"];
/** Days of absence after which the phone speaks, and the hour (the player's own time). */
const DAYS = [1, 3, 10], HOUR = 18;

export interface Reminder { id: string; at: Date; title: string; body: string; params?: Record<string, string> }

export function planReminders(now: Date, best: number): Reminder[] {
	const at = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, HOUR, 0, 0);
	return [
		{ id: IDS[0], at: at(DAYS[0]), title: "remind.questsTitle", body: "remind.questsBody" },
		best > 0
			? { id: IDS[1], at: at(DAYS[1]), title: "remind.recordTitle", body: "remind.recordBody", params: { score: String(best) } }
			: { id: IDS[1], at: at(DAYS[1]), title: "remind.comeTitle", body: "remind.comeBody" },
		{ id: IDS[2], at: at(DAYS[2]), title: "remind.comeTitle", body: "remind.comeBody" },
	];
}

// leaving and coming back follow each other within a moment (a glance at another app): the newest call wins
let turn = 0;

/** The player is back: nothing to remind of. */
export async function clearReminders(): Promise<void> {
	turn++;
	if (!isPushSupported()) return;
	await Promise.all(IDS.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
}

/** The player leaves: the phone will speak up in a day, in three and in ten. */
export async function setReminders(now: Date = new Date()): Promise<void> {
	if (!isPushSupported()) return;
	const mine = ++turn;
	try {
		if (!(await isPushEnabled())) return;
		const [language, [record]] = await Promise.all([loadStoredLanguage(), getHighScores(GameModeType.Classic, true, true, 1)]);
		for (const { id, at, title, body, params } of planReminders(now, record?.score ?? 0)) {
			if (mine !== turn) return;
			await Notifications.scheduleNotificationAsync({
				identifier: id,
				content: { title: translate(language, title, params), body: translate(language, body, params), sound: "notification.wav", data: { kind: "reminder", id } },
				trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: PUSH_CHANNEL },
			});
			if (mine !== turn) await Notifications.cancelScheduledNotificationAsync(id);
		}
	} catch {
		// no permission any more, or an old build without the module
	}
}
