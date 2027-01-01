import { atom } from "jotai";
import { supabase } from "./Supabase";
import { getAccountSession } from "./AccountSession";
import type { Language } from "./Localization";

// The messenger: global chat per language, guilds, private chats with friends, group chats.
// Everything goes through server functions (migration 20261219100000_chat_guilds); the app only shows rows the
// server already decided the player may see. Realtime merely says "something arrived in this room".

export const MESSAGE_MAX = 500;
export const GUILD_PRICE = 500;
export const GUILD_MAX_MEMBERS = 30;
export const GROUP_MAX_MEMBERS = 20;
export const POLL_MS = 10000;
/** The chat rules in force; the server's chat_terms_version() must say the same. */
export const CHAT_TERMS_VERSION = 1;

export const GUILD_EMBLEMS = [
	{ id: "shield", emoji: "🛡️" },
	{ id: "sword", emoji: "⚔️" },
	{ id: "crown", emoji: "👑" },
	{ id: "dragon", emoji: "🐲" },
	{ id: "skull", emoji: "💀" },
	{ id: "star", emoji: "⭐" },
	{ id: "flame", emoji: "🔥" },
	{ id: "wolf", emoji: "🐺" },
] as const;

export function emblemEmoji(id: string): string {
	return GUILD_EMBLEMS.find((emblem) => emblem.id === id)?.emoji ?? "🛡️";
}

export type RoomKind = "global" | "guild" | "dm" | "group";
export type GuildRole = "leader" | "elder" | "member";
export type JoinMode = "open" | "request" | "closed";

export interface ChatMessage {
	id: number;
	sender: string | null;
	name: string;
	avatar: string | null;
	body: string;
	/** Path of the attached picture; ChatImage.ts turns it into a link. */
	image: string | null;
	at: string;
	mine: boolean;
}

export interface ChatRoomInfo {
	id: string;
	kind: RoomKind;
	key: string | null;
	name: string | null;
	/** The other player of a private chat. */
	other: string | null;
	avatar: string | null;
	members: number | null;
	lastBody: string | null;
	/** The last message carries a picture. */
	lastImage: boolean;
	lastAt: string | null;
	unread: number;
}

export interface GuildInfo {
	id: string;
	name: string;
	tag: string;
	emblem: string;
	description: string;
	joinMode: JoinMode;
	members: number;
	max: number;
	room: string | null;
	/** The player asked to join and waits for an answer (search results only). */
	pending: boolean;
}

export interface PersonRow {
	user: string;
	name: string;
	avatar: string | null;
	role?: GuildRole | "owner" | "member";
}

export interface GuildDetails {
	guild: GuildInfo;
	myRole: GuildRole | null;
	pending: boolean;
	members: PersonRow[];
	requests: PersonRow[];
}

const str = (value: unknown): string | null => (typeof value === "string" ? value : null);
const num = (value: unknown, fallback = 0): number => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
const rec = (value: unknown): Record<string, unknown> | null => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);

export function parseMessages(data: unknown): ChatMessage[] {
	if (!Array.isArray(data)) return [];
	return data.flatMap((entry): ChatMessage[] => {
		const row = rec(entry);
		if (!row || typeof row.id !== "number" || typeof row.body !== "string") return [];
		return [{ id: row.id, sender: str(row.sender), name: str(row.name) ?? "?", avatar: str(row.avatar), body: row.body, image: str(row.image), at: str(row.at) ?? "", mine: row.mine === true }];
	});
}

export function parseRooms(data: unknown): ChatRoomInfo[] {
	if (!Array.isArray(data)) return [];
	return data.flatMap((entry): ChatRoomInfo[] => {
		const row = rec(entry);
		if (!row || typeof row.id !== "string") return [];
		const kind = row.kind;
		if (kind !== "global" && kind !== "guild" && kind !== "dm" && kind !== "group") return [];
		return [{ id: row.id, kind, key: str(row.key), name: str(row.name), other: str(row.other), avatar: str(row.avatar), members: typeof row.members === "number" ? row.members : null, lastBody: str(row.last_body), lastImage: row.last_image === true, lastAt: str(row.last_at), unread: num(row.unread) }];
	});
}

