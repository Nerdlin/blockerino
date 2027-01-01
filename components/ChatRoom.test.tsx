import React from "react";
import { Platform, TextInput } from "react-native";
import TestRenderer, { act } from "react-test-renderer";
import ChatRoom from "./ChatRoom";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/Sound", () => ({ useSoundSettings: () => ({ playSfx: jest.fn() }) }));
jest.mock("@/constants/Haptic", () => ({ buzz: jest.fn() }));
jest.mock("expo-image-manipulator", () => ({ manipulateAsync: jest.fn(), SaveFormat: { JPEG: "jpeg" } }));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock("@/constants/Supabase", () => ({ supabase: {} }));
jest.mock("@/constants/AccountSession", () => ({ getAccountSession: jest.fn(async () => ({ data: { session: null } })) }));
const mockAdmin = { yes: false };
jest.mock("@/constants/Admin", () => ({ useIsAdmin: () => mockAdmin.yes }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/constants/Chat", () => ({
	...jest.requireActual("@/constants/Chat"),
	fetchChatHistory: jest.fn(async () => []),
	markChatRead: jest.fn(async () => null),
	watchRoom: jest.fn(() => () => {}),
	sendChatMessage: jest.fn(async () => "ok"),
	deleteChatMessage: jest.fn(async () => true),
}));

const chat = jest.requireMock("@/constants/Chat");

describe("the message box", () => {
	const os = Platform.OS;
	let mounted: TestRenderer.ReactTestRenderer | undefined;
	afterEach(async () => { await act(async () => { mounted?.unmount(); }); Platform.OS = os; chat.sendChatMessage.mockClear(); });

	it.each([["web", 1], ["android", 0]] as const)("on %s the button sends the message and the keyboard stays", async (platform, focused) => {
		Platform.OS = platform;
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<ChatRoom roomId="dm-1" />); });
		mounted = tree;
		const focus = jest.fn();
		tree.root.findByType(TextInput).instance.focus = focus;
		const input = () => tree.root.findAll((node) => typeof node.props?.onChangeText === "function")[0];
		await act(async () => { input().props.onChangeText("Let us play"); });
		const button = tree.root.findAll((node) => typeof node.props?.onPress === "function" && node.findAll((inner) => (inner.type as unknown) === "Text" && inner.children.join("") === "Send").length > 0).pop();
		await act(async () => { button?.props.onPress(); });
		expect(chat.sendChatMessage).toHaveBeenCalledWith("dm-1", "Let us play", null);
		expect(input().props.value).toBe("");
		expect(focus).toHaveBeenCalledTimes(focused);
	});
});

describe("taking a message down", () => {
	const said = (id: number, mine: boolean) => ({ id, sender: mine ? "me" : "other", name: mine ? "Me" : "Other", avatar: null, body: `said ${id}`, image: null, at: "2027-01-01T10:00:00Z", mine });
	const texts = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAll((node) => (node.type as unknown) === "Text").map((node) => node.children.join(""));
	const press = async (tree: TestRenderer.ReactTestRenderer, label: string) => { const node = tree.root.findAll((it) => typeof it.props?.onPress === "function" && it.findAll((inner) => (inner.type as unknown) === "Text" && inner.children.join("") === label).length > 0).pop(); await act(async () => { node?.props.onPress(); }); };
	let tree: TestRenderer.ReactTestRenderer;
	const open = async () => { chat.fetchChatHistory.mockResolvedValue([said(1, false), said(2, true)]); await act(async () => { tree = TestRenderer.create(<ChatRoom roomId="global" />); }); };
	afterEach(async () => { await act(async () => { tree.unmount(); }); mockAdmin.yes = false; chat.fetchChatHistory.mockResolvedValue([]); chat.deleteChatMessage.mockClear(); jest.useRealTimers(); });

	it("is offered to an administrator for what others said, and to nobody else", async () => {
		await open();
		await press(tree, "said 1");
		expect(texts(tree)).toContain("Report");
		expect(texts(tree)).not.toContain("Delete");
		await act(async () => { tree.unmount(); });
		mockAdmin.yes = true;
		await open();
		await press(tree, "said 1");
		expect(texts(tree)).toContain("Delete");
		await press(tree, "Delete");
		expect(chat.deleteChatMessage).toHaveBeenCalledWith(1);
		expect(texts(tree)).not.toContain("said 1");
		expect(texts(tree)).toContain("said 2");
	});
	it("is seen by those who have the chat open", async () => {
		jest.useFakeTimers();
		await open();
		expect(texts(tree)).toContain("said 1");
		chat.fetchChatHistory.mockImplementation(async (_room: string, ask: { after?: number }) => (ask.after ? [] : [said(2, true)]));
		await act(async () => { await jest.advanceTimersByTimeAsync(31000); });
		expect(texts(tree)).not.toContain("said 1");
		expect(texts(tree)).toContain("said 2");
	});
});
