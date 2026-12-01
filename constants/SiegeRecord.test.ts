jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

import AsyncStorage from "@react-native-async-storage/async-storage";
import { loadBestNights, recordNights } from "./SiegeRecord";

beforeEach(async () => {
	await AsyncStorage.clear();
});

describe("Siege record", () => {
	it("starts at zero", async () => {
		expect(await loadBestNights()).toBe(0);
	});

	it("keeps the best run and says when a run beats it", async () => {
		expect(await recordNights(3)).toBe(true);
		expect(await recordNights(2)).toBe(false);
		expect(await recordNights(3)).toBe(false);
		expect(await recordNights(7)).toBe(true);
		expect(await loadBestNights()).toBe(7);
	});

	it("ignores a run without a night and a damaged value", async () => {
		expect(await recordNights(0)).toBe(false);
		expect(await recordNights(NaN)).toBe(false);
		await AsyncStorage.setItem("SIEGE_BEST_NIGHTS", "many");
		expect(await loadBestNights()).toBe(0);
		expect(await recordNights(1)).toBe(true);
	});
});
