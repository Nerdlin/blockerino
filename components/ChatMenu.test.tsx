import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { createStore, getDefaultStore, Provider } from "jotai";
import ChatMenu from "./ChatMenu";
import { chatRoomsAtom } from "@/constants/ChatInbox";

jest.mock("@/constants/Admin", () => ({ useIsAdmin: () => false }));
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/Sound", () => ({ useSoundSettings: () => ({ playSfx: jest.fn() }) }));
jest.mock("@/constants/Haptic", () => ({ buzz: jest.fn() }));
jest.mock("expo-image-manipulator", () => ({ manipulateAsync: jest.fn(), SaveFormat: { JPEG: "jpeg" } }));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock("@/constants/Supabase", () => ({ supabase: {} }));
jest.mock("@/constants/AccountSession", () => ({ getAccountSession: jest.fn(async () => ({ data: { session: { user: { id: "me" } } } })) }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
const mockIdentity = { checked: true, signedIn: true, name: "Me" };
jest.mock("@/hooks/useAccountIdentity", () => ({ useAccountIdentity: () => mockIdentity }));

const mockRooms = [
	{ id: "g-en", kind: "global", key: "global:en", name: "en", other: null, avatar: null, members: null, last_body: null, last_at: null, unread: 0 },
	{ id: "dm-1", kind: "dm", key: "dm:a:b", name: "Bob", other: "u2", avatar: null, members: null, last_body: "see you in Versus", last_at: "2026-12-19T10:00:00Z", unread: 3 },
	{ id: "grp-1", kind: "group", key: null, name: "Squad", other: null, avatar: null, members: 4, last_body: null, last_at: null, unread: 0 },
];
jest.mock("@/constants/Chat", () => {
	const actual = jest.requireActual("@/constants/Chat");
	return {
		...actual,
		fetchChatTerms: jest.fn(async () => true),
		acceptChatTerms: jest.fn(async () => true),
		fetchBlockedPlayers: jest.fn(async () => [{ user: "u9", name: "Rude", avatar: null }]),
		unblockPlayer: jest.fn(async () => true),
		fetchChatRooms: jest.fn(async () => actual.parseRooms(mockRooms)),
		fetchChatHistory: jest.fn(async (room: string) =>
			room === "g-en" ? actual.parseMessages([{ id: 1, sender: "u3", name: "Cara", body: "hello everyone", at: "2026-12-19T09:00:00Z", mine: false }]) : []),
		markChatRead: jest.fn(async () => null),
		watchRoom: jest.fn(() => () => {}),
		searchGuilds: jest.fn(async () => actual.parseGuildList([{ id: "gd", name: "Wolves", tag: "WLF", emblem: "wolf", description: "We win", join_mode: "open", members: 3, max: 30 }])),
		fetchGuild: jest.fn(async () => null),
		fetchChatFriends: jest.fn(async () => []),
	};
});

const flush = async () => {
	for (let i = 0; i < 8; i++) await act(async () => { await Promise.resolve(); });
};
const textsOf = (tree: TestRenderer.ReactTestRenderer) =>
	tree.root.findAll((node) => (node.type as unknown) === "Text").map((node) => node.children.join(""));
const tabNamed = (tree: TestRenderer.ReactTestRenderer, label: string) =>
	tree.root.findAll((node) => node.props?.accessibilityRole === "tab" && node.findAll((inner) => (inner.type as unknown) === "Text" && inner.children.join("") === label).length > 0)[0];

async function mount() {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(<ChatMenu />); });
	await flush();
	return tree;
}

const chat = jest.requireMock("@/constants/Chat");
const press = async (tree: TestRenderer.ReactTestRenderer, label: string) => {
	const target = tree.root.findAll((node) => typeof node.props?.onPress === "function" && node.findAll((inner) => (inner.type as unknown) === "Text" && inner.children.join("") === label).length > 0).pop();
	await act(async () => { target?.props.onPress(); });
	await flush();
};

