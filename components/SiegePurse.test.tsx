import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import SiegePurse, { fullness, heapOf } from "./SiegePurse";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const draw = (coins: number) => {
	let tree!: TestRenderer.ReactTestRenderer;
	act(() => { tree = TestRenderer.create(<SiegePurse coins={coins} />); });
	return tree;
};
const count = (tree: TestRenderer.ReactTestRenderer, id: string) => tree.root.findAll((node) => typeof node.type === "string" && node.props.testID === id).length;

test("the first coins are seen one for one, and the heap never shrinks as more come", () => {
	expect([0, 1, 2, 3, 4, 5, 6].map(heapOf)).toEqual([0, 1, 2, 3, 4, 5, 6]);
	let last = 0;
	for (let n = 0; n < 2000; n++) {
		expect(heapOf(n)).toBeGreaterThanOrEqual(last);
		last = heapOf(n);
	}
	expect(last).toBe(19);
	expect([0, 3, 4, 19, 20, 900].map(fullness)).toEqual([0, 0, 1, 1, 2, 2]);
});

test("the pouch fills and empties with the coins and always tells their number", () => {
	const tree = draw(0);
	expect(count(tree, "purse-coin")).toBe(0);
	act(() => tree.update(<SiegePurse coins={3} />));
	expect(count(tree, "purse-coin")).toBe(3);
	act(() => tree.update(<SiegePurse coins={498} />));
	expect(count(tree, "purse-coin")).toBe(19);
	expect(tree.root.findAll((node) => (node.type as unknown) === "Text" && node.props.testID === "purse-number")[0].children.join("")).toBe("498");
	act(() => tree.update(<SiegePurse coins={1} denied={1} />));
	expect(count(tree, "purse-coin")).toBe(1);
	act(() => tree.unmount());
});

test("a coin past the count still falls into the pouch, and up to four gems lie at the bottom", () => {
	const tree = draw(498);
	expect(count(tree, "purse-passing")).toBe(0);
	act(() => tree.update(<SiegePurse coins={499} gems={2} />));
	expect(count(tree, "purse-passing")).toBe(1);
	expect(count(tree, "purse-gem")).toBe(2);
	act(() => tree.update(<SiegePurse coins={499} gems={9} />));
	expect(count(tree, "purse-gem")).toBe(4);
	act(() => tree.unmount());
});
