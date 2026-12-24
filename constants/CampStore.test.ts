// the Siege is off in a normal build; these are its own rules
jest.mock("./SiegeFlag", () => ({ SIEGE_ENABLED: true }));
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const mockSession = jest.fn();
jest.mock("./AccountSession", () => ({ getAccountSession: () => mockSession() }));

const mockLoss = jest.fn();
jest.mock("./Supabase", () => ({ supabase: { rpc: (...args: unknown[]) => mockLoss(...args) } }));
const mockFetch = jest.fn();
const mockAdd = jest.fn();
const mockImport = jest.fn();
const mockUpgrade = jest.fn();
const mockBuy = jest.fn();
jest.mock("./CampApi", () => ({
	fetchServerCamp: () => mockFetch(),
	addServerStones: (n: number, id: string) => mockAdd(n, id),
	importServerCamp: (camp: unknown) => mockImport(camp),
	upgradeOnServer: (id: string) => mockUpgrade(id),
	buyServerStones: (n: number) => mockBuy(n),
}));

import AsyncStorage from "@react-native-async-storage/async-storage";
import { campPayout, caveWinCoins, CAVE_WEEK, STARTER_COINS, emptyCamp, type CampState } from "./Camp";
import { startCampaign, payRecruit, saveVillageAction, collectRaidCoin, loseCamp, buyStones, claimFirstGameOfDay, earnRunStones, loadCamp, saveCamp, syncCamp, upgradeSavedBuilding } from "./CampStore";

const serverCamp = (stones: number, levels: Partial<CampState["levels"]> = {}, boughtToday = 0) => ({
	camp: { stones, earned: stones + 40, levels: { ...emptyCamp().levels, ...levels } },
	boughtToday,
	buyLimit: 3,
	stonePrice: 150,
});

// the weekly rule changes the stones a night pays, so the clock is fixed on a week with no bonus (only Date is faked)
beforeEach(async () => {
	jest.useFakeTimers({ now: new Date("2026-12-02T12:00:00Z"), doNotFake: ["setTimeout", "setInterval", "setImmediate", "clearTimeout", "clearInterval", "clearImmediate", "nextTick", "queueMicrotask", "performance", "requestAnimationFrame", "cancelAnimationFrame"] });
	await AsyncStorage.clear();
	for (const mock of [mockSession, mockFetch, mockAdd, mockImport, mockUpgrade, mockBuy]) mock.mockReset();
	mockSession.mockResolvedValue({ data: { session: null } });
});

afterEach(() => {
	jest.useRealTimers();
});

const signIn = () => mockSession.mockResolvedValue({ data: { session: { user: { id: "u1" } } } });

it("unlocks the heart only at maximum level and settles one reward after seven days", async () => {
	const camp = { ...emptyCamp(), levels: { wall: 3, fire: 3, tower: 3, flag: 5 }, ownedHero: ["legend:fire"], ownedStyles: ["wall:bone"] };
	await saveCamp(camp);
	await earnRunStones(20);
	expect((await loadCamp()).caveHits).toBeUndefined();
	await saveCamp({ ...camp, levels: { ...camp.levels, flag: 6 }, districts: { mill: 1 } });
	await collectRaidCoin();
	expect(await saveVillageAction()).toBeNull();
	await earnRunStones(12);
	const ready = await loadCamp();
	expect(ready.caveHits).toBe(12);
	const [win, duplicate] = await Promise.all([saveVillageAction(), saveVillageAction()]);
	expect(duplicate).toBeNull();
	const base = campPayout(ready, 12, 5, true);
	expect(campPayout(win!.camp, 12, 5, true).extra).toBe(base.extra * 2 + 17);
	expect(caveWinCoins(win!.camp, "win")).toBe(25);
	expect(caveWinCoins(win!.camp, "loss")).toBe(0);
	jest.setSystemTime(Date.now() + CAVE_WEEK - 1);
	expect((await loadCamp()).levels.wall).toBe(3);
	jest.setSystemTime(Date.now() + 1);
	expect(caveWinCoins(win!.camp, "win")).toBe(0);
	const rebuilt = await loadCamp();
	expect(rebuilt).toEqual({ ...camp, levels: emptyCamp().levels, stones: ready.stones + 60, earned: ready.earned + 60 });
	expect(await loadCamp()).toEqual(rebuilt);
	await collectRaidCoin();
	expect((await loadCamp()).stones).toBe(ready.stones + 61);
});

