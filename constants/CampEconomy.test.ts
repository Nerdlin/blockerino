// Money between the three parts of Siege: no double charge, nothing lost, and a run stays the main source.
jest.mock("./SiegeFlag", () => ({ SIEGE_ENABLED: true }));
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const mockSession = jest.fn();
jest.mock("./AccountSession", () => ({ getAccountSession: () => mockSession() }));
jest.mock("./Supabase", () => ({ supabase: { rpc: jest.fn() } }));
const mockFetch = jest.fn();
const mockAdd = jest.fn();
const mockBuy = jest.fn();
jest.mock("./CampApi", () => ({
	fetchServerCamp: () => mockFetch(),
	addServerStones: (n: number) => mockAdd(n),
	buyServerStones: (n: number) => mockBuy(n),
}));

import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { emptyCamp, stonesForRun, potOn, FIRST_RUN_BONUS, SCENE_POT_DAILY, SCENE_POT_MAX } from "./Camp";
import { buyStones, collectRaidCoin, earnRunStones, loadCamp, loadScenePot, onCampChange, saveCamp, saveVillageAction, syncCamp, takeRunReport, upgradeSavedBuilding, useRunReport } from "./CampStore";

const server = (stones: number) => ({ camp: { ...emptyCamp(), stones, earned: stones }, boughtToday: 0, buyLimit: 3, stonePrice: 150 });
const at = (iso: string) => jest.setSystemTime(new Date(iso));
const signIn = () => mockSession.mockResolvedValue({ data: { session: { user: { id: "u1" } } } });

beforeEach(async () => {
	jest.useFakeTimers({ now: new Date("2026-12-02T12:00:00Z"), doNotFake: ["setTimeout", "setInterval", "setImmediate", "clearTimeout", "clearInterval", "clearImmediate", "nextTick", "queueMicrotask", "performance", "requestAnimationFrame", "cancelAnimationFrame"] });
	await AsyncStorage.clear();
	for (const mock of [mockSession, mockFetch, mockAdd, mockBuy]) mock.mockReset();
	mockSession.mockResolvedValue({ data: { session: null } });
	takeRunReport();
});
afterEach(() => jest.useRealTimers());

it("two taps on a card, or a card tap while the rider pays, buy one level", async () => {
	await saveCamp({ ...emptyCamp(), stones: 100 });
	const [first, second] = await Promise.all([upgradeSavedBuilding("wall"), upgradeSavedBuilding("wall")]);
	expect([first.ok, second.ok]).toEqual([true, true]);
	expect(await loadCamp()).toMatchObject({ stones: 96, levels: { wall: 1 } });
	// the next tap, after the first is done, is a new purchase
	await upgradeSavedBuilding("wall");
	expect((await loadCamp()).levels.wall).toBe(2);
});

it("two taps on a district buy one level", async () => {
	await saveCamp({ ...emptyCamp(), stones: 100 });
	await Promise.all([saveVillageAction("mill"), saveVillageAction("mill")]);
	expect(await loadCamp()).toMatchObject({ stones: 95, districts: { mill: 1 } });
});

it("two taps on buying a coin spend the player's coins once", async () => {
	signIn();
	mockFetch.mockResolvedValue({ kind: "ok", server: server(0) });
	mockBuy.mockResolvedValue({ kind: "ok", server: server(1), coins: 50 });
	await Promise.all([buyStones(1), buyStones(1)]);
	expect(mockBuy).toHaveBeenCalledTimes(1);
});

it("more than a hundred waiting coins are sent in parts, none dropped", async () => {
	signIn();
	await AsyncStorage.setItem("CAMP_PENDING_STONES_V1", "250");
	mockFetch.mockResolvedValue({ kind: "ok", server: server(0) });
	mockAdd.mockResolvedValue({ kind: "ok", server: server(150) });
	await syncCamp();
	expect(mockAdd.mock.calls.map(([n]) => n)).toEqual([100, 100, 50]);
	expect(await AsyncStorage.getItem("CAMP_PENDING_STONES_V1")).toBeNull();
});

