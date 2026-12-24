import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { freshFront } from "@/constants/CampFront";
import { onFx, type SiegeFx } from "@/siege-engine/fx";
import { CampWorldLife } from "../CampLife";
import { Invaders, ShieldCoins } from "./Invaders";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/CampStore", () => ({ loadCamp: async () => ({ stones: 0, earned: 0, levels: { wall: 0, tower: 0, fire: 0, flag: 0 }, styles: {}, ownedStyles: [] }) }));
jest.setTimeout(60000);

// reanimated sets up its frame callbacks at import, on the real clock: let that finish before the clock is faked
beforeAll(() => new Promise(done => setTimeout(done, 100)));
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const count = (tree: TestRenderer.ReactTestRenderer, testID: string) => tree.root.findAll(n => n.props?.testID === testID && typeof n.type === "string").length;
const step = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
// two raiders of the fourth night on the defended eastern flank fall at 1.4 and 2.5 seconds
const scene = (wall: number) => <CampWorldLife camp={{ earned: 24, levels: { wall, tower: wall ? 1 : 0, fire: 0, flag: 0 } }} scale={6} night={4} stage="attack" side="right" daylight={false}
	heroX={{ value: 310 } as any} gallop={{ value: 0 } as any} rifts={{ west: 0, east: 3 }} />;

it("looses an arrow 650 ms before each raider falls, and nothing once they all have", async () => {
	const heard: SiegeFx["t"][] = [];
	const stop = onFx(e => heard.push(e.t));
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(scene(2)); });
	try {
		await step(740);
		expect(count(tree, "siege-arrow")).toBe(0);
		await step(20);
		expect(count(tree, "siege-arrow")).toBe(1);
		await step(630);
		expect(count(tree, "siege-arrow")).toBe(1);
		await step(20);
		expect(count(tree, "siege-arrow")).toBe(0);
		await step(460);
		expect(count(tree, "siege-arrow")).toBe(1);
		// in small steps, so that each arrow is drawn before the clock runs past it
		for (let ms = 0; ms < 4000; ms += 50) await step(50);
		expect(count(tree, "siege-arrow")).toBe(0);
		expect(count(tree, "melee-impact")).toBe(0);
		// each of the two is heard leaving the bow and striking home
		expect(heard.filter(t => t === "arrowLoose")).toHaveLength(2);
		expect(heard.filter(t => t === "arrowHit")).toHaveLength(2);
	} finally {
		stop();
		await act(async () => tree.unmount());
	}
});

it("shows the blow itself where there is no bow", async () => {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(scene(0)); });
	try {
		for (let ms = 0; ms < 1400; ms += 100) { await step(100); expect(count(tree, "siege-arrow")).toBe(0); }
		expect(count(tree, "melee-impact")).toBe(1);
		await step(240);
		expect(count(tree, "melee-impact")).toBe(0);
	} finally {
		await act(async () => tree.unmount());
	}
});

it("drops a coin from a squad's shield with each blow", async () => {
	let tree!: TestRenderer.ReactTestRenderer;
	const squad = (armour: number) => <ShieldCoins scale={6} quiet={false} order={{ side: "east", start: Date.now() - 1000, hits: 0, squad: { side: "east", archers: 2, knight: true, armour } } as any} />;
	await act(async () => { tree = TestRenderer.create(squad(3)); });
	try {
		expect(count(tree, "squad-coin")).toBe(3);
		await act(async () => tree.update(squad(2)));
		expect(count(tree, "squad-coin")).toBe(2);
		expect(count(tree, "squad-coin-lost")).toBe(1);
		await step(1000);
		expect(count(tree, "squad-coin-lost")).toBe(0);
	} finally {
		await act(async () => tree.unmount());
	}
});

it("bursts once where the fire barrel lands", async () => {
	let tree!: TestRenderer.ReactTestRenderer;
	const still = { value: 0 } as any;
	const night = (burning: boolean) => <Invaders season="summer" front={freshFront} tier={0} leftWall={200} rightWall={330} westWear={0} eastWear={0} night={1} blood={false} burning={burning} daylight={false}
		stage="away" side="left" heroX={still} gallop={still} scale={6} quiet={false} folk={() => ({}) as any} aim={() => {}} disarm={() => {}} bows={[]} alert={false} />;
	await act(async () => { tree = TestRenderer.create(night(false)); });
	try {
		expect(count(tree, "barrel-blast")).toBe(0);
		await act(async () => tree.update(night(true)));
		expect(count(tree, "barrel-blast")).toBe(1);
		expect(count(tree, "barrel-ember")).toBeGreaterThan(8);
		await step(900);
		expect(count(tree, "barrel-blast")).toBe(0);
		expect(count(tree, "camp-fire-line")).toBe(1);
	} finally {
		await act(async () => tree.unmount());
	}
});
