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
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/constants/Chat", () => ({
	...jest.requireActual("@/constants/Chat"),
	fetchChatHistory: jest.fn(async () => []),
	markChatRead: jest.fn(async () => null),
	watchRoom: jest.fn(() => () => {}),
	sendChatMessage: jest.fn(async () => "ok"),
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
