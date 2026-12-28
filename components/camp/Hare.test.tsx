jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import type { SharedValue } from "react-native-reanimated";
import { FLIGHT_MS, HIDE_MS } from "@/constants/Hare";
import { Meadow } from "./Hare";

jest.useFakeTimers();
const sv = (value: number) => ({ value }) as SharedValue<number>;
const heroX = sv(300), gallop = sv(0), rider = { heroX, gallop };
const meadow = (hare = true, gone = false) => <Meadow x={100} dens={[4]} since={0} scale={8} season="summer" hare={hare} gone={gone} rider={rider} />;
const step = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const body = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAll((it) => it.props.testID === "meadow-hare");
const seen = (tree: TestRenderer.ReactTestRenderer) => { tree.update(meadow(live.hare)); };
const live = { hare: true };

it("keeps the hare in his grass at first, lets him out, and sends him home when the king gallops by", async () => {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(meadow()); });
	const shown = async () => { await act(async () => seen(tree)); return tree.root.findAll((it) => it.props.testID === "meadow-hare" && !!it.props.style).length > 0; };
	expect(await shown()).toBe(false);
	await step(2100);
	expect(await shown()).toBe(true);
	heroX.value = 97; gallop.value = 1;
	await step(80 + 600 + 4 * (FLIGHT_MS + 20));
	expect(await shown()).toBe(false);
	// he stays there while he can hear the horse
	await step(HIDE_MS[1] + 1500);
	expect(await shown()).toBe(false);
	gallop.value = 0;
	await step(1500);
	expect(await shown()).toBe(true);
	// night, or the archer's own hare on this clearing: he goes home
	live.hare = false;
	await shown();
	await step(600 + 4 * (FLIGHT_MS + 20));
	expect(await shown()).toBe(false);
	await act(async () => { tree.update(meadow(false, true)); });
	expect(body(tree)).toHaveLength(0);
	await act(async () => tree.unmount());
});
