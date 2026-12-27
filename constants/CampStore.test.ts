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
const mockDistrict = jest.fn();
const mockLook = jest.fn();
const mockHero = jest.fn();
const mockHeart = jest.fn();
jest.mock("./CampApi", () => ({
	fetchServerCamp: () => mockFetch(),
	addServerStones: (n: number, id: string) => mockAdd(n, id),
	importServerCamp: (camp: unknown) => mockImport(camp),
	upgradeOnServer: (id: string) => mockUpgrade(id),
	buyServerStones: (n: number) => mockBuy(n),
	buildDistrictOnServer: (id: string) => mockDistrict(id),
	breakHeartOnServer: () => mockHeart(),
	buyStyleOnServer: (...args: unknown[]) => mockLook("buy", ...args),
	wearStyleOnServer: (...args: unknown[]) => mockLook("wear", ...args),
	buyHeroOnServer: (...args: unknown[]) => mockHero("buy", ...args),
	wearHeroOnServer: (...args: unknown[]) => mockHero("wear", ...args),
}));

import AsyncStorage from "@react-native-async-storage/async-storage";
import { campPayout, caveWinCoins, CAVE_WEEK, STARTER_COINS, emptyCamp, type CampState } from "./Camp";
import { newReign, bankRun, buySavedHero, buySavedStyle, startCampaign, payRecruit, saveVillageAction, collectRaidCoin, loseCamp, buyStones, claimFirstGameOfDay, earnRunStones, loadCamp, saveCamp, syncCamp, upgradeSavedBuilding } from "./CampStore";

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
	for (const mock of [mockSession, mockFetch, mockAdd, mockImport, mockUpgrade, mockBuy, mockLoss, mockDistrict, mockLook, mockHero, mockHeart]) mock.mockReset();
	mockSession.mockResolvedValue({ data: { session: null } });
});

afterEach(() => {
	jest.useRealTimers();
});

const book = async (owner = "u1") => JSON.parse((await AsyncStorage.getItem("CAMP_LEDGER_V1:" + owner)) ?? "null");
/** The server knows this camp and the device has heard of it. */
const known = async (stones: number, levels: Partial<CampState["levels"]> = {}) => {
	mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(stones, levels) });
	await syncCamp();
};
const signIn = () => mockSession.mockResolvedValue({ data: { session: { user: { id: "u1" } } } });

it("lets the heart be broken by the camp's own strength alone and settles one reward after seven days", async () => {
	const camp = { ...emptyCamp(), levels: { wall: 3, fire: 3, tower: 3, flag: 5 }, ownedHero: ["legend:fire"], ownedStyles: ["wall:bone"] };
	await saveCamp(camp);
	expect(await saveVillageAction()).toBeNull();
	await saveCamp({ ...camp, levels: { ...camp.levels, flag: 6 }, districts: { mill: 1 } });
	// not one coin of the nights over the board is asked for
	await collectRaidCoin();
	const ready = await loadCamp();
	const [win, duplicate] = await Promise.all([saveVillageAction(), saveVillageAction()]);
	expect(duplicate).toBeNull();
	const base = campPayout(ready, 12, 5);
	expect(campPayout(win!.camp, 12, 5).extra).toBe(base.extra * 2 + 17);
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
	await saveCamp({ ...emptyCamp(), stones: 16, earned: 16 });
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
	expect(await upgradeSavedBuilding("wall")).toMatchObject({ ok: true, camp: { stones: 3, levels: { wall: 1 } } });
	expect(mockAdd).not.toHaveBeenCalled();
});

it("keeps offline loot once and defers to the server balance on reconnect", async () => {
	signIn();
	mockFetch.mockResolvedValueOnce({ kind: "error" }).mockResolvedValue({ kind: "ok", server: serverCamp(7) });
	mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(8) });
	expect((await collectRaidCoin()).camp.stones).toBe(1);
	expect((await syncCamp()).camp.stones).toBe(1);
	expect((await syncCamp()).camp.stones).toBe(8);
	expect(mockAdd).toHaveBeenCalledWith(1, expect.any(String));
	expect((await book()).ops).toEqual([]);
});

