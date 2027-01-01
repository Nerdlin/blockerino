import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { loadStoredLanguage } from "./Localization";
import { supabase } from "./Supabase";
import { track } from "./Analytics";
import { hasPlayed } from "./FirstRun";
import { getAccountSession } from './AccountSession';

// Notifications, two ways to see the same thing (the server creates them, see the notifications migration):
//   * push: Android and iOS apps register an Expo push token (needs the player's permission and an account);
//   * in the app: every client, web and Discord included, reads its unread notifications when it opens.
// Everything here is safe to call anywhere: it never throws.

const TOKEN_KEY = "PUSH_TOKEN";
const ENABLED_KEY = "PUSH_ENABLED";
const PROMPTED_KEY = "PUSH_PROMPTED";
const CHAT_KEY = "PUSH_CHAT";

export type PushStatus = "enabled" | "denied" | "unsupported" | "error";
export type PushPermission = "granted" | "denied" | "undetermined" | "unsupported";

export type NotificationKind = "overtaken" | "streak_risk" | "season_ending" | "camp_ready" | "siege_event";

export interface AppNotification {
	id: number;
	kind: NotificationKind;
	payload: Record<string, unknown>;
	createdAt: string;
}

/** Push needs a native app: Expo push tokens do not exist on the web (nor in a Discord Activity). */
export function isPushSupported(): boolean {
	return Platform.OS === "android" || Platform.OS === "ios";
}

async function hasSession(): Promise<boolean> {
	try {
		const { data: { session } } = await getAccountSession();
		return Boolean(session?.user);
	} catch {
		return false;
	}
}

/** Call once at launch: how a push is shown while the app is open, and the Android channel. */
export async function setupNotifications(): Promise<void> {
	if (!isPushSupported()) return;
	try {
		Notifications.setNotificationHandler({
			// A match invite and a chat message are already shown by the open app; the push would repeat them.
			handleNotification: async (notification) => {
				const kind = notification.request.content.data?.kind;
				const shown = kind !== "invite" && kind !== "chat";
				return { shouldShowBanner: shown, shouldShowList: shown, shouldPlaySound: false, shouldSetBadge: false };
			},
		});
		if (Platform.OS === "android") {
			await Notifications.setNotificationChannelAsync("default", {
				name: "Blockerino",
				importance: Notifications.AndroidImportance.DEFAULT,
			});
			// 2.0.9: the game's own notification sound. A channel's sound cannot change after it is made, so it is a new
			// channel; the server sends every push to it (supabase/functions/send-push).
			await Notifications.setNotificationChannelAsync(PUSH_CHANNEL, {
				name: "Blockerino",
				importance: Notifications.AndroidImportance.HIGH,
				sound: "notification.wav",
				vibrationPattern: [0, 120, 80, 120],
			});
		}
	} catch {
		// Without the module (old build) the app simply has no push.
	}
}

/** The Android channel with the game's notification sound (android/app/src/main/res/raw/notification.wav). */
export const PUSH_CHANNEL = "game";

export async function getPushPermission(): Promise<PushPermission> {
	if (!isPushSupported()) return "unsupported";
	try {
		const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
		if (granted) return "granted";
		return canAskAgain ? "undetermined" : "denied";
	} catch {
		return "unsupported";
	}
}

export async function isPushEnabled(): Promise<boolean> {
	try {
		return (await AsyncStorage.getItem(ENABLED_KEY)) === "true";
	} catch {
		return false;
	}
}

async function registerToken(requestPermission: boolean): Promise<PushStatus> {
	if (!isPushSupported()) return "unsupported";
	try {
		let { granted, canAskAgain } = await Notifications.getPermissionsAsync();
		if (!granted) {
			if (!requestPermission || !canAskAgain) return "denied";
			granted = (await Notifications.requestPermissionsAsync()).granted;
		}
		if (!granted) return "denied";
		// a guest has no address on the server: the reminders of the phone itself are on (Reminders.ts), the rest waits for an account
		if (!(await hasSession())) {
			await AsyncStorage.setItem(ENABLED_KEY, "true");
			return "enabled";
		}

		const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
		if (!projectId) return "error";
		const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });

		const { data: stored, error } = await supabase.rpc("register_push_token", {
			p_token: token,
			p_platform: Platform.OS,
			p_language: await loadStoredLanguage(),
		});
		if (error || stored !== true) return "error";

		await AsyncStorage.setItem(TOKEN_KEY, token);
		await AsyncStorage.setItem(ENABLED_KEY, "true");
		await sendChatPushChoice();
		return "enabled";
	} catch {
		return "error";
	}
}

/** The player agreed: ask the system for permission if needed and register this device. */
export async function enablePush(): Promise<PushStatus> {
	const status = await registerToken(true);
	if (status === "enabled") track("push_enabled");
	if (status === "denied") {
		await AsyncStorage.setItem(ENABLED_KEY, "false").catch(() => undefined);
		track("push_denied");
	}
	return status;
}

