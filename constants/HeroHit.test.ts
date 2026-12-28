import {
	CAMERA_BACK_MS, CROWN_ARC, CROWN_FLIGHT_MS, CROWN_GRAB_MS, COIN_GRAB_MS, LOSS_PLATE_MS, LOSS_WORDS_MS, THIEF_SEEN_LEAST, armOf, touches, SEE_CELLS, gazeAt, lossOf, LIE_MS, TAKE_AFTER, WINDUP_MS, canTake, carrying, chaseEnd, chaseLoses, freshHunt, grabAt, HIT_REACH, huntStep, killThief,
	landingFor, lootAt, newChase, occupied, pauseChase, replayChase, resumeChase, sees, strikeThief, thiefAt, type Chase, type Hunt, type HuntInput,
} from "./HeroHit";
import { freshFront, resolveChase } from "./CampFront";

// the rider stands at 100 outside the west wall (gate 200), struck from the portal side
const hit = (crown: boolean, over: Partial<Chase> = {}): Chase => ({ start: 1000, x: 100, from: 98.4, land: 104.5, portal: 20, crown, ...over });
const front = (chase: Chase) => ({ ...freshFront, chase });

describe("the loot", () => {
	it("is a coin while the purse has even one, the crown when it has none", () => {
		const blow = { now: 5, rider: 100, from: 98, portal: 20, who: { by: 7, kind: "mask" as const, land: 104.5 } };
		expect(newChase({ ...blow, coins: 1 })).toEqual({ start: 5, x: 100, from: 98, portal: 20, crown: false, by: 7, kind: "mask", land: 104.5 });
		expect(newChase({ ...blow, coins: 0 }).crown).toBe(true);
	});
	it("is a single coin however full the purse is", () => {
		expect(newChase({ now: 5, rider: 100, from: 98, portal: 20, coins: 400 }).coins).toBeUndefined();
	});
	it("protects from the others only when it is the crown", () => {
		expect([occupied(hit(false)), occupied(hit(true)), occupied(killThief(hit(true), 900))]).toEqual([false, true, true]);
	});
	it("flies from his head, bounces and lies where it lands", () => {
		const c = hit(false);
		expect(lootAt(c, 0)).toMatchObject({ x: 100, h: 4, held: false });
		expect(lootAt(c, 200).h).toBeGreaterThan(2);
		expect(lootAt(c, 450).h).toBe(0);
		expect(lootAt(c, 560).h).toBeGreaterThan(0);
		expect(lootAt(c, 800)).toMatchObject({ x: 104.5, h: 0 });
	});
	it("lands on the way of the blow, but not over a standing wall nor past the portal", () => {
		expect(landingFor(100, 98, 20, 200, false)).toBe(104.5);
		expect(landingFor(100, 102, 20, 200, false)).toBe(95.5);
		expect(landingFor(198, 196, 20, 200, false)).toBe(199);
		expect(landingFor(198, 196, 20, 200, true)).toBe(202.5);
		expect(landingFor(23, 25, 20, 200, false)).toBe(22);
		// the other flank, mirrored
		expect(landingFor(442, 444, 620, 440, false)).toBe(441);
	});
	it("is retaken by riding over it, not before it has flown", () => {
		const c = hit(false);
		expect(canTake(c, TAKE_AFTER - 1, 104.5)).toBe(false);
		expect(canTake(c, TAKE_AFTER + 100, 104.5)).toBe(true);
		expect(canTake(c, TAKE_AFTER + 100, 101)).toBe(false);
		expect(canTake(c, grabAt(c), thiefAt(c, grabAt(c)).x)).toBe(false);
	});
});

