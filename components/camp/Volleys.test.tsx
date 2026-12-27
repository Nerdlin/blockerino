import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { FoesContext, SpellContext, swordFinds, type Foe, type Foes } from "@/constants/CampFoes";
import { BOW_AIM, HP } from "@/constants/Raids";
import { castSpell, skillOf } from "@/constants/HeroSkill";
import { campNow } from "@/constants/CampTime";
import { Volleys, type Blade, type Bow } from "./Volleys";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.setTimeout(20000);
beforeAll(async () => { await new Promise(done => setTimeout(done, 100)); jest.useFakeTimers(); });
afterAll(() => jest.useRealTimers());

const step = async (ms: number) => { for (let t = 0; t < ms; t += 50) await act(async () => { jest.advanceTimersByTime(50); }); };
const count = (tree: TestRenderer.ReactTestRenderer, testID: string) => tree.root.findAll(n => n.props?.testID === testID && typeof n.type === "string").length;
/** raiders that stand still, and leave the field when they are down */
function field(...at: [Foe["kind"], number][]) {
	const foes: Foes = new Map(), hurt: Record<string, number> = {};
	at.forEach(([kind, x], i) => {
		const key = kind + i;
		hurt[key] = 0;
		foes.set(key, { kind, at: () => x, left: () => HP[kind] - hurt[key], hurt: n => { if ((hurt[key] += n) >= HP[kind]) foes.delete(key); } });
	});
	return { foes, hurt };
}
const bow = (i: number, over: Partial<Bow> = {}): Bow => ({ id: "b" + i, side: "west", x: 266 + i, row: 21, reach: 28, ...over });
async function fight(foes: Foes, bows: Bow[], blades: Blade[] = [], random = () => .5) {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(<FoesContext.Provider value={foes}><Volleys {...{ bows, blades, random }} stage="attack" swift={false} scale={6} quiet={false} /></FoesContext.Provider>); });
	return tree;
}

it("nobody dies before a wall without archers, however long it lasts", async () => {
	const { foes } = field(["raider", 256], ["raider", 254]);
	const tree = await fight(foes, []);
	await step(20000);
	expect(foes.size).toBe(2);
	await act(async () => tree.unmount());
});

it("the archers bring them down one after the other, a mask three times slower", async () => {
	const { foes } = field(["raider", 256], ["mask", 250]);
	const tree = await fight(foes, [bow(0)]);
	await step(1000);
	expect(count(tree, "siege-arrow")).toBeGreaterThan(0);
	await step(1200);
	expect([...foes.keys()]).toEqual(["mask1"]);
	await step(3000);
	expect(foes.size).toBe(1);
	await step(3000);
	expect(foes.size).toBe(0);
	// with nobody to shoot at no arrow is in the air
	await step(1500);
	expect(count(tree, "siege-arrow")).toBe(0);
	await act(async () => tree.unmount());
});

it("an arrow that misses hurts nobody, and nobody shoots across the camp or out of reach", async () => {
	const missed = field(["raider", 256]);
	const tree = await fight(missed.foes, [bow(0)], [], () => Math.min(.99, BOW_AIM + .1));
	await step(6000);
	expect(missed.hurt.raider0).toBe(0);
	await act(async () => tree.unmount());
	const far = field(["raider", 200], ["raider", 380]);
	const other = await fight(far.foes, [bow(0)]);
	await step(6000);
	expect(far.foes.size).toBe(2);
	await act(async () => other.unmount());
});

it("shoots first at whoever has somebody in his claws", async () => {
	const { foes, hurt } = field(["raider", 258], ["raider", 246]);
	foes.get("raider1")!.urgent = () => true;
	const tree = await fight(foes, [bow(0)]);
	await step(1200);
	expect([hurt.raider0, hurt.raider1]).toEqual([0, 1]);
	await act(async () => tree.unmount());
});

it("the men of a squad cut down whoever comes through the breach", async () => {
	const { foes } = field(["mask", 272]);
	const tree = await fight(foes, [], [{ id: "k", side: "west", x: 270, power: 2 }]);
	await step(1200);
	expect(count(tree, "melee-impact") + (foes.size ? 0 : 1)).toBeGreaterThan(0);
	await step(1000);
	expect(foes.size).toBe(0);
	await act(async () => tree.unmount());
});

