import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import CaveRewardsHost from "./CaveRewardsHost";
import { recordGameOutcome } from "@/constants/GameStats";

const mockAward = jest.fn();
const mockCamp = jest.fn();
jest.mock("@/constants/Shop", () => ({ useShopState: () => ({ awardCoins: mockAward }) }));
jest.mock("@/constants/CampStore", () => ({ loadCamp: () => mockCamp() }));
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

it("pays only wins during the victory week and unsubscribes", async () => {
	mockCamp.mockResolvedValue({ caveUntil: Date.now() + 86400000 });
	let root!: TestRenderer.ReactTestRenderer;
	await act(async () => { root = TestRenderer.create(<CaveRewardsHost />); });
	await act(async () => {
		recordGameOutcome("sudoku", "loss");
		recordGameOutcome("chess", "draw");
		recordGameOutcome("mahjong", "win");
		recordGameOutcome("versus", "win");
	});
	expect(mockAward.mock.calls).toEqual([[0, 25], [0, 25]]);
	mockCamp.mockResolvedValue({});
	await act(async () => { recordGameOutcome("chess", "win"); });
	await act(async () => { root.unmount(); });
	expect(mockCamp).toHaveBeenCalledTimes(3);
	recordGameOutcome("chess", "win");
	expect(mockAward).toHaveBeenCalledTimes(2);
});
