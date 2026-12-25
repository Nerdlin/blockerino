jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("./AccountSession", () => ({ getAccountSession: async () => ({ data: { session: null } }) }));
jest.mock("./Supabase", () => ({ supabase: { rpc: jest.fn() } }));

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createStore } from "jotai";
import { emptyCamp } from "./Camp";
import { frontAtom, freshFront, orderAssault, purchaseAt, type Front } from "./CampFront";
import { CAMP_SNAPSHOT_VERSION, keepSnapshot, readSnapshot, recallSnapshot, writeSnapshot, type CampSnapshot } from "./CampSnapshot";
import { loadCamp } from "./CampStore";
import { connectFront } from "./FrontStorage";
import { gaitOf, readMonarch, restingMonarch, type MonarchInput } from "./Monarch";
import { packFront, unpackFront } from "@/siege-engine/phone/bridge";

const camp = { ...emptyCamp(), stones: 41, earned: 300, levels: { wall: 4, tower: 3, fire: 2, flag: 1 }, districts: { mill: 2 }, ownedHero: ["mount:wolf"], hero: { ...emptyCamp().hero, legend: "none", mount: "wolf" } };
const garrison = purchaseAt({ ...freshFront, island: 3, days: 12, steed: "griffin", mounts: ["chestnut", "griffin"], land: { cleared: 9, built: 1 } }, "eastShield", 6, 6, 100, 311);
const marching = orderAssault(garrison, 500, "east", 370, garrison.squads![0]);
const make = (front: Front = marching): CampSnapshot => ({ v: CAMP_SNAPSHOT_VERSION, at: 1000, camp, expedition: packFront(front), monarch: restingMonarch("u1", camp.hero, front.steed), peerMonarch: null });

it("goes through JSON and comes back the very same, with a squad on the march", () => {
	const snapshot = make(), back = readSnapshot(writeSnapshot(snapshot))!;
	// nothing in it is lost or changed by JSON
	expect(JSON.parse(writeSnapshot(snapshot))).toEqual(JSON.parse(JSON.stringify(back)));
	expect(back.camp).toEqual(camp);
	const front = unpackFront(back.expedition);
	expect(front).toEqual(marching);
	expect(front.assault!.squad).toBe(front.squads![0]);
	expect(back.peerMonarch).toBeNull();
	expect(back.monarch).toMatchObject({ id: "u1", mount: "griffin", wear: { mount: "wolf" } });
});

it("is not read when it is junk or from a newer game", () => {
	expect(readSnapshot("{oops")).toBeNull();
	expect(readSnapshot(null)).toBeNull();
	expect(readSnapshot(JSON.stringify({ ...make(), v: 2 }))).toBeNull();
	expect(readSnapshot(JSON.stringify({ v: 1, camp }))).toBeNull();
});

it("brings a damaged save back", async () => {
	await AsyncStorage.clear();
	await keepSnapshot(AsyncStorage, null, make());
	expect((await recallSnapshot(AsyncStorage, null))?.camp.stones).toBe(41);
	// nothing stored is a new player, not a damaged one
	expect((await loadCamp()).stones).toBe(0);
	await AsyncStorage.setItem("CAMP_STATE_V1", "{cut off");
	expect(await loadCamp()).toMatchObject({ stones: 41, levels: { wall: 4 } });
	await AsyncStorage.setItem("CAMP_EXPEDITION_V1:guest", "{cut off");
	const store = createStore(), link = connectFront(store, AsyncStorage);
	await link.switchPlayer(null);
	expect(store.get(frontAtom)).toMatchObject({ island: 3, steed: "griffin" });
	link.close();
});

describe("a rider as plain data", () => {
	it("is repaired field by field when it comes from outside", () => {
		const rider = { ...restingMonarch("peer", camp.hero, "stag"), x: 210, speed: -11, way: -1 as const, swings: 4 };
		expect(readMonarch(JSON.parse(JSON.stringify(rider)))).toEqual({ ...rider, gait: "gallop" });
		const odd = readMonarch({ id: "peer", x: "far", speed: 900, way: 7, wear: { mount: "dragon", cape: "blue" }, ride: { stamina: 9 } })!;
		expect(odd).toMatchObject({ way: 1, speed: 40, wear: { mount: "chestnut", cape: "blue" }, ride: { stamina: 1, tired: false } });
		expect(Number.isFinite(odd.x)).toBe(true);
		expect(readMonarch(null)).toBeNull();
	});
	it("walks, gallops and stands by his speed, and an input is a handful of plain values", () => {
		expect([0, 3, -3, 12, -14].map(gaitOf)).toEqual(["idle", "walk", "walk", "gallop", "gallop"]);
		const input: MonarchInput = { seq: 7, steer: -1, sprint: true, deed: { k: "drop", coins: 3 } };
		expect(JSON.parse(JSON.stringify(input))).toEqual(input);
	});
});
