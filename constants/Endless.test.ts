jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createStore } from "jotai";
import { campSeason, HARSH_DAYS, SEASON_DAYS, snowy, winterDays } from "./CampCalendar";
import { MARCH_MS } from "./CampClock";
import { advanceExpedition, chart, freshFront, frontAtom, lostFront, purchaseAt, triumph, type Front } from "./CampFront";
import { edictDue, hirePrice } from "./Edict";
import { beginEndless, endlessOpen, marchOf, nextRound, roundDone, scoreOf, scoreTimes, VOWS, type Vow } from "./Endless";
import { loadEndless, noteEndless } from "./EndlessRecord";
import { connectFront, encodeFront, restoreFront } from "./FrontStorage";
import { endless } from "./i18n/endless";
import { menace, raidParty } from "./Raids";

const cave = { day: 40, cave: true, hp: { west: 0, east: 0 }, dock: 0 };
/** the war is won: the Colossus is down, and the cave behind him */
const won: Front = { ...freshFront, island: 5, days: 60, colossus: 0, detonated: true, hp: { west: 0, east: 0 }, fallen: { west: 1, east: 1 }, dock: 0, scenes: ["isle1"], known: ["foe:raider"], taught: true, coasts: { 1: cave, 2: cave, 3: cave, 4: cave } };
const reign = (vows: Vow[], over: Partial<Front> = {}): Front => ({ ...freshFront, endless: { round: 0, vows }, ...over });

describe("the way into the Endless Siege", () => {
	it("opens with the Colossus and the fifth cave, and stays open whatever comes after", () => {
		expect([freshFront, { ...won, detonated: undefined }, { ...won, colossus: 12 }, won].map(endlessOpen)).toEqual([false, false, false, true]);
		// a lost crown, a new campaign and another island do not take it back
		const lost = lostFront(won);
		expect([endlessOpen(lost), endlessOpen({ ...lost, defeated: undefined }), endlessOpen(lostFront(lost))]).toEqual([true, true, true]);
		expect(lostFront(freshFront).crowned).toBeUndefined();
	});
	it("begins from bare ground with what he has seen and learned, and with the vows he took", () => {
		const front = beginEndless(won, ["purse", "swift"]);
		expect(front).toEqual({ ...freshFront, taught: true, crowned: true, scenes: ["isle1"], known: ["foe:raider"], endless: { round: 0, vows: ["swift", "purse"] } });
		expect(beginEndless(freshFront, ["swift"])).toBe(freshFront);
		expect(restoreFront(encodeFront(front), 10)).toEqual(front);
		// a save that somebody has written into loses the reign and keeps the rest
		expect(restoreFront(JSON.stringify({ front: { ...front, days: 7, endless: { round: 0, vows: ["cheat"] } } }), 10)).toMatchObject({ days: 7, crowned: true });
	});
});

describe("round after round", () => {
	const last: Front = { ...won, endless: { round: 0, vows: ["winter"] }, days: 50, squads: [{ side: "west", archers: 4, knight: true, armour: 4 }], mounts: ["chestnut", "wolf"], guides: ["watch"], land: { cleared: 63, built: 63 } };
	it("the last cave leads to the first shore again, wild once more, with everything he has", () => {
		expect([roundDone(last), roundDone({ ...last, island: 4 }), roundDone(won)]).toEqual([true, false, false]);
		const next = nextRound(last, 777);
		expect(next).toMatchObject({ island: 1, days: 50, hp: freshFront.hp, squads: last.squads, mounts: last.mounts, guides: ["watch"], landed: 777, endless: { round: 1, vows: ["winter"] } });
		expect([next.coasts, next.colossus, next.hailed, next.land, next.detonated]).toEqual([undefined, undefined, undefined, undefined, undefined]);
		expect(chart(next).filter((it) => it.cave)).toHaveLength(0);
		expect([triumph(last), triumph(next)]).toEqual([2, 0]);
		expect(restoreFront(encodeFront(next), 800)).toEqual(next);
		expect(nextRound(won, 1)).toBe(won);
	});
	it("the reign goes along over the sea, and ends with the crown", () => {
		const sailed = advanceExpedition({ ...reign(["swift"]), boat: true }, "sail");
		expect(sailed.endless).toEqual({ round: 0, vows: ["swift"] });
		expect(lostFront(sailed).endless).toBeUndefined();
	});
	it("the dark grows with every round and every day, without an end", () => {
		const at = (round: number, days: number) => menace({ ...reign([], { days, here: 2 }), endless: { round, vows: [] } });
		expect(at(0, 0)).toBeGreaterThan(menace({ ...freshFront, here: 2 }));
		expect(at(1, 40) - at(0, 40)).toBeGreaterThanOrEqual(8);
		expect(at(0, 300)).toBeGreaterThan(at(0, 100) + 20);
		const strength = (front: Front) => { const { west, east } = raidParty(front, "ordinary"); return west.length + east.length; };
		expect(strength({ ...reign([]), here: 5, endless: { round: 2, vows: [] } })).toBeGreaterThan(strength({ ...freshFront, here: 5 }));
	});
});