/** Stops push for this device (the in-app inbox keeps working). */
export async function disablePush(): Promise<void> {
	try {
		const token = await AsyncStorage.getItem(TOKEN_KEY);
		if (token && (await hasSession())) {
			await supabase.rpc("unregister_push_token", { p_token: token });
		}
		await AsyncStorage.removeItem(TOKEN_KEY);
		await AsyncStorage.setItem(ENABLED_KEY, "false");
		track("push_disabled");
	} catch {
		// keep going: the flag below still stops us from re-registering
		await AsyncStorage.setItem(ENABLED_KEY, "false").catch(() => undefined);
	}
}

/** At launch and after signing in: keeps the registration (token, language) current without asking again. */
export async function refreshPushRegistration(): Promise<void> {
	if (!(await isPushEnabled())) return;
	await registerToken(false);
}

export async function wasPushOffered(): Promise<boolean> {
	try {
		return (await AsyncStorage.getItem(PROMPTED_KEY)) === "true";
	} catch {
		return true;
	}
}

export async function markPushOffered(): Promise<void> {
	try {
		await AsyncStorage.setItem(PROMPTED_KEY, "true");
	} catch {
		// worst case the offer is shown once more
	}
}

/** Should the game suggest push now: supported, not enabled, never asked before, and the player has an account or has played. */
export async function shouldOfferPush(): Promise<boolean> {
	if (!isPushSupported()) return false;
	if (await isPushEnabled()) return false;
	if (await wasPushOffered()) return false;
	return (await hasSession()) || (await hasPlayed());
}

/**
 * Once, in the menu, for a player who has not been asked: the system's own permission dialog (Android 13+,
 * iOS) and, if allowed, the registration of this device. Returns the status, or null when nothing was asked.
 */
export async function askPushAtLaunch(): Promise<PushStatus | null> {
	if (!(await shouldOfferPush())) return null;
	await markPushOffered();
	return enablePush();
}

// ---- messages ---------------------------------------------------------------------------------
// The choice belongs to the device: the server keeps it beside the token (set_push_chat) and sends nothing where it is off.

/** On by default wherever push itself is on; only an explicit "off" turns it off. */
export async function isChatPushOn(): Promise<boolean> {
	try {
		return (await AsyncStorage.getItem(CHAT_KEY)) !== "false";
	} catch {
		return true;
	}
}

async function sendChatPushChoice(): Promise<void> {
	try {
		const token = await AsyncStorage.getItem(TOKEN_KEY);
		if (token && (await hasSession())) await supabase.rpc("set_push_chat", { p_token: token, p_enabled: await isChatPushOn() });
	} catch {
		// sent again at the next launch
	}
}

export async function setChatPush(enabled: boolean): Promise<void> {
	await AsyncStorage.setItem(CHAT_KEY, String(enabled)).catch(() => undefined);
	await sendChatPushChoice();
}

export interface ChatPushData { room: string | null; guild: boolean }

export function chatPushData(data: unknown): ChatPushData | null {
	const row = data && typeof data === "object" ? (data as Record<string, unknown>) : null;
	if (!row || row.kind !== "chat") return null;
	return { room: typeof row.room === "string" ? row.room : null, guild: row.guild === true };
}

/** Calls `onOpen` when a notification about a message is tapped, also the one that started the app. */
export function subscribeToChatPushTaps(onOpen: (data: ChatPushData) => void): () => void {
	if (!isPushSupported()) return () => {};
	try {
		const handle = (response: Notifications.NotificationResponse | null) => {
			const data = chatPushData(response?.notification.request.content.data);
			if (data) onOpen(data);
		};
		void Notifications.getLastNotificationResponseAsync()
			.then((response) => {
				handle(response);
				// handled once: the next start must not jump to the chat again
				if (response) return Notifications.clearLastNotificationResponseAsync();
			})
			.catch(() => undefined);
		const subscription = Notifications.addNotificationResponseReceivedListener(handle);
		return () => subscription.remove();
	} catch {
		return () => {};
	}
}

// ---- in-app inbox ---------------------------------------------------------------------------

const KINDS: NotificationKind[] = ["overtaken", "streak_risk", "season_ending", "camp_ready", "siege_event"];

export function parseNotifications(data: unknown): AppNotification[] {
	if (!Array.isArray(data)) return [];
	const parsed: AppNotification[] = [];
	for (const row of data) {
		if (!row || typeof row !== "object") continue;
		const item = row as Record<string, unknown>;
		if (typeof item.id !== "number" || !KINDS.includes(item.kind as NotificationKind)) continue;
		parsed.push({
			id: item.id,
			kind: item.kind as NotificationKind,
			payload: item.payload && typeof item.payload === "object" ? (item.payload as Record<string, unknown>) : {},
			createdAt: typeof item.created_at === "string" ? item.created_at : "",
		});
	}
	return parsed;
}

/** Unread notifications, newest first. Empty for guests and when the server cannot be reached. */
export async function fetchNotifications(): Promise<AppNotification[]> {
	try {
		if (!(await hasSession())) return [];
		const { data, error } = await supabase.rpc("get_my_notifications");
		if (error) return [];
		return parseNotifications(data);
	} catch {
		return [];
	}
}

export async function markNotificationsRead(ids: number[]): Promise<void> {
	if (ids.length === 0) return;
	try {
		await supabase.rpc("mark_notifications_read", { p_ids: ids });
	} catch {
		// shown again next time, which is fine
	}
}
