import { CAMP_TREES, WOOD } from "./Wildwood";

// The other camps of the vagrants. The one by the old tent in the east is on every island (Edge.ts, CampFront.vagrants); beside it there is
// one on the western flank, and on most islands one more in the far wood of the east. Each lives by itself: it has its own two men, gets
// one back every morning, and is gone for good once the two trees that hide it are cut.

export type CampId = "west" | "far";
export type Camp = { id: CampId; /** the fire, and the middle of the tent, cells */ hearth: number; tent: number };
/** Where the fire burns on each island: the ground there is free of portals, plots and places (Camps.test.ts). */
const FIRES: Readonly<Record<CampId, Readonly<Partial<Record<number, number>>>>> = {
	west: { 1: 42, 2: -61, 3: 21.5, 4: -66, 5: -66 },
	far: { 1: 627, 2: 627, 3: 627, 5: 627 },
};
/** From the fire to the middle of the tent. */
export const TENT_FROM = 9.7;
/** The two trees that hide a camp, cells from its fire: for the western one they stand on the side of the village. */
export const HIDING: Readonly<Record<CampId, readonly [number, number]>> = { west: [4.6, 15.7], far: [-2.4, 4.6] };
/** Men who sit at one fire. */
export const CAMP_MOST = 2;

const isle = (island = 1) => (island - 1) % 5 + 1;
const every = (island?: number): Camp[] => (["west", "far"] as const).flatMap((id) => {
	const hearth = FIRES[id][isle(island)];
	return hearth === undefined ? [] : [{ id, hearth, tent: hearth + TENT_FROM }];
});
type Told = { island?: number; land?: { felled?: readonly number[] }; camps?: Partial<Record<CampId, number>> };
/** Their numbers in the front row of the forest, of the two that hide this camp. */
export const guardsOf = (camp: Camp): number[] => HIDING[camp.id].map((dx) => WOOD.findIndex((tree, i) => i >= WOOD.length - CAMP_TREES && Math.abs(tree.x - camp.hearth - dx) < .01));
/** The camps of this island that still stand. */
export const campsOf = (front: Told): Camp[] => every(front.island).filter((camp) => !guardsOf(camp).every((tree) => front.land?.felled?.includes(tree)));
/** Who sits there today. */
export const seatedIn = (front: Told, id: CampId): number => (campsOf(front).some((camp) => camp.id === id) ? Math.min(CAMP_MOST, front.camps?.[id] ?? CAMP_MOST) : 0);
/** One of them has a coin in his hand and is gone from there. */
export const leftBy = (front: Told, id: CampId): Partial<Record<CampId, number>> => ({ ...front.camps, [id]: Math.max(0, seatedIn(front, id) - 1) });
/** Every morning somebody new finds his way to every fire that has room. */
export function campsAtDawn<F extends Told>(front: F): F {
	const fuller = Object.entries(front.camps ?? {}).map(([id, n]) => [id, Math.min(CAMP_MOST, n + 1)] as const).filter(([, n]) => n < CAMP_MOST);
	return front.camps ? { ...front, camps: fuller.length ? Object.fromEntries(fuller) : undefined } : front;
}

const HIDERS = WOOD.length - CAMP_TREES;
export const hidesCamp = (tree: number) => tree >= HIDERS;
/** A tree of the front row at `x`: "stays" for one that hides a camp of this island, "never" for one that hides a camp of another or would grow in one. */
export function campTree(x: number, island?: number, tall = true): "stays" | "never" | null {
	const camps = every(island);
	for (let i = HIDERS; i < WOOD.length; i++) if (Math.abs(WOOD[i].x - x) < .01) return tall && camps.some((camp) => guardsOf(camp).includes(i)) ? "stays" : "never";
	return camps.some(({ hearth, tent }) => x > hearth - (tall ? 6 : 3) && x < tent + (tall ? 8 : 5.5)) ? "never" : null;
}
/** Would cutting this tree drive the men of a camp away? */
export const lastOfCamp = (land: Told["land"], tree: number): boolean => hidesCamp(tree) && !land?.felled?.includes(tree)
	&& [1, 2, 3, 4, 5].some((island) => every(island).some((camp) => { const two = guardsOf(camp); return two.includes(tree) && two.every((it) => it === tree || !!land?.felled?.includes(it)); }));

export const campsValid = (camps: Told["camps"]) => camps === undefined || (!!camps && typeof camps === "object" && Object.entries(camps).every(([id, n]) => (id === "west" || id === "far") && Number.isInteger(n) && n >= 0 && n <= CAMP_MOST));
