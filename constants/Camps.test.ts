jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import { clearOfThings, edgeTrees, roadOf } from "./Axe";
import { campsAtDawn, campsOf, campsValid, CAMP_MOST, guardsOf, seatedIn } from "./Camps";
import { freshFront, joinForGold, riftSites, vagrantsHere, type Front } from "./CampFront";
import { SITE } from "./CampLayout";
import { campGone, GUARDS, lastGuard } from "./Edge";
import { frontier, plots } from "./Frontier";
import { encodeFront, restoreFront } from "./FrontStorage";
import { HALF, placesOn } from "./Isles";
import { WOOD } from "./Wildwood";

const ISLES = [1, 2, 3, 4, 5], on = (island: number): Front => ({ ...freshFront, island });
const cut = (front: Front, felled: number[]): Front => ({ ...front, land: { cleared: 0, built: 0, ...front.land, felled } });

it("gives every island a second camp in the west, and most of them a third in the far wood", () => {
	for (const island of ISLES) {
		const camps = campsOf(on(island));
		expect(camps.some((it) => it.hearth < SITE.keep)).toBe(true);
		expect(camps.length).toBe(island === 4 ? 1 : 2);
		// each has two trees of its own, and they stand there
		const road = roadOf(frontier(1, 0), undefined);
		for (const camp of camps) {
			const two = guardsOf(camp);
			expect(two.every((i) => i >= 0)).toBe(true);
			for (const i of two) {
				expect(clearOfThings(WOOD[i].x, true, { island, hp: freshFront.hp }, road, true)).toBe(true);
				expect(GUARDS).not.toContain(i);
			}
		}
	}
	const hidden = WOOD.map((_, i) => i).filter((i) => ISLES.some((island) => campsOf(on(island)).some((camp) => guardsOf(camp).includes(i))));
	// a tree that hides a camp of one island grows on no other
	for (const i of hidden) for (const island of ISLES) expect(clearOfThings(WOOD[i].x, true, { island, hp: freshFront.hp }, roadOf(frontier(1, 0), undefined), true)).toBe(campsOf(on(island)).some((camp) => guardsOf(camp).includes(i)));
});

it("sets no camp on a portal, a plot, a place of the island or the first camp", () => {
	const hit: string[] = [];
	for (const island of ISLES) for (const { id, hearth, tent } of campsOf(on(island))) {
		const from = hearth - 2, to = tent + 4.9, off = (name: string, x: number, half: number) => { if (x + half > from && x - half < to) hit.push(`${island} ${id}: ${name} at ${x}`); };
		for (const { x } of riftSites({ island, hp: { west: 3, east: 3 } })) off("portal", x, 6);
		plots.forEach(({ x }, i) => off("plot " + i, x, 4.3));
		for (const { id: place, x } of placesOn({ island })) off(place, x, HALF[place]);
		off("first camp", SITE.hearth, 15);
		off("chest", SITE.gemChest, 2); off("mine", SITE.mine, 7); off("hermit", SITE.hermit, 7.5);
	}
	expect(hit).toEqual([]);
});

it("lets each camp live by itself: who is hired, who comes in the morning, whose trees are cut", () => {
	const start = on(1);
	const hired = joinForGold(start, 50, 0, undefined, "west");
	expect([seatedIn(hired, "west"), seatedIn(hired, "far"), vagrantsHere(hired)]).toEqual([1, 2, vagrantsHere(start)]);
	expect(hired.spare).toBe((start.spare ?? 0) + 1);
	const empty = joinForGold(hired, 50, 0, undefined, "west");
	expect(seatedIn(empty, "west")).toBe(0);
	expect(joinForGold(empty, 50, 0, undefined, "west")).toBe(empty);
	expect(seatedIn(campsAtDawn(empty), "west")).toBe(1);
	expect(campsAtDawn(campsAtDawn(empty)).camps).toBeUndefined();
	const [west, far] = campsOf(start), [a, b] = guardsOf(west);
	expect(lastGuard(cut(start, []).land, a)).toBe(false);
	expect(lastGuard(cut(start, [a]).land, b)).toBe(true);
	const cleared = cut(start, [a, b]);
	expect(campsOf(cleared)).toEqual([far]);
	expect([seatedIn(cleared, "west"), seatedIn(cleared, "far"), campGone(cleared.land)]).toEqual([0, CAMP_MOST, false]);
	expect(campsOf(cut(start, [...GUARDS]))).toHaveLength(2);
	expect(joinForGold(cleared, 50, 0, undefined, "west")).toBe(cleared);
});

it("reaches the trees of a camp only when the edge of the wood has come to it", () => {
	const front = on(1), all = campsOf(front).flatMap(guardsOf);
	expect(edgeTrees(front, frontier(1, 0)).some((it) => all.includes(it.tree))).toBe(false);
});

it("reads a save from before the camps, and none that is broken", () => {
	const front = freshFront;
	const again = (it: Front) => restoreFront(encodeFront(it), 0);
	expect(seatedIn(again({ ...front, days: 3 }), "west")).toBe(CAMP_MOST);
	expect(again({ ...front, days: 3 }).days).toBe(3);
	expect(again({ ...front, days: 3, camps: { west: 1 } }).camps).toEqual({ west: 1 });
	for (const camps of [{ west: 3 }, { north: 1 }, { far: -1 }, 5]) expect(campsValid(camps as never)).toBe(false);
});
