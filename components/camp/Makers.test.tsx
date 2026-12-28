jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { STANDS } from "@/constants/CampWorld";
import { GridThing } from "./GridArt";
import { homeMs, Shop, SOLD_STROKES, STROKE_MS } from "./Makers";

jest.useFakeTimers();
const shop = (left: number, away = false) => <Shop tool="hammer" left={left} x={STANDS.hammer.x} away={away} scale={8} quiet={false} />;
const has = (tree: TestRenderer.ReactTestRenderer, id: string) => tree.root.findAll((it) => it.props.testID === id).length > 0;
const frame = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAllByType(GridThing).find((it) => it.props.name === "maker-hammer")!.props.frame;
const step = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });

it("keeps the master between his pennant and his counter by day, and at work once a tool is sold", async () => {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(shop(0)); });
	expect(tree.root.findAllByType(GridThing).map((it) => it.props.name)).toEqual(["pennant-hammer", "maker-hammer", "stall-hammer"]);
	expect(frame(tree)).toBe(0);
	await act(async () => { tree.update(shop(1)); });
	const seen = [frame(tree)];
	for (let i = 1; i < SOLD_STROKES; i++) { await step(STROKE_MS); seen.push(frame(tree)); }
	expect(seen).toEqual([1, 0, 1, 0, 1, 0]);
	await act(async () => tree.unmount());
});

it("sends him into the hall at an alarm and back to his stall after it", async () => {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(shop(2)); });
	await act(async () => { tree.update(shop(2, true)); });
	expect([has(tree, "maker-hammer"), has(tree, "maker-runs-hammer"), has(tree, "stall-hammer")]).toEqual([false, true, true]);
	await step(homeMs("hammer") + 50);
	expect([has(tree, "maker-hammer"), has(tree, "maker-runs-hammer")]).toEqual([false, false]);
	await act(async () => { tree.update(shop(2)); });
	expect(has(tree, "maker-runs-hammer")).toBe(true);
	await step(homeMs("hammer") + 50);
	expect([has(tree, "maker-hammer"), has(tree, "maker-runs-hammer")]).toEqual([true, false]);
	await act(async () => tree.unmount());
});