it("charges a district once per tier and stops at level three", async () => {
	await saveCamp({ ...emptyCamp(), stones: 55, earned: 55 });
	for (let i = 1; i <= 3; i++) expect((await saveVillageAction("forge"))?.camp.districts?.forge).toBe(i);
	expect(await saveVillageAction("forge")).toBeNull();
	expect((await loadCamp()).stones).toBe(0);
});

it("crown loss preserves the active global bonus and the final cave payment", async () => {
	await saveCamp({ ...emptyCamp(), levels: { wall: 6, fire: 6, tower: 6, flag: 6 }, caveHits: 12 });
	await saveVillageAction();
	const before = await loadCamp();
	await loseCamp();
	const after = await loadCamp();
	expect(after.levels).toEqual(emptyCamp().levels);
	expect(after.caveUntil).toEqual(before.caveUntil);
	expect(caveWinCoins(after, "win")).toBe(25);
	jest.setSystemTime(Date.now() + CAVE_WEEK);
	expect(await loadCamp()).toEqual({ ...emptyCamp(), stones: 60 + STARTER_COINS, earned: 60 + STARTER_COINS });
});

it("serializes simultaneous pickups and spends those exact coins on an upgrade", async () => {
	await saveCamp({ ...emptyCamp(), stones: 2, earned: 2 });
	await Promise.all([collectRaidCoin(), collectRaidCoin()]);
	expect(await loadCamp()).toMatchObject({ stones: 4, earned: 4 });
	expect(await upgradeSavedBuilding("wall")).toMatchObject({ ok: true, camp: { stones: 0, levels: { wall: 1 } } });
	expect(mockAdd).not.toHaveBeenCalled();
});

it("keeps offline loot once and defers to the server balance on reconnect", async () => {
	signIn();
	mockFetch.mockResolvedValueOnce({ kind: "offline" }).mockResolvedValue({ kind: "ok", server: serverCamp(7) });
	mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(8) });
	expect((await collectRaidCoin()).camp.stones).toBe(1);
	expect((await syncCamp()).camp.stones).toBe(8);
	expect(mockAdd).toHaveBeenCalledWith(1, expect.any(String));
	expect(await AsyncStorage.getItem("CAMP_PENDING_STONES_V1")).toBeNull();
});

it("clears the camp at crown loss, keeps cosmetics and retries only for the same account", async () => {
	signIn();
	const camp = emptyCamp();
	await saveCamp({ ...camp, districts: { mill: 3 }, earned: 300, stones: 100, levels: { wall: 3, fire: 2, flag: 1, tower: 4 },
		ownedStyles: ["fire:ember"], styles: { ...camp.styles, fire: "ember" }, ownedHero: ["legend:fire"] });
	await AsyncStorage.setItem("CAMP_PENDING_STONES_V1", "7");
	mockLoss.mockResolvedValue({ error: true });
	await loseCamp();
	const reset = await loadCamp();
	expect(reset.districts).toBeUndefined();
	// the coins of the old camp are gone; the purse of the new campaign waits for the server
	expect(await AsyncStorage.getItem("CAMP_PENDING_STONES_V1")).toBe(JSON.stringify({ amount: STARTER_COINS }));
	expect(reset).toMatchObject({ levels: camp.levels, earned: STARTER_COINS, stones: STARTER_COINS, ownedStyles: ["fire:ember"], ownedHero: ["legend:fire"] });
	expect((await syncCamp()).meta.resetPending).toBe(true);
	expect(mockFetch).not.toHaveBeenCalled();
	const event = mockLoss.mock.calls[0][1];
	expect(event.p_owner).toBe("u1");
	mockSession.mockResolvedValue({ data: { session: { user: { id: "u2" } } } });
	mockFetch.mockResolvedValue({ kind: "error" });
	await syncCamp();
	expect(mockLoss).toHaveBeenCalledTimes(2);
	signIn();
	mockLoss.mockResolvedValue({ data: true });
	await syncCamp();
	expect(mockLoss).toHaveBeenLastCalledWith("siege_forfeit_crown", event);
});

