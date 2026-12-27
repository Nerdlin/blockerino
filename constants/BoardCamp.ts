import { freshFront, type Front } from "./CampFront";
import { RING } from "./Frontier";

/**
 * The expedition as the strip over the board shows it: its people, squads and buildings as they stand. What is under way (a
 * raid, a thief, a bomb on the road, a crossing) stays in the camp and waits there, the portals are open, for the night of the
 * board comes on every island, and the wall that is stormed is the one by the castle.
 */
export function boardFront(front: Front): Front {
	const { assault, chase, tunnel, bomb, convoy, sailing, landed, launch, bell, forging, strays, wounds, horn, loaves, detonated, defeated, deep, wrath, land, skill, supply, cards, shards, colossus, ...camp } = front;
	const rings = RING.west | RING.east;
	return { ...camp, hp: freshFront.hp, fallen: {}, ...(land ? { land: { cleared: land.cleared, built: land.built & ~rings, ...(land.manor ? { manor: land.manor } : {}) } } : {}) };
}
