import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { View } from "react-native";
import CampMenu from "./CampMenu";
import { loadCamp, saveCamp } from "@/constants/CampStore";
import { emptyCamp } from "@/constants/Camp";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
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

	it("shows the stones and the four buildings of a camp", async () => {
		await saveCamp({ ...emptyCamp(), stones: 7, earned: 7 });
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampMenu />);
		});
		await flush();
		expect(textsOf(tree).some((line) => line.includes("7"))).toBe(true);
		for (const id of ["wall", "tower", "fire", "flag"]) {
			expect(tree.root.findAll((node) => node.props?.testID === `camp-building-${id}`).length).toBeGreaterThan(0);
		}
		expect(tree.root.findAll((node) => node.props?.testID === "camp-scene").length).toBeGreaterThan(0);
		await act(async () => tree.unmount());
	});

	it("buys the look of one building with stones, wears it and keeps it", async () => {
		await saveCamp({ ...emptyCamp(), stones: 40, earned: 40 });
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampMenu />);
		});
		await flush();
		// the looks are on their own tab
		expect(tree.root.findAll((node) => node.props?.testID === "camp-looks").length).toBe(0);
		const tab = tree.root.findAll((node) => typeof node.props?.onPress === "function" && node.findAll((inner) => (inner.type as unknown) === "Text" && /Looks|Облики/.test(inner.children.join(""))).length > 0)[0];
		await act(async () => {
			tab.props.onPress();
		});
		await flush();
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

	it("builds a level when the stones cover it, and saves it", async () => {
		await saveCamp({ ...emptyCamp(), stones: 10, earned: 10 });
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampMenu />);
		});
		await flush();
		const press = pressIn(tree, "camp-building-wall");
		await act(async () => {
			await press();
		});
		await flush();
		const camp = await loadCamp();
		expect(camp.levels.wall).toBe(1);
		expect(camp.stones).toBe(6);
		await act(async () => tree.unmount());
	});

	it("does not build what the stones do not cover", async () => {
		await saveCamp({ ...emptyCamp(), stones: 2, earned: 2 });
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampMenu />);
		});
		await flush();
		const press = pressIn(tree, "camp-building-tower");
		await act(async () => {
			await press();
		});
		await flush();
		const camp = await loadCamp();
		expect(camp.levels.tower).toBe(0);
		expect(camp.stones).toBe(2);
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
