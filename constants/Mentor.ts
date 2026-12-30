import type { BuildingId } from "./Camp";
import { portalX, SHIP_COINS, type Front } from "./CampFront";
import { SITE } from "./CampLayout";
import { borders, HEARTH_X, STANDS } from "./CampWorld";
import { onRack } from "./Racks";
import { toolsOf } from "./Works";

// The spirit of the old king meets the rider on the first island and leads him through the first purchases of a campaign:
// the fire, the coins on the road, the first vagrant, the bow, the hammer and the wall. He leaves when it stands, and never
// comes to a rider who knows all this already.

export type Lesson = "fire" | "purse" | "recruit" | "bow" | "hammer" | "wall";
export const LESSONS: readonly Lesson[] = ["fire", "purse", "recruit", "bow", "hammer", "wall"];
/** Where each lesson is taken, in cells of the world. */
export const LESSON_X: Record<Lesson, number> = { fire: HEARTH_X, purse: SITE.firstChest, recruit: SITE.hearth + 1, bow: STANDS.bow.x, hammer: STANDS.hammer.x, wall: borders(1).west + 3.7 };

/** Days after which a rider has seen enough, and coins earned that only an old camp has. */
const DAYS = 8, EARNED = 80;

/** What he teaches now; "bye" is his farewell, null is nobody there. */
export function lesson(front: Front, levels: Record<BuildingId, number>, earned: number): Lesson | "bye" | null {
	if (front.taught || (front.island ?? 1) > 1 || front.defeated || (front.days ?? 0) >= DAYS || earned >= EARNED) return null;
	const has = (tool: "bow" | "hammer") => toolsOf(front, levels, tool) + onRack(front, tool) > 0;
	// a tool hangs on the rack and nobody is there to take it: one more vagrant is wanted
	const idle = !!front.rack && !front.spare && !front.taking?.length;
	const left: Record<Lesson, boolean> = {
		fire: !levels.fire, purse: !((front.chests ?? 0) & 4), recruit: !front.recruits?.length || idle, bow: !has("bow"), hammer: !has("hammer"), wall: !levels.wall,
	};
	return LESSONS.find((id) => left[id]) ?? "bye";
}

/** What the first island is for, said on a morning when the walls stand and nothing else is to be told. */
export type Goal = "ship" | "portal" | "sail";
/** Mornings between two reminders, and the first of them. */
const GOAL_FROM = 4, GOAL_EVERY = 2;
export function islandGoal(front: Front, levels: Record<BuildingId, number>): Goal | null {
	const day = front.days ?? 0;
	if ((front.island ?? 1) > 1 || front.coasts || front.endless || front.defeated || front.sailing || front.launch || !levels.wall) return null;
	if (day < GOAL_FROM || (day - GOAL_FROM) % GOAL_EVERY) return null;
	if (front.boat) return "sail";
	if ((front.ship ?? 0) < SHIP_COINS) return "ship";
	return front.hp.west ? "portal" : null;
}
/** The way to it, cells of the world. */
export const goalX = (goal: Goal, front: Front) => (goal === "ship" ? SITE.stocks : goal === "portal" ? portalX(front, "west") : SITE.bell);

/** He keeps ahead of the rider on the way, and waits over the place once it is near. */
export function ghostSpot(rider: number, target: number): { x: number; leads: boolean } {
	"worklet";
	const way = target - rider;
	const leads = Math.abs(way) > 13;
	return { x: leads ? rider + Math.sign(way) * 9 : target + (way > 0 ? 3.4 : -3.4), leads };
}
