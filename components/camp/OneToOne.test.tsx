import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { StyleSheet } from "react-native";
import { GRID, GRID_CELL } from "@/constants/GridArt";
import { SIZE } from "@/constants/SceneScale";
import { CoastArt } from "../Coast";
import { FrontArt } from "../FrontArt";
import { Detail, IslandArt, Swallow } from "../IslandArt";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

// A scale of eight is one screen pixel to a pixel of the grid: whatever is drawn one to one has the size of its file then.
const SCALE = GRID_CELL;
/** the size of every picture drawn */
function sizes(node: React.ReactElement) {
	let tree!: ReactTestRenderer;
	act(() => { tree = create(node); });
	const found = tree.root.findAll(n => typeof n.type === "string" && !!n.props.source).map(n => { const s = StyleSheet.flatten(n.props.style) as { width: number; height: number }; return [s.width, s.height]; });
	act(() => tree.unmount());
	return found;
}
const whole = (name: string) => { const { w, h, frames } = GRID[name]!; return [w * frames, h]; };

it.each([
	["prop-beacon", <CoastArt key="a" id={4} h={SIZE.beacon * SCALE} />], ["prop-gate", <CoastArt key="b" id={5} h={GRID["prop-gate"]!.h} />], ["dog", <CoastArt key="c" id={6} h={SIZE.dog * SCALE} />],
	["prop-anvil", <FrontArt key="d" name="anvil" height={1.8 * SCALE} scale={SCALE} />], ["prop-bomb", <FrontArt key="e" name="bomb" height={5 * SCALE} scale={SCALE} />],
	["prop-berries", <FrontArt key="f" name="berries" height={3.75 * SCALE} />], ["prop-stake", <IslandArt key="g" wild id={5} x={0} h={4} scale={SCALE} />],
	["prop-chest-shut", <Detail key="h" id={7} x={0} h={2.8} scale={SCALE} />], ["prop-chest-open", <Detail key="i" id={8} x={0} h={3.1} scale={SCALE} />],
	["prop-swallow", <Swallow key="j" scale={.5 * SCALE} cell={SCALE} />],
])("draws %s a pixel to a pixel", (name, node) => {
	const [[w, h]] = sizes(node);
	expect(w).toBeCloseTo(whole(name)[0], 5);
	expect(h).toBeCloseTo(whole(name)[1], 5);
});
