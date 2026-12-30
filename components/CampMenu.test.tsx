import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { View } from "react-native";
import CampMenu from "./CampMenu";
import CampScene from "./CampScene";
import { loadCamp, saveCamp } from "@/constants/CampStore";
import { emptyCamp } from "@/constants/Camp";
import { createStore, Provider } from "jotai";
import { freshFront, frontAtom } from "@/constants/CampFront";
import { flushAchievementProgress, recordAchievementProgress } from "@/constants/Achievements";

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
const mockSession = jest.fn(async () => ({ data: { session: null } as { session: { user: { id: string } } | null } }));
jest.mock("@/constants/AccountSession", () => ({ getAccountSession: () => mockSession() }));
const mockFetchCamp = jest.fn(async () => ({ kind: "unauthenticated" } as { kind: string; server?: unknown }));
const mockBuy = jest.fn();
jest.mock("@/constants/CampApi", () => ({
	fetchServerCamp: () => mockFetchCamp(),
	addServerStones: jest.fn(async () => ({ kind: "error" })),
	importServerCamp: jest.fn(async () => ({ kind: "error" })),
	upgradeOnServer: jest.fn(async () => ({ kind: "error" })),
	buyServerStones: (n: number) => mockBuy(n),
	fetchPlayerCamp: jest.fn(async () => ({ kind: "not_found" })),
}));


const flush = async () => {
	for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve(); });
};
const textsOf = (tree: TestRenderer.ReactTestRenderer) =>
	tree.root.findAll((node) => (node.type as unknown) === "Text").map((node) => node.children.join(""));
const pressIn = (tree: TestRenderer.ReactTestRenderer, testID: string) => {
	const holder = tree.root.findAll((node) => node.props?.testID === testID)[0];
	const target = holder.findAll((node) => typeof node.props?.onPress === "function" || typeof node.props?.onClick === "function")[0];
	return target.props.onPress ?? target.props.onClick;
};

// the first test of the file also pays for loading the whole scene
jest.setTimeout(20000);

