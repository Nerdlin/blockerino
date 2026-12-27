import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { createStore, Provider, useAtomValue } from "jotai";
import { freshFront, frontAtom } from "@/constants/CampFront";
import { CROWN_FLIGHT_MS, chaseEnd, grabAt, type Chase } from "@/constants/HeroHit";
import { HeroLoot } from "./HeroLoot";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.setTimeout(20000);

// reanimated sets up its frame callbacks at import, on the real clock: let that finish before the clock is faked
beforeAll(() => new Promise(done => setTimeout(done, 100)));
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const count = (tree: TestRenderer.ReactTestRenderer, testID: string) => tree.root.findAll(n => n.props?.testID === testID && typeof n.type === "string").length;
const step = async (ms: number) => { for (let t = 0; t < ms; t += 50) await act(async () => { jest.advanceTimersByTime(50); }); };
const hit = (crown: boolean, over: Partial<Chase> = {}): Chase => ({ start: Date.now(), x: 100, from: 98.4, land: 104.5, portal: 20, crown, ...over });

async function scene(chase: Chase, rider: number, pickup: jest.Mock, bows: React.ComponentProps<typeof HeroLoot>["bows"] = []) {
	const store = createStore();
	store.set(frontAtom, { ...freshFront, chase });
	const heroX = { value: rider } as any;
	const View = () => <HeroLoot chase={useAtomValue(frontAtom).chase} heroX={heroX} manual={{ value: 1 } as any} pickup={pickup} bows={bows} scale={6} quiet={false} />;
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(<Provider store={store}><View /></Provider>); });
	return { store, tree, heroX, chase: () => store.get(frontAtom).chase };
}

it("gives the coin back once to the rider who reaches it, as his own", async () => {
	const pickup = jest.fn();
	const s = await scene({ ...hit(false), coins: 2 }, 100, pickup);
	try {
		await step(900);
		expect(count(s.tree, "camp-lost-coin")).toBe(1);
		expect(count(s.tree, "camp-thief")).toBe(1);
		s.heroX.value = 104;
		await step(200);
		expect(s.chase()).toBeUndefined();
		expect(pickup.mock.calls).toEqual([[true], [true]]);
		expect(count(s.tree, "camp-lost-coin")).toBe(0);
		// the empty-handed raider makes off
		expect(count(s.tree, "camp-thief-leaving")).toBe(1);
		await step(1600);
		expect(count(s.tree, "camp-thief-leaving")).toBe(0);
	} finally {
		await act(async () => s.tree.unmount());
	}
});

it("puts the crown back on without paying a coin, once it is down, with no mark over it", async () => {
	const pickup = jest.fn();
	const s = await scene(hit(true), 100, pickup);
	try {
		await step(300);
		expect(count(s.tree, "crown-warning")).toBe(0);
		s.heroX.value = 105;
		await step(700);
		// still in the air
		expect(s.chase()).toBeDefined();
		await step(CROWN_FLIGHT_MS);
		expect(s.chase()).toBeUndefined();
		expect(pickup).not.toHaveBeenCalled();
	} finally {
		await act(async () => s.tree.unmount());
	}
});

it("starts over a chase that nobody was watching", async () => {
	const s = await scene(hit(true, { start: Date.now() - 60000 }), 50, jest.fn());
	try {
		expect(Date.now() - s.chase()!.start).toBeLessThan(100);
		expect(chaseEnd(s.chase()!)).toBeGreaterThan(Date.now() + 2400);
	} finally {
		await act(async () => s.tree.unmount());
	}
});

it("has the wall archers shoot the thief who picks a coin up under them", async () => {
	const chase = hit(false);
	const s = await scene(chase, 50, jest.fn(), [{ side: "west", x: 112, row: 18 }]);
	try {
		await step(grabAt(chase) + 450);
		expect(count(s.tree, "siege-arrow")).toBe(1);
		await step(400);
		expect(s.chase()!.slain?.dropped).toBe(true);
		expect(count(s.tree, "siege-arrow")).toBe(0);
	} finally {
		await act(async () => s.tree.unmount());
	}
});

it.each([["raider", false, true], ["mask", false, true], ["hunter", true, true], ["raider", true, false], ["brute", false, false]] as const)("draws the loot once: %s, crown %s", async (kind, crown, own) => {
	// seen by a guest, who changes nothing: he has had it in his hands for a moment already
	const s = await scene({ ...hit(crown, { start: Date.now() - grabAt(hit(crown)) - 200 }), kind }, 60, undefined as never);
	try {
		expect(count(s.tree, `foe-${kind}-loot`)).toBe(own ? 1 : 0);
		const [loot] = s.tree.root.findAll(n => n.props?.testID === (crown ? "camp-lost-crown" : "camp-lost-coin") && typeof n.type === "string");
		expect([loot.props.style].flat(Infinity).filter(Boolean).reduce((all: object, one: object) => ({ ...all, ...one }), {} as any).opacity).toBe(own ? 0 : 1);
	} finally {
		await act(async () => s.tree.unmount());
	}
});
