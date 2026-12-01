jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("./Supabase", () => ({ submitSiegeNights: jest.fn(), getSiegeLeaderboard: jest.fn() }));

import AsyncStorage from "@react-native-async-storage/async-storage";
import { recordNights } from "./SiegeRecord";
import { loadSiegeBoard, syncSiegeNights } from "./SiegeSync";

beforeEach(async () => {
	await AsyncStorage.clear();
});

describe("sending the best run to the nights board", () => {
	it("has nothing to send before a night was survived", async () => {
		const submit = jest.fn();
		expect(await syncSiegeNights(submit)).toBe("skipped");
		expect(submit).not.toHaveBeenCalled();
	});

	it("sends the best run once, and again only when it grows", async () => {
		const submit = jest.fn(async () => true);
		await recordNights(5);
		expect(await syncSiegeNights(submit)).toBe("synced");
		expect(submit).toHaveBeenCalledWith(5);
		expect(await syncSiegeNights(submit)).toBe("skipped");
		expect(submit).toHaveBeenCalledTimes(1);
		await recordNights(8);
		expect(await syncSiegeNights(submit)).toBe("synced");
		expect(submit).toHaveBeenLastCalledWith(8);
	});

	it("tries again later when the server could not be reached or the player is signed out", async () => {
		await recordNights(3);
		const failing = jest.fn(async () => false);
		expect(await syncSiegeNights(failing)).toBe("failed");
		const working = jest.fn(async () => true);
		expect(await syncSiegeNights(working)).toBe("synced");
		expect(working).toHaveBeenCalledWith(3);
	});

	it("does not throw when sending breaks", async () => {
		await recordNights(2);
		expect(await syncSiegeNights(async () => { throw new Error("offline"); })).toBe("failed");
	});
});

describe("reading the board", () => {
	it("gives the rows the loader returns, and an empty board when it breaks", async () => {
		const rows = [{ player_name: "A", nights: 9, is_me: true }];
		expect(await loadSiegeBoard(5, async () => rows)).toEqual(rows);
		expect(await loadSiegeBoard(5, async () => { throw new Error("down"); })).toEqual([]);
	});
});
