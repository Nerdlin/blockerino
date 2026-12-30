import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { freshFront, type Front } from "@/constants/CampFront";
import { FoesContext, type Foe, type Foes, type Sweep } from "@/constants/CampFoes";
import type { Party } from "@/constants/Raids";
import { onFx, type SiegeFx } from "@/siege-engine/fx";
import { SIZE, engineFloor, towerFloor } from "@/constants/SceneScale";
import { CampWorldLife } from "../CampLife";
import { Perch } from "./parts";
import { STANDS } from "@/constants/CampWorld";
import { DAY_MS, DUSK_MS } from "@/constants/CampClock";
import { TRADE_X } from "@/constants/CampLayout";
import { MERCHANT_X } from "@/constants/MerchantWood";
import { FOLK_RUN, runs } from "@/constants/Stride";
import { CoinRelay } from "./drops";
import { meets, PACE } from "./Merchant";
import { TAKES_MS, toStall } from "@/constants/Farmers";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/CampStore", () => ({ loadCamp: async () => ({ stones: 0, earned: 0, levels: { wall: 0, tower: 0, fire: 0, flag: 0 }, styles: {}, ownedStyles: [] }) }));
jest.setTimeout(120000);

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

it("reserves loose gold for the nearest ally and pays only on a slow pass", () => {
	const relay = new CoinRelay(), pay = jest.fn(), shield = jest.fn(() => false);
	const far = { position: () => 18, purse: 0 }, near = { position: () => 20, purse: 0 };
	relay.people.add(far);
	relay.people.add(near);
	relay.coins.add({ x: 21, take: () => true });
	relay.coins.add({ x: 21, take: () => false }); // already picked up by the king
	relay.coins.add({ x: 26, take: () => true });
	relay.step(undefined, shield, pay);
	expect([far.purse, near.purse, relay.coins.size]).toEqual([0, 1, 1]);
	relay.step(undefined, shield, pay);
	relay.step(30, shield, pay);
	expect(pay).not.toHaveBeenCalled();
	relay.step(23, shield, pay);
	relay.step(23, shield, pay);
	expect(pay).toHaveBeenCalledTimes(1);
	expect(pay).toHaveBeenCalledWith(20, 1);
});
it("a squad repairs its shield before carrying the excess", () => {
	const relay = new CoinRelay(), knight = { position: () => 20, purse: 0, squad: 1 };
	relay.people.add(knight);
	const shield = jest.fn(() => false).mockReturnValueOnce(true);
	for (let i = 0; i < 2; i++) relay.coins.add({ x: 21, take: () => true });
	relay.step(undefined, shield, jest.fn());
	expect(shield).toHaveBeenCalledWith(1);
	expect(knight.purse).toBe(1);
});

it("the merchant walks at the pace of his donkey, and is home before the dusk", () => {
	expect(runs(PACE)).toBe(false);
	expect(900 + (16 + TRADE_X - MERCHANT_X) / PACE * 1000 + 1300).toBeLessThan(DAY_MS - DUSK_MS);
});

it("the merchant waits by the fire for the king, pours out his cart only before him, and leaves with the next coin", async () => {
	const pour = jest.fn(), trader = jest.fn(), king = { value: 400 }, at = (front: Partial<Front>) => scene(front, { pour, trader, heroX: king as any });
	const tree = await show(at({ days: 2, trade: 1 }));
	await step(900 + 16 / PACE * 1000 + 500);
	await step(30000);
	expect([meets(400), pour.mock.calls.length]).toEqual([false, 0]);
	king.value = TRADE_X + 9;
	await step(400);
	expect(pour).toHaveBeenCalledTimes(1);
	// empty now, he holds out his hand for as long as it takes
	await act(async () => tree.update(at({ days: 2, traded: 2 })));
	await step(30000);
	expect(trader).toHaveBeenLastCalledWith(true);
	await act(async () => tree.update(at({ days: 2, traded: 2, trade: 2 })));
	await step(2000);
	expect(trader).toHaveBeenLastCalledWith(false);
	expect(pour).toHaveBeenCalledTimes(1);
	await close(tree);
}, 120000);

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

it("shows as many men on a farm as have a scythe, and nobody on one that was only built", async () => {
	const land = { cleared: 1, built: 1, manor: 1 }, men = (n: number) => Array.from({ length: n }, (_, id) => ({ id, farm: "p0" as const, since: 0 }));
	for (const n of [0, 1, 4, 6]) {
		const tree = await show(scene({ land, farmers: men(n) }));
		expect(["", "-1", "-2", "-3", "-4", "-5"].filter(hand => count(tree, "camp-plot-farmer-0" + hand)).length).toBe(n);
		await close(tree);
	}
});