describe("the purse of a new campaign", () => {
	it("fills a bare camp once and leaves an old one alone", async () => {
		const [first, again] = await Promise.all([startCampaign(), startCampaign()]);
		expect(first.camp).toEqual({ ...emptyCamp(), stones: STARTER_COINS, earned: STARTER_COINS });
		expect(again.camp).toEqual(first.camp);
		await saveCamp({ ...emptyCamp(), earned: 12 });
		expect((await startCampaign()).camp.stones).toBe(0);
	});

	it("goes to the server for a signed-in player, and only when the server says the camp is bare", async () => {
		signIn();
		mockFetch.mockResolvedValue({ kind: "error" });
		expect((await startCampaign()).camp.stones).toBe(0);
		expect(await AsyncStorage.getItem("CAMP_PENDING_STONES_V1")).toBeNull();
		const bare = serverCamp(0);
		bare.camp.earned = 0;
		mockFetch.mockResolvedValue({ kind: "ok", server: bare });
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(STARTER_COINS) });
		expect((await startCampaign()).camp.stones).toBe(STARTER_COINS);
		expect(mockAdd).toHaveBeenCalledWith(STARTER_COINS, expect.any(String));
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(3) });
		await startCampaign();
		expect(mockAdd).toHaveBeenCalledTimes(1);
	});
});

describe("a camp on the device (a guest)", () => {
	it("starts empty and survives a damaged value", async () => {
		expect(await loadCamp()).toEqual(emptyCamp());
		await AsyncStorage.setItem("CAMP_STATE_V1", "{not json");
		expect(await loadCamp()).toEqual(emptyCamp());
	});

	it("keeps what was saved", async () => {
		await saveCamp({ stones: 7, earned: 9, levels: { wall: 1, tower: 0, fire: 2, flag: 0 }, styles: { wall: "classic", tower: "classic", fire: "classic", flag: "classic" }, ownedStyles: [], hero: { legend: "silver", mount: "chestnut", cape: "red", body: "human", outfit: "king", weapon: "sword" }, ownedHero: [] });
		expect(await loadCamp()).toEqual({ stones: 7, earned: 9, levels: { wall: 1, tower: 0, fire: 2, flag: 0 }, styles: { wall: "classic", tower: "classic", fire: "classic", flag: "classic" }, ownedStyles: [], hero: { legend: "silver", mount: "chestnut", cape: "red", body: "human", outfit: "king", weapon: "sword" }, ownedHero: [] });
	});

	it("pays a run's stones, three per night, and never asks the server", async () => {
		// the first run of the day has its bonus on top
		expect(await earnRunStones(3)).toBe(15);
		expect(await earnRunStones(0)).toBe(0);
		expect(await earnRunStones(2)).toBe(6);
		const camp = await loadCamp();
		expect(camp.stones).toBe(21);
		expect(camp.earned).toBe(21);
		expect(mockFetch).not.toHaveBeenCalled();
		expect(mockAdd).not.toHaveBeenCalled();
	});

	it("builds with stones on the device, and refuses what they do not cover", async () => {
		await earnRunStones(1);
		await earnRunStones(1);
		const [first, second] = [await upgradeSavedBuilding("wall"), await upgradeSavedBuilding("wall")];
		expect(first.ok).toBe(true);
		expect(second.ok).toBe(false);
		const camp = await loadCamp();
		expect(camp.levels.wall).toBe(1);
		expect(camp.stones).toBe(2);
		expect(mockUpgrade).not.toHaveBeenCalled();
	});

	it("does not lose a payment made while an upgrade is being saved", async () => {
		await earnRunStones(1);
		await earnRunStones(1);
		const [upgrade, earned] = await Promise.all([upgradeSavedBuilding("wall"), earnRunStones(4)]);
		expect(upgrade.ok).toBe(true);
		// 12 for the nights and 6 for the first real run of the day
		expect(earned).toBe(18);
		const camp = await loadCamp();
		expect(camp.stones).toBe(6 - 4 + 18);
		expect(camp.earned).toBe(24);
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
		await saveCamp({ stones: 5, earned: 9, levels: { wall: 1, tower: 0, fire: 0, flag: 0 }, styles: { wall: "classic", tower: "classic", fire: "classic", flag: "classic" }, ownedStyles: [], hero: { legend: "silver", mount: "chestnut", cape: "red", body: "human", outfit: "king", weapon: "sword" }, ownedHero: [] });
		mockFetch.mockResolvedValue({ kind: "none" });
		mockImport.mockResolvedValue({ kind: "ok", server: serverCamp(5, { wall: 1 }) });
		const view = await syncCamp();
		expect(mockImport).toHaveBeenCalledWith({ stones: 5, earned: 9, levels: { wall: 1, tower: 0, fire: 0, flag: 0 }, styles: { wall: "classic", tower: "classic", fire: "classic", flag: "classic" }, ownedStyles: [], hero: { legend: "silver", mount: "chestnut", cape: "red", body: "human", outfit: "king", weapon: "sword" }, ownedHero: [] });
		expect(view.camp.levels.wall).toBe(1);
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(5, { wall: 1 }) });
		await syncCamp();
		expect(mockImport).toHaveBeenCalledTimes(1);
	});

	it("sends a run's stones and shows the camp the server answers with", async () => {
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(3) });
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(7) });
		expect(await earnRunStones(4)).toBe(18);
		expect(mockAdd).toHaveBeenCalledWith(18, expect.any(String));
		expect((await loadCamp()).stones).toBe(7);
	});

	it("keeps the stones of a run when the server cannot be reached, and sends them later", async () => {
		mockFetch.mockResolvedValue({ kind: "error" });
		expect(await earnRunStones(5)).toBe(21);
		expect((await loadCamp()).stones).toBe(21);
		expect(mockAdd).not.toHaveBeenCalled();
		// back online: the waiting stones go out once
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(2) });
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(7) });
		const view = await syncCamp();
		expect(mockAdd).toHaveBeenCalledWith(21, expect.any(String));
		expect(view.camp.stones).toBe(7);
		await syncCamp();
		expect(mockAdd).toHaveBeenCalledTimes(1);
	});

	it("asks again under the same id when an answer was lost, and never mixes new stones into it", async () => {
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(2) });
		mockAdd.mockResolvedValue({ kind: "error" });
		await earnRunStones(5);
		await collectRaidCoin(true);
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(24) });
		await syncCamp();
		const calls = mockAdd.mock.calls;
		expect(calls.map(([amount]) => amount)).toEqual([21, 21, 21, 1]);
		expect(new Set(calls.slice(0, 3).map(([, id]) => id)).size).toBe(1);
		expect(calls[3][1]).not.toBe(calls[0][1]);
		expect(calls[0][1].length).toBeGreaterThanOrEqual(8);
		expect(await AsyncStorage.getItem("CAMP_PENDING_STONES_V1")).toBeNull();
	});

	it("sends a large amount in parts, each with its own id", async () => {
		await AsyncStorage.setItem("CAMP_PENDING_STONES_V1", "230");
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(2) });
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(9) });
		await syncCamp();
		expect(mockAdd.mock.calls.map(([amount]) => amount)).toEqual([100, 100, 30]);
		expect(new Set(mockAdd.mock.calls.map(([, id]) => id)).size).toBe(3);
	});

	it("does not pay the waiting stones twice when the answer of the import is lost", async () => {
		await saveCamp({ ...emptyCamp(), stones: 50, earned: 60, districts: { mill: 2 }, ownedStyles: ["wall:jade"] });
		mockFetch.mockResolvedValue({ kind: "none" });
		mockImport.mockResolvedValue({ kind: "error" });
		await earnRunStones(5);
		expect(mockImport.mock.calls[0][0]).toMatchObject({ stones: 50, earned: 60, districts: { mill: 2 }, ownedStyles: ["wall:jade"] });
		expect((await loadCamp()).stones).toBe(71);
		expect(mockAdd).not.toHaveBeenCalled();
		mockImport.mockResolvedValue({ kind: "ok", server: serverCamp(50) });
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(71) });
		expect((await syncCamp()).camp.stones).toBe(71);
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