it("clears the camp at crown loss, keeps cosmetics and retries only for the same account", async () => {
	signIn();
	const camp = emptyCamp();
	await saveCamp({ ...camp, districts: { mill: 3 }, earned: 300, stones: 100, levels: { wall: 3, fire: 2, flag: 1, tower: 4 },
		ownedStyles: ["fire:ember"], styles: { ...camp.styles, fire: "ember" }, ownedHero: ["legend:fire"] });
	await bankRun(7);
	mockLoss.mockResolvedValue({ error: true });
	await loseCamp();
	const reset = await loadCamp();
	expect(reset.districts).toBeUndefined();
	// the coins of the old camp are gone; the purse of the new campaign waits for the server
	expect((await book()).ops).toMatchObject([{ k: "spend", n: 100 }, { k: "add", n: STARTER_COINS }]);
	expect(reset).toMatchObject({ levels: camp.levels, stones: STARTER_COINS, ownedStyles: ["fire:ember"], ownedHero: ["legend:fire"] });
	// as long as the server has not heard of the loss it is asked nothing else, and the new campaign goes on
	expect((await syncCamp()).camp.stones).toBe(STARTER_COINS);
	expect(mockFetch).not.toHaveBeenCalled();
	expect((await payRecruit())?.camp.stones).toBe(STARTER_COINS - 1);
	const event = mockLoss.mock.calls[0][1];
	expect(event.p_owner).toBe("u1");
	mockSession.mockResolvedValue({ data: { session: { user: { id: "u2" } } } });
	mockFetch.mockResolvedValue({ kind: "error" });
	await syncCamp();
	expect(mockLoss.mock.calls.every(([, call]) => call?.p_owner === "u1")).toBe(true);
	signIn();
	mockLoss.mockClear();
	mockLoss.mockResolvedValue({ data: true });
	await syncCamp();
	expect(mockLoss).toHaveBeenLastCalledWith("siege_reset_buildings", event);
});

it("never takes the coins of the shop nor what was bought there with the crown", async () => {
	const shop = JSON.stringify({ balance: 275, ownedItemIds: ["skin_x"], updatedAt: 5 });
	await AsyncStorage.setItem("SHOP_STATE_V1", shop);
	signIn();
	await saveCamp({ ...emptyCamp(), stones: 40, earned: 90, ownedHero: ["mount:wolf"], ownedStyles: ["fire:ember"] });
	mockLoss.mockResolvedValue({ data: true });
	// the server still has thirty coins in the treasury: the heir gives them back one by one and keeps his own purse
	mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(30) });
	await syncCamp();
	mockFetch.mockResolvedValue({ kind: "error" });
	await loseCamp();
	expect(await loadCamp()).toMatchObject({ stones: STARTER_COINS, levels: emptyCamp().levels });
	expect((await book()).ops).toMatchObject([{ k: "spend", n: 30 }, { k: "add", n: STARTER_COINS }]);
	await syncCamp();
	expect(await AsyncStorage.getItem("SHOP_STATE_V1")).toBe(shop);
	// an event of the harsher days is settled by the mild rule too
	await AsyncStorage.setItem("SIEGE_LOSS_V1:u1", "v2-old");
	await syncCamp();
	expect(mockLoss.mock.calls.map(([name]) => name)).not.toContain("siege_forfeit_crown");
	expect(await AsyncStorage.getItem("SHOP_STATE_V1")).toBe(shop);
});

