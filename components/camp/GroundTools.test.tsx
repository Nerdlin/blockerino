import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { createStore, Provider, useAtomValue } from "jotai";
import { frontAtom, freshFront, type Front } from "@/constants/CampFront";
import { dropTool, groundTools } from "@/constants/Racks";
import { toolsOf } from "@/constants/Works";
import { SITE } from "@/constants/CampLayout";
import { CampWorldLife } from "../CampLife";
import { Invaders } from "./Invaders";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/CampStore", () => ({ loadCamp: async () => ({ stones: 0, earned: 0, levels: { wall: 0, tower: 0, fire: 0, flag: 0 }, styles: {}, ownedStyles: [] }) }));
jest.setTimeout(60000);

beforeAll(() => new Promise(done => setTimeout(done, 100)));
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const levels = { wall: 2, tower: 0, fire: 0, flag: 0 };
const village = (over: Partial<Front>): Front => ({ ...freshFront, folk: 1, tools: { bow: 2, hammer: 1 }, ...over });
function Camp({ stage }: { stage: "away" | "attack" }) {
	const front = useAtomValue(frontAtom);
	return <CampWorldLife camp={{ earned: 24, levels }} front={front} scale={6} night={2} stage={stage} daylight={stage === "away"}
		unarm={() => {}} party={{ west: [], east: ["raider"], level: 2 }} heroX={{ value: 310 } as any} gallop={{ value: 0 } as any} />;
}
const open = async (front: Front, stage: "away" | "attack") => {
	const store = createStore();
	store.set(frontAtom, front);
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(<Provider store={store}><Camp stage={stage} /></Provider>); });
	return { tree, store };
};
const seen = (tree: TestRenderer.ReactTestRenderer, testID: string) => tree.root.findAll(n => n.props?.testID === testID && typeof n.type === "string").length;
const step = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };

it("sends a free villager to the tool on the ground, and makes an archer of him there", async () => {
	const { tree, store } = await open(dropTool(village({ spare: 1 }), "bow", SITE.keep + 20), "away");
	try {
		expect(seen(tree, "ground-tool-bow")).toBe(1);
		await step(5000);
		const front = store.get(frontAtom);
		expect([groundTools(front), front.spare, toolsOf(front, levels, "bow")]).toEqual([[], undefined, 3]);
		expect(seen(tree, "ground-tool-bow")).toBe(0);
	} finally { await act(async () => tree.unmount()); }
});

it("a Greed carries the tool he struck out of somebody's hands, and drops it where he falls", async () => {
	const { tree, store } = await open(village({}), "attack");
	try {
		const raid = () => tree.root.findByType(Invaders).props;
		// the builder waits behind the eastern wall; the archers are up and out of a low blow's reach
		const x = raid().rightWall - 6;
		await act(async () => { raid().disarm(x, false, "east0"); });
		// it is in his arms: neither with the man who runs nor on the road
		expect([seen(tree, "unarmed-resident"), seen(tree, "dropped-hammer"), seen(tree, "ground-tool-hammer")]).toEqual([1, 0, 0]);
		await act(async () => { raid().spill("east0", x + 6); });
		expect(seen(tree, "ground-tool-hammer")).toBe(1);
		// written down once the village has counted the loss
		expect(groundTools(store.get(frontAtom))).toEqual([]);
		await step(30000);
		expect(groundTools(store.get(frontAtom)).map(it => [it.tool, it.x])).toEqual([["hammer", Math.round((x + 6) * 10) / 10]]);
		expect(seen(tree, "ground-tool-hammer")).toBe(1);
	} finally { await act(async () => tree.unmount()); }
});
