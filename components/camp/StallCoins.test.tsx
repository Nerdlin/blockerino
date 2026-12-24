import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { onFx, type SiegeFx } from "@/siege-engine/fx";
import { StallCoins, slotsFilled } from "./StallCoins";

beforeAll(() => new Promise(done => setTimeout(done, 100)));
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const heroX = { value: 90 } as any;
const stall = (count: number, price = 20, paid = false) => <StallCoins target={100} price={price} count={count} paid={paid} scale={6} heroX={heroX} quiet={false} />;
const count = (tree: TestRenderer.ReactTestRenderer, testID: string) => tree.root.findAll(n => n.props?.testID === testID && typeof n.type === "string").length;
const step = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };

it("fills at most ten slots, one for each share of the price", () => {
	expect([0, 1, 2, 20].map(n => slotsFilled(n, 20))).toEqual([0, 0, 1, 10]);
	expect(slotsFilled(3, 4)).toBe(3);
});

it("lands coins in the slots, then spills at most six when the hold is dropped", async () => {
	const heard: SiegeFx[] = [];
	const stop = onFx(e => heard.push(e));
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(stall(0)); });
	try {
		expect(count(tree, "stall-slot")).toBe(0);
		await act(async () => tree.update(stall(16)));
		expect(count(tree, "stall-slot")).toBe(10);
		expect(count(tree, "stall-coin")).toBe(8);
		await step(200);
		expect(heard.filter(e => e.t === "coinSlot")).toHaveLength(8);
		await act(async () => tree.update(stall(0)));
		expect(count(tree, "stall-slot")).toBe(0);
		expect(count(tree, "stall-spill")).toBe(6);
		await step(1000);
		expect(count(tree, "stall-coins")).toBe(0);
	} finally {
		stop();
		await act(async () => tree.unmount());
	}
});

it("shows a sale whole for a moment and spills nothing", async () => {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(stall(0, 4)); });
	try {
		await act(async () => tree.update(stall(3, 4)));
		await act(async () => tree.update(stall(0, 4, true)));
		expect(count(tree, "stall-coin")).toBe(4);
		expect(count(tree, "stall-spill")).toBe(0);
		await step(400);
		expect(count(tree, "stall-coins")).toBe(0);
	} finally {
		await act(async () => tree.unmount());
	}
});
