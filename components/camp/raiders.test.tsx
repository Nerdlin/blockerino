import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { freshFront } from "@/constants/CampFront";
import { heroSafe, NOBODY, peersAt, peersSafe } from "./HeroLoot";
import { SAFE_MS } from "@/constants/HeroHit";
import { Invaders } from "./Invaders";
import { watchFx } from "@/siege-engine/fx";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.setTimeout(20000);

// reanimated sets up its frame callbacks at import, on the real clock: let that finish before the clock is faked
// one fake clock for the whole file: a new one would leave the frame loop waiting on the old
beforeAll(async () => { await new Promise(done => setTimeout(done, 100)); jest.useFakeTimers(); });
afterAll(() => jest.useRealTimers());
beforeEach(() => { heroSafe.value = 0; peersSafe.value = [0, 0, 0, 0]; peersAt.value = [NOBODY, NOBODY, NOBODY, NOBODY]; });

const count = (tree: TestRenderer.ReactTestRenderer, testID: string) => tree.root.findAll(n => n.props?.testID === testID && typeof n.type === "string").length;
const step = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };

// ---- the raider who has seen the rider ---------------------------------------------------------------------

async function raid(rider: number, quiet = false, nth = 3) {
	const contact = jest.fn();
	const manual = { value: 1 } as any, heroX = { value: rider } as any, gallop = { value: 0 } as any;
	const night = (front = freshFront) => <Invaders season="summer" front={front} tier={0} leftWall={200} rightWall={330} party={{ west: ["raider", "raider"], east: ["raider"], level: 3 }} night={nth} burning={false} daylight={false}
		stage="attack" hero={{ legend: "silver" } as any} heroX={heroX} manual={manual} gallop={gallop} scale={6} quiet={quiet} contact={contact} folk={() => ({}) as any} aim={() => {}} disarm={() => {}} bows={[]} alert={false} />;
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(night()); });
	return { tree, contact, night };
}

it.each([false, true])("goes for the rider outside the wall, rears back with a snarl and nothing over his head, then strikes once (reduced motion %s)", async quiet => {
	const { tree, contact } = await raid(189, quiet);
	let snarled = false;
	const deaf = watchFx(e => { if (e.t === "snarl") snarled = true; });
	try {
		let warned = 0;
		for (let ms = 0; ms < 2600 && !contact.mock.calls.length; ms += 16) {
			await step(16);
			if (snarled) warned += 16;
			expect(count(tree, "raider-warning")).toBe(0);
		}
		// time to see it coming; with reduced motion he is still and silent
		if (quiet) expect(snarled).toBe(false);
		else expect(warned).toBeGreaterThanOrEqual(300);
		const [at, flank, who] = contact.mock.calls[0];
		expect(flank).toBe("west");
		expect(at).toBeGreaterThan(190);
		expect(at).toBeLessThan(195);
		expect(who.kind).toBeDefined();
		expect(who.land).toBeLessThan(200);
		// blinking: nobody strikes again, and not a moment longer than that
		for (let ms = 0; ms < SAFE_MS - 100; ms += 50) await step(50);
		expect(contact).toHaveBeenCalledTimes(1);
		for (let ms = 0; ms < 2000; ms += 50) await step(50);
		expect(contact.mock.calls.length).toBeGreaterThan(1);
	} finally {
		deaf();
		await act(async () => tree.unmount());
	}
});

it.each([1, 2, 3])("a raider he runs into takes a coin at once, on night %s, without rearing back first", async night => {
	const { tree, contact } = await raid(197.5, false, night);
	try {
		await step(60);
		expect(contact).toHaveBeenCalledTimes(1);
		await step(600);
		expect(contact).toHaveBeenCalledTimes(1);
	} finally {
		await act(async () => tree.unmount());
	}
});

it("leaves a rider behind the wall alone", async () => {
	const { tree, contact } = await raid(204);
	try {
		for (let ms = 0; ms < 3000; ms += 50) await step(50);
		expect(contact).not.toHaveBeenCalled();
		expect(count(tree, "raider-warning")).toBe(0);
	} finally {
		await act(async () => tree.unmount());
	}
});

it("goes for the nearest of all the riders, and says whom he has struck", async () => {
	peersAt.value = [NOBODY, 400, 190, NOBODY];
	const { contact } = await raid(300);
	await step(9000);
	expect(contact).toHaveBeenCalled();
	expect(contact.mock.calls.every(([, , who]) => who.peer === 2)).toBe(true);
	expect(peersSafe.value[2]).toBeGreaterThan(0);
	expect(peersSafe.value[1]).toBe(0);
	expect(heroSafe.value).toBe(0);
});
