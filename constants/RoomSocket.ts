import { Platform } from "react-native";
import type { RealtimeChannel, RealtimeChannelOptions } from "@supabase/supabase-js";
import { supabase } from "./Supabase";
import { isDiscordActivityLocation } from "./DiscordEnvironment";
import { ensureOnlineIdentity } from "./AccountSession";

// Online rooms can run on Supabase Realtime or on the Cloudflare room worker (workers/rooms). The worker speaks a
// small JSON protocol; RoomChannel below wraps it in the subset of the Supabase channel API the game uses, so a
// call site only swaps supabase.channel/removeChannel for realtime.channel/removeChannel.
// The backend comes from app_config "realtime" ({"backend": "supabase" | "cloudflare"}), so it can be switched
// back without a build. See docs/realtime-cloudflare-plan.md.

export type RealtimeBackend = "supabase" | "cloudflare";

const ROOMS_URL = process.env.EXPO_PUBLIC_ROOMS_URL || "wss://rooms.aionerdlin.me";
const OVERRIDE_KEY = "blockerino.realtime";
const CONNECT_TIMEOUT_MS = 10_000;
const ACK_TIMEOUT_MS = 5_000;
const PING_MS = 15_000; // the room drops a socket silent for 45 s
const RETRY_MS = [500, 1000, 2000, 4000, 8000, 8000];
const SLOW_RETRY_MS = 15_000;

// The live setting (app_config realtime) since the move to Cloudflare; a failed read keeps the last value it had.
let backend: RealtimeBackend = "cloudflare";
let loaded: Promise<void> | null = null;
let loadedAt = 0;
const REFRESH_MS = 30_000;

function localOverride(): RealtimeBackend | null {
	if (Platform.OS !== "web" || typeof window === "undefined") return null;
	try {
		const value = window.localStorage.getItem(OVERRIDE_KEY);
		return value === "cloudflare" || value === "supabase" ? value : null;
	} catch {
		return null;
	}
}

/**
 * Reads the backend flag; rooms opened before it arrives use the previous value. Online menus call it again on
 * entry (at most every 30 s), so when the flag is switched, players who are already in the app follow it too and
 * the two sides of a new room land on the same backend.
 */
export function loadRealtimeBackend(): Promise<void> {
	if (loaded && Date.now() - loadedAt > REFRESH_MS) loaded = null;
	loaded ||= (async () => {
		loadedAt = Date.now();
		const override = localOverride() || (process.env.EXPO_PUBLIC_REALTIME_BACKEND as RealtimeBackend | undefined);
		if (override === "cloudflare" || override === "supabase") {
			backend = override;
			return;
		}
		let ok = false;
		try {
			const { data, error } = await supabase.from("app_config").select("value").eq("key", "realtime").maybeSingle();
			if (!error) {
				ok = true;
				const value = (data?.value as { backend?: string } | null)?.backend;
				if (value === "cloudflare" || value === "supabase") backend = value;
			}
		} catch {
			// network trouble: keep the last value
		}
		// A failed read is not remembered for 30 s: the next online menu asks again, so one blip does not put this
		// player on a different backend than the opponent for half a minute.
		if (!ok) loaded = null;
	})();
	return loaded;
}

export function realtimeBackend(): RealtimeBackend {
	return backend;
}

function roomsBase(): string {
	if (Platform.OS === "web" && typeof window !== "undefined") {
		try {
			// Discord Activities may only reach their own origin; the /rooms URL mapping forwards to the worker.
			if (isDiscordActivityLocation(window.location.hostname, window.location.search)) {
				return `${window.location.origin.replace(/^http/, "ws")}/rooms`;
			}
		} catch {
			// fall through
		}
	}
	return ROOMS_URL;
}

type Meta = Record<string, unknown>;
type Listener =
	| { type: "broadcast"; event: string; cb: (message: { type: "broadcast"; event: string; payload: any }) => void }
	| { type: "presence"; event: string; cb: (payload: any) => void };
type Status = "SUBSCRIBED" | "CHANNEL_ERROR" | "TIMED_OUT" | "CLOSED";

/** Where a room is, with the pass of whoever enters. The worker only admits a Supabase session; a guest gets the same invisible anonymous one Versus uses. */
export async function roomAddress(topic: string): Promise<string | null> {
	let { data } = await supabase.auth.getSession();
	if (!data.session) {
		await ensureOnlineIdentity();
		({ data } = await supabase.auth.getSession());
	}
	const token = data.session?.access_token;
	return token ? `${roomsBase()}/room/${encodeURIComponent(topic)}?token=${encodeURIComponent(token)}` : null;
}
let askAddress = roomAddress;
/** The page of the Siege on a phone has no account of its own: it asks the app around it (siege-engine/phone). */
export const askRoomAddress = (ask: typeof roomAddress) => { askAddress = ask; };

