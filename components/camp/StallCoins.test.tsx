import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { onFx, type SiegeFx } from "@/siege-engine/fx";
import { GRID, GRID_CELL } from "@/constants/GridArt";
import { STANDS } from "@/constants/CampWorld";
import { StallCoins, slotAt, slotRow, slotsFilled } from "./StallCoins";

it("hangs the slots of a stall over its pennant", () => {
	const top = 24 - GRID["pennant-bow"]!.h / GRID_CELL;
	for (const { x } of Object.values(STANDS)) for (const i of [0, 1, 2, 3]) expect(slotRow(x, 4, i) + .7).toBeLessThan(top);
});

beforeAll(() => new Promise(done => setTimeout(done, 100)));
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const heroX = { value: 90 } as any;
const stall = (count: number, price = 20, paid = false) => <StallCoins target={100} price={price} count={count} paid={paid} scale={6} heroX={heroX} quiet={false} />;
const count = (tree: TestRenderer.ReactTestRenderer, testID: string) => tree.root.findAll(n => n.props?.testID === testID && typeof n.type === "string").length;
const step = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };

it("has a ring for every coin up to three rows of seven, then one for each share of the price", () => {
	expect([0, 1, 2, 20].map(n => slotsFilled(n, 20))).toEqual([0, 1, 2, 20]);
	expect([0, 1, 2, 42].map(n => slotsFilled(n, 42))).toEqual([0, 0, 1, 21]);
	expect(slotsFilled(3, 4)).toBe(3);
});

it("hangs the rings in even rows, one over another, none of them in the place of another", () => {
	for (const slots of [1, 3, 7, 9, 12, 20, 21]) {
		const at = Array.from({ length: slots }, (_, i) => slotAt(slots, i));
		expect(new Set(at.map(p => p.across + ":" + Math.round(p.up / 1.45))).size).toBe(slots);
		expect(at.reduce((sum, p) => sum + p.across, 0)).toBeCloseTo(0);
		expect(Math.max(...at.map(p => p.across))).toBeLessThanOrEqual(4.5);
	}
});

it("shows what can be bought here as empty rings, before a coin is out", async () => {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(<StallCoins offer={{ target: 100, price: 3 }} target={0} price={1} count={0} scale={6} heroX={heroX} quiet={false} />); });
	try {
		expect(count(tree, "stall-slot")).toBe(3);
		expect(count(tree, "stall-coin")).toBe(0);
	} finally {
		await act(async () => tree.unmount());
	}
});

it("lands coins in the slots, then spills at most six when the hold is dropped", async () => {
	const heard: SiegeFx[] = [];
	const stop = onFx(e => heard.push(e));
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(stall(0)); });
	try {
		expect(count(tree, "stall-slot")).toBe(0);
		await act(async () => tree.update(stall(16)));
		expect(count(tree, "stall-slot")).toBe(20);
		expect(count(tree, "stall-coin")).toBe(16);
		await step(200);
		expect(heard.filter(e => e.t === "coinSlot")).toHaveLength(16);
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
