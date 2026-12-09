jest.mock("@react-native-async-storage/async-storage", () => ({ getItem: jest.fn(), setItem: jest.fn() }));
jest.mock("@/hooks/useDiscordSDK", () => ({ openExternalLink: jest.fn() }));
jest.mock("./Analytics", () => ({ track: jest.fn() }));

import { shouldAskForRating } from "./RatePrompt";

describe("shouldAskForRating", () => {
	it("asks at the 6th and the 30th game only", () => {
		expect([1, 5, 6, 7, 29, 30, 31].map((n) => shouldAskForRating(n, false))).toEqual([false, false, true, false, false, true, false]);
	});
	it("never asks after the player went to Google Play", () => {
		expect(shouldAskForRating(6, true)).toBe(false);
	});
});
