import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { AppState } from "react-native";
import { createStore, Provider } from "jotai";
import ChatToastHost from "./ChatToastHost";
import { boardDraggingAtom, chatRoomsAtom, openChatRoomAtom } from "@/constants/ChatInbox";
import { parseRooms } from "@/constants/Chat";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
const mockPlay = jest.fn();
jest.mock("@/constants/Sound", () => ({ useSoundSettings: () => ({ playSfx: mockPlay }) }));
jest.mock("@/constants/Supabase", () => ({ supabase: {} }));
jest.mock("@/constants/Notifications", () => ({ subscribeToChatPushTaps: () => () => {} }));
jest.mock("@/components/LeaderboardPodium", () => ({ LeaderboardAvatar: () => null }));
jest.mock("@/components/PixelLoop", () => ({ useStillMotion: () => true }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0 }) }));
const mockIdentity = { checked: true, signedIn: true, name: "Me" };
jest.mock("@/hooks/useAccountIdentity", () => ({ useAccountIdentity: () => mockIdentity }));
let mockList: unknown[] = [];
jest.mock("@/constants/Chat", () => {
	const actual = jest.requireActual("@/constants/Chat");
	return {
		...actual,
		fetchChatRooms: jest.fn(async () => actual.parseRooms(mockList)),
		fetchChatHistory: jest.fn(async () => actual.parseMessages([{ id: 1, sender: "u2", name: "Bob", body: "hi there", at: "", mine: false }])),
		watchRooms: jest.fn(() => () => {}),
	};
});

const room = (unread: number, at: string) => ({ id: "dm-1", kind: "dm", name: "Bob", unread, last_at: at, last_body: "hi there" });
const flush = async () => { for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve(); }); };
const shown = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAll((node) => node.props?.testID === "chat-toast").length > 0;

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it("says nothing at launch, then announces a new message once, waits out a drag and goes away", async () => {
	const store = createStore();
	mockList = [room(2, "2026-12-24T10:00:00Z")];
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(<Provider store={store}><ChatToastHost /></Provider>); });
	await flush();
	expect(shown(tree)).toBe(false);
	expect(mockPlay).not.toHaveBeenCalled();

	act(() => { store.set(boardDraggingAtom, true); });
	await act(async () => { store.set(chatRoomsAtom, parseRooms([room(3, "2026-12-24T10:01:00Z")])); });
	await flush();
	expect(shown(tree)).toBe(false);
	act(() => { jest.advanceTimersByTime(20000); });
	act(() => { store.set(boardDraggingAtom, false); });
	expect(shown(tree)).toBe(true);
	expect(mockPlay).toHaveBeenCalledWith("chatPing");
	act(() => { jest.advanceTimersByTime(5000); });
	expect(shown(tree)).toBe(false);

	// the open conversation is never announced
	act(() => { store.set(openChatRoomAtom, "dm-1"); });
	await act(async () => { store.set(chatRoomsAtom, parseRooms([room(4, "2026-12-24T10:02:00Z")])); });
	await flush();
	expect(shown(tree)).toBe(false);
	act(() => { tree.unmount(); });
});

it("waits, without a sound, while nobody looks at the app", async () => {
	const states: ((state: string) => void)[] = [];
	jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, told: (state: string) => void) => { states.push(told); return { remove: () => {} }; }) as never);
	mockPlay.mockClear();
	const store = createStore();
	mockList = [room(0, "2026-12-24T10:00:00Z")];
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(<Provider store={store}><ChatToastHost /></Provider>); });
	await flush();
	act(() => states.forEach((told) => told("background")));
	mockList = [room(1, "2026-12-24T10:01:00Z")];
	await act(async () => { store.set(chatRoomsAtom, parseRooms(mockList)); });
	await flush();
	act(() => { jest.advanceTimersByTime(30000); });
	expect(shown(tree)).toBe(false);
	expect(mockPlay).not.toHaveBeenCalled();
	await act(async () => states.forEach((told) => told("active")));
	await flush();
	expect(shown(tree)).toBe(true);
	act(() => { tree.unmount(); });
});
