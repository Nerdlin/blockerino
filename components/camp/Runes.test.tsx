import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { FoesContext, wardPace, type Foe, type Foes, type Ward } from "@/constants/CampFoes";
import { DARK } from "@/constants/Isles";
import { BOUNTY, BURN_MS, CHAIN, CHILL } from "@/constants/Runes";
import { campNow, openCampClock } from "@/constants/CampTime";
import { challenges } from "@/constants/i18n/challenges";
import { CARD_ART } from "@/constants/CardArt";
import { Volleys, type Bow } from "./Volleys";
import { CardRow, ChoiceCards, giftChoices } from "./ChoiceCards";
import { RuneDress, RuneOffer, ShardPurse } from "./RuneArt";
import { watchFx, type SiegeFx } from "@/siege-engine/fx";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.setTimeout(60000);
beforeAll(async () => { await new Promise(done => setTimeout(done, 100)); jest.useFakeTimers(); });
afterAll(() => jest.useRealTimers());
const step = async (ms: number) => { for (let t = 0; t < ms; t += 50) await act(async () => { jest.advanceTimersByTime(50); }); };
const has = (tree: TestRenderer.ReactTestRenderer, testID: string) => tree.root.findAll(n => n.props?.testID === testID).length > 0;
const press = (tree: TestRenderer.ReactTestRenderer, testID: string) => act(async () => { tree.root.findAll(n => n.props?.testID === testID && n.props.onPress)[0].props.onPress(); });

function field(hp: number, ...at: [Foe["kind"], number][]) {
	const foes: Foes = new Map(), hurt: number[] = at.map(() => 0), chilled: number[] = at.map(() => 0);
	at.forEach(([kind, x], i) => foes.set("f" + i, { kind, at: () => x, left: () => Math.max(0, hp - hurt[i]), hurt: n => { if ((hurt[i] += n) >= hp) foes.delete("f" + i); }, chill: () => { chilled[i]++; } }));
	return { foes, hurt, chilled };
}
const bow = (rune?: Bow["rune"]): Bow => ({ id: "tower", side: "west", x: 266, row: 15, reach: 28, rune });
async function fight(foes: Foes, rune: Bow["rune"], ms: number, more: Partial<React.ComponentProps<typeof Volleys>> = {}) {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(<FoesContext.Provider value={foes}><Volleys bows={[bow(rune)]} blades={[]} random={() => .5} stage="attack" swift={false} scale={6} quiet={false} {...more} /></FoesContext.Provider>); });
	await step(ms);
	await act(async () => tree.unmount());
}

describe("a tower with a rune", () => {
	it("fire goes on burning whoever was hit", async () => {
		const plain = field(99, ["brute", 256]), fire = field(99, ["brute", 256]);
		await fight(plain.foes, undefined, 1900 + BURN_MS);
		await fight(fire.foes, "fire", 1900 + BURN_MS);
		expect(fire.hurt[0]).toBeGreaterThan(plain.hurt[0]);
	});
	it("ice holds him back and does no more harm than any arrow", async () => {
		const ice = field(99, ["mask", 256]);
		await fight(ice.foes, "ice", 1800);
		expect([ice.hurt[0], ice.chilled[0]]).toEqual([1, 1]);
		const now = 1000;
		expect([wardPace(undefined, "mask", 256, now, now + CHILL.ms), wardPace(undefined, "brute", 256, now, now + 1), wardPace(undefined, "mask", 256, now, now)]).toEqual([CHILL.pace, CHILL.big, 1]);
	});
	it("lightning jumps to two more with every fourth shot", async () => {
		const bolt = field(99, ["brute", 256], ["raider", 253], ["raider", 251], ["raider", 249]), arcs: SiegeFx[] = [], off = watchFx(e => { if (e.t === "arc") arcs.push(e); });
		await fight(bolt.foes, "bolt", 1700 * CHAIN.every + 1100);
		off();
		expect(arcs).toHaveLength(CHAIN.most);
		expect(bolt.hurt.slice(1)).toEqual([1, 1, 0]);
	});
	it("gold pays for those it brings down, and only so much in one night", async () => {
		const gold = field(1, ...Array.from({ length: 7 }, (_, i): [Foe["kind"], number] => ["raider", 256 - i])), paid = jest.fn();
		await fight(gold.foes, "gold", 1700 * 8 + 1500, { bounty: paid });
		expect(gold.foes.size).toBe(0);
		expect(paid.mock.calls).toEqual(Array(BOUNTY.most).fill([266]));
	});
	it("goes twice as deep into the Colossus, gold does not", async () => {
		const deep = field(999, ["colossus", 256]), plain = field(999, ["colossus", 256]), gold = field(999, ["colossus", 256]);
		await fight(deep.foes, "ice", 1800); await fight(plain.foes, undefined, 1800); await fight(gold.foes, "gold", 1800);
		expect([deep.hurt[0], plain.hurt[0], gold.hurt[0]]).toEqual([2, 1, 1]);
	});
	it("the dark gift makes every fifth arrow or so hit twice", async () => {
		const dark = field(999, ["brute", 256]);
		await fight(dark.foes, undefined, 1800, { blow: DARK.bows, random: () => .3 });
		expect(dark.hurt[0]).toBe(2);
	});
});

