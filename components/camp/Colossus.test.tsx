import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { FoesContext, SpellContext, WardsContext, type Foes, type Ward } from "@/constants/CampFoes";
import { CALL, COLOSSUS_HP, COLOSSUS_STANDS, FIST, SKILL_BLOW, SKILL_STUN_MS } from "@/constants/Colossus";
import { castSpell, skillOf, type Spell } from "@/constants/HeroSkill";
import { campNow } from "@/constants/CampTime";
import { LINES } from "@/constants/Narrator";
import { voiceBank } from "@/siege-engine/audio/voice";
import { Colossus, ColossusBar } from "./Colossus";
import type { GreedStage } from "./raiders";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.setTimeout(60000);
beforeAll(async () => { await new Promise(done => setTimeout(done, 100)); jest.useFakeTimers(); });
afterAll(() => jest.useRealTimers());
const step = async (ms: number) => { for (let t = 0; t < ms; t += 60) await act(async () => { jest.advanceTimersByTime(60); }); };
const has = (tree: TestRenderer.ReactTestRenderer, id: string) => tree.root.findAll(n => n.props?.testID === id).length > 0;
const WARDS: Record<"west" | "east", Ward> = { west: { gate: 115, out: -1, ice: false, stunned: 0 }, east: { gate: 466, out: 1, ice: false, stunned: 0 } };

async function stand(left = COLOSSUS_HP, march = 3000) {
	const foes: Foes = new Map(), told = { blow: jest.fn(), call: jest.fn(), hurt: jest.fn(), fell: jest.fn(), contact: jest.fn() };
	let spell: Spell | null = null, stage: GreedStage = "walk", wards = WARDS, gate = 115;
	const view = () => <FoesContext.Provider value={foes}><SpellContext.Provider value={spell}><WardsContext.Provider value={wards}>
		<Colossus side="west" portal={44} gate={gate} down={false} march={march} stage={stage} left={left} {...told} heroX={{ value: 130 } as never} scale={8} quiet={false} />
	</WardsContext.Provider></SpellContext.Provider></FoesContext.Provider>;
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(view()); });
	const change = async (next: { spell?: Spell; stage?: GreedStage; wards?: typeof WARDS; gate?: number }) => { spell = next.spell ?? spell; stage = next.stage ?? stage; wards = next.wards ?? wards; gate = next.gate ?? gate; await act(async () => tree.update(view())); };
	return { foes, told, tree, change, he: () => [...foes.values()][0] };
}

it("walks up to the wall with the raid and beats at it with both fists", async () => {
	const { told, tree, change, he } = await stand();
	expect(he().kind).toBe("colossus");
	await step(3000);
	expect(told.blow).not.toHaveBeenCalled();
	await change({ stage: "attack" });
	await step(4200 + FIST.ms[1]);
	expect(he().at()).toBeCloseTo(115 - COLOSSUS_STANDS, 0);
	expect(told.blow.mock.calls[0]).toEqual(["west", FIST.blow[1]]);
	// the wall is lost: he goes for the next one
	await change({ gate: 260 });
	await step(3000);
	expect(he().at()!).toBeGreaterThan(110);
	await act(async () => tree.unmount());
});

it("turns at half of his strength: he calls, burns and strikes harder", async () => {
	const { told, tree, change, he } = await stand(COLOSSUS_HP, 100);
	await change({ stage: "attack" });
	await step(4500);
	await act(async () => he().hurt(COLOSSUS_HP / 2));
	expect(told.hurt).toHaveBeenLastCalledWith(COLOSSUS_HP / 2);
	await step(CALL.ms + 1500);
	expect(told.call).toHaveBeenCalledTimes(1);
	await step(FIST.ms[2] + 1500);
	expect(told.blow.mock.calls.at(-1)).toEqual(["west", FIST.blow[2]]);
	await act(async () => tree.unmount());
});

it("the skill of the rider hurts and stops him, once for one use of it", async () => {
	const { told, tree, change, he } = await stand();
	await step(1200);
	const at = he().at()!, spell = castSpell(skillOf("fire"), at + 5, at + 5, campNow());
	await change({ spell });
	expect(told.hurt.mock.calls).toEqual([[COLOSSUS_HP - SKILL_BLOW.blaze]]);
	const held = he().at()!;
	await step(SKILL_STUN_MS - 200);
	expect(he().at()).toBe(held);
	await step(900);
	expect(he().at()!).toBeGreaterThan(held);
	expect(told.hurt).toHaveBeenCalledTimes(1);
	await act(async () => tree.unmount());
});

it("a wall that flares up slows him, but does not stop one so great", async () => {
	const { tree, change, he } = await stand();
	await change({ gate: 60, wards: { ...WARDS, west: { gate: 60, out: -1, ice: false, stunned: campNow() + 9000 } } });
	await step(600);
	expect(he().at()!).toBeGreaterThan(44);
	await act(async () => tree.unmount());
});

it("comes apart block by block, is no foe any more, and is told of once", async () => {
	const { foes, told, tree, he } = await stand();
	await step(600);
	const him = he();
	await act(async () => him.hurt(999));
	expect([foes.size, told.fell.mock.calls.length, told.hurt.mock.calls.at(-1)]).toEqual([0, 1, [0]]);
	await step(2600);
	expect(has(tree, "colossus-death")).toBe(true);
	await act(async () => him.hurt(5));
	expect(told.fell).toHaveBeenCalledTimes(1);
	await act(async () => tree.unmount());
});

it("goes back into the dark with the morning", async () => {
	const { foes, told, tree, change } = await stand();
	await step(1200);
	await change({ stage: "die" });
	await step(1500);
	expect([foes.size, told.fell.mock.calls.length, has(tree, "colossus-walk")]).toEqual([0, 0, true]);
	await act(async () => tree.unmount());
});

it("the bar shows what is left", async () => {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(<ColossusBar left={COLOSSUS_HP / 4} name="Siege Colossus" width={800} />); });
	expect(tree.root.findAll(n => n.props?.testID === "colossus-hp")[0].props.style.width).toBeCloseTo(288 / 4, -1);
	await act(async () => tree.unmount());
});

it("the herald has words for the altar, the crypt, the Colossus and the victory in both languages", () => {
	for (const line of ["pact", "crypt", "colossus", "triumph"] as const) {
		expect(LINES).toContain(line);
		for (const language of ["ru", "en"] as const) expect(voiceBank(language)[line]!.length).toBeGreaterThan(10000);
	}
});
