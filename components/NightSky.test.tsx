import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Provider, createStore } from "jotai";
import { nightDepthAtom } from "@/hooks/useAppState";
import NightSky from "./NightSky";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

function render(depth: number, light = false) {
	const store = createStore();
	store.set(nightDepthAtom, depth);
	let tree!: TestRenderer.ReactTestRenderer;
	act(() => {
		tree = TestRenderer.create(
			<Provider store={store}>
				<NightSky light={light} />
			</Provider>
		);
	});
	return { tree, store };
}

// the layer holds the veil plus one child per star; look at the real view, not the component that wraps it
const countStars = (tree: TestRenderer.ReactTestRenderer) => {
	const layer = tree.root.findAll((node) => node.props?.testID === "night-sky" && typeof node.type === "string")[0];
	return layer ? layer.children.length - 1 : 0;
};

describe("night sky layer", () => {
	beforeEach(() => jest.useFakeTimers());
	afterEach(() => jest.useRealTimers());

	it("draws nothing by day", () => {
		const { tree } = render(0);
		expect(tree.toJSON()).toBeNull();
		act(() => tree.unmount());
	});

	it("draws the veil and stars once the night begins, and more stars as it deepens", () => {
		const { tree, store } = render(0.25);
		const early = tree.root.findAll((node) => node.props?.testID === "night-sky");
		expect(early.length).toBeGreaterThan(0);
		const first = countStars(tree);
		act(() => {
			store.set(nightDepthAtom, 1);
		});
		act(() => {
			jest.advanceTimersByTime(1000);
		});
		expect(countStars(tree)).toBeGreaterThan(first);
		act(() => tree.unmount());
	});

	it("comes back to daylight when the run ends", () => {
		const { tree, store } = render(1);
		expect(tree.toJSON()).not.toBeNull();
		act(() => {
			store.set(nightDepthAtom, 0);
		});
		expect(tree.toJSON()).toBeNull();
		act(() => tree.unmount());
	});

	it("keeps fewer stars on weak devices", () => {
		const full = render(1, false);
		const light = render(1, true);
		expect(countStars(light.tree)).toBeLessThan(countStars(full.tree));
		act(() => full.tree.unmount());
		act(() => light.tree.unmount());
	});
});