export class RoomChannel {
	readonly topic: string;
	private listeners: Listener[] = [];
	private ws: WebSocket | null = null;
	private statusCb: ((status: Status, err?: Error) => void) | null = null;
	private presence: Record<string, Meta[]> = {};
	private tracked: { key: string; meta: Meta } | null = null;
	private presenceKey: string;
	private wantAck: boolean;
	private ackId = 0;
	private acks = new Map<number, (result: "ok" | "timed out" | "error") => void>();
	private attempt = 0;
	private closed = false;
	private joined = false;
	private timers = new Set<ReturnType<typeof setTimeout>>();
	private ping: ReturnType<typeof setInterval> | null = null;

	constructor(topic: string, opts?: RealtimeChannelOptions) {
		this.topic = topic;
		this.wantAck = !!opts?.config?.broadcast?.ack;
		this.presenceKey = opts?.config?.presence?.key || `p-${Math.random().toString(36).slice(2, 10)}`;
	}

	on(type: "broadcast" | "presence", filter: { event: string }, cb: (payload: any) => void): this {
		this.listeners.push({ type, event: filter.event, cb } as Listener);
		return this;
	}

	subscribe(cb?: (status: Status, err?: Error) => void): this {
		this.statusCb = cb || null;
		void this.open();
		return this;
	}

	/** What the room keeps for a village for two (constants/DuoSession.ts): told on every join, before the status. */
	onKept: ((kept: { seat: number; rev: number; d: string | null }) => void) | null = null;
	/** Another account has the seat: the room will not let this one in. */
	onFull: (() => void) | null = null;
	keep(rev: number, d: string): boolean { return this.joined && this.raw({ t: "sv", rev, d }); }
	/** Present under a key that is known only once the room has answered. */
	trackAs(key: string, meta: Meta = {}): Promise<"ok" | "error"> { this.presenceKey = key; return this.track(meta); }
	/** A phone that has slept may hold a socket that is long dead and does not know it: a new one takes its place. */
	renew(): void {
		if (this.closed) return;
		const old = this.ws;
		this.ws = null;
		this.joined = false;
		if (this.ping) clearInterval(this.ping);
		this.ping = null;
		this.timers.forEach(clearTimeout);
		this.timers.clear();
		this.attempt = 0;
		try { old?.close(); } catch { /* it is gone already */ }
		void this.open();
	}
	giveUp(): boolean { return this.raw({ t: "lv" }); }

	presenceState(): Record<string, Meta[]> {
		const state: Record<string, Meta[]> = { ...this.presence };
		if (this.tracked) state[this.tracked.key] = [...(state[this.tracked.key] || []), this.tracked.meta];
		return state;
	}

	async track(meta: Meta): Promise<"ok" | "error"> {
		this.tracked = { key: this.presenceKey, meta };
		return this.raw({ t: "tr", k: this.presenceKey, p: meta }) ? "ok" : "error";
	}