describe("camp screen", () => {
	beforeEach(async () => {
		await AsyncStorage.clear();
		mockSession.mockResolvedValue({ data: { session: null } });
		mockFetchCamp.mockResolvedValue({ kind: "unauthenticated" });
		mockBuy.mockReset();
	});

	const has = (tree: TestRenderer.ReactTestRenderer, id: string) => tree.root.findAll((node) => node.props?.testID === id).length > 0;
	const open = async (tree: TestRenderer.ReactTestRenderer, id: string) => {
		await act(async () => { pressIn(tree, id)(); });
		await flush();
	};

	it("keeps the camp scene mounted in every room, telling it when it is out of sight, so the music goes on", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<CampMenu />); });
		await flush();
		const scene = () => tree.root.findByType(CampScene);
		const first = scene().instance ?? scene().children[0];
		for (const [id, hidden] of [["hero", true], ["chronicle", true], ["board", true], ["camp", false]] as const) {
			await open(tree, "camp-tab-" + id);
			expect(scene().props.hubHidden).toBe(hidden);
			expect(scene().instance ?? scene().children[0]).toBe(first);
		}
		await act(async () => tree.unmount());
	});

	it("opens camp with four tabs and links directly to the bonus memo", async () => {
		await saveCamp({ ...emptyCamp(), stones: 7, earned: 7 });
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampMenu />);
		});
		await flush();
		expect(textsOf(tree).some((line) => line.includes("7"))).toBe(true);
		for (const id of ["camp", "hero", "chronicle", "board"]) expect(has(tree, `camp-tab-${id}`)).toBe(true);
		for (const id of ["camp-bonuses", "camp-hero", "camp-looks", "camp-tab-build", "camp-building-wall", "camp-district-mill"]) expect(has(tree, id)).toBe(false);
		expect(has(tree, "camp-scene")).toBe(true);
		// Only the selected page mounts.
		await open(tree, "fold-memo-head");
		expect(has(tree, "camp-bonuses")).toBe(true);
		await open(tree, "camp-tab-hero");
		expect([has(tree, "camp-bonuses"), has(tree, "camp-hero")]).toEqual([false, true]);
		await open(tree, "camp-tab-chronicle");
		expect(has(tree, "camp-chronicle")).toBe(true);
		expect(has(tree, "camp-hero")).toBe(false);
		await act(async () => tree.unmount());
	});

	it("says which walls hold the bonus down, and when all of them count", async () => {
		await saveCamp({ ...emptyCamp(), stones: 1, earned: 90, levels: { wall: 3, tower: 1, fire: 2, flag: 0 } });
		const store = createStore();
		store.set(frontAtom, { ...freshFront, heights: { west: 3, east: 1 } });
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<Provider store={store}><CampMenu /></Provider>); });
		await flush();
		await open(tree, "fold-memo-head");
		const state = (id: string) => tree.root.findAll((node) => node.props?.testID === `camp-bonus-${id}-state`)[0].props.children;
		expect(state("wall")).toMatch(/1 .*3.*1/);
		expect(state("tower")).toMatch(/1/);
		await act(async () => store.set(frontAtom, { ...freshFront, heights: { west: 3, east: 3 } }));
		expect(state("wall")).toMatch(/3$/);
		await act(async () => tree.unmount());
	});

	it("tells of four kinds in the memo: walls, towers, the hall and the farms, and not the banner", async () => {
		await saveCamp({ ...emptyCamp(), stones: 1, earned: 90, levels: { wall: 3, tower: 1, fire: 2, flag: 4 }, districts: { mill: 2, forge: 1 } });
		const store = createStore();
		store.set(frontAtom, { ...freshFront, land: { cleared: 63, built: 1 } });
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<Provider store={store}><CampMenu /></Provider>); });
		await flush();
		await open(tree, "fold-memo-head");
		for (const id of ["wall", "tower", "fire", "farm"]) expect(has(tree, `camp-bonus-${id}`)).toBe(true);
		expect(has(tree, "camp-bonus-flag")).toBe(false);
		expect(has(tree, "thumb-farm")).toBe(true);
		// the outer farm of level 1 holds the mill of level 2 down
		expect(textsOf(tree).some((line) => line.includes("+10%"))).toBe(true);
		// the farm by the castle is told with the farms, not among the yards
		const yards = tree.root.findAll((node) => node.props?.testID === "camp-bonus-yards")[0];
		expect(yards.findAll((node) => (node.type as unknown) === "Text").map((node) => node.children.join("")).join(" ")).not.toMatch(/Farm /);
		await act(async () => tree.unmount());
	});

	it("opens a Legend by its deed alone: no coin buys it, and a won one is put on", async () => {
		await saveCamp({ ...emptyCamp(), stones: 5000, earned: 5000 });
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<CampMenu />); });
		await flush();
		await open(tree, "camp-tab-hero");
		for (const id of ["silver", "fire", "frost", "toxic", "void", "sun"]) expect(has(tree, `camp-hero-legend-${id}`)).toBe(true);
		for (const id of ["camp-hero-legend-none", "camp-hero-mount", "camp-hero-cape"]) expect(has(tree, id)).toBe(false);
		await open(tree, "camp-hero-legend-frost");
		expect((await loadCamp()).stones).toBe(5000);
		expect(await AsyncStorage.getItem("CAMP_LEGEND_V1")).toBeNull();
		await act(async () => { await recordAchievementProgress({ siegeSnowNights: 3 }); await flushAchievementProgress(); });
		await flush();
		await open(tree, "camp-hero-legend-frost");
		expect(await AsyncStorage.getItem("CAMP_LEGEND_V1")).toBe("frost");
		expect((await loadCamp()).stones).toBe(5000);
		await act(async () => tree.unmount());
	});

	it("keeps the rating in a room of its own", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<CampMenu board={<View testID="the-rating" />} />); });
		await flush();
		expect(has(tree, "the-rating")).toBe(false);
		await open(tree, "camp-tab-board");
		expect([has(tree, "the-rating"), has(tree, "fold-memo")]).toEqual([true, false]);
		await act(async () => tree.unmount());
	});

	it("buys the look of one building with stones, wears it and keeps it", async () => {
		await saveCamp({ ...emptyCamp(), stones: 40, earned: 40 });
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampMenu />);
		});
		await flush();
		// Building looks share the hero tab.
		expect(has(tree, "camp-looks")).toBe(false);
		await open(tree, "camp-tab-hero");
		await open(tree, "fold-looks-head");
		expect(tree.root.findAll((node) => node.props?.testID === "camp-looks").length).toBeGreaterThan(0);
		for (const id of ["wall", "tower", "fire", "flag"]) {
			expect(tree.root.findAll((node) => node.props?.testID === `camp-looks-${id}`).length).toBeGreaterThan(0);
		}
		// not enough for the tower's ember look (30): 40 stones buy one, then the next is too dear
		await act(async () => {
			await pressIn(tree, "camp-look-tower-ember")();
		});
		await flush();
		let saved = await loadCamp();
		expect(saved.styles).toEqual({ wall: "classic", tower: "ember", fire: "classic", flag: "classic" });
		expect(saved.ownedStyles).toEqual(["tower:ember"]);
		expect(saved.stones).toBe(10);
		await act(async () => {
			await pressIn(tree, "camp-look-wall-ember")();
		});
		await flush();
		expect((await loadCamp()).ownedStyles).toEqual(["tower:ember"]);
		// back to classic, then the owned look again at no cost
		await act(async () => {
			await pressIn(tree, "camp-look-tower-classic")();
		});
		await flush();
		expect((await loadCamp()).styles.tower).toBe("classic");
		await act(async () => {
			await pressIn(tree, "camp-look-tower-ember")();
		});
		await flush();
		saved = await loadCamp();
		expect(saved.styles.tower).toBe("ember");
		expect(saved.stones).toBe(10);
		await act(async () => tree.unmount());
	});

	it("opens the camp first; the way to the board stands under it", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampMenu sortie={<View testID="way-to-the-board" />} />);
		});
		await flush();
		expect(tree.root.findAll((node) => node.props?.testID === "way-to-the-board").length).toBeGreaterThan(0);
		expect(tree.root.findAll((node) => node.props?.testID === "camp-fullscreen").length).toBe(0);
		await act(async () => { pressIn(tree, "camp-enter")(); });
		expect(tree.root.findAll((node) => node.props?.testID === "camp-fullscreen").length).toBeGreaterThan(0);
		await act(async () => tree.unmount());
	});
});

