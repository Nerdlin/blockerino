const mockStore = new Map<string, string>();

jest.mock("@react-native-async-storage/async-storage", () => ({
	__esModule: true,
	default: {
		getItem: jest.fn((key: string) => Promise.resolve(mockStore.get(key) ?? null)),
		setItem: jest.fn((key: string, value: string) => {
			mockStore.set(key, value);
			return Promise.resolve();
		}),
	},
}));

import AsyncStorage from "@react-native-async-storage/async-storage";
import { isNewcomer, lessonWaits, markFirstRunDone, markGameFinished, shouldRunFirstRun } from "./FirstRun";

beforeEach(() => {
	mockStore.clear();
	jest.clearAllMocks();
});

describe("first run", () => {
	it("is a first run on a clean install", async () => {
		expect(await shouldRunFirstRun()).toBe(true);
	});

	it("is not a first run once it was marked done", async () => {
		await markFirstRunDone();
		expect(await shouldRunFirstRun()).toBe(false);
	});

	it("treats an existing player (saved scores or nickname) as not new and remembers it", async () => {
		mockStore.set("HIGH_SCORES", "[]");
		expect(await shouldRunFirstRun()).toBe(false);
		expect(mockStore.get("FIRST_RUN_DONE")).toBe("true");

		mockStore.clear();
		mockStore.set("PLAYER_NAME", "Nerdlin");
		expect(await shouldRunFirstRun()).toBe(false);
	});

	it("keeps the lesson for a player who got a nickname from the sign-in before the first game", async () => {
		mockStore.set("PLAYER_NAME", "Nerdlin");
		expect(await shouldRunFirstRun()).toBe(false);
		expect(await lessonWaits()).toBe(true);
		mockStore.set("HIGH_SCORES", "[]");
		expect(await lessonWaits()).toBe(false);
	});

	it("does not trap the player when storage fails", async () => {
		(AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error("storage"));
		expect(await shouldRunFirstRun()).toBe(false);
	});
});

describe("the mark for a newcomer", () => {
	it("stays until a game was finished", async () => {
		expect(await isNewcomer()).toBe(true);
		// the first try was started and left
		await markFirstRunDone();
		mockStore.set("HIGH_SCORES", '["a"]');
		expect(await isNewcomer()).toBe(true);
		await markGameFinished();
		expect(await isNewcomer()).toBe(false);
	});

	it("never shows to someone who played before the mark existed", async () => {
		mockStore.set("HIGH_SCORES", '["a","b"]');
		expect(await isNewcomer()).toBe(false);
		mockStore.clear();
		mockStore.set("GAME_RECORDS_V1", '{"chess":{"wins":1}}');
		expect(await isNewcomer()).toBe(false);
	});
});