describe("the thief", () => {
	it("staggers back facing the rider, walks to the loot and runs with it, never backwards", () => {
		const c = hit(false);
		expect(thiefAt(c, 0)).toMatchObject({ x: 98.4, face: 1, phase: "stagger" });
		let last = thiefAt(c, 600);
		for (let ms = 650; ms < grabAt(c) + 2000; ms += 50) {
			const p = thiefAt(c, ms);
			if (p.x !== last.x) expect(Math.sign(p.x - last.x)).toBe(p.face);
			last = p;
		}
		expect(last).toMatchObject({ face: -1, phase: "run" });
	});
	it("steals one coin once he reaches the portal", () => {
		const c = hit(false);
		expect(grabAt(c)).toBeGreaterThanOrEqual(COIN_GRAB_MS);
		expect(carrying(c, grabAt(c))).toBe(true);
		const end = chaseEnd(c);
		expect(resolveChase(front(c), end - 1).chase).toBe(c);
		const after = resolveChase(front(c), end);
		expect(after.chase).toBeUndefined();
		expect(after.defeated).toBeFalsy();
	});
	it("drops the coin when cut down on the way", () => {
		const c = hit(false);
		const ms = grabAt(c) + 500;
		const x = thiefAt(c, ms).x;
		expect(strikeThief(c, ms, x + 8)).toBe(c);
		const dead = strikeThief(c, ms, x + 6);
		expect(dead.slain).toEqual({ ms, x, dropped: true });
		expect(lootAt(dead, ms + 400)).toMatchObject({ x, held: false });
		expect(canTake(dead, ms + 100, x)).toBe(false);
		expect(canTake(dead, ms + 400, x)).toBe(true);
		expect(thiefAt(dead, ms + 2000).phase).toBe("dead");
		expect(chaseEnd(dead)).toBe(c.start + ms + LIE_MS);
		expect(killThief(dead, ms + 100)).toBe(dead);
	});
	it("leaves the loot where it lies when killed before the grab", () => {
		const dead = killThief(hit(true), 900);
		expect(dead.slain?.dropped).toBe(false);
		expect(lootAt(dead, CROWN_FLIGHT_MS + 200).x).toBe(104.5);
		expect(chaseLoses(dead)).toBe(false);
		expect(resolveChase(front(dead), chaseEnd(dead)).defeated).toBeFalsy();
	});
});

describe("the crown", () => {
	it("leaves at least 2.4 s to take it back", () => {
		const c = hit(true);
		expect(grabAt(c)).toBeGreaterThanOrEqual(CROWN_GRAB_MS);
		expect(grabAt(hit(true, { from: 100, land: 100 }))).toBe(CROWN_GRAB_MS);
		expect(canTake(c, CROWN_FLIGHT_MS, 104.5)).toBe(true);
	});
	it("flies in one high arc of two seconds, and is taken only once it is down", () => {
		const c = hit(true);
		expect(lootAt(c, 0)).toMatchObject({ x: 100, h: 4, held: false });
		expect(lootAt(c, CROWN_FLIGHT_MS / 2).h).toBeGreaterThan(CROWN_ARC);
		let turns = 0, up = true;
		for (let ms = 50; ms <= CROWN_FLIGHT_MS; ms += 50) {
			const rising = lootAt(c, ms).h > lootAt(c, ms - 50).h;
			if (rising !== up) { turns++; up = rising; }
		}
		// up once and down once: no bounce
		expect(turns).toBe(1);
		expect(lootAt(c, CROWN_FLIGHT_MS)).toMatchObject({ x: 104.5, h: 0 });
		expect(canTake(c, CROWN_FLIGHT_MS - 1, lootAt(c, CROWN_FLIGHT_MS - 1).x)).toBe(false);
		// on the ground there is at least as long as there was: 2.4 s less the 0.7 s before it could be taken
		expect(grabAt(c) - CROWN_FLIGHT_MS).toBeGreaterThanOrEqual(1700);
	});
	it("tells the loss in turn: the thief, the rider, the line, the plate", () => {
		const c = hit(true), at = lossOf(c);
		expect(at.grab).toBe(grabAt(c));
		// all the way to the portal it can still be won back
		expect(at.gone - at.grab).toBeCloseTo((104.5 - 20) / 10 * 1000);
		expect(at.back - at.gone).toBe(THIEF_SEEN_LEAST);
		expect([at.words - at.back, at.plate - at.words, at.end - at.plate]).toEqual([CAMERA_BACK_MS, LOSS_WORDS_MS, LOSS_PLATE_MS]);
		expect(chaseEnd(c)).toBe(c.start + at.end);
	});
	it("takes the eye with the crown, leaves it to the rider for the pursuit, and shows him the loss", () => {
		const c = hit(true), at = lossOf(c);
		expect(gazeAt(c, 0, 100)).toBe(100);
		expect(gazeAt(c, CROWN_FLIGHT_MS, 90)).toBe(104.5);
		expect(gazeAt(c, at.grab + 1000, 90)).toBe(-1);
		expect(gazeAt(c, at.gone + 100, 90)).toBeCloseTo(20);
		expect(gazeAt(c, at.back, 90)).toBe(90);
		expect(gazeAt(c, at.words, 90)).toBe(-1);
		// cut down in time, or a mere coin: the eye stays with the rider
		expect(gazeAt(killThief(c, 900), 1000, 90)).toBe(-1);
		expect(gazeAt(hit(false), 100, 90)).toBe(-1);
	});
	it("is won back by a blade or an arrow on the way, and lost once the thief is through the portal", () => {
		const c = hit(true), way = grabAt(c) + 2000, x = thiefAt(c, way).x, saved = strikeThief(c, way, x);
		expect(saved.slain).toEqual({ ms: way, x, dropped: true });
		expect([chaseLoses(saved), canTake(saved, way + 400, x)]).toEqual([false, true]);
		expect(resolveChase(front(saved), chaseEnd(saved)).defeated).toBeFalsy();
		const ms = lossOf(c).gone;
		expect(strikeThief(c, ms, thiefAt(c, ms).x)).toBe(c);
		expect(killThief(c, ms)).toBe(c);
		expect(chaseLoses(c)).toBe(true);
		expect(resolveChase(front(c), chaseEnd(c) - 1).defeated).toBeFalsy();
		expect(resolveChase(front(c), chaseEnd(c)).defeated).toBe(true);
	});
});

