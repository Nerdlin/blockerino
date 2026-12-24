import { addArrivals, dropRoom, newArrivals, newMessagesKey, noticeTarget, unreadCounts, watchedRoomIds } from "./ChatInbox";
import { parseRooms } from "./Chat";

jest.mock("./Supabase", () => ({ supabase: {} }));

const rooms = (dm: number, guild: number, at = "2026-12-24T10:00:00Z") => parseRooms([
	{ id: "g", kind: "global", unread: 9, last_at: at },
	{ id: "d", kind: "dm", name: "Bob", unread: dm, last_at: at },
	{ id: "w", kind: "guild", name: "Wolves", unread: guild, last_at: at },
]);

it("counts guild and private messages, never the global chat or the open room", () => {
	expect(unreadCounts(rooms(3, 2), null)).toEqual({ total: 5, guild: 2, chats: 3 });
	expect(unreadCounts(rooms(3, 2), "d")).toEqual({ total: 2, guild: 2, chats: 0 });
	expect(watchedRoomIds(rooms(0, 0), "w")).toEqual(["d"]);
});

it("announces only what arrived after the first look", () => {
	const first = newArrivals(null, rooms(3, 0), null);
	expect(first.arrivals).toEqual([]);
	expect(newArrivals(first.seen, rooms(3, 0), null).arrivals).toEqual([]);
	const more = newArrivals(first.seen, rooms(5, 0, "2026-12-24T10:01:00Z"), null);
	expect(more.arrivals.map((a) => [a.room.id, a.count])).toEqual([["d", 2]]);
	expect(newArrivals(first.seen, rooms(5, 0, "2026-12-24T10:01:00Z"), "d").arrivals).toEqual([]);
	// read elsewhere, then one new message: fewer unread than before, still news
	expect(newArrivals(first.seen, rooms(1, 0, "2026-12-24T10:02:00Z"), null).arrivals.map((a) => a.count)).toEqual([1]);
	// a late older answer does not repeat it
	const late = newArrivals(more.seen, rooms(3, 0), null);
	expect(newArrivals(late.seen, rooms(5, 0, "2026-12-24T10:01:00Z"), null).arrivals).toEqual([]);
});

it("folds several messages into one notice and knows where a tap goes", () => {
	const [, dm, guild] = rooms(1, 1);
	let notice = addArrivals(null, [{ room: guild, count: 1 }]);
	expect(noticeTarget(notice!)).toEqual({ tab: "guild" });
	notice = addArrivals(notice, [{ room: guild, count: 2 }]);
	expect(notice!.rooms).toEqual([{ room: guild, count: 3 }]);
	notice = addArrivals(notice, [{ room: dm, count: 1 }]);
	expect(noticeTarget(notice!)).toEqual({ tab: "chats" });
	expect(noticeTarget(dropRoom(notice, "w")!)).toEqual({ room: "d" });
	expect(dropRoom(dropRoom(notice, "w"), "d")).toBeNull();
});

it("picks the plural form", () => {
	expect([1, 2, 5, 11, 12, 21, 22].map(newMessagesKey)).toEqual(["chat.newOne", "chat.newFew", "chat.newMany", "chat.newMany", "chat.newMany", "chat.newOne", "chat.newFew"]);
});
