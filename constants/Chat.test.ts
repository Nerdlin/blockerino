jest.mock("./Supabase", () => ({ supabase: {} }));
jest.mock("./AccountSession", () => ({ getAccountSession: jest.fn() }));
import { isBigEmoji } from "./PixelEmoji";
import fs from "fs";
import path from "path";
import { CHAT_EMOJI, CHAT_TERMS_VERSION, canModerate, emblemEmoji, globalRoomFor, caretAfterEdit, insertAt, mergeMessages, refreshMessages, parseGuildDetails, parseMessages, parseRooms, previewText, type ChatMessage } from "./Chat";

const msg = (id: number): ChatMessage => ({ id, sender: "u", name: "A", avatar: null, body: `m${id}`, image: null, at: "", mine: false });

describe("chat rules", () => {
	it("asks for the version the server knows", () => {
		const sql = fs.readFileSync(path.join(__dirname, "../supabase/migrations/20261219100000_chat_guilds.sql"), "utf8");
		expect(Number(/chat_terms_version\(\) RETURNS integer[^$]*\$\$ SELECT (\d+) \$\$/.exec(sql)?.[1])).toBe(CHAT_TERMS_VERSION);
	});
});

describe("chat parsing", () => {
	it("drops rows that are not messages", () => {
		expect(parseMessages([{ id: 1, body: "hi", name: "A", mine: true }, { id: "x" }, null])).toHaveLength(1);
		expect(parseMessages("nope")).toEqual([]);
	});
	it("reads rooms and ignores unknown kinds", () => {
		const rooms = parseRooms([{ id: "r1", kind: "dm", name: "Bob", unread: 2, other: "u2" }, { id: "r2", kind: "weird" }]);
		expect(rooms).toHaveLength(1);
		expect(rooms[0]).toMatchObject({ id: "r1", kind: "dm", unread: 2, other: "u2" });
	});
	it("reads guild details with a safe default for the join mode", () => {
		const details = parseGuildDetails({ guild: { id: "g", name: "Wolves", tag: "WLF", join_mode: "weird", members: 2 }, my_role: "elder", members: [{ user: "u", name: "A", role: "leader" }], requests: [] });
		expect(details?.guild.joinMode).toBe("open");
		expect(details?.myRole).toBe("elder");
		expect(parseGuildDetails(null)).toBeNull();
	});
});

describe("chat helpers", () => {
	it("merges without repeats and keeps order", () => {
		expect(mergeMessages([msg(1), msg(3)], [msg(2), msg(3)]).map((m) => m.id)).toEqual([1, 2, 3]);
		const same = [msg(1)];
		expect(mergeMessages(same, [msg(1)])).toBe(same);
	});
	it("takes off the screen what has been taken down, and nothing else", () => {
		const ids = (list: ChatMessage[]) => list.map((m) => m.id), all = [1, 2, 3, 4, 5].map(msg);
		// two were asked for, so nothing is known of those before the fourth
		expect(ids(refreshMessages(all, [msg(3), msg(5)], 2, 5))).toEqual([1, 2, 3, 5]);
		// fewer came than were asked for: that is the whole conversation
		expect(ids(refreshMessages(all, [msg(2), msg(5)], 40, 5))).toEqual([2, 5]);
		expect(ids(refreshMessages(all, [], 40, 5))).toEqual([]);
		// one that came while the answer was on its way stays
		expect(ids(refreshMessages([...all, msg(6)], [1, 2, 3, 4].map(msg), 40, 5))).toEqual([1, 2, 3, 4, 6]);
		expect(ids(refreshMessages(all, [...all, msg(7)], 40, 5))).toEqual([1, 2, 3, 4, 5, 7]);
		expect(refreshMessages(all, all, 40, 5)).toBe(all);
	});
	it("cuts long previews", () => {
		expect(previewText("a".repeat(60), 10)).toHaveLength(10);
		expect(previewText(null)).toBe("");
	});
	it("knows who moderates and falls back to the shield", () => {
		expect(canModerate("leader") && canModerate("elder")).toBe(true);
		expect(canModerate("member") || canModerate(null)).toBe(false);
		expect(emblemEmoji("nope")).toBe("🛡️");
	});
	it("picks the global room of the language", () => {
		const rooms = parseRooms([{ id: "a", kind: "global", key: "global:en" }, { id: "b", kind: "global", key: "global:ru" }]);
		expect(globalRoomFor(rooms, "ru")?.id).toBe("b");
	});
});

describe("emoji", () => {
	it("offers only single emoji, without repeats", () => {
		expect(new Set(CHAT_EMOJI).size).toBe(CHAT_EMOJI.length);
		for (const emoji of CHAT_EMOJI) expect(isBigEmoji(emoji)).toBe(true);
	});
	it("inserts at the cursor and never over the limit", () => {
		expect(insertAt("ab", "🔥", 1)).toBe("a🔥b");
		expect(insertAt("ab", "🔥", 99)).toBe("ab🔥");
		expect(insertAt("abc", "🔥", 3, 4)).toBe("abc");
	});
	it("follows the cursor through an edit without key presses", () => {
		expect(caretAfterEdit("", "hello")).toBe(5);
		expect(caretAfterEdit("ab", "aXYb")).toBe(3);
		expect(caretAfterEdit("aXYb", "ab")).toBe(1);
		expect(caretAfterEdit("aa", "aaa")).toBe(3);
		expect(caretAfterEdit("one two", "one three")).toBe(9);
		expect(caretAfterEdit("abc", "")).toBe(0);
	});
});