export function parseGuild(data: unknown): GuildInfo | null {
	const row = rec(data);
	if (!row || typeof row.id !== "string" || typeof row.name !== "string") return null;
	const mode = row.join_mode;
	return {
		id: row.id,
		name: row.name,
		tag: str(row.tag) ?? "",
		emblem: str(row.emblem) ?? "shield",
		description: str(row.description) ?? "",
		joinMode: mode === "request" || mode === "closed" ? mode : "open",
		members: num(row.members),
		max: num(row.max, GUILD_MAX_MEMBERS),
		room: str(row.room),
		pending: row.pending === true,
	};
}

export function parseGuildList(data: unknown): GuildInfo[] {
	return Array.isArray(data) ? data.flatMap((entry) => { const guild = parseGuild(entry); return guild ? [guild] : []; }) : [];
}

function parsePeople(data: unknown): PersonRow[] {
	if (!Array.isArray(data)) return [];
	return data.flatMap((entry): PersonRow[] => {
		const row = rec(entry);
		if (!row || typeof row.user !== "string") return [];
		const role = row.role;
		return [{ user: row.user, name: str(row.name) ?? "?", avatar: str(row.avatar), role: role === "leader" || role === "elder" || role === "member" || role === "owner" ? role : undefined }];
	});
}

export function parseGuildDetails(data: unknown): GuildDetails | null {
	const row = rec(data);
	const guild = row ? parseGuild(row.guild) : null;
	if (!row || !guild) return null;
	const role = row.my_role;
	return {
		guild,
		myRole: role === "leader" || role === "elder" || role === "member" ? role : null,
		pending: row.pending === true,
		members: parsePeople(row.members),
		requests: parsePeople(row.requests),
	};
}

/** Whether a member with this role may accept requests and remove plain members. */
export function canModerate(role: GuildRole | null): boolean {
	return role === "leader" || role === "elder";
}

/** A short line for a chat list: "name: text" cut to fit. */
export function previewText(body: string | null, max = 42): string {
	if (!body) return "";
	return body.length > max ? `${body.slice(0, max - 1)}…` : body;
}

/** The picker under the message box. The phone's own keyboard has the rest. */
export const CHAT_EMOJI = [
	"😀", "😂", "🤣", "😊", "😍", "😎", "🤔", "😏", "😅", "😢", "😭", "😡",
	"🤯", "😱", "🥳", "😴", "🤝", "👍", "👎", "👏", "🙏", "💪", "👋", "✌️",
	"❤️", "💔", "🔥", "⭐", "💎", "🎉", "🏆", "👑", "⚔️", "🛡️", "🎮", "💀",
] as const;

/** Puts text into the draft at the cursor; unchanged when it would not fit. */
export function insertAt(draft: string, text: string, at: number, max: number = MESSAGE_MAX): string {
	if (draft.length + text.length > max) return draft;
	const place = Math.min(Math.max(at, 0), draft.length);
	return draft.slice(0, place) + text + draft.slice(place);
}

/** Where the cursor stands after an edit: right after the changed part. */
export function caretAfterEdit(before: string, after: string): number {
	const shorter = Math.min(before.length, after.length);
	let same = 0;
	while (same < shorter && before[same] === after[same]) same++;
	let tail = 0;
	while (tail < shorter - same && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++;
	return after.length - tail;
}

/** Messages already shown are kept; new ones join at the end in order, without repeats. */
export function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
	if (incoming.length === 0) return current;
	const seen = new Set(current.map((message) => message.id));
	const added = incoming.filter((message) => !seen.has(message.id));
	if (added.length === 0) return current;
	return [...current, ...added].sort((a, b) => a.id - b.id);
}

/**
 * The newest messages as the server has them now (`limit` were asked for). Whatever is missing among them has been taken down
 * since, and leaves the screen; what is older than they are stays as it is, and so does what came after the question (`asked`:
 * the last message there was then).
 */
export function refreshMessages(current: ChatMessage[], newest: ChatMessage[], limit: number, asked: number): ChatMessage[] {
	const here = new Set(newest.map((message) => message.id)), from = newest.length < limit ? 0 : newest[0].id;
	const kept = current.filter((message) => message.id < from || message.id > asked || here.has(message.id));
	return mergeMessages(kept.length === current.length ? current : kept, newest);
}

// ---------------------------------------------------------------------------------------------------------------------

/** The server's answer, or null when it could not be reached or refused. `callResult` tells that from an empty answer. */
async function callResult(name: string, args?: Record<string, unknown>): Promise<{ ok: boolean; data: unknown }> {
	try {
		const { data: { session } } = await getAccountSession();
		if (!session?.user) return { ok: false, data: null };
		const { data, error } = await supabase.rpc(name, args ?? {});
		return error ? { ok: false, data: null } : { ok: true, data };
	} catch {
		return { ok: false, data: null };
	}
}

