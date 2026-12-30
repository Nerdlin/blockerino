import { CoinRelay } from "./drops";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

it("lets a Greed who comes by snatch a tool off the ground, and hires nobody with it", () => {
	const relay = new CoinRelay(), take = jest.fn(() => true), flee = jest.fn(), hired = jest.fn(), aim = jest.fn();
	relay.coins.add({ x: 100, tool: true, publicOnly: true, take });
	relay.seekers.add({ position: () => 100, aim, hired });
	relay.step(undefined, () => false, () => {});
	expect([take.mock.calls.length, hired.mock.calls.length, aim.mock.calls.length]).toEqual([0, 0, 0]);
	relay.thieves.add({ by: "east0", position: () => 102, flee });
	relay.step(undefined, () => false, () => {});
	expect(take).toHaveBeenCalledWith("east0");
	expect([flee.mock.calls.length, relay.coins.size]).toEqual([1, 0]);
});
