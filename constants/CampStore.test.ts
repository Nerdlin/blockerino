jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const mockSession = jest.fn();
jest.mock("./AccountSession", () => ({ getAccountSession: () => mockSession() }));

const mockFetch = jest.fn();
const mockAdd = jest.fn();
const mockImport = jest.fn();
const mockUpgrade = jest.fn();
const mockBuy = jest.fn();
jest.mock("./CampApi", () => ({
	fetchServerCamp: () => mockFetch(),
	addServerStones: (n: number) => mockAdd(n),
	importServerCamp: (camp: unknown) => mockImport(camp),
	upgradeOnServer: (id: string) => mockUpgrade(id),
	buyServerStones: (n: number) => mockBuy(n),
}));

import AsyncStorage from "@react-native-async-storage/async-storage";
import { emptyCamp, type CampState } from "./Camp";
import { buyStones, claimFirstGameOfDay, earnRunStones, loadCamp, saveCamp, syncCamp, upgradeSavedBuilding } from "./CampStore";

const serverCamp = (stones: number, levels: Partial<CampState["levels"]> = {}, boughtToday = 0) => ({
	camp: { stones, earned: stones + 40, levels: { ...emptyCamp().levels, ...levels } },
	boughtToday,
	buyLimit: 3,
	stonePrice: 150,
});

beforeEach(async () => {
	await AsyncStorage.clear();
	for (const mock of [mockSession, mockFetch, mockAdd, mockImport, mockUpgrade, mockBuy]) mock.mockReset();
	mockSession.mockResolvedValue({ data: { session: null } });
});

const signIn = () => mockSession.mockResolvedValue({ data: { session: { user: { id: "u1" } } } });

describe("a camp on the device (a guest)", () => {
	it("starts empty and survives a damaged value", async () => {
		expect(await loadCamp()).toEqual(emptyCamp());
		await AsyncStorage.setItem("CAMP_STATE_V1", "{not json");
		expect(await loadCamp()).toEqual(emptyCamp());
	});

	it("keeps what was saved", async () => {
		await saveCamp({ stones: 7, earned: 9, levels: { wall: 1, tower: 0, fire: 2, flag: 0 }, styles: { wall: "classic", tower: "classic", fire: "classic", flag: "classic" }, ownedStyles: [] });
		expect(await loadCamp()).toEqual({ stones: 7, earned: 9, levels: { wall: 1, tower: 0, fire: 2, flag: 0 }, styles: { wall: "classic", tower: "classic", fire: "classic", flag: "classic" }, ownedStyles: [] });
	});

	it("pays a run's stones, one per night, and never asks the server", async () => {
		expect(await earnRunStones(3)).toBe(3);
		expect(await earnRunStones(0)).toBe(0);
		expect(await earnRunStones(2)).toBe(2);
		const camp = await loadCamp();
		expect(camp.stones).toBe(5);
		expect(camp.earned).toBe(5);
		expect(mockFetch).not.toHaveBeenCalled();
		expect(mockAdd).not.toHaveBeenCalled();
	});

	it("builds with stones on the device, and refuses what they do not cover", async () => {
		await earnRunStones(10);
		const [first, second] = [await upgradeSavedBuilding("wall"), await upgradeSavedBuilding("wall")];
		expect(first.ok).toBe(true);
		expect(second.ok).toBe(false);
		const camp = await loadCamp();
		expect(camp.levels.wall).toBe(1);
		expect(camp.stones).toBe(6);
		expect(mockUpgrade).not.toHaveBeenCalled();
	});

	it("does not lose a payment made while an upgrade is being saved", async () => {
		await earnRunStones(10);
		const [upgrade, earned] = await Promise.all([upgradeSavedBuilding("wall"), earnRunStones(4)]);
		expect(upgrade.ok).toBe(true);
		expect(earned).toBe(4);
		const camp = await loadCamp();
		expect(camp.stones).toBe(10 - 4 + 4);
		expect(camp.earned).toBe(14);
	});

	it("cannot buy stones: coins live in an account", async () => {
		const result = await buyStones(1);
		expect(result.ok).toBe(false);
		if (!result.ok) expect(result.reason).toBe("guest");
		expect(mockBuy).not.toHaveBeenCalled();
	});
});