describe("a hidden tab", () => {
	it("stops the chase and gives back the same moment", () => {
		const c = pauseChase(hit(true), 2000);
		expect(pauseChase(c, 9000)).toBe(c);
		expect(resolveChase(front(c), 99999, 100).chase).toBe(c);
		expect(canTake(c, 1500, 104.5)).toBe(false);
		const back = resumeChase(c, 62000);
		expect(back.start).toBe(61000);
		expect(back.paused).toBeUndefined();
		expect(resumeChase(back, 70000)).toBe(back);
	});
	it("starts a chase nobody was watching over", () => {
		expect(replayChase(hit(true), 50000).start).toBe(50000);
		const dead = killThief(hit(false), 900);
		expect(50000 - replayChase(dead, 50000).start).toBe(900);
	});
});

describe("the raider who sees the rider", () => {
	const sight = { portal: 20, gate: 200, down: false, hunter: false };
	it("sees him only outside the standing wall, within reach", () => {
		expect(sees({ ...sight, raider: 180, rider: 167 })).toBe(true);
		expect(sees({ ...sight, raider: 180, rider: 165 })).toBe(false);
		expect(sees({ ...sight, raider: 195, rider: 201 })).toBe(false);
		// behind the portal he is no safer, if one of them is near
		expect(sees({ ...sight, raider: 30, rider: 19 })).toBe(true);
		expect(sees({ ...sight, raider: 19 + SEE_CELLS + 1, rider: 19, hunter: true })).toBe(false);
		expect(sees({ ...sight, raider: 180, rider: 159, hunter: true })).toBe(true);
	});
	it("a wall hides the rider from everybody but the hunter of crowns", () => {
		expect(sees({ ...sight, raider: 180, rider: 230 })).toBe(false);
		expect(sees({ ...sight, raider: 180, rider: 230, hunter: true })).toBe(true);
	});
	it("comes into the village through a fallen wall, from the first night on", () => {
		expect(sees({ ...sight, raider: 190, rider: 225, down: true })).toBe(true);
	});
	it("needs no swing when they run into each other, on the road or behind the portal, but never through a wall that stands", () => {
		const at = { portal: 20, gate: 200, down: false };
		expect([touches({ ...at, raider: 100, rider: 102.5 }), touches({ ...at, raider: 100, rider: 103 }), touches({ ...at, raider: 100, rider: 103, big: true })]).toEqual([true, false, true]);
		expect(touches({ ...at, raider: 21, rider: 19 })).toBe(true);
		expect([touches({ ...at, raider: 199, rider: 201 }), touches({ ...at, raider: 199, rider: 201, down: true }), touches({ ...at, raider: 203, rider: 201 })]).toEqual([false, true, true]);
		// the other flank
		expect([touches({ portal: 620, gate: 440, down: false, raider: 441, rider: 439 }), touches({ portal: 620, gate: 440, down: false, raider: 442, rider: 443 })]).toEqual([false, true]);
	});
	it("reaches as far as his lunge can land", () => {
		expect(armOf("raider")).toBeGreaterThan(HIT_REACH);
		expect(armOf("brute")).toBeGreaterThan(HIT_REACH + 3);
	});

	const base: HuntInput = { seen: true, rider: 100, ready: true, hunter: false, home: 190, lo: 20, hi: 199 };
	const run = (h: Hunt, ms: number, i: HuntInput) => {
		let hits = 0;
		const modes: Hunt["mode"][] = [];
		for (let t = 0; t < ms; t += 16) {
			const step = huntStep(h, 16, i);
			h = step.hunt;
			hits += Number(step.hit);
			if (modes[modes.length - 1] !== h.mode) modes.push(h.mode);
		}
		return { h, hits, modes };
	};

	it("runs up, winds up long enough to be read, lunges, hits once and steps back", () => {
		const start = freshHunt(108);
		let h = start, wound = 0, step = huntStep(h, 16, base);
		while (!step.hit) {
			h = step.hunt;
			if (h.mode === "wind") wound += 16;
			step = huntStep(h, 16, base);
		}
		expect(wound).toBeGreaterThanOrEqual(WINDUP_MS - 16);
		expect(step.hunt.mode).toBe("back");
		expect(step.hunt.face).toBe(-1);
		// blinking: he closes in but does not raise a hand again
		const after = run(step.hunt, 2500, { ...base, ready: false });
		expect(after.hits).toBe(0);
		expect(after.modes).not.toContain("wind");
	});
	it("misses a rider who rides on during the windup", () => {
		const wound = run(freshHunt(102.4), 100, base).h;
		expect(wound.mode).toBe("wind");
		expect(run(wound, 800, { ...base, rider: 90 }).hits).toBe(0);
	});
	it("goes home facing home once the rider is out of sight", () => {
		const out = run(freshHunt(190), 2000, base).h;
		const home = run(out, 200, { ...base, seen: false });
		expect(home.h.face).toBe(1);
		expect(run(out, 8000, { ...base, seen: false }).h).toMatchObject({ mode: "idle", x: 190 });
	});
	it("never passes its wall", () => {
		expect(run(freshHunt(190), 6000, { ...base, rider: 240 }).h.x).toBeLessThanOrEqual(199);
	});
	it("leaps when it is the crown hunter", () => {
		let h = freshHunt(105.9), up = 0, hits = 0;
		for (let t = 0; t < 900; t += 16) {
			const step = huntStep(h, 16, { ...base, hunter: true });
			h = step.hunt;
			up = Math.max(up, h.lift);
			hits += Number(step.hit);
		}
		expect(up).toBeGreaterThan(2);
		expect(hits).toBe(1);
	});
	it("leaps over the wall, never through it and never resting on it, and comes down on the rider behind it", () => {
		const wall = { x: 200, deck: 9 };
		let h = freshHunt(185), hits = 0;
		for (let t = 0; t < 9000 && !hits; t += 16) {
			const was = h.x;
			const step = huntStep(h, 16, { ...base, rider: 203, hunter: true, hi: 460, wall });
			h = step.hunt;
			hits += Number(step.hit);
			if (Math.abs(h.x - 200) < 2 && h.mode !== "lunge") {
				expect(h.lift).toBeGreaterThan(9);
				expect(h.x).not.toBe(was);
			}
		}
		expect(hits).toBe(1);
		expect(h.x).toBeGreaterThan(202);
	});
	it("knocks the crown of a rider behind the wall down on his side of it", () => {
		const land = landingFor(230, 233, 20, 200, false);
		expect(land).toBeGreaterThan(202);
		expect(Math.abs(land - 230)).toBeLessThan(6);
	});
	it("gives two raiders one blow between them when the second waits out the blinking", () => {
		const first = huntStep({ mode: "lunge", t: 170, x: 101, face: -1, lift: 0, from: 102, to: 101 }, 16, base);
		const second = huntStep({ mode: "lunge", t: 170, x: 99, face: 1, lift: 0, from: 98, to: 99 }, 16, { ...base, ready: false });
		expect([first.hit, second.hit]).toEqual([true, false]);
	});
});