it("a villager walks to the stall of the scythes, takes one, and goes out to his farm as a farmer", async () => {
	const now = Date.now(), man = { id: 3, farm: "mill" as const, since: now }, tree = await show(scene({ farmers: [man] }, { mill: 1, tier: 2 }));
	const walks = (id: string) => tree.root.findAll(n => n.props?.testID === id && n.props.to !== undefined)[0]?.props as { to: number; who?: unknown } | undefined;
	expect(walks("camp-reaper")!.to).toBe(STANDS.scythe.x);
	// nobody can knock out of his hands what he does not hold yet
	expect(walks("camp-reaper")!.who).toBeUndefined();
	await step(toStall + TAKES_MS + 50);
	expect(walks("camp-reaper")).toBeUndefined();
	expect(walks("camp-harvester")!.to).toBeLessThan(STANDS.scythe.x - 20);
	expect(walks("camp-harvester")!.who).toEqual({ key: "reap3", tool: "scythe" });
	await close(tree);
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
		expect(men(tree)).toBe(trained ? 0 : 4);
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

it("mans every forward deck, leaves rear decks and returns after a breach", async () => {
	const render = (built: number) => scene({ land: { cleared: 16383, built } }, {
		camp: { earned: 24, levels: { wall: 5, tower: 6, fire: 2, flag: 1 } },
	});
	const middle = 2 | 4 | 16 | 32 | 64 | 512 | 1024 | 8192, outer = middle | 256 | 4096;
	const tree = await show(render(middle));
	const seats = () => tree.root.findAll(n => n.type === Perch && n.props.row === towerFloor(6, "classic"));
	expect(seats()).toHaveLength(18);
	expect(new Set(seats().map(n => n.props.left)).size).toBe(18);
	const deck = seats().map(n => n.props.left + 1.5).filter(x => Math.abs(x - 148) < 4);
	expect(deck).toHaveLength(3);
	for (const x of deck) expect(Math.abs(x - 148)).toBeLessThan(1.6);
	await act(async () => tree.update(render(outer)));
	expect(count(tree, "tower-archer-climbs")).toBe(6);
	expect(seats()).toHaveLength(12);
	expect(count(tree, "tower-top")).toBe(4);
	await act(async () => tree.update(render(outer & ~256)));
	await step(7000);
	expect(seats()).toHaveLength(15);
	await close(tree);
});

it("sends the archer of a tower down while the builders are at it, and up again to the new platform", async () => {
	const land = { cleared: 2, built: 2 }, high = (p1: number) => ({ west: 3, east: 3, tower: 3, yard: 0, p1, p2: 0, p4: 0, p5: 0, p6: 0, p8: 0, p9: 0, p10: 0, p12: 0, p13: 0 });
	const at = (raising: { site: "p1"; from: number; start: number }[], p1: number) => scene({ land }, { heights: high(p1), raising });
	const tree = await show(at([], 2));
	expect(count(tree, "tower-archer")).toBe(3);
	await act(async () => tree.update(at([{ site: "p1", from: 2, start: 1 }], 2)));
	// he is on the ladder, and nobody hangs over the scaffold
	expect([count(tree, "tower-archer"), count(tree, "tower-archer-climbs")]).toEqual([2, 1]);
	await step(2500);
	expect([count(tree, "tower-archer-climbs"), count(tree, "tower-archer-down")]).toEqual([0, 1]);
	const perch = tree.root.findAll(n => n.type === Perch && n.props.row === 24);
	expect(perch).toHaveLength(1);
	expect(Math.abs(perch[0].props.left + 1.5 - 148)).toBeGreaterThan(5);
	await act(async () => tree.update(at([], 3)));
	expect(count(tree, "tower-archer-climbs")).toBe(2);
	await step(2500);
	expect([count(tree, "tower-archer"), count(tree, "tower-archer-down")]).toEqual([4, 0]);
	expect(tree.root.findAll(n => n.type === Perch && n.props.row === towerFloor(3, "classic"))).toHaveLength(4);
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

it("an archer robbed of his bow comes home a villager, and struck again on the way he is a vagrant", async () => {
	for (const twice of [false, true]) {
		const unarm = jest.fn(), rob = jest.fn(), tree = await show(scene({}, { bowsHeld: 2, unarm, rob, party: nobody }));
		await step(200);
		const hit = (x: number) => act(async () => { tree.root.findAll(n => typeof n.props?.disarm === "function")[0].props.disarm(x, false); });
		const at = tree.root.findAll(n => n.props?.who?.key === "west" && n.props.x)[0].props.x.value as number;
		await hit(at);
		expect(count(tree, "ground-tool-bow")).toBe(1);
		expect(unarm).not.toHaveBeenCalled();
		if (twice) { await step(1000); await hit(at + FOLK_RUN); }
		else await step(Math.abs(STANDS.bow.x - at) * 1000 / FOLK_RUN + 1300);
		expect(unarm).toHaveBeenCalledWith("bow", twice ? "vagrant" : "villager");
		expect([unarm.mock.calls.length, rob.mock.calls.length]).toEqual([1, 0]);
		await close(tree);
	}
});

describe("a farmer who meets a raider", () => {
	const land = { cleared: 1, built: 1 }, man = { id: 5, farm: "p0" as const, since: 0 };
	const robbed = async () => {
		const unscythe = jest.fn(), rob = jest.fn(), tree = await show(scene({ land, farmers: [man] }, { unscythe, rob, party: nobody }));
		const hit = (x: number) => act(async () => { tree.root.findAll(n => typeof n.props?.disarm === "function")[0].props.disarm(x, false); });
		const at = tree.root.findAll(n => n.props?.testID === "camp-plot-farmer-0" && n.props.to !== undefined)[0].props.x.value as number;
		await hit(at);
		expect(count(tree, "camp-plot-farmer-0")).toBe(0);
		expect(count(tree, "ground-tool-scythe")).toBe(1);
		return { tree, unscythe, rob, hit, at };
	};
	it("runs home without his scythe, and is a villager there", async () => {
		const { tree, unscythe, rob, at } = await robbed();
		expect(unscythe).not.toHaveBeenCalled();
		await step(Math.abs(STANDS.scythe.x - at) * 1000 / FOLK_RUN + 1300);
		expect(unscythe).toHaveBeenCalledWith(5, "villager");
		// he does not sit by the stall and wait for a coin, as those with a bow or a hammer do
		expect(rob).not.toHaveBeenCalled();
		await close(tree);
	});
	it("caught again on the way he has nothing left, and goes back to the vagrants", async () => {
		const { tree, unscythe, rob, hit, at } = await robbed();
		await step(1000);
		await hit(at + FOLK_RUN);
		expect(unscythe).toHaveBeenCalledWith(5, "vagrant");
		expect(rob).not.toHaveBeenCalled();
		await close(tree);
	});
});

it("sends only the closest free vagrant, and hires him only at the coin", () => {
	const relay = new CoinRelay(), hire = jest.fn(), aim = jest.fn(), far = jest.fn();
	let x = 25;
	relay.seekers.add({ position: () => x, aim, hired: hire });
	relay.seekers.add({ position: () => 23, aim: far, hired: hire });
	relay.coins.add({ x: 46, take: () => true });
	const tick = () => relay.step(undefined, () => false, jest.fn());
	tick();
	expect(aim).toHaveBeenCalledWith(46);
	expect(far).not.toHaveBeenCalled();
	expect(hire).not.toHaveBeenCalled();
	x = 45;
	tick(); tick();
	expect(hire).toHaveBeenCalledTimes(1);
	expect(hire).toHaveBeenCalledWith(46);
});
it("a raider can beat a running vagrant to a coin, but cannot take two", () => {
	const relay = new CoinRelay(), flee = jest.fn(), aim = jest.fn(), hired = jest.fn();
	relay.seekers.add({ position: () => 10, aim, hired });
	const tick = () => relay.step(undefined, () => false, jest.fn());
	relay.coins.add({ x: 35, take: () => true });
	tick();
	expect(aim).not.toHaveBeenCalled();
	relay.coins.add({ x: 15, take: () => true, publicOnly: true });
	tick();
	expect(aim).toHaveBeenCalledWith(15);
	relay.thieves.add({ position: () => 16, flee });
	relay.coins.add({ x: 17, take: () => true });
	tick();
	expect(flee).toHaveBeenCalledTimes(1);
	expect(hired).not.toHaveBeenCalled();
	expect(relay.coins.size).toBe(2);
});
