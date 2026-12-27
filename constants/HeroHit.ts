// An enemy's blow on the rider and what it knocks loose: a handful of coins from the purse, or the crown when the purse is empty.
// Everything here is pure: positions are cells, times are ms, so the scene, the pictures and the tests see the same fight.
import type { Attacker } from "./CampFront";
import { coinHeight } from "./CampWorld";

/** the rider may pick the loot up once it has flown and bounced */
export const TAKE_AFTER = 700;
export const TAKE_REACH = 1.6;
/** the rider starts from a standstill: long enough to ride the few cells back */
export const COIN_GRAB_MS = 2400;
/** the crown flies in one high arc: nobody lays a hand on it before it is down */
export const CROWN_FLIGHT_MS = 2000;
/** how high that arc goes over the ground, cells */
export const CROWN_ARC = 11;
/** after it has landed the rider has no less than he had when it bounced away at once */
export const CROWN_GRAB_MS = CROWN_FLIGHT_MS + 2400 - TAKE_AFTER;
/** The loss, told after the grab: the thief is watched on his way for no less and no more than this, */
export const THIEF_SEEN_LEAST = 2500;
export const THIEF_SEEN_MOST = 8000;
/** then the eye goes back to the rider, one line is said over him, and the plate of the reign comes up. */
export const CAMERA_BACK_MS = 1500;
export const LOSS_WORDS_MS = 4500;
export const LOSS_PLATE_MS = 3500;
/** blinking and safe after a blow */
export const SAFE_MS = 3000;
export const STRIKE_REACH = 7;
/** loot that lies beside a dead thief and is never fetched: the coin is gone, the crown comes back by itself */
export const LIE_MS = 10000;
export const THIEF_STAGGER_MS = 600;
const THIEF_KNOCK = 1.2;
const THIEF_SPEED = 6;
export const FLEE_SPEED = 10;
export const FLIGHT_MS = 787;
export const LAND_CELLS = 4.5;

export type Chase = {
	start: number;
	/** where the rider was struck */
	x: number;
	portal: number;
	crown: boolean;
	/** how many coins flew out, when more than one */
	coins?: number;
	/** where the one who struck him stood: he is the thief */
	from?: number;
	/** where the loot comes to rest */
	land?: number;
	/** which raider became the thief, so that he is not drawn twice */
	by?: number;
	kind?: Attacker;
	/** the thief is dead: when, where, and whether he had the loot in his hands */
	slain?: { ms: number; x: number; dropped: boolean };
	/** the tab is hidden since then: nothing moves */
	paused?: number;
};

/** What a raider reports with his blow. */
export type Attack = { by?: number; kind?: Attacker; land?: number };

/** What a blow knocks out of a purse: the fuller it is, the bigger the handful. */
export const LOOT_MOST = 5;
export const handful = (coins: number) => Math.min(LOOT_MOST, Math.ceil(Math.max(0, coins) / 5));
/** The blow itself: with coins in the purse some of them fly out, with none it is the crown. */
export function newChase({ now, rider, from, portal, coins, who }: { now: number; rider: number; from: number; portal: number; coins: number; who?: Attack }): Chase {
	return { start: now, x: rider, from, portal, crown: coins < 1, ...(handful(coins) > 1 ? { coins: handful(coins) } : {}), land: who?.land, by: who?.by, kind: who?.kind };
}

function side(n: number) {
	"worklet";
	return n < 0 ? -1 : 1;
}
function between(x: number, a: number, b: number) {
	"worklet";
	return Math.max(Math.min(a, b), Math.min(Math.max(a, b), x));
}

/** The loot flies on the way the blow went, but never past the portal nor over a wall that stands: a rider behind it keeps his crown on his side. */
export function landingFor(rider: number, raider: number, portal: number, gate: number, down: boolean) {
	"worklet";
	const inward = side(gate - portal);
	const away = rider === raider ? inward : side(rider - raider);
	const near = portal + inward * 2;
	if ((rider - gate) * inward > 0 && !down) return between(rider + away * LAND_CELLS, gate + inward * 2, rider + inward * LAND_CELLS);
	const far = down ? gate + inward * 30 : gate - inward;
	return between(rider + away * LAND_CELLS, near, far);
}

/** Where the thief stands after the blow has thrown him back. */
function knocked(chase: Chase) {
	"worklet";
	const from = chase.from ?? chase.x;
	return from + (from === chase.x ? side(chase.portal - chase.x) : side(from - chase.x)) * THIEF_KNOCK;
}