it("a wall of ice holds them at its gate, a wall that has flared up stops them", () => {
	const ward: Ward = { gate: 119, out: -1, ice: true, stunned: 0 }, now = campNow();
	expect([wardPace(ward, "raider", 114, now, 0), wardPace(ward, "raider", 90, now, 0)]).toEqual([.6, 1]);
	expect([wardPace({ ...ward, stunned: now + 9 }, "raider", 114, now, 0), wardPace({ ...ward, stunned: now + 9 }, "brute", 114, now, 0), wardPace({ ...ward, stunned: now + 9 }, "flyer", 114, now, 0)]).toEqual([0, .35, 1]);
});

const heights = { west: 4, east: 4, tower: 4, yard: 0, p1: 0, p2: 4, p4: 0, p5: 0, p6: 0, p8: 0, p9: 0, p10: 0, p12: 0, p13: 0 }, life = { heroX: { value: 300 } as never, scale: 8, live: false };
it("is seen in the building it was set into, and is gone with it", async () => {
	const dress = (more: object) => <RuneDress runes={{ tower: { kind: "ice" }, p1: { kind: "fire" }, p2: { kind: "bolt" }, mill: { kind: "gold", left: 1 } }} thorns heights={heights} edges={{ west: 260, east: 392, p2: 115, p5: 480, p8: 98, p12: 592 }} damage={{ p2: 0, east: 0 }} towers={{ tower: 354, yard: 265, p1: 148, p4: 452, p6: 127.5, p9: 63.25, p10: 566, p13: 646 }} farms={{ mill: 236 }} {...life} {...more} />;
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(dress({})); });
	expect(["rune-tower-ice", "rune-tower-fire", "rune-wall-bolt", "rune-wall-thorns", "rune-farm-gold"].map(id => has(tree, id))).toEqual([true, false, true, true, true]);
	await act(async () => tree.update(dress({ damage: { p2: .9, east: 0 }, farms: {} })));
	expect([has(tree, "rune-wall-bolt"), has(tree, "rune-farm-gold")]).toEqual([false, false]);
	await act(async () => tree.unmount());
});

it("shows the shards only when there are some, and sets one with one tap", async () => {
	let tree!: TestRenderer.ReactTestRenderer;
	const pick = jest.fn();
	await act(async () => { tree = TestRenderer.create(<><ShardPurse shards={{ ice: 2 }} style={{}} /><RuneOffer runes={["ice", "gold"]} title="Set" about={r => r} onPick={pick} style={{}} /></>); });
	expect([has(tree, "shard-ice"), has(tree, "shard-gold")]).toEqual([true, false]);
	await press(tree, "rune-set-gold");
	expect(pick).toHaveBeenCalledWith("gold");
	await act(async () => tree.update(<ShardPurse shards={undefined} style={{}} />));
	expect(has(tree, "camp-shards")).toBe(false);
	await act(async () => tree.unmount());
});

it("stops the hour of the island behind the cards, and takes one tap; what cannot be paid is shut", async () => {
	let tree!: TestRenderer.ReactTestRenderer;
	const pick = jest.fn(), leave = jest.fn(), close = openCampClock(true);
	const cards = [{ id: "dark", art: CARD_ART.dark, name: "Dark", about: "a" }, { id: "light", art: CARD_ART.light, name: "Light", about: "b", shut: true }];
	await act(async () => { tree = TestRenderer.create(<ChoiceCards title="Altar" cards={cards} onPick={pick} leave="Leave" onLeave={leave} />); });
	const was = campNow();
	await step(3000);
	expect(campNow() - was).toBeLessThan(100);
	await press(tree, "choice-dark"); await press(tree, "choice-leave");
	expect([pick.mock.calls, leave.mock.calls.length]).toEqual([[["dark"]], 1]);
	expect(tree.root.findAll(n => n.props?.testID === "choice-light" && n.props.onPress)[0].props.disabled).toBe(true);
	await act(async () => tree.unmount());
	const after = campNow();
	await step(1000);
	expect(campNow() - after).toBeGreaterThan(500);
	close();
});

it("lays out the cards of a sortie, with words for each in both languages", async () => {
	const words = (list: Record<string, string>) => (key: string) => { if (!list[key]) throw new Error(key); return list[key]; };
	for (const list of [challenges.en, challenges.ru] as Record<string, string>[]) {
		const cards = giftChoices([{ t: "shard", rune: "bolt" }, { t: "supply", supply: "walls" }, { t: "supply", supply: "volley" }], words(list));
		expect(cards.map(c => c.id)).toEqual(["0", "1", "2"]);
		for (const id of ["flash", "thorns", "rhythm", "runes"]) { words(list)("camp.doctrine." + id); words(list)(`camp.doctrine.${id}.about`); }
		for (const [kind, runes] of [["tower", ["fire", "ice", "bolt", "gold"]], ["wall", ["fire", "ice", "bolt"]], ["farm", ["gold"]]] as const) for (const rune of runes) words(list)(`camp.rune.${kind}.${rune}.about`);
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<CardRow small cards={cards} onPick={() => {}} />); });
		expect(has(tree, "choice-2")).toBe(true);
		await act(async () => tree.unmount());
	}
});
