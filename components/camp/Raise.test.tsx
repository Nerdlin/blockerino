import React from "react";
import { View } from "react-native";
import TestRenderer, { act } from "react-test-renderer";
import { onFx, type SiegeFx } from "@/siege-engine/fx";
import { RAISE_SIDE } from "@/constants/RaiseArt";
import { boarded, boards, Raise, RAISED, raisedStep, storeys } from "./Raise";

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

describe("the scaffold", () => {
	it("covers the whole outline of what is built and no more than a bay over it", () => {
		for (const [w, h, shape] of [[9, 12, undefined], [16, 5.4, undefined], [13.7, 15.5, "keep-4"], [13.4, 21, "keep-6"], [12, 10, "mill-2"]] as const) {
			const rows = storeys(w, h, shape);
			expect(rows.length * 2).toBeGreaterThan(w - .5);
			expect(Math.max(...rows) * 2).toBeGreaterThan(h * .94 - .5);
			expect(Math.max(...rows) * 2).toBeLessThan(h + 2);
		}
		expect(new Set(storeys(13.7, 15.5, "keep-4")).size).toBeGreaterThan(1);
	});
	it("is closed board by board from the ground up, ahead of the building behind it", () => {
		expect(boarded(-500, 4000)).toBe(0);
		expect(boarded(3600, 4000)).toBe(1);
		for (let age = 0, was = 0; age <= 4000; age += 50) {
			const now = boarded(age, 4000);
			expect(now).toBeGreaterThanOrEqual(was);
			if (age > 200) expect(now).toBeGreaterThanOrEqual(RAISED[raisedStep(age, 4000)] - .01);
			was = now;
		}
		for (let c = 0; c < 9; c++) {
			expect(boards(0, c, 5, 6)).toBe(0);
			expect(boards(1, c, 5, 6)).toBe(5 * RAISE_SIDE);
			expect(boards(.4, c, 5, 6) % (RAISE_SIDE / 4)).toBe(0);
		}
	});
});