describe("the purse of a new campaign", () => {
	it("fills a bare camp once and leaves an old one alone", async () => {
		const [first, again] = await Promise.all([startCampaign(), startCampaign()]);
		expect(first.camp).toEqual({ ...emptyCamp(), stones: STARTER_COINS, earned: STARTER_COINS });
		expect(again.camp).toEqual(first.camp);
		await saveCamp({ ...emptyCamp(), earned: 12 });
		expect((await startCampaign()).camp.stones).toBe(0);
	});

	it("is there without a connection too, and an account that has a camp already is not paid for it", async () => {
		signIn();
		mockFetch.mockResolvedValue({ kind: "error" });
		expect((await startCampaign()).camp.stones).toBe(STARTER_COINS);
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(3) });
		expect((await syncCamp()).camp.stones).toBe(3);
		expect(mockAdd).not.toHaveBeenCalled();
		expect((await book()).ops).toEqual([]);
	});

	it("goes to the server for a signed-in player whose camp is bare there", async () => {
		signIn();
		const bare = serverCamp(0);
		bare.camp.earned = 0;
		mockFetch.mockResolvedValue({ kind: "ok", server: bare });
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(STARTER_COINS) });
		expect((await startCampaign()).camp.stones).toBe(STARTER_COINS);
		await syncCamp();
		expect(mockAdd).toHaveBeenCalledWith(STARTER_COINS, expect.any(String));
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(3) });
		await startCampaign();
		await syncCamp();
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

	it("pays a run's stones, two per night, and never asks the server", async () => {
		// the first run of the day has its bonus on top
		expect(await earnRunStones(3)).toBe(10);
		expect(await earnRunStones(0)).toBe(0);
		expect(await earnRunStones(2)).toBe(4);
		const camp = await loadCamp();
		expect(camp.stones).toBe(14);
		expect(camp.earned).toBe(14);
		expect(mockFetch).not.toHaveBeenCalled();
		expect(mockAdd).not.toHaveBeenCalled();
	});

	it("builds with stones on the device, and refuses what they do not cover", async () => {
		await earnRunStones(1);
		const [first, second] = [await upgradeSavedBuilding("wall"), await upgradeSavedBuilding("wall")];
		expect(first.ok).toBe(true);
		expect(second.ok).toBe(false);
		const camp = await loadCamp();
		expect(camp.levels.wall).toBe(1);
		expect(camp.stones).toBe(1);
		expect(mockUpgrade).not.toHaveBeenCalled();
	});

	it("does not lose a payment made while an upgrade is being saved", async () => {
		await earnRunStones(1);
		await earnRunStones(1);
		const [upgrade, earned] = await Promise.all([upgradeSavedBuilding("wall"), earnRunStones(4)]);
		expect(upgrade.ok).toBe(true);
		// 8 for the nights and 4 for the first real run of the day
		expect(earned).toBe(12);
		const camp = await loadCamp();
		expect(camp.stones).toBe(4 - 1 + 12);
		expect(camp.earned).toBe(16);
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
		expect(await earnRunStones(4)).toBe(12);
		await syncCamp();
		expect(mockAdd).toHaveBeenCalledWith(12, expect.any(String));
		expect((await loadCamp()).stones).toBe(7);
	});

	it("keeps the stones of a run when the server cannot be reached, and sends them later", async () => {
		mockFetch.mockResolvedValue({ kind: "error" });
		expect(await earnRunStones(5)).toBe(14);
		expect((await loadCamp()).stones).toBe(14);
		expect(mockAdd).not.toHaveBeenCalled();
		// back online: the waiting stones go out once
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(2) });
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(7) });
		const view = await syncCamp();
		expect(mockAdd).toHaveBeenCalledWith(14, expect.any(String));
		expect(view.camp.stones).toBe(7);
		await syncCamp();
		expect(mockAdd).toHaveBeenCalledTimes(1);
	});

	it("asks again under the same id when an answer was lost, and never mixes new stones into it", async () => {
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(2) });
		mockAdd.mockResolvedValue({ kind: "error" });
		await earnRunStones(5);
		await syncCamp();
		await collectRaidCoin();
		await syncCamp();
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(24) });
		await syncCamp();
		const calls = mockAdd.mock.calls;
		expect(calls.map(([amount]) => amount)).toEqual([14, 14, 14, 1]);
		expect(new Set(calls.slice(0, 3).map(([, id]) => id)).size).toBe(1);
		expect(calls[3][1]).not.toBe(calls[0][1]);
		expect(calls[0][1].length).toBeGreaterThanOrEqual(8);
		expect((await book()).ops).toEqual([]);
	});

	it("sends a large amount in parts, each with its own id", async () => {
		await bankRun(230);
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
		await syncCamp();
		expect(mockImport.mock.calls[0][0]).toMatchObject({ stones: 50, earned: 60, districts: { mill: 2 }, ownedStyles: ["wall:jade"] });
		expect((await loadCamp()).stones).toBe(64);
		expect(mockAdd).not.toHaveBeenCalled();
		mockImport.mockResolvedValue({ kind: "ok", server: serverCamp(50) });
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(64) });
		expect((await syncCamp()).camp.stones).toBe(64);
		expect(mockAdd).toHaveBeenCalledTimes(1);
	});

	it("builds through the server and shows its answer: what the server asks more is given to it first", async () => {
		await known(10);
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(13), granted: 3 });
		mockUpgrade.mockResolvedValue({ kind: "ok", server: serverCamp(9, { wall: 1 }) });
		const result = await upgradeSavedBuilding("wall");
		// the wall stands at once; the server hears of it in the background
		expect(result.ok).toBe(true);
		expect(result.camp.levels.wall).toBe(1);
		expect(mockUpgrade).not.toHaveBeenCalled();
		await syncCamp();
		expect(mockAdd.mock.calls).toEqual([[3, expect.any(String)]]);
		expect(mockUpgrade).toHaveBeenCalledWith("wall");
		expect((await loadCamp()).stones).toBe(9);
		expect((await book()).ops).toEqual([]);
	});

	it("asks for the difference again under the same id, and never shows a coin more or less meanwhile", async () => {
		await known(10);
		await upgradeSavedBuilding("wall");
		mockAdd.mockResolvedValue({ kind: "error" });
		expect((await syncCamp()).camp).toMatchObject({ stones: 9, levels: { wall: 1 } });
		expect(mockUpgrade).not.toHaveBeenCalled();
		// the difference has come, the answer about the wall has not
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(13), granted: 3 });
		mockUpgrade.mockResolvedValue({ kind: "error" });
		expect((await syncCamp()).camp).toMatchObject({ stones: 9, levels: { wall: 1 } });
		expect(new Set(mockAdd.mock.calls.map(([, id]) => id)).size).toBe(1);
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(13) });
		mockUpgrade.mockResolvedValue({ kind: "ok", server: serverCamp(9, { wall: 1 }) });
		expect((await syncCamp()).camp).toMatchObject({ stones: 9, levels: { wall: 1 } });
		expect(mockAdd).toHaveBeenCalledTimes(2);
		expect((await book()).ops).toEqual([]);
	});

	it("waits for the next day when the server takes no more, and the wall stands here all the while", async () => {
		await known(10);
		await upgradeSavedBuilding("wall");
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(11), granted: 1 });
		expect((await syncCamp()).camp).toMatchObject({ stones: 9, levels: { wall: 1 } });
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(11) });
		expect((await syncCamp()).camp).toMatchObject({ stones: 9, levels: { wall: 1 } });
		expect(mockAdd).toHaveBeenCalledTimes(1);
		jest.setSystemTime(new Date("2026-12-03T00:01:00Z"));
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(13), granted: 2 });
		mockUpgrade.mockResolvedValue({ kind: "ok", server: serverCamp(9, { wall: 1 }) });
		expect((await syncCamp()).camp).toMatchObject({ stones: 9, levels: { wall: 1 } });
		expect(mockAdd.mock.calls.map(([n]) => n)).toEqual([3, 2]);
	});

	it("a purchase from before the prices fell is paid as it was sold", async () => {
		await known(10);
		await AsyncStorage.setItem("CAMP_LEDGER_V1:u1", JSON.stringify({ ...(await book()), ops: [{ k: "up", at: Date.now(), id: "wall", to: 1 }] }));
		mockUpgrade.mockResolvedValue({ kind: "ok", server: serverCamp(6, { wall: 1 }) });
		expect((await syncCamp()).camp).toMatchObject({ stones: 6, levels: { wall: 1 } });
		expect(mockAdd).not.toHaveBeenCalled();
	});

	it("the banner goes up with the hall and costs nothing", async () => {
		await known(10);
		const { camp } = await upgradeSavedBuilding("fire");
		expect(camp).toMatchObject({ stones: 7, levels: { fire: 1, flag: 1 } });
		expect((await book()).ops).toMatchObject([{ k: "up", id: "fire", to: 1, n: 3 }, { k: "up", id: "flag", to: 1, n: 0 }]);
	});

	it("plays a whole evening without a connection and tells the server everything afterwards, in order", async () => {
		await known(40);
		mockFetch.mockResolvedValue({ kind: "error" });
		await upgradeSavedBuilding("wall");
		await payRecruit();
		await payRecruit();
		await saveVillageAction("mill");
		await bankRun(30);
		await buySavedStyle("fire", "ember");
		await buySavedHero("cape", "blue");
		const evening = await loadCamp();
		expect(evening).toMatchObject({ stones: 40 - 1 - 2 - 3 + 30 - 25 - 10, levels: { wall: 1 }, districts: { mill: 1 }, styles: { fire: "ember" }, hero: { cape: "blue" } });
		// a restart without a network: the same camp
		expect((await syncCamp()).camp).toEqual(evening);
		// the network is back
		let stones = 40;
		const camp = { ...serverCamp(40).camp, ownedStyles: [] as string[], ownedHero: [] as string[], styles: emptyCamp().styles, hero: emptyCamp().hero, levels: { ...emptyCamp().levels }, districts: {} as Record<string, number> };
		const told: string[] = [];
		const answer = (what: string, price: number, change: () => void = () => {}) => { told.push(what); stones -= price; change(); return { ...serverCamp(0), camp: { ...camp, stones, earned: 100, levels: { ...camp.levels }, districts: { ...camp.districts } } }; };
		mockFetch.mockResolvedValue({ kind: "ok", server: { ...serverCamp(0), camp: { ...camp, stones, earned: 80 } } });
		mockUpgrade.mockImplementation(async () => ({ kind: "ok", server: answer("wall", 4, () => { camp.levels.wall = 1; }) }));
		mockLoss.mockImplementation(async (fn: string) => { if (fn !== "siege_hire_recruit") return { data: true }; told.push("hire"); stones -= 1; return { data: stones }; });
		mockDistrict.mockImplementation(async () => answer("mill", 5, () => { camp.districts.mill = 1; }));
		mockAdd.mockImplementation(async (n: number) => ({ kind: "ok", server: answer("add " + n, -n), granted: n }));
		mockLook.mockImplementation(async () => ({ kind: "ok", server: answer("look", 25, () => { camp.ownedStyles = ["fire:ember"]; camp.styles = { ...camp.styles, fire: "ember" }; }) }));
		mockHero.mockImplementation(async () => ({ kind: "ok", server: answer("cape", 10, () => { camp.ownedHero = ["cape:blue"]; camp.hero = { ...camp.hero, cape: "blue" }; }) }));
		const after = await syncCamp();
		expect(told).toEqual(["add 3", "wall", "hire", "hire", "add 2", "mill", "add 30", "look", "cape"]);
		expect(after.camp).toMatchObject({ stones: evening.stones, levels: evening.levels, districts: evening.districts, styles: evening.styles, hero: evening.hero });
		expect((await book()).ops).toEqual([]);
		await syncCamp();
		expect(told).toHaveLength(9);
	});

	it("does not pay twice for a recruit whose answer was lost, and builds a level once", async () => {
		await known(20);
		await payRecruit();
		await upgradeSavedBuilding("wall");
		// heard, but the answer never came back
		mockLoss.mockResolvedValueOnce({ data: null, error: { message: "network" } });
		expect((await syncCamp()).camp.stones).toBe(18);
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(18, { wall: 1 }) });
		expect((await syncCamp()).camp).toMatchObject({ stones: 18, levels: { wall: 1 } });
		expect(mockLoss).toHaveBeenCalledTimes(1);
		expect(mockUpgrade).not.toHaveBeenCalled();
		expect((await book()).ops).toEqual([]);
	});

	it("takes the server's word where it refuses: the coins went elsewhere on another device", async () => {
		await known(10);
		await upgradeSavedBuilding("tower");
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(1) });
		expect((await syncCamp()).camp).toMatchObject({ stones: 1, levels: { tower: 0 } });
		// and nothing is given for what cannot be bought
		expect(mockAdd).not.toHaveBeenCalled();
		const refused = await upgradeSavedBuilding("tower");
		expect(refused.ok).toBe(false);
		if (!refused.ok) expect(refused.reason).toBe("stones");
	});

	it("does not bring back a lost camp with an answer that was under way", async () => {
		await known(10);
		await upgradeSavedBuilding("wall");
		let reply!: (value: unknown) => void;
		mockAdd.mockResolvedValue({ kind: "ok", server: serverCamp(13), granted: 3 });
		mockUpgrade.mockReturnValue(new Promise((done) => { reply = done; }));
		const talk = syncCamp();
		for (let i = 0; i < 30; i++) await Promise.resolve();
		mockLoss.mockResolvedValue({ error: true });
		await loseCamp();
		reply({ kind: "ok", server: serverCamp(6, { wall: 1 }) });
		await talk;
		expect(await loadCamp()).toMatchObject({ stones: STARTER_COINS, levels: { wall: 0 } });
	});

	it("keeps the books of two accounts on one device apart", async () => {
		mockFetch.mockResolvedValue({ kind: "error" });
		await bankRun(12);
		mockSession.mockResolvedValue({ data: { session: { user: { id: "u2" } } } });
		mockFetch.mockResolvedValue({ kind: "ok", server: serverCamp(3) });
		expect((await syncCamp()).camp.stones).toBe(3);
		expect(mockAdd).not.toHaveBeenCalled();
		expect((await book()).ops).toMatchObject([{ k: "add", n: 12 }]);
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

describe("a reign of the Endless Siege", () => {
	const week = () => Date.now() + CAVE_WEEK;
	const old = (): CampState => ({ ...emptyCamp(), stones: 90, earned: 400, levels: { wall: 6, tower: 6, fire: 6, flag: 6 }, districts: { mill: 3 }, ownedHero: ["mount:wolf"], ownedStyles: ["fire:ember"] });

	it("begins on bare ground with the first coins, or half of them under the vow, and keeps the looks", async () => {
		await saveCamp(old());
		expect(await newReign()).toMatchObject({ stones: STARTER_COINS, levels: emptyCamp().levels, ownedHero: ["mount:wolf"], ownedStyles: ["fire:ember"] });
		await saveCamp(old());
		const poor = await newReign(4);
		expect(poor.stones).toBe(STARTER_COINS - 4);
		expect(poor.vowed).toBeUndefined();
		expect(poor.districts).toBeUndefined();
	});

	it("a guest: the end of the week of the reward takes nothing of it", async () => {
		await saveCamp({ ...old(), caveHits: 12, caveUntil: week() });
		await newReign();
		await upgradeSavedBuilding("wall");
		jest.setSystemTime(week() + 1);
		expect(await loadCamp()).toMatchObject({ stones: STARTER_COINS - 1 + 60, levels: { wall: 1 } });
		expect((await loadCamp()).caveUntil).toBeUndefined();
	});

	it("an account: the server clears the buildings with the end of the week, and is told of them anew", async () => {
		signIn();
		const until = week(), there = (stones: number, over: Partial<CampState> = {}) => ({ ...serverCamp(stones), camp: { ...serverCamp(stones).camp, ...over } });
		mockLoss.mockResolvedValue({ data: true });
		mockFetch.mockResolvedValue({ kind: "ok", server: there(0, { caveUntil: until, caveHits: 12 }) });
		await syncCamp();
		mockAdd.mockResolvedValue({ kind: "error" });
		await newReign();
		await upgradeSavedBuilding("wall");
		expect(await syncCamp()).toMatchObject({ camp: { stones: STARTER_COINS - 1, levels: { wall: 1 }, vowed: true } });
		// everything has been told, and then the week is over
		await AsyncStorage.setItem("CAMP_LEDGER_V1:u1", JSON.stringify({ ...(await book()), ops: [], base: { ...(await loadCamp()) } }));
		jest.setSystemTime(until + 1);
		mockFetch.mockResolvedValue({ kind: "ok", server: there(STARTER_COINS - 1 + 60) });
		const { camp } = await syncCamp();
		expect(camp).toMatchObject({ stones: STARTER_COINS - 1 + 60, levels: { wall: 1 } });
		expect(camp.vowed).toBeUndefined();
		expect((await book()).ops).toMatchObject([{ k: "up", id: "wall", to: 1, n: 0 }]);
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
	expect(await upgradeSavedBuilding("wall", 1)).toMatchObject({ ok: true, camp: { stones: 99, levels: { wall: 1 } } });
	expect(await upgradeSavedBuilding("wall", 1)).toMatchObject({ ok: false, reason: "changed", camp: { stones: 99, levels: { wall: 1 } } });
	expect(await loadCamp()).toMatchObject({ stones: 99, levels: { wall: 1 } });
	// the same moment: one order, both hear the same answer
	const [a, b] = await Promise.all([upgradeSavedBuilding("wall", 3), upgradeSavedBuilding("wall", 3)]);
	expect(a).toEqual(b);
	expect(await loadCamp()).toMatchObject({ stones: 96, levels: { wall: 2 } });
	// a district is sold by the same rule
	await saveVillageAction("mill", 3);
	await saveVillageAction("mill", 3);
	expect(await loadCamp()).toMatchObject({ stones: 93, districts: { mill: 1 } });
});
