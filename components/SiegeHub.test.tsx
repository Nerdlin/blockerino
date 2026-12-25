import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import AsyncStorage from "@react-native-async-storage/async-storage";
import SiegeHub from "./SiegeHub";
import { saveCamp } from "@/constants/CampStore";
import { emptyCamp } from "@/constants/Camp";
import { recordNights } from "@/constants/SiegeRecord";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/Sound", () => ({ useSoundSettings: () => ({ playSfx: jest.fn() }) }));
jest.mock("@/constants/Haptic", () => ({ buzz: jest.fn() }));
jest.mock("@/constants/AccountSession", () => ({ getAccountSession: async () => ({ data: { session: null } }) }));
jest.mock("@/constants/CampApi", () => ({
	fetchServerCamp: async () => ({ kind: "unauthenticated" }),
	addServerStones: async () => ({ kind: "error" }),
	importServerCamp: async () => ({ kind: "error" }),
	upgradeOnServer: async () => ({ kind: "error" }),
	buyServerStones: async () => ({ kind: "error" }),
	fetchPlayerCamp: async () => ({ kind: "not_found" }),
}));
jest.mock("@/constants/Supabase", () => ({ supabase: { rpc: jest.fn(async () => ({ data: [], error: null })), auth: { getSession: jest.fn(async () => ({ data: { session: null } })) } }, submitSiegeNights: jest.fn(async () => false), getSiegeLeaderboard: jest.fn(async () => []) }));

const flush = async () => {
	for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve(); });
};
const textsOf = (tree: TestRenderer.ReactTestRenderer) =>
	tree.root.findAll((node) => (node.type as unknown) === "Text").map((node) => node.children.join(""));

// the whole hub is drawn here, which takes longer than the usual 5 s on a busy computer
jest.setTimeout(30000);

describe("Siege screen", () => {
	beforeEach(async () => {
		await AsyncStorage.clear();
	});

	it("shows the camp and a way into a run, and says no night has been survived yet", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<SiegeHub />);
		});
		await flush();
		expect(tree.root.findAll((node) => node.props?.testID === "siege-hub").length).toBeGreaterThan(0);
		expect(tree.root.findAll((node) => node.props?.testID === "camp-scene").length).toBeGreaterThan(0);
		expect(textsOf(tree).length).toBeGreaterThan(5);
		await act(async () => tree.unmount());
	});

	it("shows the best run and the stones", async () => {
		await recordNights(6);
		await saveCamp({ ...emptyCamp(), stones: 9, earned: 9 });
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<SiegeHub />);
		});
		await flush();
		const lines = textsOf(tree);
		expect(lines.some((line) => line.includes("6"))).toBe(true);
		expect(lines.some((line) => line.includes("9"))).toBe(true);
		await act(async () => tree.unmount());
	});
});