async function call(name: string, args?: Record<string, unknown>): Promise<unknown | null> {
	return (await callResult(name, args)).data ?? null;
}

const statusOf = (data: unknown, fallback = "failed"): string => str(rec(data)?.status) ?? fallback;

export type SendStatus = "ok" | "empty" | "slow" | "terms" | "muted" | "links" | "not_friends" | "no_images" | "no_room" | "no_account" | "failed";

export async function sendChatMessage(room: string, body: string, image: string | null = null): Promise<SendStatus> {
	const status = statusOf(await call("chat_send", { p_room: room, p_body: body, p_image: image }));
	const known: SendStatus[] = ["ok", "empty", "slow", "terms", "muted", "links", "not_friends", "no_images", "no_room", "no_account"];
	return known.includes(status as SendStatus) ? (status as SendStatus) : "failed";
}

export async function fetchChatHistory(room: string, options: { before?: number; after?: number; limit?: number } = {}): Promise<ChatMessage[] | null> {
	const data = await call("chat_history", { p_room: room, p_before: options.before ?? null, p_after: options.after ?? null, p_limit: options.limit ?? 40 });
	return data === null ? null : parseMessages(data);
}

export async function fetchChatRooms(): Promise<ChatRoomInfo[] | null> {
	const data = await call("chat_rooms_list");
	return data === null ? null : parseRooms(data);
}

export async function fetchChatUnread(): Promise<number> {
	const data = await call("chat_unread_total");
	return typeof data === "number" ? data : 0;
}

export const markChatRead = (room: string) => call("chat_mark_read", { p_room: room });
export async function deleteChatMessage(id: number): Promise<boolean> { return (await call("chat_delete_message", { p_message: id })) === true; }

export type ReportReason = "spam" | "abuse" | "sexual" | "other";
export async function reportChatMessage(id: number, reason: ReportReason): Promise<boolean> { return (await call("chat_report", { p_message: id, p_reason: reason })) === true; }
export async function reportPlayer(user: string, reason: ReportReason): Promise<boolean> { return (await call("chat_report_user", { p_user: user, p_reason: reason })) === true; }
export async function reportGuild(guild: string, reason: ReportReason): Promise<boolean> { return (await call("chat_report_guild", { p_guild: guild, p_reason: reason })) === true; }

/** Hides the player's messages, ends the friendship and stops new friend requests between the two. */
export async function blockPlayer(user: string): Promise<boolean> { return (await call("chat_block_user", { p_user: user })) === true; }
export async function unblockPlayer(user: string): Promise<boolean> { return (await call("chat_unblock_user", { p_user: user })) === true; }
/** null: the list could not be loaded. */
export async function fetchBlockedPlayers(): Promise<PersonRow[] | null> {
	const data = await call("chat_blocked_list");
	return data === null ? null : parsePeople(data);
}

/** Whether the player accepted the chat rules; null when the server could not be reached. */
export async function fetchChatTerms(): Promise<boolean | null> {
	const data = await call("chat_terms_ok");
	return typeof data === "boolean" ? data : null;
}
export async function acceptChatTerms(): Promise<boolean> { return (await call("chat_accept_terms", { p_version: CHAT_TERMS_VERSION })) === true; }

export async function leaveChatRoom(room: string): Promise<boolean> { return (await call("chat_leave_room", { p_room: room })) === true; }

export async function openChatWithFriend(friend: string): Promise<{ status: string; room: string | null }> {
	const data = await call("chat_open_dm", { p_user: friend });
	return { status: statusOf(data), room: str(rec(data)?.room) };
}

export async function createChatGroup(name: string, members: string[]): Promise<{ status: string; room: string | null }> {
	const data = await call("chat_create_group", { p_name: name, p_members: members });
	return { status: statusOf(data), room: str(rec(data)?.room) };
}

export async function addToChatGroup(room: string, user: string): Promise<string> {
	return statusOf(await call("chat_group_add", { p_room: room, p_user: user }));
}

export async function fetchRoomMembers(room: string): Promise<PersonRow[]> {
	return parsePeople(await call("chat_room_members", { p_room: room }));
}

export async function searchGuilds(query: string): Promise<GuildInfo[] | null> {
	const data = await call("guild_search", { p_query: query.trim() || null });
	return data === null ? null : parseGuildList(data);
}