it("a part that does not arrive keeps waiting", async () => {
	signIn();
	await AsyncStorage.setItem("CAMP_PENDING_STONES_V1", "130");
	mockFetch.mockResolvedValue({ kind: "ok", server: server(0) });
	mockAdd.mockResolvedValueOnce({ kind: "ok", server: server(100) }).mockResolvedValue({ kind: "error" });
	const view = await syncCamp();
	expect(view.camp.stones).toBe(130);
	expect(await AsyncStorage.getItem("CAMP_PENDING_STONES_V1")).toContain('"amount":30');
});

it("the coins of a run wait for the server before the device camp shows them (app closed between the two)", async () => {
	signIn();
	mockFetch.mockResolvedValue({ kind: "error" });
	const set = AsyncStorage.setItem as jest.Mock;
	set.mockClear();
	await earnRunStones(3);
	const keys = set.mock.calls.map(([key]) => key);
	expect(keys.indexOf("CAMP_PENDING_STONES_V1")).toBeLessThan(keys.indexOf("CAMP_STATE_V1"));
});

it("a night pays three coins, rounded up in a richer week", () => {
	expect(stonesForRun(5)).toBe(15);
	expect(stonesForRun(3, 1.5)).toBe(14);
});

it("the first real run of a day pays a bonus once", async () => {
	expect(await earnRunStones(1)).toBe(3);
	expect(await earnRunStones(4)).toBe(12 + FIRST_RUN_BONUS);
	expect(await earnRunStones(4)).toBe(12);
	at("2026-12-03T12:00:00Z");
	expect(await earnRunStones(2)).toBe(6 + FIRST_RUN_BONUS);
});

it("the island's scene pays only what is in its pot, which a run fills and a new day refills", async () => {
	for (let i = 0; i < SCENE_POT_DAILY + 5; i++) await collectRaidCoin();
	expect((await loadCamp()).stones).toBe(SCENE_POT_DAILY);
	expect(await loadScenePot()).toBe(0);
	await earnRunStones(1);
	expect(await loadScenePot()).toBe(1);
	await collectRaidCoin();
	await collectRaidCoin();
	expect((await loadCamp()).stones).toBe(SCENE_POT_DAILY + 3 + 1);
	at("2026-12-03T00:00:00Z");
	expect(await loadScenePot()).toBe(SCENE_POT_DAILY);
});

it("the pot is bounded and survives junk", () => {
	expect(potOn({ day: "x", left: 999 }, "2026-12-02").left).toBe(SCENE_POT_MAX);
	expect(potOn({ day: "2026-12-02", left: -4 }, "2026-12-02").left).toBe(0);
	expect(potOn(null, "2026-12-02").left).toBe(SCENE_POT_DAILY);
});

it("a finished run tells an open hub the new balance and leaves a note of what it brought", async () => {
	const seen: number[] = [];
	const stop = onCampChange((change) => seen.push(change.camp.stones));
	await earnRunStones(4);
	stop();
	expect(seen).toEqual([18]);
	expect(takeRunReport()).toEqual({ nights: 4, coins: 18, bonus: FIRST_RUN_BONUS, pot: 4 });
	expect(takeRunReport()).toBeNull();
});

it("a screen that stayed open under the game gets the note of the run", async () => {
	let seen: unknown;
	function Probe() {
		seen = useRunReport();
		return null;
	}
	let tree!: TestRenderer.ReactTestRenderer;
	act(() => { tree = TestRenderer.create(React.createElement(Probe)); });
	expect(seen).toBeNull();
	await act(async () => { await earnRunStones(2); });
	expect(seen).toMatchObject({ nights: 2, coins: 6 + FIRST_RUN_BONUS });
	act(() => tree.unmount());
});
