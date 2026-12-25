import { atom } from "jotai";
import type { ChatRoomInfo } from "./Chat";

// What the app knows about unread messages outside the chat screen. The server keeps "last read" per room
// (chat_members.last_read_id), so the counts survive a restart; nothing is stored on the device.
// The global chat never counts: it is a crowd, not a message to the player.

/** Up to when each room is read on this device, in ms. An answer the server gave before it heard of it is corrected. */
export type ReadUpTo = Record<string, number>;
const timeOf = (at: string | null | undefined): number => (at ? Date.parse(at) || 0 : 0);

/** The rooms with everything already read here no longer counted. The same list when there is nothing to correct. */
export function withoutRead(rooms: ChatRoomInfo[] | null, read: ReadUpTo): ChatRoomInfo[] | null {
	const done = (room: ChatRoomInfo) => room.unread > 0 && room.id in read && timeOf(room.lastAt) <= read[room.id];
	return rooms?.some(done) ? rooms.map((room) => (done(room) ? { ...room, unread: 0 } : room)) : rooms;
}

const loadedRoomsAtom = atom<ChatRoomInfo[] | null>(null);
const readUpToAtom = atom<ReadUpTo>({});
/**
 * The player's rooms as last loaded, by the watcher (ChatToastHost) or by the chat screen: the one list behind the
 * menu button, the tabs, the conversations and the notices. null: not loaded, or signed out.
 */
export const chatRoomsAtom = atom(
	(get) => withoutRead(get(loadedRoomsAtom), get(readUpToAtom)),
	(_get, set, rooms: ChatRoomInfo[] | null) => {
		set(loadedRoomsAtom, rooms);
		if (!rooms) set(readUpToAtom, {});
	},
);
/** The player has this conversation in front of them, up to the message written `at` (at least all the list knows of). */
export const readRoomAtom = atom(null, (get, set, { room, at }: { room: string; at?: string }) => {
	const known = get(loadedRoomsAtom)?.find((entry) => entry.id === room)?.lastAt;
	const read = get(readUpToAtom);
	const next = Math.max(read[room] ?? 0, timeOf(at), timeOf(known));
	if (next > (read[room] ?? 0)) set(readUpToAtom, { ...read, [room]: next });
});
/** The conversation on screen: nothing about it is counted or announced. */
export const openChatRoomAtom = atom<string | null>(null);
/** The achievement banner is up, in the same place: a notice waits for it. */
export const bannerShownAtom = atom(false);
/** A block is under the finger: a notice waits. Set only when a drag starts and ends. */
export const boardDraggingAtom = atom(false);

export interface UnreadCounts { total: number; guild: number; chats: number }

export function unreadCounts(rooms: ChatRoomInfo[] | null, openRoom: string | null): UnreadCounts {
	let guild = 0;
	let chats = 0;
	for (const room of rooms ?? []) {
		if (room.kind === "global" || room.id === openRoom) continue;
		if (room.kind === "guild") guild += room.unread;
		else chats += room.unread;
	}
	return { total: guild + chats, guild, chats };
}

/** The title of a browser tab with the count in front, "(3) Blockerino"; the count of before goes. */
export const titleWithCount = (title: string, count: number): string => (count > 0 ? `(${unreadLabel(count)}) ` : "") + title.replace(/^\(\d+\+?\) /, "");

export const unreadLabel = (count: number): string => (count > 99 ? "99+" : String(count));

/** Rooms worth a live subscription: the player's own, except the open one (it already has its own). */
export function watchedRoomIds(rooms: ChatRoomInfo[] | null, openRoom: string | null): string[] {
	// the server's filter takes at most 100 values
	return (rooms ?? []).filter((room) => room.kind !== "global" && room.id !== openRoom).map((room) => room.id).sort().slice(0, 100);
}

export type SeenRooms = Record<string, { unread: number; lastAt: string }>;
export interface Arrival { room: ChatRoomInfo; count: number }

/**
 * What is new since the last look. The first look (`seen` null) only remembers: opening the app is not an arrival.
 * The server already leaves out blocked players and the player's own messages from `unread`.
 */
export function newArrivals(seen: SeenRooms | null, rooms: ChatRoomInfo[], openRoom: string | null): { seen: SeenRooms; arrivals: Arrival[] } {
	const next: SeenRooms = {};
	const arrivals: Arrival[] = [];
	for (const room of rooms) {
		if (room.kind === "global") continue;
		const lastAt = room.lastAt ?? "";
		const before = seen?.[room.id];
		// an older answer that arrives late must not make the same message new again
		next[room.id] = { unread: room.unread, lastAt: before && before.lastAt > lastAt ? before.lastAt : lastAt };
		if (!seen || room.id === openRoom || room.unread <= 0 || lastAt <= (before?.lastAt ?? "")) continue;
		const grown = room.unread - (before?.unread ?? 0);
		arrivals.push({ room, count: grown > 0 ? grown : 1 });
	}
	return { seen: next, arrivals };
}

/** The notice on screen: how many messages wait in which rooms, the newest room last. */
export interface PendingNotice { rooms: Arrival[] }

export function addArrivals(current: PendingNotice | null, arrivals: Arrival[]): PendingNotice | null {
	if (arrivals.length === 0) return current;
	const rooms = [...(current?.rooms ?? [])];
	for (const arrival of [...arrivals].sort((a, b) => (a.room.lastAt ?? "").localeCompare(b.room.lastAt ?? ""))) {
		const at = rooms.findIndex((entry) => entry.room.id === arrival.room.id);
		const count = arrival.count + (at >= 0 ? rooms[at].count : 0);
		if (at >= 0) rooms.splice(at, 1);
		rooms.push({ room: arrival.room, count });
	}
	return { rooms };
}

export function dropRoom(current: PendingNotice | null, room: string | null): PendingNotice | null {
	if (!current || !room || !current.rooms.some((entry) => entry.room.id === room)) return current;
	const rooms = current.rooms.filter((entry) => entry.room.id !== room);
	return rooms.length > 0 ? { rooms } : null;
}

/** Where a tap on the notice leads. */
export function noticeTarget(notice: PendingNotice): { room?: string; tab?: "guild" | "chats" } {
	const guildOnly = notice.rooms.every((entry) => entry.room.kind === "guild");
	if (guildOnly) return { tab: "guild" };
	if (notice.rooms.length === 1) return { room: notice.rooms[0].room.id };
	return { tab: "chats" };
}

/** Which of the three Russian (and two English) forms fits the number. */
export function newMessagesKey(count: number): "chat.newOne" | "chat.newFew" | "chat.newMany" {
	const last = count % 10;
	const two = count % 100;
	if (last === 1 && two !== 11) return "chat.newOne";
	if (last >= 2 && last <= 4 && (two < 12 || two > 14)) return "chat.newFew";
	return "chat.newMany";
}