/** When the thief has the loot in his hands. */
export function grabAt(chase: Chase) {
	"worklet";
	const walk = Math.abs((chase.land ?? chase.x) - knocked(chase)) / THIEF_SPEED * 1000;
	return Math.max(chase.crown ? CROWN_GRAB_MS : COIN_GRAB_MS, THIEF_STAGGER_MS + walk);
}

export function carrying(chase: Chase, ms: number) {
	"worklet";
	return !chase.slain && ms >= grabAt(chase);
}

export type ThiefPose = { x: number; face: number; phase: "stagger" | "walk" | "wait" | "run" | "dead" };

export function thiefAt(chase: Chase, ms: number): ThiefPose {
	"worklet";
	const land = chase.land ?? chase.x;
	const from = chase.from ?? chase.x;
	const back = knocked(chase);
	if (chase.slain) return { x: chase.slain.x, face: side(chase.x - chase.slain.x), phase: "dead" };
	// thrown back facing the man who struck: a slide, not a walk
	if (ms < THIEF_STAGGER_MS) return { x: from + (back - from) * Math.min(1, ms / 180), face: side(chase.x - from), phase: "stagger" };
	const grab = grabAt(chase);
	if (ms < grab) {
		const gone = (ms - THIEF_STAGGER_MS) / 1000 * THIEF_SPEED;
		const there = gone >= Math.abs(land - back);
		return { x: there ? land : back + side(land - back) * gone, face: side(land === back ? chase.portal - land : land - back), phase: there ? "wait" : "walk" };
	}
	const gone = Math.min(Math.abs(chase.portal - land), (ms - grab) / 1000 * FLEE_SPEED);
	return { x: land + side(chase.portal - land) * gone, face: side(chase.portal - land), phase: "run" };
}

/** A thief who is so far off with the coins will not be caught any more, cells. */
export const GETAWAY = 34;
/** While the loot can still be saved the others hold back; once the thief is away with it, the next one strikes. */
export function occupied(chase: Chase, now: number, rider: number) {
	"worklet";
	if (chase.crown || chase.slain || chase.paused !== undefined) return true;
	const ms = now - chase.start;
	return !carrying(chase, ms) || Math.abs(thiefAt(chase, ms).x - rider) < GETAWAY;
}

export type LootPose = { x: number; h: number; held: boolean };

/** Where the coin or the crown is, and how high over the ground. */
export function lootAt(chase: Chase, ms: number): LootPose {
	"worklet";
	const land = chase.land ?? chase.x;
	if (chase.slain && chase.slain.dropped) return { x: chase.slain.x, h: coinHeight(ms - chase.slain.ms), held: false };
	if (carrying(chase, ms)) return { x: thiefAt(chase, ms).x, h: 2.5, held: true };
	if (chase.crown) {
		const u = Math.max(0, Math.min(1, ms / CROWN_FLIGHT_MS));
		return { x: chase.x + (land - chase.x) * u, h: 4 * (1 - u) + 4 * CROWN_ARC * u * (1 - u), held: false };
	}
	const u = Math.max(0, Math.min(1, ms / FLIGHT_MS));
	const x = chase.x + (land - chase.x) * u;
	if (ms >= 450) return { x, h: coinHeight(ms), held: false };
	// from the height of his head, up and over
	const t = Math.max(0, ms / 450);
	return { x, h: 4 * (1 - t) + 7 * t * (1 - t), held: false };
}

export function canTake(chase: Chase, ms: number, rider: number) {
	"worklet";
	if (chase.paused !== undefined || ms < (chase.crown ? CROWN_FLIGHT_MS : TAKE_AFTER) || carrying(chase, ms)) return false;
	if (chase.slain && ms - chase.slain.ms < 300) return false;
	return Math.abs(rider - lootAt(chase, ms).x) <= TAKE_REACH;
}

/** An arrow or a blade finds the thief: what he carried falls where he stands. A crown once in his hands is lost. */
export function killThief(chase: Chase, ms: number): Chase {
	if (chase.slain || chase.paused !== undefined || (chase.crown && carrying(chase, ms))) return chase;
	return { ...chase, slain: { ms, x: thiefAt(chase, ms).x, dropped: carrying(chase, ms) } };
}

