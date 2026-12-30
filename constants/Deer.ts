// The deer of the wood: he grazes, lifts his head and looks round, strolls a few cells on, and runs from whoever comes near, always away
// from him. That is how a rider drives him before the bows of his archers. One step at a time, in cells and ms; the scene draws it
// (components/camp/Deer.tsx). Runs on the UI thread.

export type DeerMode = "graze" | "look" | "walk" | "run";
export type Deer = {
	x: number; /** 1: he looks east */ way: 1 | -1; mode: DeerMode; /** ms in this mode */ t: number; /** where his stroll ends */ to: number;
	/** how many times he has made up his mind: what he does next follows from it */ turn: number; /** cells a second now */ pace: number; /** cells he has gone: his legs go by them */ gone: number;
	/** ms he has stood before the bows */ held?: number; /** he has been spooked and bounds to here, whoever is in the way */ flee?: number;
};
/** he starts away from a rider this near; a faster or a nearer one makes him run for his life */
export const SCARE = 18, CLOSE = 7, FAST = 6;
/** a frightened bound is faster than any horse, a wary trot slower than one; a stroll between two tufts of grass; cells a second */
export const BOLT = 14.5, TROT = 7, STROLL = 1.7;
/** A stag under the rider calls them from so far, and they keep so far behind him. */
export const CALLED = 48, BEHIND = 6;
export const freshDeer = (x: number, way: 1 | -1 = 1): Deer => ({ x, way, mode: "graze", t: 900, to: x, turn: Math.round(x), pace: 0, gone: 0 });

const chance = (turn: number, salt: number) => {
	"worklet";
	const v = Math.sin(turn * 12.9898 + salt * 78.233) * 43758.5453;
	return v - Math.floor(v);
};
/** `rider`: where he is, null when nobody is there to be afraid of; `speed`: how fast he comes, cells a second. */
export function stepDeer(d: Deer, ms: number, { rider, speed = 0, lure = false, west, east }: { rider: number | null; speed?: number; lure?: boolean; /** he never goes farther than this */ west: number; east: number }): Deer {
	"worklet";
	const at = (x: number) => Math.max(west, Math.min(east, x)), away = rider === null ? Infinity : Math.abs(d.x - rider), dt = ms / 1000;
	if (rider !== null && lure && away <= CALLED) {
		const way = rider > d.x ? 1 : -1;
		if (away < BEHIND) return d.mode === "look" ? { ...d, t: d.t + ms, pace: 0 } : { ...d, mode: "look", t: 0, way, pace: 0 };
		const x = at(d.x + way * Math.min(BOLT * dt, away - BEHIND));
		return { ...d, x, way, mode: "run", t: d.mode === "run" ? d.t + ms : 0, pace: BOLT, gone: d.gone + Math.abs(x - d.x), to: x };
	}
	// Watch a distant approach without delaying escape at the original scare radius.
	if (rider !== null && !lure && speed > .5 && away > SCARE && away < SCARE + 5 && d.mode !== "run" && d.pace === 0)
		return { ...d, mode: "look", way: rider > d.x ? 1 : -1, t: d.mode === "look" ? d.t + ms : 0 };
	if (rider !== null && !lure && away <= SCARE) {
		const way = d.x >= rider ? 1 : -1, wild = away < CLOSE || speed > FAST;
		const pace = d.pace + ((wild ? BOLT : TROT) - d.pace) * Math.min(1, ms / 180), x = at(d.x + way * pace * dt);
		// driven to the end of his wood he turns and faces the rider
		if (x === d.x) return d.mode === "look" ? { ...d, t: d.t + ms, pace: 0 } : { ...d, mode: "look", t: 0, way: way === 1 ? -1 : 1, pace: 0 };
		return { ...d, x, way, mode: pace > 9 ? "run" : "walk", t: d.t + ms, pace, gone: d.gone + Math.abs(x - d.x), to: x };
	}
	// out of breath he stops, turns his head to where the danger was, and only then eats again
	if (d.pace > STROLL + .01) return { ...d, mode: "look", t: 0, way: d.way === 1 ? -1 : 1, pace: 0, turn: d.turn + 1 };
	const t = d.t + ms;
	if (d.mode === "walk" || d.mode === "run") {
		const left = d.to - d.x, step = Math.min(Math.abs(left), STROLL * dt), x = d.x + Math.sign(left) * step;
		if (Math.abs(left) < .02) return { ...d, x: d.to, mode: "graze", t: 0, pace: 0, turn: d.turn + 1 };
		return { ...d, x, mode: "walk", t, pace: STROLL, gone: d.gone + step };
	}
	if (d.mode === "graze") return t < 3400 + 3200 * chance(d.turn, 3) ? { ...d, t } : { ...d, mode: "look", t: 0, turn: d.turn + 1 };
	if (t < 1500 + 1300 * chance(d.turn, 5)) return { ...d, t };
	// now and then he only looks the other way
	if (chance(d.turn, 7) < .35) return { ...d, mode: "look", t: 0, way: d.way === 1 ? -1 : 1, turn: d.turn + 1 };
	const far = 3 + 5 * chance(d.turn, 11), side = chance(d.turn, 13) < .5 ? -1 : 1, to = at(d.x + side * far) === d.x + side * far ? d.x + side * far : at(d.x - side * far);
	return { ...d, mode: "walk", t: 0, to, way: to >= d.x ? 1 : -1, turn: d.turn + 1 };
}
/** He stands so long before the bows at the most; so long before a rider who has come right up to him can put him to flight; cells he flees. */
export const MARK_WAIT_MS = 10000, MARK_GRACE_MS = 2500, FLEE_CELLS = 24;
/**
 * The deer that may be hunted. `mark` is where the bows reach him: there he stands and looks (`marked`). An archer who has drawn
 * (`loose`) holds him to the end. Otherwise, after a while or with a rider on top of him, he turns for the wood (`fled`) and can be
 * driven up again.
 */
