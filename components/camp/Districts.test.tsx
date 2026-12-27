import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import fs from "fs";
import path from "path";
import { GRID_CELL } from "@/constants/GridArt";
import { SIZE } from "@/constants/SceneScale";
import { District, districtWidth } from "./Districts";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
require("react-native-reanimated").setUpTests();

const IDS = ["mill", "forge", "range"] as const;
const LEVELS = [1, 2, 3];
const SCALE = 10;

/** width and height of a PNG, from its header */
const sizeOf = (name: string) => {
	const data = fs.readFileSync(path.join(__dirname, "../../assets/camp", name + ".png"));
	return { w: data.readUInt32BE(16), h: data.readUInt32BE(20) };
};

function render(id: (typeof IDS)[number], level: number, live: boolean, night = false) {
	let tree!: TestRenderer.ReactTestRenderer;
	act(() => { tree = TestRenderer.create(<District id={id} level={level} scale={SCALE} left={5} live={live} night={night} />); });
	return tree;
}
const all = (tree: TestRenderer.ReactTestRenderer, id: string) => tree.root.findAll((n) => n.props.testID === id && typeof n.type === "string");
const flat = (style: unknown): Record<string, any> => Object.assign({}, ...[style].flat(9).filter(Boolean));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it("draws all nine with the proportions of their art, standing on the ground row", () => {
	for (const id of IDS) for (const level of LEVELS) {
		const tree = render(id, level, false);
		const style = flat(all(tree, "district-" + id)[0].props.style);
		const art = sizeOf(`${id}-${level}`);
		expect(Math.abs(style.width / style.height / (art.w / art.h) - 1)).toBeLessThan(0.02);
		expect(style.top + style.height).toBeCloseTo(24 * SCALE);
		expect(style.left).toBe(5 * SCALE);
		expect(districtWidth(id, level) * SCALE).toBeCloseTo(style.width);
		// a house is as high as its size, to half a pixel of the grid; only sails and smoke add to it
		expect(style.height).toBeGreaterThanOrEqual((SIZE.house(level) - 1 / 16) * SCALE);
		expect(style.width).toBeCloseTo(art.w / GRID_CELL * SCALE);
		act(() => tree.unmount());
	}
});

it("stands still when it is not live", () => {
	for (const id of IDS) for (const level of LEVELS) {
		const tree = render(id, level, false);
		for (const part of ["district-sails", "district-frames", "district-smoke"]) expect(all(tree, part)).toHaveLength(0);
		act(() => tree.unmount());
	}
});

it("moves what each level has to move", () => {
	const count = (id: (typeof IDS)[number], level: number) => {
		const tree = render(id, level, true);
		const found = [all(tree, "district-sails").length, all(tree, "district-frames").length, all(tree, "district-smoke").length];
		act(() => tree.unmount());
		return found;
	};
	expect(LEVELS.map((n) => count("mill", n))).toEqual([[0, 0, 0], [1, 0, 0], [1, 0, 0]]);
	expect(LEVELS.map((n) => count("forge", n))).toEqual([[0, 1, 4], [0, 1, 4], [0, 1, 4]]);
	expect(LEVELS.map((n) => count("range", n))).toEqual([[0, 0, 0], [0, 1, 0], [0, 1, 0]]);
});

it("turns the sails frame by frame", () => {
	const tree = render("mill", 2, true);
	const shift = () => {
		const image = all(tree, "district-sails")[0].findAll((n) => !!n.props.jestAnimatedStyle)[0];
		const { getAnimatedStyle } = require("react-native-reanimated");
		return getAnimatedStyle(image).transform[0].translateX as number;
	};
	act(() => { jest.advanceTimersByTime(50); });
	const first = shift();
	act(() => { jest.advanceTimersByTime(600); });
	expect(shift()).toBeLessThan(first);
	act(() => tree.unmount());
});

it("lights a mill window only by night where the art has none lit", () => {
	for (const [night, windows] of [[false, 0], [true, 1]] as const) {
		const tree = render("mill", 1, false, night);
		expect(all(tree, "district-window")).toHaveLength(windows);
		act(() => tree.unmount());
	}
});