it("does not spend the last camp coin twice on simultaneous recruits", async () => {
	await saveCamp({ ...emptyCamp(), stones: 1, earned: 17 });
	const paid = await Promise.all([payRecruit(), payRecruit()]);
	expect(paid.filter(Boolean)).toHaveLength(1);
	expect(await loadCamp()).toMatchObject({ stones: 0, earned: 17 });
});

it("sells a level once when the card and the stand of the scene order it one after the other", async () => {
	await saveCamp({ ...emptyCamp(), stones: 100 });
	// both showed the price of the first level; the second order comes after the first has been carried out
	expect(await upgradeSavedBuilding("wall", 4)).toMatchObject({ ok: true, camp: { stones: 96, levels: { wall: 1 } } });
	expect(await upgradeSavedBuilding("wall", 4)).toMatchObject({ ok: false, reason: "changed", camp: { stones: 96, levels: { wall: 1 } } });
	expect(await loadCamp()).toMatchObject({ stones: 96, levels: { wall: 1 } });
	// the same moment: one order, both hear the same answer
	const [a, b] = await Promise.all([upgradeSavedBuilding("wall", 10), upgradeSavedBuilding("wall", 10)]);
	expect(a).toEqual(b);
	expect(await loadCamp()).toMatchObject({ stones: 86, levels: { wall: 2 } });
	// a district is sold by the same rule
	await saveVillageAction("mill", 5);
	await saveVillageAction("mill", 5);
	expect(await loadCamp()).toMatchObject({ stones: 81, districts: { mill: 1 } });
});