/** The guild with its members; without an id, the player's own (null when they have none). Throws when the server cannot be reached. */
export async function fetchGuild(id?: string): Promise<GuildDetails | null> {
	const { ok, data } = await callResult("guild_get", { p_guild: id ?? null });
	if (!ok) throw new Error("guild_get failed");
	return parseGuildDetails(data);
}

export interface GuildDraft { name: string; tag: string; emblem: string; description: string; joinMode: JoinMode }

export async function createGuild(draft: GuildDraft): Promise<{ status: string; guild: GuildInfo | null; coins: number | null }> {
	const data = await call("guild_create", { p_name: draft.name, p_tag: draft.tag, p_emblem: draft.emblem, p_description: draft.description, p_join_mode: draft.joinMode });
	const row = rec(data);
	return { status: statusOf(data), guild: parseGuild(row?.guild), coins: typeof row?.coins === "number" ? row.coins : null };
}

export const joinGuild = async (id: string) => statusOf(await call("guild_join", { p_guild: id }));
export const cancelGuildRequest = async (id: string) => (await call("guild_cancel_request", { p_guild: id })) === true;
export const leaveGuild = async () => (await call("guild_leave")) === true;
export const resolveGuildRequest = async (user: string, accept: boolean) => statusOf(await call("guild_resolve_request", { p_user: user, p_accept: accept }));
export const setGuildRole = async (user: string, role: GuildRole) => (await call("guild_set_role", { p_user: user, p_role: role })) === true;
export const kickFromGuild = async (user: string) => (await call("guild_kick", { p_user: user })) === true;
export const updateGuild = async (description: string, joinMode: JoinMode, emblem: string) => (await call("guild_update", { p_description: description, p_join_mode: joinMode, p_emblem: emblem })) === true;

/** The room of the global chat for a language, found in the player's room list. */
export function globalRoomFor(rooms: ChatRoomInfo[], language: Language): ChatRoomInfo | undefined {
	return rooms.find((room) => room.key === `global:${language}`) ?? rooms.find((room) => room.kind === "global");
}

/** Calls `onNew` when a message lands in the room. The caller then loads rows after the last one it has. */
export function watchRoom(room: string, onNew: () => void): () => void {
	try {
		const channel = supabase
			.channel(`chat:${room}:${Math.random().toString(36).slice(2, 8)}`)
			.on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: `room_id=eq.${room}` }, () => onNew())
			.subscribe();
		return () => { void supabase.removeChannel(channel); };
	} catch {
		return () => {};
	}
}

/** One channel for the given rooms: "something new arrived in one of them". */
export function watchRooms(rooms: string[], onNew: () => void): () => void {
	if (rooms.length === 0) return () => {};
	try {
		const channel = supabase
			.channel(`chat-inbox:${Math.random().toString(36).slice(2, 8)}`)
			.on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: `room_id=in.(${rooms.join(",")})` }, () => onNew())
			.subscribe();
		return () => { void supabase.removeChannel(channel); };
	} catch {
		return () => {};
	}
}

/** Another screen asks the messenger to open on a room (a friend's private chat) or tab. */
export interface ChatOpenRequest { room?: string; tab?: "global" | "guild" | "chats" }
export const chatOpenRequestAtom = atom<ChatOpenRequest | null>(null);

export interface ChatFriend { user: string; name: string; avatar: string | null }

/** Accepted friends who have an account, for picking who to write to. */
export async function fetchChatFriends(): Promise<ChatFriend[]> {
	try {
		const { data: { session } } = await getAccountSession();
		const me = session?.user?.id;
		if (!me) return [];
		const { data: rows, error } = await supabase.from("friends").select("user_id_1, user_id_2, status").eq("status", "accepted").or(`user_id_1.eq.${me},user_id_2.eq.${me}`);
		if (error || !rows) return [];
		const ids = rows.map((row) => (row.user_id_1 === me ? row.user_id_2 : row.user_id_1)).filter((id): id is string => typeof id === "string");
		if (ids.length === 0) return [];
		const { data: profiles } = await supabase.from("profiles").select("auth_user_id, player_name, avatar_url").in("auth_user_id", ids);
		return (profiles ?? [])
			.filter((profile) => typeof profile.auth_user_id === "string" && typeof profile.player_name === "string")
			.map((profile) => ({ user: profile.auth_user_id as string, name: profile.player_name as string, avatar: (profile.avatar_url as string | null) ?? null }))
			.sort((a, b) => a.name.localeCompare(b.name));
	} catch {
		return [];
	}
}
