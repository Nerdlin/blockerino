import { advanceExpedition, freshFront, lostFront, type Front } from "./CampFront";
import { MARCH_MS, WORLD_W } from "./CampWorld";
import { bloodCut, bruteCut, bruteSteps, caveCut, colossusCut, crownCut, freedCut, cutAt, cutSeen, CUTS, isleCut, markCut, remembered, type Cut } from "./Cutscene";
import { encodeFront, restoreFront } from "./FrontStorage";
import { challenges } from "./i18n/challenges";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const ALL: Cut[] = [1, 2, 3, 4, 5].flatMap(n => [isleCut(n), caveCut(n, 582)]).concat(bloodCut(58), bloodCut(582), bruteCut(58), bruteCut(582), crownCut, colossusCut(596), freedCut(470));

it("has every scene once, two to four seconds long, with one line of words in both languages", () => {
	expect(new Set(ALL.map(c => c.id))).toEqual(new Set(CUTS));
	for (const { id, ms } of ALL) {
		expect(ms).toBeGreaterThanOrEqual(2000);
		expect(ms).toBeLessThanOrEqual(4000);
		const key = id.startsWith("isle") ? "camp.island." + id.slice(4) : "camp.cut." + id.replace(/\d/, "");
		for (const words of [challenges.en, challenges.ru] as Record<string, string>[]) {
			expect(words[key]).toBeTruthy();
			expect(words[key].length).toBeLessThanOrEqual(32);
		}
	}
});

it("the eye never leaves the world and never leaps while it is seen", () => {
	for (const cut of ALL) {
		let was = -1;
		for (let t = 0; t <= cut.ms; t += 16) {
			const at = cutAt(cut, t);
			if (at.eye < 0) { was = -1; continue; }
			expect(at.eye).toBeGreaterThan(0);
			expect(at.eye).toBeLessThan(WORLD_W);
			if (was >= 0) expect(Math.abs(at.eye - was)).toBeLessThan(.25);
			was = at.eye;
		}
		// the picture is dark when it goes far away and when it comes back
		expect([cutAt(cut, 0).dark, cutAt(cut, cut.ms - 1).dark]).toEqual([!!cut.far, !!cut.far]);
		expect(cutAt(cut, cut.ms / 2)).toMatchObject({ dark: false, words: true, over: false });
		expect(cutAt(cut, cut.ms)).toMatchObject({ eye: -1, over: true, words: false, slow: false });
	}
});

it("only the scene of a new shore stops the hour, and only the lost crown slows it", () => {
	expect(ALL.filter(c => c.held).every(c => c.id.startsWith("isle"))).toBe(true);
	expect(ALL.filter(c => c.slow).map(c => c.id)).toEqual(["crown"]);
	expect([cutAt(crownCut, 100).slow, cutAt(crownCut, 2000).slow]).toEqual([true, false]);
});

it("is shown once: kept in the save, through a lost crown and into the next reign", () => {
	const front = markCut(markCut({ ...freshFront, days: 6, taught: true }, "isle1"), "blood");
	expect(markCut(front, "blood")).toBe(front);
	const again = restoreFront(encodeFront(front), 1e12);
	expect(cutSeen(again, "blood")).toBe(true);
	const lost = lostFront(again), reign: Front = { ...freshFront, ...remembered(lost) };
	expect(reign).toEqual({ ...freshFront, taught: true, scenes: ["isle1", "blood"] });
	expect(remembered(freshFront)).toEqual({});
	// a broken list is left out, the rest of the save stays
	expect(restoreFront(encodeFront({ ...front, scenes: ["blood", "blood"] }), 1e12)).toMatchObject({ days: 6 });
	expect(restoreFront(encodeFront({ ...front, scenes: ["nothing"] as never }), 1e12).scenes).toBeUndefined();
});

it("goes along over the sea with the wait for the skill and the supply", () => {
	const front: Front = { ...freshFront, boat: true, course: 2, days: 9, hp: { west: 0, east: 0 }, detonated: true, coasts: undefined, scenes: ["isle1", "cave1"], skill: { at: 5, zeal: 7 }, supply: "arrows" };
	const over = advanceExpedition(front, "sail", 1);
	expect(over.island).toBe(2);
	expect(over).toMatchObject({ scenes: ["isle1", "cave1"], skill: { at: 5, zeal: 7 }, supply: "arrows" });
});

it("waits for the first brute to step out of his portal", () => {
	expect(bruteSteps({ west: ["raider"], east: ["mask"], level: 3 })).toBeNull();
	const steps = bruteSteps({ west: ["raider", "raider", "brute"], east: ["brute"], level: 12 })!;
	expect(steps.side).toBe("east");
	expect(steps.ms).toBeGreaterThan(1000);
	const long = bruteSteps({ west: [...Array(9).fill("raider"), "brute"], east: [], level: 12 })!;
	expect(long.ms).toBeLessThan(MARCH_MS);
});
