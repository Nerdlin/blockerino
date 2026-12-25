import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { freshFront } from "@/constants/CampFront";
import { FoesContext, type Foes } from "@/constants/CampFoes";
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
// two raiders before the eastern wall; with a tower there are archers behind it
const scene = (wall: number, stage: "attack" | "die" = "attack") => <FoesContext.Provider value={foes}><CampWorldLife camp={{ earned: 24, levels: { wall, tower: wall ? 2 : 0, fire: 0, flag: 0 } }} scale={6} night={2} stage={stage} side="right" daylight={false}
	party={{ west: [], east: ["raider", "raider"], level: 2 }} heroX={{ value: 310 } as any} gallop={{ value: 0 } as any} rifts={{ west: 0, east: 3 }} /></FoesContext.Provider>;
let foes: Foes = new Map();
beforeEach(() => { foes = new Map(); });

it("lets the archers bring the raiders down, and nothing more is shot once they are", async () => {
	const heard: SiegeFx["t"][] = [];
	const stop = onFx(e => heard.push(e.t)), luck = jest.spyOn(Math, "random").mockReturnValue(.4);
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(scene(2)); });
	try {
		await step(100);
		expect(foes.size).toBe(2);
		let seen = 0;
		for (let ms = 0; ms < 8000 && foes.size; ms += 50) { await step(50); seen = Math.max(seen, count(tree, "siege-arrow")); }
		expect(foes.size).toBe(0);
		expect(seen).toBeGreaterThan(0);
		for (let ms = 0; ms < 2500; ms += 50) await step(50);
		expect(count(tree, "siege-arrow")).toBe(0);
		// each of the two is heard leaving the bow and striking home
		expect(heard.filter(t => t === "arrowLoose")).toHaveLength(2);
		expect(heard.filter(t => t === "arrowHit")).toHaveLength(2);
	} finally {
		luck.mockRestore();
		stop();
		await act(async () => tree.unmount());
	}
});

it("leaves them alive until the morning where nobody can shoot", async () => {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(scene(0)); });
	try {
		for (let ms = 0; ms < 15000; ms += 500) await step(500);
		expect(count(tree, "siege-arrow")).toBe(0);
		expect(foes.size).toBe(2);
		expect(count(tree, "camp-invader-east")).toBe(2);
		// with the first light they run, and leave nothing behind
		await act(async () => tree.update(scene(0, "die")));
		await step(600);
		expect(count(tree, "camp-drop")).toBe(0);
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
	const night = (burning: boolean) => <Invaders season="summer" front={freshFront} tier={0} leftWall={200} rightWall={330} party={{ west: [], east: [], level: 1 }} night={1} burning={burning} daylight={false}
		stage="away" heroX={still} gallop={still} scale={6} quiet={false} folk={() => ({}) as any} aim={() => {}} disarm={() => {}} bows={[]} alert={false} />;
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