export function stepHunted(d: Deer, ms: number, o: Parameters<typeof stepDeer>[2] & { mark: number; start: number; loose: boolean }): { deer: Deer; event: "marked" | "fled" | null } {
	"worklet";
	const inward = o.start < o.mark ? 1 : -1;
	if (d.flee !== undefined) {
		const left = d.flee - d.x, step = Math.min(Math.abs(left), BOLT * ms / 1000), x = d.x + Math.sign(left) * step;
		if (Math.abs(d.flee - x) < .02) return { deer: { ...d, x: d.flee, to: d.flee, flee: undefined, mode: "look", t: 0, pace: 0, way: inward }, event: null };
		return { deer: { ...d, x, way: left > 0 ? 1 : -1, mode: "run", t: d.t + ms, pace: BOLT, gone: d.gone + step }, event: null };
	}
	if (d.held !== undefined) {
		const held = d.held + ms, near = o.rider !== null && !o.lure && Math.abs(d.x - o.rider) < CLOSE;
		if (!o.loose && (held >= MARK_WAIT_MS || (near && held >= MARK_GRACE_MS))) {
			const flee = Math.max(o.west, Math.min(o.east, o.mark - inward * FLEE_CELLS));
			return { deer: { ...d, held: undefined, flee, mode: "run", t: 0, pace: BOLT, way: inward === 1 ? -1 : 1 }, event: "fled" };
		}
		return { deer: { ...d, held, t: d.t + ms }, event: null };
	}
	const next = stepDeer(d, ms, o);
	if (inward === 1 ? next.x >= o.mark - .01 : next.x <= o.mark + .01) return { deer: { ...next, mode: "look", t: 0, pace: 0, held: 0 }, event: "marked" };
	return { deer: next, event: null };
}
/** ms his head takes to the grass */
const DOWN_MS = 520;
/** Keep the fraction of the bound when changing strips. The simulation still tracks cells. */
export function deerPhase(phase: number, distance: number, running: boolean, pace: number, walk: number, run: number) {
	"worklet";
	return (phase + distance / (running ? run : Math.max(walk, pace / 2.9))) % 1;
}
export function deerPicture(d: Deer, walk: number, run: number, phase?: number): { sheet: 0 | 1 | 2; frame: number } {
	"worklet";
	if (d.mode === "graze") return { sheet: 2, frame: d.t < DOWN_MS ? Math.floor(d.t / DOWN_MS * 4) : 4 + [0, 1, 2, 3, 2, 1][Math.floor(d.t / 240) % 6] };
	if (d.mode === "look") return { sheet: 2, frame: d.t < 260 ? 2 : Math.floor(d.t / 900) % 2 };
	const turn = phase ?? deerPhase(0, d.gone, d.mode === "run", d.pace, walk, run);
	return d.mode === "run" ? { sheet: 1, frame: Math.floor(turn * 5) } : { sheet: 0, frame: Math.floor(turn * 8) };
}
