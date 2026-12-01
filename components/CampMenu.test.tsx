import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import AsyncStorage from "@react-native-async-storage/async-storage";
import CampMenu from "./CampMenu";
import { loadCamp, saveCamp } from "@/constants/CampStore";
import { emptyCamp } from "@/constants/Camp";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/Sound", () => ({ useSoundSettings: () => ({ playSfx: jest.fn() }) }));
jest.mock("@/constants/Haptic", () => ({ buzz: jest.fn() }));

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

describe("camp screen", () => {
	beforeEach(async () => {
		await AsyncStorage.clear();
	});

	it("shows the stones and the four buildings of a camp", async () => {
		await saveCamp({ ...emptyCamp(), stones: 7, earned: 7 });
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampMenu onPlaySiege={() => {}} />);
		});
		await flush();
		expect(textsOf(tree).some((line) => line.includes("7"))).toBe(true);
		for (const id of ["wall", "tower", "fire", "flag"]) {
			expect(tree.root.findAll((node) => node.props?.testID === `camp-building-${id}`).length).toBeGreaterThan(0);
		}
		expect(tree.root.findAll((node) => node.props?.testID === "camp-scene").length).toBeGreaterThan(0);
		await act(async () => tree.unmount());
	});

	it("builds a level when the stones cover it, and saves it", async () => {
		await saveCamp({ ...emptyCamp(), stones: 10, earned: 10 });
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampMenu onPlaySiege={() => {}} />);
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
			tree = TestRenderer.create(<CampMenu onPlaySiege={() => {}} />);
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

	it("starts a Siege run from the camp", async () => {
		const onPlay = jest.fn();
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampMenu onPlaySiege={onPlay} />);
		});
		await flush();
		const buttons = tree.root.findAll((node) => typeof node.props?.onClick === "function" && node.props.onClick === onPlay);
		expect(buttons.length).toBeGreaterThan(0);
		await act(async () => tree.unmount());
	});
});