describe("camp screen of a signed-in player", () => {
	const server = (stones: number, boughtToday = 0) => ({ camp: { stones, earned: 30, levels: { wall: 0, tower: 0, fire: 0, flag: 0 }, styles: { wall: "classic", tower: "classic", fire: "classic", flag: "classic" }, ownedStyles: [] }, boughtToday, buyLimit: 3, stonePrice: 150 });

	beforeEach(async () => {
		await AsyncStorage.clear();
		mockSession.mockResolvedValue({ data: { session: { user: { id: "u1" } } } });
		mockFetchCamp.mockResolvedValue({ kind: "ok", server: server(5) });
		mockBuy.mockReset();
	});

	it("offers a stone for coins, with the price and what is left of the day", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampMenu />);
		});
		await flush();
		expect(tree.root.findAll((node) => node.props?.testID === "camp-buy-stone").length).toBeGreaterThan(0);
		const lines = textsOf(tree);
		expect(lines.some((line) => line.includes("150"))).toBe(true);
		await act(async () => tree.unmount());
	});

	it("buys a stone through the server when the button is pressed", async () => {
		mockBuy.mockResolvedValue({ kind: "ok", server: server(6, 1), coins: 850 });
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampMenu />);
		});
		await flush();
		const press = pressIn(tree, "camp-buy-stone");
		await act(async () => {
			await press();
		});
		await flush();
		expect(mockBuy).toHaveBeenCalledWith(1);
		await act(async () => tree.unmount());
	});

	it("does not offer coins to a guest", async () => {
		mockSession.mockResolvedValue({ data: { session: null } });
		mockFetchCamp.mockResolvedValue({ kind: "unauthenticated" });
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampMenu />);
		});
		await flush();
		expect(tree.root.findAll((node) => node.props?.testID === "camp-buy-stone").length).toBe(0);
		await act(async () => tree.unmount());
	});
});
