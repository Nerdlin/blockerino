import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { freshFront, type Front } from "@/constants/CampFront";
import { FoesContext, type Foes, type Sweep } from "@/constants/CampFoes";
import { onFx, type SiegeFx } from "@/siege-engine/fx";
import { CampWorldLife } from "../CampLife";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/CampStore", () => ({ loadCamp: async () => ({ stones: 0, earned: 0, levels: { wall: 0, tower: 0, fire: 0, flag: 0 }, styles: {}, ownedStyles: [] }) }));
jest.setTimeout(60000);

beforeAll(() => new Promise(done => setTimeout(done, 100)));
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const count = (tree: TestRenderer.ReactTestRenderer, testID: string) => tree.root.findAll(n => n.props?.testID === testID && typeof n.type === "string").length;
const step = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
type Extra = Partial<React.ComponentProps<typeof CampWorldLife>>;
const scene = (front: Partial<Front> = {}, extra: Extra = {}) => <CampWorldLife camp={{ earned: 24, levels: { wall: 3, tower: 3, fire: 2, flag: 1 } }} scale={6} night={2} stage="away" side="left" daylight
	pickup={() => {}} pour={() => {}} heroX={{ value: 310 } as any} gallop={{ value: 0 } as any} manual={{ value: 1 } as any} front={{ ...freshFront, ...front }} {...extra} />;
const show = async (element: React.ReactElement) => {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(element); });
	return tree;
};
const close = (tree: TestRenderer.ReactTestRenderer) => act(async () => tree.unmount());

it("puts the merchant's camp on the first two islands, until his trees are cut", async () => {
	for (const [front, here] of [[{}, 1], [{ island: 2 }, 1], [{ island: 3 }, 0], [{ land: { cleared: 6, built: 0 } }, 0]] as const) {
		const tree = await show(scene(front));
		expect(count(tree, "merchant-camp")).toBe(here);
		expect(count(tree, "merchant")).toBe(here);
		await close(tree);
	}
});

it("sends a vagrant after every loaf on the shelf", async () => {
	const tree = await show(scene({ guides: ["baker"], loaves: [Date.now(), Date.now() - 2000] }));
	expect(count(tree, "bread-vagrant")).toBe(2);
	await close(tree);
});

it("works a farm with two men, and with four once its house is of stone", async () => {
	for (const [manor, hands] of [[0, 2], [1, 4]] as const) {
		const tree = await show(scene({ land: { cleared: 1, built: 1, manor } }));
		expect(["", "-1", "-2", "-3"].filter(hand => count(tree, "camp-plot-farmer-0" + hand)).length).toBe(hands);
		await close(tree);
	}
});

it("looses the heavy bolt only with the ballista, and through where they stand", async () => {
	for (const trained of [false, true]) {
		const heard: SiegeFx[] = [], sweeps: Sweep[] = [];
		const stop = onFx(e => heard.push(e));
		const foes: Foes = new Map([["a", () => 262], ["b", () => 256]]);
		const tree = await show(<FoesContext.Provider value={foes}>{scene({ guides: trained ? ["watch"] : [] }, { trained, stage: "attack", daylight: false, loose: sweep => sweeps.push(sweep) })}</FoesContext.Provider>);
		expect(count(tree, "camp-ballista")).toBe(Number(trained));
		await step(1200);
		expect(sweeps).toHaveLength(Number(trained));
		if (trained) {
			expect(sweeps[0].to).toBeLessThan(256);
			expect(heard.some(e => e.t === "bolt")).toBe(true);
			await step(3000);
			expect(sweeps).toHaveLength(2);
		}
		await close(tree);
		stop();
	}
});

it("puts a ballista on the outer towers too, so that it reaches the foe at the outer wall", async () => {
	const sweeps: Sweep[] = [];
	const foes: Foes = new Map([["a", () => 112]]);
	const tree = await show(<FoesContext.Provider value={foes}>{scene({ guides: ["watch"], land: { cleared: 6, built: 6 } }, { trained: true, stage: "attack", daylight: false, loose: sweep => sweeps.push(sweep) })}</FoesContext.Provider>);
	expect(count(tree, "camp-ballista")).toBe(2);
	await step(1800);
	expect(sweeps).toHaveLength(1);
	expect(sweeps[0].x).toBeLessThan(150);
	expect(sweeps[0].to).toBeLessThan(112);
	await close(tree);
});

it("keeps a pikeman on either shore, and shows the beasts that wait for a gem", async () => {
	const tree = await show(scene({ pikes: true, island: 3 }));
	expect(count(tree, "shore-pike")).toBe(1);
	expect(count(tree, "east-pike")).toBe(1);
	expect(count(tree, "wild-beast")).toBe(1);
	await close(tree);
	const won = await show(scene({ island: 3, mounts: ["griffin"] }));
	expect(count(won, "wild-beast")).toBe(0);
	await close(won);
});

it("shows the bomb on the road where it was left", async () => {
	const tree = await show(scene({ bomb: 1, convoy: 430 }));
	expect(count(tree, "camp-bomb-train")).toBe(1);
	expect(count(tree, "bomb-pusher")).toBe(2);
	await close(tree);
});