describe("a camp in an account", () => {
	beforeEach(signIn);

	it("takes the server camp as the real one", async () => {
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(12, { wall: 2 }, 1) });
		const view = await syncCamp();
		expect(view.camp.stones).toBe(12);
		expect(view.camp.levels.wall).toBe(2);
		expect(view.meta).toEqual({ signedIn: true, boughtToday: 1, buyLimit: 3, stonePrice: 150 });
		expect((await loadCamp()).stones).toBe(12);
	});

	it("moves a camp made before the account in once", async () => {
		await saveCamp({ stones: 5, earned: 9, levels: { wall: 1, tower: 0, fire: 0, flag: 0 }, styles: { wall: "classic", tower: "classic", fire: "classic", flag: "classic" }, ownedStyles: [] });
		mockFetch.mockResolvedValue({ kind: "none" });
		mockImport.mockResolvedValue({ kind: "ok", server: serverCamp(5, { wall: 1 }) });
		const view = await syncCamp();
		expect(mockImport).toHaveBeenCalledWith({ stones: 5, earned: 9, levels: { wall: 1, tower: 0, fire: 0, flag: 0 }, styles: { wall: "classic", tower: "classic", fire: "classic", flag: "classic" }, ownedStyles: [] });
		expect(view.camp.levels.wall).toBe(1);
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(5, { wall: 1 }) });
		await syncCamp();
		expect(mockImport).toHaveBeenCalledTimes(1);
	});

	it("sends a run's stones and shows the camp the server answers with", async () => {
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(3) });
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(7) });
		expect(await earnRunStones(4)).toBe(4);
		expect(mockAdd).toHaveBeenCalledWith(4);
		expect((await loadCamp()).stones).toBe(7);
	});

	it("keeps the stones of a run when the server cannot be reached, and sends them later", async () => {
		mockFetch.mockResolvedValue({ kind: "error" });
		expect(await earnRunStones(5)).toBe(5);
		expect((await loadCamp()).stones).toBe(5);
		expect(mockAdd).not.toHaveBeenCalled();
		// back online: the waiting stones go out once
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(2) });
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(7) });
		const view = await syncCamp();
		expect(mockAdd).toHaveBeenCalledWith(5);
		expect(view.camp.stones).toBe(7);
		await syncCamp();
		expect(mockAdd).toHaveBeenCalledTimes(1);
	});

	it("builds through the server (it has the prices) and shows its answer", async () => {
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(10) });
		mockUpgrade.mockResolvedValue({ kind: "ok", server: serverCamp(6, { wall: 1 }) });
		const result = await upgradeSavedBuilding("wall");
		expect(mockUpgrade).toHaveBeenCalledWith("wall");
		expect(result.ok).toBe(true);
		expect(result.camp.levels.wall).toBe(1);
		expect((await loadCamp()).stones).toBe(6);
	});

	it("tells a refusal from a lost connection", async () => {
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(1) });
		mockUpgrade.mockResolvedValue({ kind: "not_enough", server: serverCamp(1) });
		const refused = await upgradeSavedBuilding("tower");
		expect(refused.ok).toBe(false);
		if (!refused.ok) expect(refused.reason).toBe("stones");
		mockUpgrade.mockResolvedValue({ kind: "error" });
		const offline = await upgradeSavedBuilding("tower");
		if (!offline.ok) expect(offline.reason).toBe("offline");
	});

	it("buys stones with coins through the server", async () => {
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(2) });
		mockBuy.mockResolvedValue({ kind: "ok", server: serverCamp(3, {}, 1), coins: 850 });
		const result = await buyStones(1);
		expect(mockBuy).toHaveBeenCalledWith(1);
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.coins).toBe(850);
			expect(result.view.meta.boughtToday).toBe(1);
		}
	});

	it("reports the day limit and short coins", async () => {
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(2) });
		mockBuy.mockResolvedValue({ kind: "daily_limit", server: serverCamp(2, {}, 3), coins: 900 });
		const limited = await buyStones(1);
		if (!limited.ok) expect(limited.reason).toBe("daily_limit");
		mockBuy.mockResolvedValue({ kind: "not_enough_coins", server: serverCamp(2), coins: 20 });
		const poor = await buyStones(1);
		if (!poor.ok) expect(poor.reason).toBe("not_enough_coins");
		mockBuy.mockResolvedValue({ kind: "error" });
		const lost = await buyStones(1);
		if (!lost.ok) expect(lost.reason).toBe("offline");
	});
});

describe("the first game of the day", () => {
	it("is claimed once a UTC day", async () => {
		const noon = new Date("2026-12-02T12:00:00Z");
		const evening = new Date("2026-12-02T23:30:00Z");
		const nextDay = new Date("2026-12-03T00:10:00Z");
		expect(await claimFirstGameOfDay(noon)).toBe(true);
		expect(await claimFirstGameOfDay(evening)).toBe(false);
		expect(await claimFirstGameOfDay(nextDay)).toBe(true);
	});
});
