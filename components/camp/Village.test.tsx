import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { freshFront, type Front } from "@/constants/CampFront";
import { FoesContext, type Foe, type Foes, type Sweep } from "@/constants/CampFoes";
import type { Party } from "@/constants/Raids";
import { onFx, type SiegeFx } from "@/siege-engine/fx";
import { SIZE, engineFloor, towerFloor } from "@/constants/SceneScale";
import { CampWorldLife } from "../CampLife";
import { Perch } from "./parts";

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
const foe = (x: number): Foe => ({ kind: "raider", at: () => x, left: () => 1, hurt: () => {} });
/** nobody comes: the only foes are those a test puts there */
const nobody: Party = { west: [], east: [], level: 1 };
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

it("works a farm with one man, and with two once its house is of stone", async () => {
	for (const [manor, hands] of [[0, 1], [1, 2]] as const) {
		const tree = await show(scene({ land: { cleared: 1, built: 1, manor } }));
		expect(["", "-1", "-2", "-3"].filter(hand => count(tree, "camp-plot-farmer-0" + hand)).length).toBe(hands);
		await close(tree);
	}
});

it("looses the heavy bolt only with the ballista, and through where they stand", async () => {
	for (const trained of [false, true]) {
		const heard: SiegeFx[] = [], sweeps: Sweep[] = [];
		const stop = onFx(e => heard.push(e));
		const foes: Foes = new Map([["a", foe(262)], ["b", foe(256)]]);
		const tree = await show(<FoesContext.Provider value={foes}>{scene({ guides: trained ? ["watch"] : [] }, { party: nobody, trained, stage: "attack", daylight: false, loose: sweep => sweeps.push(sweep) })}</FoesContext.Provider>);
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

it("gives the top of a tower to the ballista alone, and under a roof leaves no room for its man", async () => {
	const men = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAll(n => n.type === Perch && n.props.row === towerFloor(3, "classic")).length;
	const tops = (tree: TestRenderer.ReactTestRenderer) => count(tree, "tower-top");
	for (const trained of [false, true]) {
		const tree = await show(scene({ guides: trained ? ["watch"] : [], land: { cleared: 2, built: 2 } }, { trained, loose: () => {} }));
		// the lookout in the wood, and the tower of the castle
		expect(men(tree)).toBe(trained ? 0 : 2);
		// whoever is up there stands behind the battlements
		expect(tops(tree)).toBe(2);
		expect(count(tree, "ballista-builder")).toBe(trained ? 2 : 0);
		await close(tree);
	}
	const roofed = await show(scene({ guides: ["watch"] }, { trained: true, loose: () => {}, camp: { earned: 24, levels: { wall: 3, tower: 5, fire: 2, flag: 1 } } }));
	expect(count(roofed, "camp-ballista")).toBe(1);
	expect(count(roofed, "ballista-builder")).toBe(0);
	await close(roofed);
	// nobody and nothing stands on a roof or in the air: the platform is well below the top of every tower
	for (const look of ["classic", "ember", "jade", "bone", "royal", "crystal"]) for (const level of [1, 2, 3, 4, 5, 6])
		for (const row of [towerFloor(level, look), engineFloor(level, look)]) expect(row).toBeGreaterThan(24 - SIZE.tower(level) + .6);
});

it("sends the archer of a tower down while the builders are at it, and up again to the new platform", async () => {
	const land = { cleared: 2, built: 2 }, high = (p1: number) => ({ west: 3, east: 3, tower: 3, p1, p2: 0, p4: 0, p5: 0 });
	const at = (raising: { site: "p1"; from: number } | null, p1: number) => scene({ land }, { heights: high(p1), raising });
	const tree = await show(at(null, 2));
	expect(count(tree, "tower-archer")).toBe(2);
	await act(async () => tree.update(at({ site: "p1", from: 2 }, 3)));
	// he is on the ladder, and nobody hangs over the scaffold
	expect([count(tree, "tower-archer"), count(tree, "tower-archer-climbs")]).toEqual([1, 1]);
	await step(2500);
	expect([count(tree, "tower-archer-climbs"), count(tree, "tower-archer-down")]).toEqual([0, 1]);
	const perch = tree.root.findAll(n => n.type === Perch && n.props.row === 24);
	expect(perch).toHaveLength(1);
	expect(Math.abs(perch[0].props.left + 1.5 - 148)).toBeGreaterThan(5);
	await act(async () => tree.update(at(null, 3)));
	expect(count(tree, "tower-archer-climbs")).toBe(1);
	await step(2500);
	expect([count(tree, "tower-archer"), count(tree, "tower-archer-down")]).toEqual([2, 0]);
	expect(tree.root.findAll(n => n.type === Perch && n.props.row === towerFloor(3, "classic"))).toHaveLength(2);
	await close(tree);
});

it("puts a ballista on the outer towers too, so that it reaches the foe at the outer wall", async () => {
	const sweeps: Sweep[] = [];
	const foes: Foes = new Map([["a", foe(112)]]);
	const tree = await show(<FoesContext.Provider value={foes}>{scene({ guides: ["watch"], land: { cleared: 6, built: 6 } }, { party: nobody, trained: true, stage: "attack", daylight: false, loose: sweep => sweeps.push(sweep) })}</FoesContext.Provider>);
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