export function strikeThief(chase: Chase, ms: number, rider: number): Chase {
	return Math.abs(thiefAt(chase, ms).x - rider) <= STRIKE_REACH ? killThief(chase, ms) : chase;
}

/** When each part of the loss of the crown begins, ms after the blow. */
export function lossOf(chase: Chase) {
	"worklet";
	const grab = grabAt(chase);
	// as long as it takes him to reach the portal, and a moment to step into it
	const way = Math.abs(chase.portal - (chase.land ?? chase.x)) / FLEE_SPEED * 1000 + 400;
	const back = grab + Math.max(THIEF_SEEN_LEAST, Math.min(THIEF_SEEN_MOST, way));
	const words = back + CAMERA_BACK_MS, plate = words + LOSS_WORDS_MS;
	return { grab, back, words, plate, end: plate + LOSS_PLATE_MS };
}

/**
 * The cell the camera looks at instead of the rider, or -1 for the rider: it goes with the crown, and with whoever carries it
 * off, then turns to the man who has none. Once the crown is his again, or the thief lies dead, it is the rider's.
 */
export function gazeAt(chase: Chase, ms: number, rider: number) {
	"worklet";
	if (!chase.crown || chase.slain) return -1;
	const at = lossOf(chase);
	if (ms < at.back) return lootAt(chase, ms).x;
	return ms < at.words ? rider : -1;
}

/** The moment the chase is over by itself. */
export function chaseEnd(chase: Chase) {
	if (chase.slain) return chase.start + chase.slain.ms + LIE_MS;
	if (chase.crown) return chase.start + lossOf(chase).end;
	return chase.start + grabAt(chase) + Math.abs(chase.portal - (chase.land ?? chase.x)) / FLEE_SPEED * 1000;
}

/** Whether that end loses the game. */
export const chaseLoses = (chase: Chase) => chase.crown && !chase.slain;

export function pauseChase(chase: Chase, now: number): Chase {
	return chase.paused === undefined ? { ...chase, paused: now } : chase;
}
export function resumeChase(chase: Chase, now: number): Chase {
	if (chase.paused === undefined) return chase;
	return { ...chase, start: chase.start + Math.max(0, now - chase.paused), paused: undefined };
}
/** A chase that comes back from storage, or to a scene that was not watching, starts over: nothing is lost unseen. */
export function replayChase(chase: Chase, now: number): Chase {
	return { ...chase, paused: undefined, start: now - (chase.slain?.ms ?? 0) };
}

// ---- The raider who has seen the rider ------------------------------------------------------------------------

export const SEE_CELLS = 14;
export const SEE_BREACH = 40;
/** the hunter of crowns smells his prey from afar, and no wall is in his way */
export const SEE_HUNTER = 70;
/** how far before a wall he takes off, and as far behind it he comes down */
const VAULT = 5, VAULT_SPEED = 17;
/** The leap over a wall `deck` cells high: how high he is over the ground at `x`. */
export function vault(x: number, gate: number, deck: number) {
	"worklet";
	const u = (x - gate) / VAULT;
	return Math.abs(u) >= 1 ? 0 : (deck + 1.5) * (1 - u * u * u * u);
}
export const WINDUP_MS = 350;
const LUNGE_MS = 180;
const LEAP_MS = 380;
const RECOVER_MS = 550;
export const RAIDER_RUN = 4.2;
const HUNTER_RUN = 6;
// cells between their middles: a horse is wide, and a raider standing inside it cannot be seen
const LUNGE_FROM = 4;
const HOLD = 4.5;
const LEAP_FROM = 6;
export const HIT_REACH = 3;
const STOP_SHORT = 2.6;
/** how much longer the arm of a brute is, cells */
const BRUTE_ARM = 3;

export type Sight = {
	rider: number; raider: number; portal: number;
	/** the wall of this flank */
	gate: number; down: boolean; night: number; hunter: boolean;
};

/** Never through a wall that stands (only the hunter of crowns leaps over it), never behind the portal, and the first two nights leave the village alone. */
export function sees({ rider, raider, portal, gate, down, night, hunter }: Sight) {
	"worklet";
	const inward = side(gate - portal);
	if ((rider - portal) * inward <= 0) return false;
	if ((rider - gate) * inward >= 0 && ((!down && !hunter) || night <= 2)) return false;
	return Math.abs(rider - raider) <= (hunter ? SEE_HUNTER : down ? SEE_BREACH : SEE_CELLS);
}

