import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { createStore, Provider } from "jotai";
import { frontAtom, freshFront } from "@/constants/CampFront";
import { enterTunnel, caveLayout, NESTS, type Raid } from "@/constants/CaveRaid";
import { defaultHero } from "@/constants/CampHero";
import { onFx, type SiegeFx } from "@/siege-engine/fx";
import CaveTunnel from "./CaveTunnel";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.setTimeout(20000);
beforeAll(() => new Promise(done => setTimeout(done, 100)));

async function cave(tunnel: Raid, island?: number) {
	const store = createStore();
	store.set(frontAtom, { ...freshFront, squads: [{ side: "west", archers: 4, knight: true, armour: 3 } as any], tunnel, island });
	const sound = jest.fn(), heard: SiegeFx[] = [];
	const stop = onFx(e => heard.push(e));
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => {
		tree = TestRenderer.create(<Provider store={store}><CaveTunnel scale={8} width={640} rows={40} quiet={false} hero={defaultHero()} earned={0} finish={async () => true} sound={sound} /></Provider>);
	});
	const arrows = () => tree.root.findAll(n => n.props?.testID === "siege-arrow" && typeof n.type === "string").length;
	const step = async (ms: number) => { for (let t = 0; t < ms; t += 40) await act(async () => { jest.advanceTimersByTime(40); }); };
	const end = async () => { await act(async () => tree.unmount()); stop(); };
	return { sound, heard, arrows, step, end, tree, store };
}

const press = (view: Awaited<ReturnType<typeof cave>>, id: string) => act(async () => {
	const button = view.tree.root.findAll(n => n.props?.testID === id && (n.props.onPress || n.props.onPressIn))[0];
	// it is there only while there is something to shoot at
	(button?.props.onPressIn ?? button?.props.onPress)?.();
});

it("looses a volley at the rider's word and not before: one arrow, one twang", async () => {
	jest.useFakeTimers();
	const view = await cave({ ...enterTunnel(), phase: "fight", x: NESTS[0] - 14, spawned: 3 });
	try {
		await view.step(800);
		expect(view.arrows()).toBe(0);
		await press(view, "cave-volley");
		await view.step(120);
		expect(view.arrows()).toBeGreaterThan(0);
		expect(view.sound.mock.calls).toEqual([["bowLoose"]]);
		// a second word before the bows are drawn again changes nothing
		await press(view, "cave-volley");
		await view.step(200);
		expect(view.sound.mock.calls).toEqual([["bowLoose"]]);
	} finally {
		await view.end();
		jest.useRealTimers();
	}
});

it("shakes and rumbles while the fire is behind, and falls silent on leaving", async () => {
	jest.useFakeTimers();
	const view = await cave({ ...enterTunnel(), phase: "escape", x: 144, nest: 3 });
	try {
		await view.step(1200);
		const shakes = view.heard.filter(e => e.t === "shake") as Extract<SiegeFx, { t: "shake" }>[];
		const rumbles = view.heard.filter(e => e.t === "rumble") as Extract<SiegeFx, { t: "rumble" }>[];
		expect(shakes.length).toBeGreaterThanOrEqual(2);
		for (const e of shakes) { expect(e.px).toBeGreaterThanOrEqual(1); expect(e.px).toBeLessThanOrEqual(3); }
		for (const e of rumbles) { expect(e.level).toBeGreaterThanOrEqual(.1); expect(e.level).toBeLessThanOrEqual(.3); }
	} finally {
		await view.end();
		jest.useRealTimers();
	}
	expect(view.heard.at(-1)).toEqual({ t: "rumble", level: 0 });
});

const count = (tree: TestRenderer.ReactTestRenderer, id: string) => tree.root.findAll(n => n.props?.testID === id && typeof n.type === "string").length;

it("opens the core over its curtain, and leaves a husk behind", async () => {
	jest.useFakeTimers();
	const [first] = caveLayout(1).nests;
	const view = await cave({ ...enterTunnel(1), phase: "fight", x: first - 14, time: .7 });
	try {
		await view.step(80);
		expect(count(view.tree, "cave-incubator")).toBe(1);
		expect(count(view.tree, "cave-curtain")).toBe(1);
		expect(count(view.tree, "cave-husk")).toBe(0);
	} finally {
		await view.end();
	}
	const after = await cave({ ...enterTunnel(1), phase: "advance", nest: 1, x: first - 10, time: 2 });
	try {
		await after.step(80);
		expect(count(after.tree, "cave-husk")).toBe(1);
		expect(count(after.tree, "cave-incubator")).toBe(0);
	} finally {
		await after.end();
		jest.useRealTimers();
	}
});

it("holds the line at the Overmind, then drops stones behind the runaway", async () => {
	jest.useFakeTimers();
	const { heart } = caveLayout(5);
	const view = await cave({ ...enterTunnel(5), phase: "hold", nest: 3, x: heart - 20 });
	try {
		await view.step(400);
		expect(count(view.tree, "cave-dome")).toBe(1);
		expect(count(view.tree, "cave-sea")).toBe(1);
		expect(count(view.tree, "cave-enemy")).toBeGreaterThan(0);
		expect(count(view.tree, "cave-stone")).toBe(0);
	} finally {
		await view.end();
	}
	const run = await cave({ ...enterTunnel(5), phase: "escape", nest: 3, x: heart - 4, time: 1.2 });
	try {
		await run.step(200);
		expect(count(run.tree, "cave-stone")).toBeGreaterThan(0);
		expect(count(run.tree, "cave-flash")).toBe(1);
		expect(count(run.tree, "cave-enemy")).toBe(0);
	} finally {
		await run.end();
		jest.useRealTimers();
	}
});

it("takes the halls of its island when it has not moved yet", async () => {
	jest.useFakeTimers();
	const view = await cave(enterTunnel(), 5);
	try {
		await view.step(1200);
		expect(view.store.get(frontAtom).tunnel?.nests).toHaveLength(3);
	} finally {
		await view.end();
		jest.useRealTimers();
	}
});

it("is heard: a core opening, an incubator coming down and the sea mouth", async () => {
	jest.useFakeTimers();
	const view = await cave({ ...enterTunnel(1), phase: "fight", x: enterTunnel(1).nests![0] - 14, hp: 1, spawned: 3 }, 1);
	try {
		for (let i = 0; i < 3; i++) { await press(view, "cave-volley"); await view.step(1200); }
		const kinds = view.heard.map(e => e.t);
		expect(kinds.filter(t => t === "caveBreak")).toHaveLength(1);
		expect(kinds).not.toContain("ooze");
	} finally {
		await view.end();
	}
	const open = await cave({ ...enterTunnel(1), phase: "fight", x: enterTunnel(1).nests![0] - 14 }, 1);
	try {
		await open.step(3000);
		expect(open.heard.map(e => e.t)).toContain("caveOpen");
	} finally {
		await open.end();
	}
	const hall = await cave({ ...enterTunnel(1), phase: "hold", nest: 1, hp: 0, x: enterTunnel(1).heart! }, 1);
	try {
		await hall.step(1600);
		expect(hall.heard.filter(e => e.t === "ooze").length).toBeGreaterThan(1);
	} finally {
		await hall.end();
		jest.useRealTimers();
	}
});
