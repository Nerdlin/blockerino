import { defaultHero, heroOf, type HeroWear } from "./CampHero";
import { CORE_X, HERO_TROT, freshRide, WORLD_W, type RideState } from "./CampWorld";

// A rider of the camp as plain data: where he is, how he rides, on what and in what. Numbers, strings and booleans only, so
// it goes through JSON as it is. In 2.1 there is one of them; the plan for a second is docs/siege-coop-2.0-plan.md.

export type MonarchGait = "idle" | "walk" | "gallop";
export interface MonarchState {
	/** who rides: an account, or "guest" */ id: string;
	/** cells of the world */ x: number;
	way: 1 | -1;
	/** cells a second, signed */ speed: number;
	gait: MonarchGait;
	ride: RideState;
	/** the mount under him now: one won on an island goes before the one he chose */ mount: string;
	/** his own hero: a legend, or mount, cape, body, clothes and weapon by themselves */ wear: HeroWear;
	crowned: boolean;
	grazing: boolean;
	/** go up by one with every swing of the sword and every use of the mount's power */ swings: number; powers: number;
}

/** What a player asks of his rider. The one who runs the camp decides what comes of it. */
export type MonarchDeed =
	| { k: "strike" } | { k: "power" }
	/** pays one coin at the place he stands at */ | { k: "pay" }
	/** throws coins to the other rider */ | { k: "drop"; coins: number };
export interface MonarchInput {
	/** goes up by one: the answer says which was the last one heard */ seq: number;
	steer: -1 | 0 | 1;
	sprint: boolean;
	deed?: MonarchDeed;
}

export const gaitOf = (speed: number): MonarchGait => (Math.abs(speed) < 0.05 ? "idle" : Math.abs(speed) > HERO_TROT + 1 ? "gallop" : "walk");

/** Where a rider stands when a camp is opened. */
export function restingMonarch(id: string, wear: HeroWear = defaultHero(), steed?: string): MonarchState {
	return { id, x: CORE_X + 24, way: 1, speed: 0, gait: "idle", ride: freshRide(), mount: steed ?? (wear.legend === "none" ? wear.mount : "chestnut"), wear, crowned: true, grazing: false, swings: 0, powers: 0 };
}

const number = (value: unknown, from: number, to: number, otherwise: number) => (typeof value === "number" && Number.isFinite(value) ? Math.max(from, Math.min(to, value)) : otherwise);

/** A rider from a save or from the other side of a line: whatever is damaged takes its resting value. Null for no rider at all. */
export function readMonarch(raw: unknown): MonarchState | null {
	if (!raw || typeof raw !== "object" || typeof (raw as MonarchState).id !== "string") return null;
	const it = raw as MonarchState;
	const rest = restingMonarch(it.id, heroOf(it.wear, null), typeof it.mount === "string" ? it.mount : undefined);
	const speed = number(it.speed, -40, 40, 0);
	return {
		...rest, x: number(it.x, -200, WORLD_W, rest.x), way: it.way === -1 ? -1 : 1, speed, gait: gaitOf(speed),
		ride: { held: number(it.ride?.held, 0, 1e6, 0), stamina: number(it.ride?.stamina, 0, 1, 1), tired: it.ride?.tired === true, speed: number(it.ride?.speed, 0, 40, 0) },
		crowned: it.crowned !== false, grazing: it.grazing === true, swings: number(it.swings, 0, 1e9, 0), powers: number(it.powers, 0, 1e9, 0),
	};
}