export type Hunt = {
	mode: "idle" | "run" | "wind" | "lunge" | "back" | "home";
	t: number; x: number; face: number; lift: number; from: number; to: number;
};
export function freshHunt(x: number, face = 1): Hunt {
	"worklet";
	return { mode: "idle", t: 0, x, face, lift: 0, from: x, to: x };
}

export type HuntInput = {
	seen: boolean; rider: number;
	/** he may be struck: not blinking, nothing of his on the ground */
	ready: boolean;
	hunter: boolean; /** a brute: he keeps his distance and has longer arms, so that he never stands over the rider */ big?: boolean; /** he has fallen behind the others, who run for the next wall */ late?: number; home: number; lo: number; hi: number;
	/** the wall he leaps over */ wall?: { x: number; deck: number };
};

/** One step of a raider going for the rider. `hit` is true on the step his lunge lands. */
export function huntStep(h: Hunt, dt: number, i: HuntInput): { hunt: Hunt; hit: boolean } {
	"worklet";
	const speed = i.hunter ? HUNTER_RUN : RAIDER_RUN;
	const range = i.hunter ? LEAP_FROM : i.big ? LUNGE_FROM + BRUTE_ARM : LUNGE_FROM;
	const arm = i.big ? BRUTE_ARM : 0;
	const next = { ...h, t: h.t + dt, lift: 0 };
	let hit = false;
	const to = (target: number, pace: number) => {
		"worklet";
		const d = between(target, i.lo, i.hi) - next.x;
		if (Math.abs(d) < 0.01) return true;
		next.face = side(d);
		next.x += side(d) * Math.min(Math.abs(d), pace * dt / 1000);
		return false;
	};
	const change = (mode: Hunt["mode"]) => {
		"worklet";
		next.mode = mode;
		next.t = 0;
	};
	if (i.wall && Math.abs(next.x - i.wall.x) < VAULT && h.mode !== "idle" && h.mode !== "lunge") {
		// over it first, whatever he was about to do: nobody hangs in the air
		const goal = h.mode === "home" ? i.home : i.rider;
		next.face = side(goal - i.wall.x);
		next.x += next.face * VAULT_SPEED * dt / 1000;
		next.lift = vault(next.x, i.wall.x, i.wall.deck);
		if (h.mode === "wind") change("run");
		return { hunt: next, hit };
	}
	if (h.mode === "idle") {
		if (i.seen) change("run");
	} else if (h.mode === "run") {
		const d = i.rider - next.x;
		if (!i.seen) change("home");
		else if (Math.abs(d) <= range && i.ready) {
			change("wind");
			next.face = d === 0 ? next.face : side(d);
		} else if (Math.abs(d) > (i.ready ? range * 0.9 : Math.max(range, HOLD))) {
			to(i.rider - side(d) * (i.ready ? range * 0.9 : Math.max(range, HOLD)), speed);
		} else next.face = d === 0 ? next.face : side(d);
	} else if (h.mode === "wind") {
		if (!i.ready) change("back");
		else if (next.t >= WINDUP_MS) {
			change("lunge");
			next.from = next.x;
			// he jumps at where the rider is now: riding on gets clear of it. He lands in front of him, not on him
			const d = i.rider - next.x;
			const reach = Math.max(0, Math.abs(d) - STOP_SHORT - arm);
			next.to = between(next.x + side(d) * Math.min(range, reach), i.lo, i.hi);
		}
	} else if (h.mode === "lunge") {
		const u = Math.min(1, next.t / (i.hunter ? LEAP_MS : LUNGE_MS));
		next.x = h.from + (h.to - h.from) * u;
		next.lift = i.hunter ? 10 * u * (1 - u) : 0;
		if (u >= 1) {
			hit = i.ready && Math.abs(i.rider - next.x) <= HIT_REACH + arm;
			change("back");
		}
	} else if (h.mode === "back") {
		// a short step away, still facing the rider: thrown off, not running backwards
		if (next.t <= 220) next.x = between(next.x - h.face * dt * 0.006, i.lo, i.hi);
		if (next.t >= RECOVER_MS) change(i.seen ? "run" : "home");
	} else {
		if (i.seen) change("run");
		else if (to(i.home, Math.max(speed, i.late ?? 0))) change("idle");
	}
	return { hunt: next, hit };
}
