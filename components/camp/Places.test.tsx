import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { FoesContext, type Foes } from "@/constants/CampFoes";
import { advanceExpedition, freshFront, resolveAssault, ASSAULT_MS, type Front } from "@/constants/CampFront";
import { enterTunnel, hpOf } from "@/constants/CaveRaid";
import { ambush, caveStrength, cryptLeft, cryptX, NEST_HP, NESTS, placesOn, sendToCrypt, strikeNest } from "@/constants/Isles";
import { bloodCut, isleCut } from "@/constants/Cutscene";
import { challenges } from "@/constants/i18n/challenges";
import { Cutscene } from "./Cutscene";
import { Pack } from "./Pack";
import { Places } from "./Places";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/Foreground", () => ({ appInFront: () => true, onForeground: () => () => {} }));
jest.setTimeout(60000);
beforeAll(async () => { await new Promise(done => setTimeout(done, 100)); jest.useFakeTimers(); });
afterAll(() => jest.useRealTimers());
const step = async (ms: number) => { for (let t = 0; t < ms; t += 50) await act(async () => { jest.advanceTimersByTime(50); }); };
const ids = (tree: TestRenderer.ReactTestRenderer) => new Set(tree.root.findAll(n => typeof n.type === "string" && !!n.props?.testID).map(n => n.props.testID as string));
const on = (island: number, more: Partial<Front> = {}): Front => ({ ...freshFront, island, days: 12, ...more });
const draw = async (front: Front) => { let tree!: TestRenderer.ReactTestRenderer; await act(async () => { tree = TestRenderer.create(<Places front={front} heroX={{ value: 300 } as never} scale={8} live={false} />); }); const seen = ids(tree); await act(async () => tree.unmount()); return seen; };

it("stands on its own islands only, and shows how far things have gone", async () => {
	expect((await draw(on(1))).size).toBe(0);
	expect([...(await draw(on(2)))]).toEqual(["altar-awake"]);
	expect(await draw(on(3, { altar: 11 }))).toEqual(new Set(["altar-asleep", "crypt-cursed", "nest-whole"]));
	expect(await draw(on(4, { monolith: 2, crypt: 4 }))).toEqual(new Set(["altar-awake", "crypt-cursed", "nest-dead", "nest-open", "nest-whole", "monolith-2"]));
	const clean = await draw(on(5, { crypt: 0 }));
	expect(clean.has("healer-tent") && clean.has("crypt-clean") && !clean.has("nest-whole")).toBe(true);
	expect(placesOn(on(5)).map(p => p.id)).toEqual(["altar", "crypt"]);
});

describe("the crypt woken by day", () => {
	const knight = { side: "east" as const, archers: 4, knight: true, armour: 3 };
	it("a knight sets out for it, hews at the nests and comes home; the portal is not touched", () => {
		const T = 1_800_000_000_000, front = sendToCrypt(strikeNest(on(3, { squads: [knight] })), T);
		expect(front.assault).toMatchObject({ crypt: true, target: cryptX(3) + 1 });
		expect(front.assault!.squad).toBe(front.squads![0]);
		const there = resolveAssault(front, front.assault!.start + ASSAULT_MS + 6100);
		expect(cryptLeft(there)).toBe(NESTS * NEST_HP - 1 - 3 * 2);
		expect([there.hp, there.squads]).toEqual([front.hp, front.squads]);
		expect(resolveAssault(there, front.assault!.start + ASSAULT_MS * 2 + 7000).assault).toBeUndefined();
		// nobody to send, or nothing to send them to
		expect(sendToCrypt(on(3), T).assault).toBeUndefined();
		expect(sendToCrypt(on(3, { crypt: 0, squads: [knight] }), T).assault).toBeUndefined();
	});
	it("those who break out fight until they are down, or until time drives them off", async () => {
		for (const [die, least, most] of [[true, 0, 12000], [false, 26000, 30000]] as const) {
			const foes: Foes = new Map(), done = jest.fn(), front = on(3);
			let tree!: TestRenderer.ReactTestRenderer;
			await act(async () => { tree = TestRenderer.create(<FoesContext.Provider value={foes}><Pack kinds={ambush(front)} from={554} reach={16} way={-1} ms={26000} done={done} quiet={false} scale={8} level={5} /></FoesContext.Provider>); });
			await step(5000);
			expect(foes.size).toBe(ambush(front).length);
			if (die) await act(async () => { for (const foe of [...foes.values()]) foe.hurt(99); });
			await step(Math.max(0, least - 5000 - 200));
			expect(done).not.toHaveBeenCalled();
			await step(most - Math.max(5000, least - 200));
			expect(done).toHaveBeenCalledTimes(1);
			await act(async () => tree.unmount());
		}
	});
});

it("the monolith takes a part of the strength of the cave", () => {
	const full = enterTunnel(4), weak = enterTunnel(4, caveStrength(on(4, { monolith: 3 })));
	expect(weak.hp).toBeLessThan(full.hp);
	expect(hpOf(weak, 1)).toBeLessThan(hpOf(full, 1));
	expect(enterTunnel(4, caveStrength(on(4)))).toEqual(full);
	expect(advanceExpedition(on(4, { monolith: 3 }), null).monolith).toBe(3);
});

it("every island says in one line what is its own, in the scene of the arrival", async () => {
	for (const words of [challenges.en, challenges.ru] as Record<string, string>[]) for (let n = 1; n <= 5; n++) {
		const law = words[`camp.isle.${n}.law`];
		expect(law.length).toBeLessThanOrEqual(44);
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<Cutscene cut={isleCut(n)} words="Island" detail={law} height={360} big done={() => {}} />); });
		expect(tree.root.findAll(e => e.props?.testID === "cut-detail")[0].props.children).toBe(law);
		await act(async () => tree.update(<Cutscene cut={bloodCut(58)} words="Blood" height={360} big done={() => {}} />));
		expect(tree.root.findAll(e => e.props?.testID === "cut-detail")).toHaveLength(0);
		await act(async () => tree.unmount());
	}
});