	async send(message: { type: "broadcast"; event: string; payload?: unknown }): Promise<"ok" | "timed out" | "error"> {
		if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.joined) return "error";
		if (!this.wantAck) return this.raw({ t: "b", e: message.event, p: message.payload ?? {} }) ? "ok" : "error";
		const a = ++this.ackId;
		return new Promise((resolve) => {
			const timer = setTimeout(() => {
				this.acks.delete(a);
				resolve("timed out");
			}, ACK_TIMEOUT_MS);
			this.acks.set(a, (result) => {
				clearTimeout(timer);
				resolve(result);
			});
			if (!this.raw({ t: "b", e: message.event, p: message.payload ?? {}, a })) this.acks.get(a)?.("error");
		});
	}

	async unsubscribe(): Promise<"ok"> {
		this.closed = true;
		this.timers.forEach(clearTimeout);
		this.timers.clear();
		if (this.ping) clearInterval(this.ping);
		this.acks.forEach((done) => done("error"));
		this.acks.clear();
		const ws = this.ws;
		this.ws = null;
		try {
			ws?.close(1000, "leave");
		} catch {
			// already closed
		}
		this.statusCb?.("CLOSED");
		return "ok";
	}

	private raw(frame: unknown): boolean {
		if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
		try {
			this.ws.send(JSON.stringify(frame));
			return true;
		} catch {
			return false;
		}
	}

	private later(fn: () => void, ms: number): void {
		const timer = setTimeout(() => {
			this.timers.delete(timer);
			fn();
		}, ms);
		this.timers.add(timer);
	}

	private emitPresence(event: "join" | "leave" | "sync", key?: string, metas?: Meta[]): void {
		const currentPresences = key ? this.presence[key] || [] : [];
		for (const l of this.listeners) {
			if (l.type !== "presence" || l.event !== event) continue;
			if (event === "sync") l.cb(undefined);
			else if (event === "join") l.cb({ key, currentPresences, newPresences: metas || [] });
			else l.cb({ key, currentPresences, leftPresences: metas || [] });
		}
	}

	private async open(): Promise<void> {
		if (this.closed) return;
		const url = await askAddress(this.topic).catch(() => null);
		if (this.closed) return;
		if (!url) {
			this.statusCb?.("CHANNEL_ERROR", new Error("not signed in"));
			return;
		}
		const ws = new WebSocket(url);
		this.ws = ws;
		this.joined = false;
		const timeout = setTimeout(() => {
			if (this.ws === ws && !this.joined) {
				this.statusCb?.("TIMED_OUT");
				try {
					ws.close();
				} catch {
					// ignore
				}
			}
		}, CONNECT_TIMEOUT_MS);
		ws.onmessage = (event) => {
			if (this.ws !== ws || typeof event.data !== "string" || event.data === "pong") return;
			let msg: any;
			try {
				msg = JSON.parse(event.data);
			} catch {
				return;
			}
			if (msg.t === "sv") this.onKept?.({ seat: Number(msg.seat), rev: Number(msg.rev) || 0, d: typeof msg.d === "string" ? msg.d : null });
			else if (msg.t === "ps") this.onState(msg.s || {}, timeout);
			else if (msg.t === "b") {
				for (const l of this.listeners) {
					if (l.type === "broadcast" && (l.event === msg.e || l.event === "*")) l.cb({ type: "broadcast", event: msg.e, payload: msg.p });
				}
			} else if (msg.t === "ack") this.acks.get(msg.a)?.("ok"), this.acks.delete(msg.a);
			// the room dropped the frame (rate or size limit): fail now instead of waiting for the ack timeout
			else if (msg.t === "err") this.acks.get(msg.a)?.("error"), this.acks.delete(msg.a);
			else if (msg.t === "pj") {
				// the room keeps one socket per key, so a join replaces whatever the key had
				this.presence[msg.k] = [msg.p || {}];
				this.emitPresence("join", msg.k, [msg.p || {}]);
				this.emitPresence("sync");
			} else if (msg.t === "pl") {
				delete this.presence[msg.k];
				this.emitPresence("leave", msg.k, [msg.p || {}]);
				this.emitPresence("sync");
			}
		};
		ws.onclose = (event) => {
			clearTimeout(timeout);
			if (this.ws !== ws || this.closed) return;
			// The same player opened this room again somewhere else (another tab): that one keeps the seat.
			if (event.code === 4002) {
				this.closed = true;
				this.ws = null;
				if (this.ping) clearInterval(this.ping);
				this.statusCb?.("CLOSED");
				return;
			}
			if (this.ping) clearInterval(this.ping);
			this.ping = null;
			this.ws = null;
			if (event.code === 4003) {
				this.closed = true;
				this.joined = false;
				this.onFull?.();
				return;
			}
			const wasJoined = this.joined;
			this.joined = false;
			this.acks.forEach((done) => done("error"));
			this.acks.clear();
			if (wasJoined) this.statusCb?.("CHANNEL_ERROR", new Error("connection lost"));
			// After the quick retries it keeps trying slowly: a room or an inbox lives until the caller removes it.
			if (this.attempt === RETRY_MS.length && !wasJoined) this.statusCb?.("CHANNEL_ERROR", new Error("rooms server unavailable"));
			const delay = this.attempt < RETRY_MS.length ? RETRY_MS[this.attempt] : SLOW_RETRY_MS;
			this.attempt++;
			this.later(() => void this.open(), delay);
		};
	}

	private onState(state: Record<string, Meta[]>, timeout: ReturnType<typeof setTimeout>): void {
		clearTimeout(timeout);
		const before = this.presence;
		this.presence = state;
		this.joined = true;
		this.attempt = 0;
		if (this.ping) clearInterval(this.ping);
		this.ping = setInterval(() => this.raw("ping"), PING_MS);
		if (this.tracked) this.raw({ t: "tr", k: this.tracked.key, p: this.tracked.meta });
		for (const key of Object.keys(before)) if (!state[key]) this.emitPresence("leave", key, before[key]);
		for (const key of Object.keys(state)) if (!before[key]) this.emitPresence("join", key, state[key]);
		this.emitPresence("sync");
		this.statusCb?.("SUBSCRIBED");
	}
}

/** Posts an event to a player's invitation inbox on the room worker; the worker checks the two are friends. */
export async function sendToInbox(userId: string, event: string, payload: Record<string, unknown>): Promise<boolean> {
	try {
		const { data } = await supabase.auth.getSession();
		const token = data.session?.access_token;
		if (!token) return false;
		const res = await fetch(`${roomsBase().replace(/^ws/, "http")}/send/${encodeURIComponent(`invites:${userId}`)}`, {
			method: "POST",
			headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
			body: JSON.stringify({ event, payload }),
		});
		return res.ok;
	} catch {
		return false;
	}
}

/** supabase.channel / removeChannel for online rooms, on whichever backend the flag selects. */
export const realtime = {
	channel(topic: string, opts?: RealtimeChannelOptions): RealtimeChannel {
		if (backend === "cloudflare") return new RoomChannel(topic, opts) as unknown as RealtimeChannel;
		return supabase.channel(topic, opts);
	},
	removeChannel(channel: RealtimeChannel | RoomChannel): void {
		if (channel instanceof RoomChannel) void channel.unsubscribe();
		else void supabase.removeChannel(channel);
	},
};

// Fetch the flag as soon as anything online is imported.
void loadRealtimeBackend();
