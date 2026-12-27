import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { campNow, campStopped, holdCamp, onCampHush, openCampClock } from "@/constants/CampTime";
import { bloodCut, crownCut, isleCut, type Cut } from "@/constants/Cutscene";
import { Cutscene } from "./Cutscene";
import { eyeJumps, lootGaze } from "./HeroLoot";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
let mockFront = true;
jest.mock("@/constants/Foreground", () => ({ appInFront: () => mockFront }));
beforeAll(async () => { await new Promise(done => setTimeout(done, 100)); jest.useFakeTimers(); });
afterAll(() => jest.useRealTimers());
let close = () => {};
beforeEach(() => { mockFront = true; lootGaze.value = -1; eyeJumps.value = false; close = openCampClock(true); });
afterEach(() => close());

const step = async (ms: number) => { for (let t = 0; t < ms; t += 50) await act(async () => { jest.advanceTimersByTime(50); }); };
async function play(cut: Cut) {
	const done = jest.fn();
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(<Cutscene cut={cut} words="Green Shore" height={360} big done={done} />); });
	return { tree, done };
}
const touch = (tree: TestRenderer.ReactTestRenderer, id: string) => act(async () => tree.root.findAll(n => n.props?.testID === id)[0].props.onPressIn());

it("shows a new shore with the hour standing still, and gives everything back at its end", async () => {
	const { tree, done } = await play(isleCut(1));
	await step(1000);
	expect(campStopped()).toBe(true);
	const hour = campNow();
	expect(lootGaze.value).toBeGreaterThan(200);
	await step(1000);
	expect(campNow()).toBe(hour);
	await step(2200);
	expect(done).toHaveBeenCalledTimes(1);
	expect(done).toHaveBeenCalledWith(false);
	expect(lootGaze.value).toBe(-1);
	expect(campStopped()).toBe(false);
	await act(async () => tree.unmount());
});

it("one touch ends it at once, and only once", async () => {
	const { tree, done } = await play(isleCut(2));
	await step(600);
	await touch(tree, "cut-isle2");
	await touch(tree, "cut-isle2");
	expect(done.mock.calls).toEqual([[true]]);
	expect([campStopped(), lootGaze.value]).toEqual([false, -1]);
	await step(4000);
	expect(done).toHaveBeenCalledTimes(1);
	await act(async () => tree.unmount());
});

it("the world goes on behind a red moon, and slowly at the loss of the crown", async () => {
	const moon = await play(bloodCut(58));
	await step(500);
	expect(campStopped()).toBe(false);
	await act(async () => moon.tree.unmount());
	const crown = await play(crownCut), from = campNow();
	await step(1200);
	const passed = campNow() - from;
	expect(passed).toBeGreaterThan(150);
	expect(passed).toBeLessThan(800);
	expect(lootGaze.value).toBe(-1);
	await act(async () => crown.tree.unmount());
	expect(campStopped()).toBe(false);
});

it("waits behind another app, and leaves nothing held when it is taken away in the middle", async () => {
	const { tree, done } = await play(isleCut(3));
	await step(500);
	mockFront = false;
	await step(20000);
	expect(done).not.toHaveBeenCalled();
	mockFront = true;
	await step(500);
	expect(done).not.toHaveBeenCalled();
	await act(async () => tree.unmount());
	expect([campStopped(), lootGaze.value, done.mock.calls.length]).toEqual([false, -1, 0]);
});

it("a scene that stops the hour is heard, and the app behind another one is not", async () => {
	const told: boolean[] = [], deaf = onCampHush(hushed => told.push(hushed));
	const { tree } = await play(isleCut(4));
	await step(500);
	expect([campStopped(), told]).toEqual([true, []]);
	await act(async () => holdCamp("app", true));
	expect(told).toEqual([true]);
	await act(async () => holdCamp("app", false));
	expect(told).toEqual([true, false]);
	await act(async () => tree.unmount());
	const crown = await play(crownCut);
	await step(1200);
	expect(told).toEqual([true, false]);
	await act(async () => crown.tree.unmount());
	deaf();
});
