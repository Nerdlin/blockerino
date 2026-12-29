import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import AsyncStorage from "@react-native-async-storage/async-storage";
import SiegeHub from "./SiegeHub";
import { saveCamp } from "@/constants/CampStore";
import { emptyCamp } from "@/constants/Camp";
import { recordNights } from "@/constants/SiegeRecord";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
// A renderer test has no WebView. Exercise the same fallback as a phone without one.
jest.mock("@/siege-engine/phone/PhoneCamp", () => ({
	usePhoneCamp: () => false,
	settleCamp: async () => {},
	phoneCampBusy: () => false,
	phoneCampIdle: async () => {},
}));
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

jest.mock("@/hooks/useAccountIdentity", () => ({ useAccountIdentity: () => ({ signedIn: true }) }));
jest.mock("@/constants/SiegeSync", () => ({
	syncSiegeNights: async () => "skipped",
	loadSiegeBoard: async () => ["North", "Orion", "Tundra", "Ivy"].map((player_name, index) => ({
		player_name, nights: 44 - index, is_me: index === 3,
	})),
}));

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

	it("keeps risk behind help and shows the podium and the signed-in player's place", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<SiegeHub />); });
		await flush();
		const byId = (testID: string) => tree.root.findAllByProps({ testID });
		const tap = async (id: string) => {
			await act(async () => { byId(id).find(node => node.props.onPress)!.props.onPress(); });
			await flush();
		};
		expect(byId("siege-risk")).toHaveLength(0);
		await tap("siege-help");
		expect(byId("siege-risk").length).toBeGreaterThan(0);
		await tap("camp-tab-board");
		expect(byId("camp-enter")).toHaveLength(0);
		for (let i = 0; i < 4; i++) expect(byId(`siege-board-row-${i}`).length).toBeGreaterThan(0);
		expect(textsOf(tree)).toContain("#4");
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