it("one swing of the rider's sword finds two of a crowd, the nearest", () => {
	const { foes } = field(["raider", 300], ["raider", 302], ["raider", 301], ["raider", 340]);
	const found = swordFinds(foes, 299).map(foe => foe.at());
	expect(found).toEqual([300, 301]);
	expect(swordFinds(foes, 320)).toEqual([]);
});

it("the war cry quickens the archers who hear it, and nobody else", async () => {
	const shots = async (x: number) => {
		const { foes, hurt } = field(["brute", 256]), now = campNow(), spell = castSpell(skillOf("silver"), x, x, now);
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<FoesContext.Provider value={foes}><SpellContext.Provider value={spell}><Volleys bows={[bow(0)]} blades={[]} random={() => .5} stage="attack" swift={false} scale={6} quiet={false} /></SpellContext.Provider></FoesContext.Provider>); });
		await step(5400);
		await act(async () => tree.unmount());
		return hurt.brute0;
	};
	const near = await shots(266), far = await shots(320);
	expect(far).toBeGreaterThan(0);
	expect(near).toBeGreaterThanOrEqual(far + 2);
});

it("a burning arrow does the work of two", async () => {
	const blows = async (fiery: boolean) => {
		const { foes, hurt } = field(["brute", 256]);
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<FoesContext.Provider value={foes}><Volleys bows={[bow(0)]} blades={[]} fiery={fiery} random={() => .5} stage="attack" swift={false} scale={6} quiet={false} /></FoesContext.Provider>); });
		await step(5000);
		await act(async () => tree.unmount());
		return hurt.brute0;
	};
	const plain = await blows(false);
	expect(plain).toBeGreaterThan(0);
	expect(await blows(true)).toBe(2 * plain);
});

describe("two runes that answer one another", () => {
	/** blows on everybody after `ms`, with one bow of a tower */
	const after = async (ms: number, at: [Foe["kind"], number][], over: Partial<Bow>, cold: number[] = []) => {
		const { foes, hurt } = field(...at);
		cold.forEach(i => { foes.get(at[i][0] + i)!.cold = () => true; });
		const tree = await fight(foes, [bow(0, over)]);
		await step(ms);
		await act(async () => tree.unmount());
		return hurt;
	};
	it("a third more on a brute with the shock, and not on a mask", async () => {
		// the odd parts of a blow go by chance: .29 is under .3
		const blow = async (kind: Foe["kind"], resonance?: Bow["resonance"]) => { const { foes, hurt } = field([kind, 256]), tree = await fight(foes, [bow(0, { resonance })], [], () => .29); await step(1400); await act(async () => tree.unmount()); return hurt[kind + 0]; };
		expect([await blow("brute"), await blow("brute", "shock"), await blow("mask", "shock")]).toEqual([1, 2, 1]);
	});
	it("the spark bursts among those who stand close, and only there", async () => {
		const at: [Foe["kind"], number][] = [["brute", 258], ["brute", 256], ["brute", 248]];
		const plain = await after(3000, at, { rune: "fire" }), spark = await after(3000, at, { rune: "fire", resonance: "spark" });
		expect(plain.brute1).toBe(0);
		expect(spark.brute1).toBeGreaterThan(0);
		expect([spark.brute0, spark.brute2]).toEqual([plain.brute0, 0]);
	});
	it("the superconductor reaches two more of the cold ones", async () => {
		const at: [Foe["kind"], number][] = [["brute", 260], ["brute", 258], ["brute", 256], ["brute", 250], ["brute", 248]];
		const plain = await after(8000, at, { rune: "bolt" }, [3, 4]), more = await after(8000, at, { rune: "bolt", resonance: "conductor" }, [3, 4]);
		expect([plain.brute3, plain.brute4]).toEqual([0, 0]);
		expect(more.brute3).toBeGreaterThan(0);
		expect(more.brute4).toBeGreaterThan(0);
		expect(more.brute1).toBe(plain.brute1);
	});
});
