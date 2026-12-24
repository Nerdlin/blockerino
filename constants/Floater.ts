// The flyer of the raids: it clears the wall, comes down on somebody of the camp and carries him off to its portal. Pure:
// cells and ms from the moment the wave is at the wall, so the picture, the archers and the tests see the same flight.
import type { Stand } from "./CampWorld";

export type Prey = { key: string; tool: Stand; x: number; /** his feet over the ground: a wall or a tower */ h: number };
export type Flight = {
	/** where it hovers before the wall */ from: number; portal: number;
	/** who it has picked out; without one it only circles over the wall */ prey?: Pick<Prey, "x" | "h">;
};
/** as high as it comes in: over the highest wall */
export const FLOAT_H = 13;
/** it hangs before the wall and looks for somebody */
export const HOVER_MS = 700;
const GRIP_MS = 320;
const SWOOP_SPEED = 17, CARRY_SPEED = 11;
/** it holds him by the shoulders */
export const HANG = 3.4;

/** When it has him. */
export const gripAt = ({ from, prey }: Flight) => {
	"worklet";
	return HOVER_MS + Math.max(900, Math.abs((prey?.x ?? from) - from) / SWOOP_SPEED * 1000);
};
/** When it is back in the dark, with him or without. */
export const awayAt = (flight: Flight) => {
	"worklet";
	return gripAt(flight) + GRIP_MS + Math.abs(flight.portal - (flight.prey?.x ?? flight.from)) / CARRY_SPEED * 1000;
};

export type FloatPose = { x: number; /** its own height over the ground */ h: number; phase: "hover" | "swoop" | "grip" | "carry" | "gone"; face: 1 | -1 };
export function floatAt(flight: Flight, ms: number): FloatPose {
	"worklet";
	const { from, portal, prey } = flight;
	const out = portal < from ? 1 : -1;
	if (!prey) return { x: from + Math.sin(ms / 900) * 5, h: FLOAT_H, phase: "hover", face: out };
	if (ms < HOVER_MS) return { x: from, h: FLOAT_H, phase: "hover", face: out };
	const grip = gripAt(flight), low = prey.h + HANG;
	const to = prey.x < from ? -1 : 1;
	if (ms < grip) {
		// level over the wall first, then down on him like a hawk
		const u = (ms - HOVER_MS) / (grip - HOVER_MS);
		return { x: from + (prey.x - from) * u, h: FLOAT_H + 1.5 * Math.sin(Math.min(1, u * 1.6) * Math.PI) * (1 - u) + (low - FLOAT_H) * u * u * u, phase: "swoop", face: to };
	}
	if (ms < grip + GRIP_MS) return { x: prey.x, h: low, phase: "grip", face: to };
	const gone = (ms - grip - GRIP_MS) / 1000 * CARRY_SPEED, way = Math.abs(portal - prey.x);
	const u = Math.min(1, gone / Math.min(12, way || 1));
	return { x: prey.x + (portal < prey.x ? -1 : 1) * Math.min(way, gone), h: low + (FLOAT_H + 1 - low) * u * (2 - u), phase: gone >= way ? "gone" : "carry", face: portal < prey.x ? -1 : 1 };
}

/** Whoever is let go falls and gets up again: how long he is in the air from `h` cells up. */
export const fallMs = (h: number) => Math.sqrt(Math.max(0, h) / 26) * 1000;

/** Somebody of this flank who is out in the open; the watchtower draws it more than anybody on the ground. */
export function pickPrey(people: Prey[], wall: number, inward: 1 | -1, taken: ReadonlySet<string>): Prey | undefined {
	const reach = (p: Prey) => (p.x - wall) * inward;
	const cost = (p: Prey) => Math.abs(reach(p)) - (p.key.startsWith("tower") ? 40 : 0);
	return people.filter(p => !taken.has(p.key) && reach(p) > -45 && reach(p) < 60).sort((a, b) => cost(a) - cost(b))[0];
}
