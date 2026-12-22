import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import AdminReportsTab, { muteEnd } from "./AdminReportsTab";
import { closeGameDialog, useGameDialog, type GameDialogRequest } from "@/constants/GameDialog";
import { adminApi } from "@/constants/Admin";
import { removeChatPicture } from "@/constants/ChatImage";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/Supabase", () => ({ supabase: {} }));
jest.mock("@/constants/Sound", () => ({ useSoundSettings: () => ({ playSfx: jest.fn() }) }));
jest.mock("@/constants/Haptic", () => ({ buzz: jest.fn() }));
jest.mock("@/constants/ChatImage", () => ({ removeChatPicture: jest.fn(async () => undefined), chatPictureUrl: jest.fn(async () => null) }));
jest.mock("@/constants/PlayerProfile", () => ({ useOpenPlayerProfile: () => jest.fn() }));
jest.mock("@/constants/Admin", () => ({ adminApi: { chatReports: jest.fn(), resolveChatReport: jest.fn(async () => ({ status: "ok", image: "u/r/pic.jpg" })), unmuteChat: jest.fn(async () => true) } }));

const report = { id: 7, kind: "message", reasons: ["abuse"], reporters: 2, first_at: "2026-12-22T10:00:00Z", user: "u1", name: "Rude", body: "bad words", image: null, room: "global", gone: false, muted_until: null, past: 1, recent: null };
const api = adminApi as unknown as Record<"chatReports" | "resolveChatReport" | "unmuteChat", jest.Mock>;
let dialog: GameDialogRequest | null = null;
const Spy = () => { dialog = useGameDialog(); return null; };
const flush = async () => { for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve(); }); };
const texts = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAll((node) => (node.type as unknown) === "Text").map((node) => node.children.join(""));
const click = async (tree: TestRenderer.ReactTestRenderer, text: string) => {
	await act(async () => { tree.root.findAll((node) => node.props?.text === text && typeof node.props?.onClick === "function")[0].props.onClick(); });
	await flush();
};

describe("complaints in the admin panel", () => {
	it("shows the message and deletes it together with the picture and a mute", async () => {
		api.chatReports.mockResolvedValue({ open: 1, reports: [report], muted: [{ user: "u2", name: "Loud", until: "2026-12-30T10:00:00Z" }] });
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<><AdminReportsTab /><Spy /></>); });
		await flush();
		expect(texts(tree)).toContain("bad words");
		expect(texts(tree).some((line) => line.includes("оскорбления"))).toBe(true);
		await click(tree, "Удалить + запрет");
		expect(dialog?.message).toContain("Rude");
		const week = dialog!.buttons.find((button) => button.text === "На неделю")!;
		await act(async () => closeGameDialog(dialog!.id, week));
		await flush();
		expect(api.resolveChatReport).toHaveBeenCalledWith(7, true, 168);
		expect(removeChatPicture).toHaveBeenCalledWith("u/r/pic.jpg");
		await click(tree, "Отклонить");
		expect(api.resolveChatReport).toHaveBeenLastCalledWith(7, false, 0);
		await click(tree, "Снять");
		expect(api.unmuteChat).toHaveBeenCalledWith("u2");
		await act(async () => tree.unmount());
	});

	it("names an endless mute", () => {
		const now = Date.parse("2026-12-22T00:00:00Z");
		expect(muteEnd("2036-12-20T00:00:00Z", now)).toBe("навсегда");
		expect(muteEnd("2026-12-23T00:00:00Z", now)).toMatch(/^до /);
	});
});
