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
import { emptyCamp, stonesForRun, FIRST_RUN_BONUS } from "./Camp";
import { buyStones, collectRaidCoin, earnRunStones, loadCamp, bankRun, closeRun, nightPay, onCampChange, saveCamp, saveVillageAction, syncCamp, takeRunReport, upgradeSavedBuilding, useRunReport } from "./CampStore";

const server = (stones: number) => ({ camp: { ...emptyCamp(), stones, earned: stones }, boughtToday: 0, buyLimit: 3, stonePrice: 150 });
const at = (iso: string) => jest.setSystemTime(new Date(iso));
const book = async () => JSON.parse((await AsyncStorage.getItem("CAMP_LEDGER_V1:u1")) ?? "null");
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
	await bankRun(250);
	mockFetch.mockResolvedValue({ kind: "ok", server: server(0) });
	mockAdd.mockResolvedValue({ kind: "ok", server: server(150) });
	await syncCamp();
	expect(mockAdd.mock.calls.map(([n]) => n)).toEqual([100, 100, 50]);
	expect((await book()).ops).toEqual([]);
});

it("a part that does not arrive keeps waiting", async () => {
	signIn();
	await bankRun(130);
	mockFetch.mockResolvedValue({ kind: "ok", server: server(0) });
	mockAdd.mockResolvedValueOnce({ kind: "ok", server: server(100) }).mockResolvedValue({ kind: "error" });
	const view = await syncCamp();
	expect(view.camp.stones).toBe(130);
	expect((await book()).ops).toMatchObject([{ k: "add", n: 30, sent: { amount: 30 } }]);
});

it("the camp and the book of what the server has not heard are stored in one write (app closed in between)", async () => {
	signIn();
	const set = AsyncStorage.multiSet as jest.Mock;
	set.mockClear();
	await bankRun(9);
	expect(set).toHaveBeenCalledTimes(1);
	expect(set.mock.calls[0][0].map(([key]: [string]) => key)).toEqual(["CAMP_LEDGER_V1:u1", "CAMP_STATE_V1"]);
});

it("what the server does not take in a day stays in the book and goes the next day", async () => {
	signIn();
	mockFetch.mockResolvedValue({ kind: "ok", server: server(0) });
	mockAdd.mockResolvedValueOnce({ kind: "ok", server: server(20), granted: 20 });
	await bankRun(60);
	// nothing is lost for the player: he has all sixty and can spend them
	expect((await syncCamp()).camp.stones).toBe(60);
	mockFetch.mockResolvedValue({ kind: "ok", server: server(20) });
	await syncCamp();
	expect(mockAdd).toHaveBeenCalledTimes(1);
	at("2026-12-03T00:01:00Z");
	mockAdd.mockResolvedValue({ kind: "ok", server: server(60), granted: 40 });
	expect((await syncCamp()).camp.stones).toBe(60);
	expect(mockAdd.mock.calls.map(([n]) => n)).toEqual([60, 40]);
	expect((await book()).ops).toEqual([]);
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

it("the island pays for every coin picked up there, without a single run over the board", async () => {
	for (let i = 0; i < 40; i++) await collectRaidCoin();
	expect((await loadCamp()).stones).toBe(40);
});

it("a run plays with the camp's own purse: what it earns and spends is there at once", async () => {
	await saveCamp({ ...emptyCamp(), stones: 50, earned: 80 });
	const seen: number[] = [];
	const stop = onCampChange((change) => seen.push(change.camp.stones));
	await bankRun(3);
	await bankRun(0, 6);
	await bankRun(2, 1);
	stop();
	expect(seen).toEqual([53, 47, 48]);
	expect(await loadCamp()).toMatchObject({ stones: 48, earned: 85 });
	// more than there is cannot be spent
	expect((await bankRun(0, 500)).stones).toBe(0);
});

it("a night pays as it is survived, and the nights together pay what a finished run did", async () => {
	const nights = [];
	for (let n = 1; n <= 4; n++) nights.push(await nightPay(n));
	expect(nights.map((night) => night.coins)).toEqual([3, 3, 3, 3]);
	// the bonus of the first run of a day comes with its second night, once
	expect(nights.map((night) => night.bonus)).toEqual([0, FIRST_RUN_BONUS, 0, 0]);
	expect((await nightPay(2)).bonus).toBe(0);
	closeRun({ nights: 4, coins: 31, bonus: FIRST_RUN_BONUS });
	expect(takeRunReport()).toEqual({ nights: 4, coins: 31, bonus: FIRST_RUN_BONUS });
});

it("a finished run tells an open hub the new balance and leaves a note of what it brought", async () => {
	const seen: number[] = [];
	const stop = onCampChange((change) => seen.push(change.camp.stones));
	await earnRunStones(4);
	stop();
	expect(seen).toEqual([18]);
	expect(takeRunReport()).toEqual({ nights: 4, coins: 18, bonus: FIRST_RUN_BONUS });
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
