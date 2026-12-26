import React from "react";
import { View } from "react-native";
import TestRenderer, { act } from "react-test-renderer";
import { onFx, type SiegeFx } from "@/siege-engine/fx";
import { Raise } from "./Raise";

// one fake clock for the whole file, after reanimated has set itself up on the real one
beforeAll(async () => { await new Promise(done => setTimeout(done, 100)); jest.useFakeTimers(); });
afterAll(() => jest.useRealTimers());

it("is heard growing twice and then finished once, and a camp that keeps still says nothing", async () => {
	for (const quiet of [false, true]) {
		const heard: SiegeFx["t"][] = [], stop = onFx(e => heard.push(e.t));
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<Raise x={10} w={6} h={6} start={Date.now()} ms={4000} scale={6} quiet={quiet}><View /></Raise>); });
		await act(async () => { jest.advanceTimersByTime(4200); });
		expect(heard).toEqual(quiet ? [] : ["raise", "raise", "built"]);
		await act(async () => tree.unmount());
		stop();
	}
});
