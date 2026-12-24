import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { emitFx, onFx, type SiegeFx } from "@/siege-engine/fx";
import { Rampart, rubble, standing, wallStage } from "./Rampart";

const count = (tree: TestRenderer.ReactTestRenderer, testID: string) => tree.root.findAll(n => n.props?.testID === testID && typeof n.type === "string").length;

it("has a picture for every stage on every level and look, the heap as wide as the wall", () => {
	expect([0, .2, .5, .7, .9, 1].map(wallStage)).toEqual([0, 1, 2, 3, 4, 5]);
	for (let level = 1; level <= 6; level++) {
		for (let stage = 0; stage < 5; stage++) for (const [from, to, lo, hi] of standing(level, stage, false)) {
			expect(to).toBeGreaterThan(from);
			expect(hi).toBeGreaterThan(lo);
		}
		expect(standing(level, 5, false)).toHaveLength(0);
		const heap = rubble(level);
		const reach = [50, 60, 68, 78, 86, 96][level - 1];
		expect(Math.min(...heap.map(b => b.x))).toBeGreaterThanOrEqual(0);
		expect(Math.max(...heap.map(b => b.x + b.w))).toBeLessThanOrEqual(reach);
		expect(Math.max(...heap.map(b => b.x + b.w))).toBeGreaterThan(reach * .8);
		expect(Math.max(...heap.map(b => b.y + b.h))).toBeLessThan(25);
		expect(heap.length).toBeLessThan(30);
	}
});

it("keeps the struck face and the ground where they are whatever the level shrinks to", async () => {
	for (const [level, k] of [[1, 1], [6, .7]] as const) for (const right of [false, true]) {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<Rampart level={level} look="classic" scale={10} left={100} right={right} />); });
		const style = Object.assign({}, ...[tree.root.findAll(n => n.props?.testID === "rampart" && typeof n.type === "string")[0].props.style].flat(2));
		expect(style.width).toBeCloseTo(160 * k);
		// the east wall is mirrored: its struck face is the right side of the box
		expect(right ? style.left + style.width : style.left).toBeCloseTo(right ? 1160 : 1000);
		expect(style.top + style.height).toBeCloseTo(240);
		await act(async () => tree.unmount());
	}
});

it("cracks, loses chips and falls, telling the world of each blow", async () => {
	jest.useFakeTimers();
	const heard: SiegeFx[] = [];
	const stop = onFx(e => heard.push(e));
	let tree!: TestRenderer.ReactTestRenderer;
	const wall = (damage: number) => <Rampart level={4} look="bone" scale={6} left={100} damage={damage} animate />;
	try {
		await act(async () => { tree = TestRenderer.create(wall(0)); });
		expect(count(tree, "rampart-impact")).toBe(0);
		await act(async () => tree.update(wall(.2)));
		expect(count(tree, "rampart-impact")).toBeGreaterThan(0);
		expect(count(tree, "rampart-chip")).toBe(6);
		expect(heard).toEqual([{ t: "wallBlow", x: 100, breach: false }, { t: "shake", px: 2 }]);
		await act(async () => { jest.advanceTimersByTime(500); });
		expect(count(tree, "rampart-chip")).toBe(0);
		await act(async () => tree.update(wall(.7)));
		expect(count(tree, "rampart-board")).toBeGreaterThan(0);
		heard.length = 0;
		await act(async () => tree.update(wall(1)));
		expect(heard).toEqual([{ t: "wallBlow", x: 100, breach: true }, { t: "shake", px: 3 }]);
		expect(count(tree, "rampart-wall")).toBe(0);
		expect(count(tree, "rampart-rubble")).toBeGreaterThan(5);
		expect(count(tree, "rampart-dust")).toBeGreaterThan(0);
		// repairs are silent
		heard.length = 0;
		await act(async () => tree.update(wall(.4)));
		expect(heard).toEqual([]);
	} finally {
		stop();
		await act(async () => tree.unmount());
		jest.useRealTimers();
	}
});

it("stands half built in its scaffold and puffs with each hammer blow near it", async () => {
	jest.useFakeTimers();
	let tree!: TestRenderer.ReactTestRenderer;
	try {
		await act(async () => { tree = TestRenderer.create(<Rampart level={3} look="classic" scale={6} left={100} building animate />); });
		expect(count(tree, "rampart-scaffold")).toBe(3);
		expect(count(tree, "rampart-dust")).toBe(0);
		await act(async () => { emitFx({ t: "hammer", x: 400, kind: "build" }); });
		expect(count(tree, "rampart-dust")).toBe(0);
		await act(async () => { emitFx({ t: "hammer", x: 108, kind: "build" }); });
		expect(count(tree, "rampart-dust")).toBeGreaterThan(0);
		await act(async () => { jest.advanceTimersByTime(500); });
		expect(count(tree, "rampart-dust")).toBe(0);
	} finally {
		await act(async () => tree.unmount());
		jest.useRealTimers();
	}
});
