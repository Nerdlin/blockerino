import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { createStore } from "jotai";
import { freshFront, type Front } from "@/constants/CampFront";
import { FoesContext, type Foes } from "@/constants/CampFoes";
import { defaultHero } from "@/constants/CampHero";
import { CoopContext, CoopGuest, CoopHost, type Coop, type Frame } from "@/constants/CoopLink";
import { apart, Puppets, TheirCoins } from "./CoopRiders";
import { CoinDrop } from "./drops";
import { Greed } from "./raiders";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const shared = (value: number) => ({ value }) as any;
const drop = { quiet: true, scale: 8, x: 100, manual: shared(1), heroX: shared(300), pickup: jest.fn() };
const show = async (node: React.ReactElement) => { let tree!: TestRenderer.ReactTestRenderer; await act(async () => { tree = TestRenderer.create(node); }); return tree; };
const guest = () => new CoopGuest({ send: () => undefined }, createStore(), () => undefined);
const host = () => new CoopHost({ send: () => undefined }, { store: createStore(), world: () => ({}), clock: () => ({ now: 0, held: false }), call: async () => true });
const seen = (tree: TestRenderer.ReactTestRenderer, id: string) => tree.root.findAll((n) => n.props?.testID === id && typeof n.type === "string").length;
const within = (coop: Coop, node: React.ReactNode) => <CoopContext.Provider value={coop}>{node}</CoopContext.Provider>;

it("the coins of the road are the host's: the guest's scene drops none of its own, but those poured out for him", async () => {
	expect(seen(await show(within(guest(), <CoinDrop {...drop} />)), "camp-drop")).toBe(0);
	expect(seen(await show(within(guest(), <CoinDrop mine {...drop} />)), "camp-drop")).toBe(1);
	const coop = host(), tree = await show(within(coop, <CoinDrop {...drop} />));
	expect([...coop.drops.values()].map((it) => it.x)).toEqual([100]);
	drop.pickup.mockClear();
	await act(async () => { const [it] = coop.drops.values(); it.take(); it.take(); });
	expect(drop.pickup).toHaveBeenCalledTimes(1);
	await act(async () => tree.unmount());
	expect(coop.drops.size).toBe(0);
});

it("the guest's scene makes no raiders, and shows those of the host", async () => {
	const raider = <Greed kind="raider" stage="attack" quiet scale={8} startAt={0} endAt={50} delay={0} combat={{ front: freshFront as Front, side: "west", gate: 60, pikes: false }} />;
	expect(seen(await show(within(guest(), raider)), "camp-raider")).toBe(0);
	expect(seen(await show(raider), "camp-raider")).toBe(1);
	const coop = guest(), foes: Foes = new Map();
	const tree = await show(<FoesContext.Provider value={foes}>{within(coop, <><Puppets coop={coop} scale={8} /><TheirCoins coop={coop} heroX={shared(0)} scale={8} /></>)}</FoesContext.Provider>);
	const say = (frame: object) => act(async () => { coop.receive({ from: "h", ...frame } as Frame); });
	await say({ k: "world", v: 3, now: 0, world: {} });
	await say({ k: "tick", n: 0, h: 0, s: 0, r: [], t: null, f: [["a", "raider", 80, 0, 1, "walk", 0], ["b", "mask", 90, 0, 1, "attack", 0]], c: [[1, 70, 1]] });
	expect([seen(tree, "camp-puppet"), seen(tree, "camp-their-coin")]).toEqual([2, 1]);
	// they can be aimed at, and nothing done to them here counts
	expect([...foes.values()].map((it) => it.at())).toEqual([80, 90]);
	await say({ k: "tick", n: 1, h: 0, s: 0, r: [], t: null, f: [["b", "mask", 90, 0, 1, "attack", 0]], c: [], dead: ["a"] });
	expect(seen(tree, "camp-puppet")).toBe(2);
	expect(foes.size).toBe(1);
	expect(tree.root.findAll((n) => n.props?.testID === "foe-raider-die" && typeof n.type === "string")).toHaveLength(1);
});

it("two riders in the same clothes are told apart", () => {
	const mine = defaultHero();
	expect(apart(mine, mine)).toMatchObject({ legend: "none", cape: "blue" });
	expect(apart({ ...mine, legend: "frost" }, mine).legend).toBe("frost");
	expect(apart({ ...mine, legend: "none", cape: "blue" }, { ...mine, legend: "none", cape: "blue" }).cape).toBe("green");
	expect(new Set([0, 1, 2].map((nth) => apart(mine, mine, nth).cape)).size).toBe(3);
});
