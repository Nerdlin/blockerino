import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import CampLife from "./CampLife";
import CampScene from "./CampScene";
import SiegeCampStrip from "./game/SiegeCampStrip";
import { emptyCamp } from "@/constants/Camp";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/CampStore", () => ({ loadCamp: async () => ({ stones: 0, earned: 30, levels: { wall: 2, tower: 2, fire: 1, flag: 0 }, styles: { wall: "classic", tower: "classic", fire: "classic", flag: "classic" }, ownedStyles: [] }) }));

const actors = (tree: TestRenderer.ReactTestRenderer) => {
	const layer = tree.root.findAll((node) => node.props?.testID === "camp-life" && typeof node.type === "string")[0];
	return layer ? layer.children.length : -1;
};
const flush = async () => {
	for (let i = 0; i < 4; i++) await act(async () => { await Promise.resolve(); });
};

describe("people and monsters of the camp", () => {
	const camp = { earned: 24, levels: { wall: 2, tower: 1, fire: 0, flag: 0 } };

	it("fills the camp with villagers, guards and archers by how far it has come", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampLife camp={camp} scale={4} />);
		});
		// 2 villagers (24 stones), 1 knight (wall 2), 1 archer (tower 1), no monsters by day
		expect(actors(tree)).toBe(2 + 1 + 1);
		await act(async () => tree.unmount());
	});

	it("gathers monsters as the night nears and sends one more at the wall when it falls", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampLife camp={camp} scale={4} threat={0.2} />);
		});
		const calm = actors(tree);
		await act(async () => {
			tree.update(<CampLife camp={camp} scale={4} threat={0.95} />);
		});
		const near = actors(tree);
		expect(near).toBeGreaterThan(calm);
		await act(async () => {
			tree.update(<CampLife camp={camp} scale={4} threat={0.95} surge={1} />);
		});
		expect(actors(tree)).toBe(near + 1);
		await act(async () => tree.unmount());
	});

	it("draws nothing when the device is weak", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampLife camp={camp} scale={4} lively={false} threat={1} />);
		});
		expect(actors(tree)).toBe(-1);
		await act(async () => tree.unmount());
	});

	it("is part of the camp scene, and can be switched off there", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampScene levels={{ ...emptyCamp().levels, wall: 1 }} earned={9} width={256} />);
		});
		expect(tree.root.findAll((node) => node.props?.testID === "camp-life").length).toBeGreaterThan(0);
		await act(async () => {
			tree.update(<CampScene levels={{ ...emptyCamp().levels, wall: 1 }} earned={9} width={256} lively={false} />);
		});
		expect(tree.root.findAll((node) => node.props?.testID === "camp-life").length).toBe(0);
		await act(async () => tree.unmount());
	});
});

describe("the camp above the board in Siege", () => {
	it("shows the player's own camp with the night coming", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<SiegeCampStrip nights={2} movesToNight={1} surge={0} width={350} />);
		});
		await flush();
		expect(tree.root.findAll((node) => node.props?.testID === "siege-camp-strip").length).toBeGreaterThan(0);
		expect(tree.root.findAll((node) => node.props?.testID === "camp-scene").length).toBeGreaterThan(0);
		await act(async () => tree.unmount());
	});
});
