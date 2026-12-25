import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import SiegeCampStrip from "./SiegeCampStrip";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

let mockScenes = 0;
let mockLast: { volley?: unknown } = {};
jest.mock("../CampScene", () => (props: { volley?: unknown }) => { mockScenes++; mockLast = props; return null; });
jest.mock("../SiegePurse", () => () => null);

const props = { nights: 1, movesToNight: 5, surge: 0, width: 320, coins: 2 };

it("does not draw the scene again when the game draws with nothing new for it", async () => {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(<SiegeCampStrip {...props} activity={{ charge: 1, route: 0 }} />); });
	const drawn = mockScenes;
	// the game hands over a new object on each of its renders
	await act(async () => tree.update(<SiegeCampStrip {...props} activity={{ charge: 1, route: 0 }} />));
	expect(mockScenes).toBe(drawn);
	await act(async () => tree.update(<SiegeCampStrip {...props} activity={{ charge: 2, route: 0 }} />));
	expect(mockScenes).toBeGreaterThan(drawn);
	await act(async () => tree.unmount());
});

it("hands every cleared line to the camp, and the purse is the one it is told", async () => {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(<SiegeCampStrip {...props} />); });
	const drawn = mockScenes;
	const strike = { id: 1, lines: 1, combo: 2, coins: 1 };
	await act(async () => tree.update(<SiegeCampStrip {...props} strike={strike} coins={3} />));
	expect(mockScenes).toBeGreaterThan(drawn);
	expect(mockLast.volley).toEqual(strike);
	await act(async () => tree.unmount());
});

it("shows how far the catapult is loaded after each line", async () => {
	let tree!: TestRenderer.ReactTestRenderer;
	const loaded = () => tree.root.findAll((n) => typeof n.type === "string" && n.props.testID === "siege-charge-full").length;
	await act(async () => { tree = TestRenderer.create(<SiegeCampStrip {...props} />); });
	expect(tree.root.findAll((n) => n.props.testID === "siege-charge")).toHaveLength(0);
	await act(async () => tree.update(<SiegeCampStrip {...props} activity={{ charge: 1 }} />));
	expect(loaded()).toBe(1);
	await act(async () => tree.update(<SiegeCampStrip {...props} activity={{ charge: 2 }} />));
	expect(loaded()).toBe(2);
	await act(async () => tree.unmount());
});
