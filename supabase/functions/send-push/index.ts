// Delivers pending notifications as push messages through the Expo push service.
// Called every minute by pg_cron (see docs/push-notifications.md) with the header x-cron-secret; nobody
// else can trigger it. Reads user_notifications / push_tokens with the service role.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildMessage, type Lang } from "./messages.ts";

const EXPO_PUSH_URL = Deno.env.get("EXPO_PUSH_URL") ?? "https://exp.host/--/api/v2/push/send";
const EXPO_RECEIPTS_URL = "https://exp.host/--/api/v2/push/getReceipts";
// Expo takes a push for a phone that is long gone and says so only in the receipt, some seconds later.
const RECEIPT_WAIT_MS = 15_000;
const BATCH = 100;
// A notification that could not be pushed within this window is stale; it stays in the in-app inbox only.
const MAX_AGE_MS = 2 * 60 * 60 * 1000;
// A match invite is only worth a push for a few minutes (the room is gone after that).
const INVITE_MAX_AGE_MS = 3 * 60 * 1000;
const CHAT_MAX_AGE_MS = 30 * 60 * 1000;

interface PendingNotification {
	id: number;
	profile_id: string;
	kind: string;
	payload: Record<string, unknown>;
	created_at: string;
}

interface TokenRow {
	token: string;
	profile_id: string;
	language: string;
	/** the switch "New messages" of this device */
	chat: boolean;
}

interface ExpoTicket {
	status: "ok" | "error";
	id?: string;
	details?: { error?: string };
}

Deno.serve(async (req) => {
	const secret = Deno.env.get("CRON_SECRET");
	if (!secret || req.headers.get("x-cron-secret") !== secret) {
		return new Response("forbidden", { status: 403 });
	}

	const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
		auth: { persistSession: false },
	});

	const { data: pending, error } = await supabase
		.from("user_notifications")
		.select("id, profile_id, kind, payload, created_at")
		.is("pushed_at", null)
		.order("created_at", { ascending: true })
		.limit(200);
	if (error) return json({ error: error.message }, 500);
	const notifications = (pending ?? []) as PendingNotification[];
	if (notifications.length === 0) return json({ pending: 0, sent: 0 });

	const profileIds = [...new Set(notifications.map((n) => n.profile_id))];
	const { data: tokenRows, error: tokenError } = await supabase
		.from("push_tokens")
		.select("token, profile_id, language, chat")
		.in("profile_id", profileIds);
	if (tokenError) return json({ error: tokenError.message }, 500);
	const tokensByProfile = new Map<string, TokenRow[]>();
	for (const row of (tokenRows ?? []) as TokenRow[]) {
		tokensByProfile.set(row.profile_id, [...(tokensByProfile.get(row.profile_id) ?? []), row]);
	}

	const now = Date.now();
	const messages: Record<string, unknown>[] = [];
	for (const notification of notifications) {
		const maxAge = notification.kind === "invite" ? INVITE_MAX_AGE_MS : notification.kind === "chat" ? CHAT_MAX_AGE_MS : MAX_AGE_MS;
		if (now - Date.parse(notification.created_at) > maxAge) continue;
		for (const token of tokensByProfile.get(notification.profile_id) ?? []) {
			if (notification.kind === "chat" && !token.chat) continue;
			const text = buildMessage(notification.kind, notification.payload ?? {}, (token.language === "ru" ? "ru" : "en") as Lang);
			if (!text) continue;
			messages.push({
				to: token.token,
				title: text.title,
				body: text.body,
				// the game's own sound on its own Android channel (2.0.9+; older builds must update)
				sound: "notification.wav",
				priority: "high",
				channelId: "game",
				data: { notificationId: notification.id, kind: notification.kind, room: notification.payload?.room, guild: notification.payload?.guild },
				ttl: notification.kind === "invite" ? 180 : undefined,
			});
		}
	}

	let sent = 0;
	const deadTokens: string[] = [];
	const sentTo = new Map<string, string>();
	// Notifications in a batch Expo did not take (network error or 5xx): left unmarked, so the next run (every minute)
	// tries again until they are delivered or too old (MAX_AGE_MS / INVITE_MAX_AGE_MS above).
	const retry = new Set<number>();
	const keepForRetry = (batch: Record<string, unknown>[]) => {
		for (const message of batch) retry.add(Number((message.data as { notificationId: number }).notificationId));
	};
	for (let i = 0; i < messages.length; i += BATCH) {
		const batch = messages.slice(i, i + BATCH);
		try {
			const response = await fetch(EXPO_PUSH_URL, {
				method: "POST",
				headers: { Accept: "application/json", "Content-Type": "application/json" },
				body: JSON.stringify(batch),
			});
			if (!response.ok) {
				console.error("Expo push request failed:", response.status);
				keepForRetry(batch);
				continue;
			}
			const body = await response.json();
			const tickets = (body?.data ?? []) as ExpoTicket[];
			tickets.forEach((ticket, index) => {
				if (ticket.status === "ok") {
					sent += 1;
					if (ticket.id) sentTo.set(ticket.id, String(batch[index].to));
				}
				else if (ticket.details?.error === "DeviceNotRegistered") deadTokens.push(String(batch[index].to));
			});
		} catch (err) {
			console.error("Expo push request error:", err);
			keepForRetry(batch);
		}
	}

	// Marked handled: delivered, too old, or without a token (the player may have push switched off; the in-app inbox
	// still has it). Only the ones whose batch Expo did not take wait for the next run.
	const handled = notifications.map((n) => n.id).filter((id) => !retry.has(id));
	if (handled.length > 0) {
		await supabase
			.from("user_notifications")
			.update({ pushed_at: new Date().toISOString() })
			.in("id", handled);
	}

	// after the marking, so that the next run does not send the same again while this one waits
	if (sentTo.size > 0) deadTokens.push(...(await deadByReceipts(sentTo)));
	if (deadTokens.length > 0) {
		await supabase.from("push_tokens").delete().in("token", deadTokens);
	}

	return json({ pending: notifications.length, sent, removedTokens: deadTokens.length, retry: retry.size });
});

/** Addresses of phones where the game is gone, by the receipts of what was just sent. */
async function deadByReceipts(sentTo: Map<string, string>): Promise<string[]> {
	try {
		await new Promise((resolve) => setTimeout(resolve, RECEIPT_WAIT_MS));
		const response = await fetch(EXPO_RECEIPTS_URL, {
			method: "POST",
			headers: { Accept: "application/json", "Content-Type": "application/json" },
			body: JSON.stringify({ ids: [...sentTo.keys()].slice(0, 300) }),
		});
		if (!response.ok) return [];
		const receipts = ((await response.json())?.data ?? {}) as Record<string, ExpoTicket>;
		const failed = Object.entries(receipts).filter(([, receipt]) => receipt.status === "error");
		if (failed.length > 0) console.error("Expo push receipts:", failed.map(([, receipt]) => receipt.details?.error ?? "unknown").join(", "));
		return failed.filter(([, receipt]) => receipt.details?.error === "DeviceNotRegistered").map(([id]) => sentTo.get(id)!).filter(Boolean);
	} catch (err) {
		console.error("Expo receipts error:", err);
		return [];
	}
}

function json(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
