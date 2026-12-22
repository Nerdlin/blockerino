jest.mock("@/constants/Supabase", () => ({ supabase: {} }));
jest.mock("@react-native-async-storage/async-storage", () => ({ __esModule: true, default: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() } }));

import { Linking } from "react-native";
import { openExternalLink } from "./useDiscordSDK";

describe("openExternalLink in the installed app", () => {
	it("hands the link to the phone", async () => {
		const spy = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
		await openExternalLink("https://t.me/Blockerino");
		expect(spy).toHaveBeenCalledWith("https://t.me/Blockerino");
		spy.mockRestore();
	});

	it("does not throw when no app can open it", async () => {
		const spy = jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no handler"));
		const err = jest.spyOn(console, "error").mockImplementation(() => {});
		await expect(openExternalLink("mailto:a@b.c")).resolves.toBeUndefined();
		spy.mockRestore();
		err.mockRestore();
	});
});