describe("messenger", () => {
	// what one test has read is news again for the next
	beforeEach(() => getDefaultStore().set(chatRoomsAtom, null));

	it("asks to accept the rules before anything else, once", async () => {
		chat.fetchChatTerms.mockResolvedValueOnce(false);
		chat.fetchChatRooms.mockClear();
		const tree = await mount();
		expect(textsOf(tree)).toContain("Chat rules");
		expect(textsOf(tree)).not.toContain("Global");
		expect(chat.fetchChatRooms).not.toHaveBeenCalled();
		await press(tree, "Accept and open chat");
		expect(chat.acceptChatTerms).toHaveBeenCalledTimes(1);
		expect(textsOf(tree)).toContain("hello everyone");
		await act(async () => tree.unmount());
	});

	it("shows who is blocked and lifts a block", async () => {
		const tree = await mount();
		await act(async () => { tabNamed(tree, "Chats").props.onPress(); });
		await flush();
		await press(tree, "Blocked players");
		expect(textsOf(tree)).toContain("Rude");
		await press(tree, "Unblock");
		expect(chat.unblockPlayer).toHaveBeenCalledWith("u9");
		await act(async () => tree.unmount());
	});

	it("opens on the global chat and shows its messages", async () => {
		const tree = await mount();
		const texts = textsOf(tree);
		expect(texts).toEqual(expect.arrayContaining(["Global", "Guild", "Chats"]));
		expect(texts).toContain("hello everyone");
		await act(async () => tree.unmount());
	});

	it("puts a plate with the date over the first message of every day, also in a private chat", async () => {
		const ago = (days: number, hour: number) => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, hour).toISOString(); };
		const rows = [[1, 400, 9], [2, 1, 10], [3, 1, 11], [4, 0, 0]].map(([id, days, hour]) => ({ id, sender: "u2", name: "Bob", body: "line " + id, at: ago(days, hour), mine: id === 3 }));
		chat.fetchChatHistory.mockImplementation(async (room: string) => (room === "dm-1" ? chat.parseMessages(rows) : []));
		const tree = await mount();
		await act(async () => { tabNamed(tree, "Chats").props.onPress(); });
		await flush();
		const row = tree.root.findAll((node) => typeof node.props?.onPress === "function" && node.findAll((inner) => (inner.type as unknown) === "Text" && inner.children.join("") === "see you in Versus").length > 0).pop();
		await act(async () => { row?.props.onPress(); });
		await flush();
		const plates = tree.root.findAll((node) => (node.type as unknown) === "Text" && node.props.testID === "chat-day").map((node) => node.children.join(""));
		// the list is drawn upside down: the newest first
		expect(plates).toHaveLength(3);
		expect(plates.slice(0, 2)).toEqual(["Today", "Yesterday"]);
		expect(plates[2]).toMatch(/^\d+ [A-Z][a-z]+ \d{4}$/);
		await act(async () => tree.unmount());
	});

	it("lists private and group chats with their unread count", async () => {
		const tree = await mount();
		await act(async () => { tabNamed(tree, "Chats").props.onPress(); });
		await flush();
		const texts = textsOf(tree);
		expect(texts.some((line) => line.startsWith("Bob"))).toBe(true);
		expect(texts.some((line) => line.startsWith("Squad"))).toBe(true);
		expect(texts).toContain("3");
		expect(texts).toContain("see you in Versus");
		await act(async () => tree.unmount());
	});

	it("counts a new message on its tab at once, and no longer once it was read", async () => {
		const store = createStore();
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<Provider store={store}><ChatMenu /></Provider>); });
		await flush();
		const count = () => tree.root.findAll((node) => (node.type as unknown) === "Text" && node.props.testID === "chat-count-chats").map((node) => node.children.join("")).join();
		expect(count()).toBe("3");
		// the watcher of the whole app heard of one more
		await act(async () => { store.set(chatRoomsAtom, chat.parseRooms(mockRooms.map((room) => (room.id === "dm-1" ? { ...room, unread: 4, last_at: "2026-12-19T10:01:00Z" } : room)))); });
		expect(count()).toBe("4");
		await act(async () => { tabNamed(tree, "Chats").props.onPress(); });
		const bob = tree.root.findAll((node) => typeof node.props?.onPress === "function" && node.findAll((inner) => (inner.type as unknown) === "Text" && inner.children.join("") === "Bob").length > 0).pop()!;
		await act(async () => { bob.props.onPress(); });
		await flush();
		// back: the list is loaded again, and the server still says 3
		await press(tree, "Back");
		expect(count()).toBe("");
		await act(async () => tree.unmount());
	});

	it("offers to found a guild or join one when the player has none", async () => {
		const tree = await mount();
		await act(async () => { tabNamed(tree, "Guild").props.onPress(); });
		await flush();
		// GuildPanel schedules the initial empty search on a zero-delay timer.
		await act(async () => { await new Promise<void>((resolve) => setTimeout(resolve, 0)); });
		const texts = textsOf(tree);
		expect(texts.some((line) => line.includes("Found a guild"))).toBe(true);
		expect(texts.some((line) => line.startsWith("Wolves"))).toBe(true);
		await act(async () => tree.unmount());
	});
});
