jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import { BUILDING_COSTS, STARTER_COINS } from "./Camp";
import { freshFront, lostFront } from "./CampFront";
import { STARTER_CHEST } from "./CampWorld";
import { STREWN } from "./CampLayout";
import { TOOL_COST } from "./Works";
import { ghostSpot, goalX, islandGoal, lesson, LESSONS } from "./Mentor";

const none = { wall: 0, tower: 0, fire: 0, flag: 0 };

it("leads through the first purchases in order and says goodbye", () => {
	expect(lesson(freshFront, none, 10)).toBe("fire");
	const lit = { ...none, fire: 1 };
	expect(lesson(freshFront, lit, 10)).toBe("purse");
	expect(lesson({ ...freshFront, chests: 4 }, lit, 17)).toBe("recruit");
	const front = { ...freshFront, chests: 4, recruits: [1] };
	expect(lesson(front, lit, 17)).toBe("bow");
	expect(lesson({ ...front, tools: { bow: 1, hammer: 0 } }, lit, 17)).toBe("hammer");
	const armed = { ...front, tools: { bow: 1, hammer: 1 } };
	expect(lesson(armed, lit, 17)).toBe("wall");
	expect(lesson(armed, { ...lit, wall: 1 }, 17)).toBe("bye");
	expect(lesson({ ...front, taught: true }, none, 17)).toBeNull();
	// what was bought out of order is not asked for again
	expect(lesson(freshFront, { ...none, wall: 1 }, 10)).toBe("fire");
});

it("stays away from a rider who knows the way", () => {
	expect(lesson({ ...freshFront, days: 8 }, none, 0)).toBeNull();
	expect(lesson({ ...freshFront, island: 2 }, none, 0)).toBeNull();
	expect(lesson(freshFront, none, 300)).toBeNull();
	expect(lesson({ ...lostFront({ ...freshFront, taught: true }), defeated: undefined }, none, 0)).toBeNull();
});

it("gives enough coins for every lesson", () => {
	expect(LESSONS).toHaveLength(6);
	// the second palisade too: a camp open on one side is no camp
	const price = BUILDING_COSTS.fire[0] + 1 + TOOL_COST.bow + TOOL_COST.hammer + 2 * BUILDING_COSTS.wall[0];
	expect(STARTER_COINS).toBeGreaterThanOrEqual(8);
	expect(STARTER_COINS).toBeLessThanOrEqual(10);
	expect(STARTER_COINS + STREWN.length + STARTER_CHEST).toBeGreaterThan(price);
});

it("tells what the first island is for once the walls stand: the ship, the portal in her way, the sea", () => {
	const walls = { ...none, fire: 1, wall: 1 }, front = { ...freshFront, days: 4 };
	expect(islandGoal(front, walls)).toBe("ship");
	expect(islandGoal({ ...front, ship: 8 }, walls)).toBe("portal");
	expect(islandGoal({ ...front, boat: true }, walls)).toBe("sail");
	expect(goalX("ship", front)).toBeGreaterThan(goalX("portal", front));
	// not on the first days, not every morning, never to a rider who has sailed
	expect(islandGoal({ ...front, days: 3 }, walls)).toBeNull();
	expect(islandGoal({ ...front, days: 5 }, walls)).toBeNull();
	expect(islandGoal(front, none)).toBeNull();
	expect(islandGoal({ ...front, coasts: {} }, walls)).toBeNull();
	expect(islandGoal({ ...front, island: 2 }, walls)).toBeNull();
});

it("floats ahead of the rider and waits at the place", () => {
	expect(ghostSpot(300, 470)).toEqual({ x: 309, leads: true });
	expect(ghostSpot(470, 300)).toEqual({ x: 461, leads: true });
	expect(ghostSpot(296, 300).leads).toBe(false);
	expect(Math.abs(ghostSpot(296, 300).x - 300)).toBeLessThan(5);
});

it("says no farewell to an old camp that has everything", () => {
	const full = { wall: 6, tower: 6, fire: 6, flag: 6 };
	expect(lesson({ ...freshFront, chests: 4, recruits: [1], days: 12 }, full, 900)).toBeNull();
});