describe("the vows", () => {
	it("one, two and three of them are worth 1.25, 1.5 and 2", () => {
		expect([[], ["swift"], ["swift", "purse"], [...VOWS]].map((it) => scoreTimes(it as Vow[]))).toEqual([1, 1.25, 1.5, 2]);
		expect([scoreOf(10, []), scoreOf(10, ["winter"]), scoreOf(33, ["winter", "purse"]), scoreOf(40, VOWS)]).toEqual([10, 13, 50, 80]);
	});
	it("swift shadows are at the walls a fifth sooner", () => {
		expect(MARCH_MS / marchOf(reign(["swift"]))).toBeCloseTo(1.2, 2);
		expect([marchOf(freshFront), marchOf(reign(["winter"]))]).toEqual([MARCH_MS, MARCH_MS]);
	});
	it("a harsh winter lies for five days and the year is longer by two; nobody else feels it", () => {
		const front = reign(["winter"]), year = Array.from({ length: 28 }, (_, day) => campSeason(day, winterDays(front)));
		expect(year.filter((it) => it === "winter")).toHaveLength(2 * HARSH_DAYS);
		expect(year.slice(9, 15)).toEqual(["winter", "winter", "winter", "winter", "winter", "spring"]);
		expect(year.slice(0, 14)).toEqual(year.slice(14));
		expect(Array.from({ length: 24 }, (_, day) => campSeason(day)).filter((it) => it === "winter")).toHaveLength(2 * SEASON_DAYS);
		expect([snowy({ ...front, days: 13 }), snowy({ days: 13 }), edictDue({ ...front, days: 13 })]).toEqual([true, false, true]);
	});
	it("a scant purse makes every pair of hands dearer, and the edict can still make them cheaper", () => {
		const poor = reign(["purse"]);
		expect([1, 2, 3, 6].map((n) => hirePrice(poor, n))).toEqual([2, 3, 4, 8]);
		expect([1, 2, 3, 6].map((n) => hirePrice({ ...poor, edict: "thrift" }, n))).toEqual([1, 2, 2, 5]);
		expect(purchaseAt(poor, "westShield", 4, 1, 1).squads).toHaveLength(1);
	});
	it("has its words in both languages, without long dashes", () => {
		expect(Object.keys(endless.ru).sort()).toEqual(Object.keys(endless.en).sort());
		expect(Object.values(endless.ru).join("") + Object.values(endless.en).join("")).not.toMatch(/[—–]/);
		for (const vow of VOWS) expect([endless.ru["endless.vow." + vow], endless.ru[`endless.vow.${vow}.about`]].every(Boolean)).toBe(true);
	});
});

describe("the record of the best reign", () => {
	beforeEach(() => AsyncStorage.clear());
	const day = (days: number, vows: Vow[]) => reign(vows, { days });
	it("is written every morning, and only a better score takes its place", async () => {
		expect(await noteEndless(day(9, ["swift"]), day(10, ["swift"]))).toBe(true);
		expect(await loadEndless()).toEqual({ nights: 10, score: 13, round: 0, vows: ["swift"] });
		// more nights without vows are worth less
		expect(await noteEndless(day(11, []), day(12, []))).toBe(false);
		expect(await noteEndless(day(7, [...VOWS]), day(8, [...VOWS]))).toBe(true);
		expect(await loadEndless()).toMatchObject({ nights: 8, score: 16, vows: [...VOWS] });
	});
	it("an ordinary campaign, a lost crown or a save that has just been read write nothing", async () => {
		expect(await noteEndless({ ...freshFront, days: 4 }, { ...freshFront, days: 5 })).toBe(false);
		expect(await noteEndless(day(4, []), { ...lostFront(day(5, [])), days: 5 })).toBe(false);
		expect(await noteEndless(freshFront, day(30, ["swift"]))).toBe(false);
		await AsyncStorage.setItem("SIEGE_ENDLESS_BEST_V1", "{broken");
		expect(await loadEndless()).toBeNull();
	});
});

describe("the end of the week of the reward", () => {
	const later = 1000;
	it("ends an ordinary campaign and leaves what he has won, but not a reign that has begun meanwhile", () => {
		expect(restoreFront(JSON.stringify({ front: won, resetAt: later }), later + 1)).toEqual({ ...freshFront, taught: true, crowned: true, scenes: ["isle1"], known: ["foe:raider"] });
		const running = { ...beginEndless(won, ["swift"]), days: 6 };
		expect(restoreFront(JSON.stringify({ front: running, resetAt: later }), later + 1)).toEqual(running);
	});
	it("the same while the game is open", async () => {
		const values = new Map<string, string>(), storage = { getItem: async (key: string) => values.get(key) ?? null, setItem: async (key: string, value: string) => { values.set(key, value); }, removeItem: async (key: string) => { values.delete(key); } };
		for (const [front, stays] of [[won, false], [{ ...beginEndless(won, []), days: 3 }, true]] as const) {
			const store = createStore(), connection = connectFront(store, storage);
			await connection.switchPlayer(stays ? "a" : "b");
			connection.setRewardExpiry(Date.now() - 5);
			store.set(frontAtom, front);
			connection.setRewardExpiry(0);
			expect(store.get(frontAtom).days).toBe(stays ? 3 : undefined);
			expect(endlessOpen(store.get(frontAtom))).toBe(true);
			connection.close();
		}
	});
});
