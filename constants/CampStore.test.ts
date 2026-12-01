jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

import AsyncStorage from "@react-native-async-storage/async-storage";
import { emptyCamp } from "./Camp";
import { earnRunStones, loadCamp, saveCamp, upgradeSavedBuilding } from "./CampStore";

beforeEach(async () => {
	await AsyncStorage.clear();
});

describe("saved camp", () => {
	it("starts empty and survives a damaged value", async () => {
		expect(await loadCamp()).toEqual(emptyCamp());
		await AsyncStorage.setItem("CAMP_STATE_V1", "{not json");
		expect(await loadCamp()).toEqual(emptyCamp());
	});

	it("keeps what was saved", async () => {
		await saveCamp({ stones: 7, earned: 9, levels: { wall: 1, tower: 0, fire: 2, flag: 0 } });
		expect(await loadCamp()).toEqual({ stones: 7, earned: 9, levels: { wall: 1, tower: 0, fire: 2, flag: 0 } });
	});

	it("pays a run's stones, one per night, and adds up over runs", async () => {
		expect(await earnRunStones(3)).toBe(3);
		expect(await earnRunStones(0)).toBe(0);
		expect(await earnRunStones(2)).toBe(2);
		const camp = await loadCamp();
		expect(camp.stones).toBe(5);
		expect(camp.earned).toBe(5);
	});

	it("does not lose a payment made while an upgrade is being saved", async () => {
		await earnRunStones(10);
		const [upgrade, earned] = await Promise.all([upgradeSavedBuilding("wall"), earnRunStones(4)]);
		expect(upgrade.ok).toBe(true);
		expect(earned).toBe(4);
		const camp = await loadCamp();
		expect(camp.levels.wall).toBe(1);
		expect(camp.stones).toBe(10 - 4 + 4);
		expect(camp.earned).toBe(14);
	});

	it("refuses an upgrade the stones do not cover, without changing anything", async () => {
		await earnRunStones(2);
		const result = await upgradeSavedBuilding("tower");
		expect(result.ok).toBe(false);
		expect((await loadCamp()).stones).toBe(2);
	});
});
