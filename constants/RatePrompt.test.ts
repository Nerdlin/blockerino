import AsyncStorage from "@react-native-async-storage/async-storage";
import { canAskPlayReview, preparePlayReview, showPlayReview } from "@/modules/install-source";
import { gameAlert } from "./GameDialog";
import { noteFinishedGame, shouldAskForRating, shouldShowCard } from "./RatePrompt";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/hooks/useDiscordSDK", () => ({ openExternalLink: jest.fn() }));
jest.mock("./Analytics", () => ({ track: jest.fn() }));
jest.mock("./GameDialog", () => ({ gameAlert: jest.fn() }));
jest.mock("@/modules/install-source", () => ({ canAskPlayReview: jest.fn(), preparePlayReview: jest.fn(), showPlayReview: jest.fn() }));

const DAY = 24 * 60 * 60 * 1000;
const finish = (record: boolean, here = true) => noteFinishedGame((key) => key, record, () => here);

describe("shouldAskForRating", () => {
	it("asks at the 6th and the 30th game only", () => {
		expect([1, 5, 6, 7, 29, 30, 31].map((n) => shouldAskForRating(n, false))).toEqual([false, false, true, false, false, true, false]);
	});
	it("never asks after the player went to Google Play", () => {
		expect(shouldAskForRating(6, true)).toBe(false);
	});
});

describe("shouldShowCard", () => {
	it("needs a record, and not one of the first games", () => {
		expect(shouldShowCard(6, true, 0, DAY)).toBe(true);
		expect(shouldShowCard(5, true, 0, DAY)).toBe(false);
		expect(shouldShowCard(50, false, 0, DAY)).toBe(false);
	});
	it("rests for 60 days", () => {
		expect(shouldShowCard(50, true, DAY, 60 * DAY)).toBe(false);
		expect(shouldShowCard(50, true, DAY, 61 * DAY)).toBe(true);
	});
});

describe("the end of a game", () => {
	beforeEach(async () => {
		jest.clearAllMocks();
		await AsyncStorage.clear();
		await AsyncStorage.setItem("RATE_PROMPT_GAMES", "5");
		(preparePlayReview as jest.Mock).mockResolvedValue(true);
	});

	it("from Google Play: the card of Play, and no question of our own before it", async () => {
		(canAskPlayReview as jest.Mock).mockReturnValue(true);
		await finish(false);
		expect(showPlayReview).not.toHaveBeenCalled();
		await finish(true);
		await finish(true);
		expect(showPlayReview).toHaveBeenCalledTimes(1);
		expect(gameAlert).not.toHaveBeenCalled();
	});

	it("no card once the player has gone on, and the next record may still bring it", async () => {
		(canAskPlayReview as jest.Mock).mockReturnValue(true);
		await finish(true, false);
		expect(showPlayReview).not.toHaveBeenCalled();
		await finish(true);
		expect(showPlayReview).toHaveBeenCalledTimes(1);
	});

	it("elsewhere: the old request with a link", async () => {
		(canAskPlayReview as jest.Mock).mockReturnValue(false);
		await finish(false);
		expect(gameAlert).toHaveBeenCalledTimes(1);
		expect(showPlayReview).not.toHaveBeenCalled();
	});
});
