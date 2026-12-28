import type { Front } from "./CampFront";
import { FARM_X, KEEP_X, STANDS } from "./CampWorld";
import { plots } from "./Frontier";
import { FOLK_RUN } from "./Stride";

// Farmers, as in Kingdom Two Crowns: a farm brings nobody along. The king pays for a scythe at its stall beside the hammers, a villager who
// has no trade takes it from the rack, and goes to the nearest farm that has a place for him. Whoever loses his scythe to a raider is a
// villager again. Pure rules, in cells and ms; the men are drawn by components/camp/people.tsx.

/** The farm by the castle (the mill), and the outer farms. */
export type Farm = "mill" | "p0" | "p3" | "p7" | "p11";
export const FARMS: readonly Farm[] = ["mill", "p0", "p3", "p7", "p11"];
/** `id`: his own number as long as he holds the scythe; `since`: when he set out for it. */
export type Farmer = { id: number; farm: Farm; since: number };
type Told = Pick<Front, "farmers" | "land" | "recruits" | "spare" | "coming" | "scythes" | "days">;

export const SCYTHE_COST = 4;
/** So many tools hang on a rack at once: scythes, and bows and hammers on theirs (Racks.ts). */
export const RACK = 4;
/** Men a farm of the first level has rows for, and one with a mill or a stone house. More may come: they share the rows (farmFor). */
export const PLACES = { field: 4, mill: 6 } as const;
/** `mill`: the level of the farm by the castle. */
export function farmLevel(front: Pick<Front, "land">, mill: number, farm: Farm): 0 | 1 | 2 {
	if (farm === "mill") return mill <= 0 ? 0 : mill === 1 ? 1 : 2;
	const bit = 1 << Number(farm.slice(1));
	return !((front.land?.built ?? 0) & bit) ? 0 : (front.land?.manor ?? 0) & bit ? 2 : 1;
}
export const placesOn = (front: Pick<Front, "land">, mill: number, farm: Farm) => [0, PLACES.field, PLACES.mill][farmLevel(front, mill, farm)];
export const farmX = (farm: Farm) => (farm === "mill" ? FARM_X + 18 : plots[Number(farm.slice(1))].x);

/** Everybody with a scythe. Nothing written down is a camp from when every farm had its men for nothing, or that of another player. */
export function farmersOf(front: Told, mill: number): readonly Farmer[] {
	if (front.farmers) return front.farmers;
	const old = (farm: Farm, n: number) => Array.from({ length: n }, () => farm);
	const [own, west, east] = FARMS.map((farm) => farmLevel(front, mill, farm));
	return [...old("mill", Math.min(1, own)), ...old("p0", west), ...old("p3", east)].map((farm, id) => ({ id, farm, since: 0 }));
}
export const onFarm = (front: Told, mill: number, farm: Farm) => farmersOf(front, mill).filter((it) => it.farm === farm);
export const roomOn = (front: Told, mill: number, farm: Farm) => Math.max(0, placesOn(front, mill, farm) - onFarm(front, mill, farm).length);
const nearest = (a: Farm, b: Farm) => Math.abs(farmX(a) - STANDS.scythe.x) - Math.abs(farmX(b) - STANDS.scythe.x);
const roomy = (front: Told, mill: number) => FARMS.filter((farm) => roomOn(front, mill, farm) > 0).sort(nearest)[0];
/** The nearest farm to the stall that still has a place; with none left the one that is crowded least. Undefined only while there is no farm. */
export function farmFor(front: Told, mill: number): Farm | undefined {
	const crowd = (farm: Farm) => onFarm(front, mill, farm).length / placesOn(front, mill, farm);
	return roomy(front, mill) ?? FARMS.filter((farm) => placesOn(front, mill, farm) > 0).sort((a, b) => crowd(a) - crowd(b) || nearest(a, b))[0];
}

// ---- the stall ----------------------------------------------------------------------------------------------------------------

/** Is he before the stall of the scythes? */
export function atScythes(x: number) {
	"worklet";
	return Math.abs(x - STANDS.scythe.x) < 3.1;
}
/** Why no scythe is sold now: the rack is full, or there is no farm yet. Null while one can be bought. */
export const scytheNeeds = (front: Told, mill: number): "hands" | "farm" | null =>
	(front.scythes ?? 0) >= RACK ? "hands" : FARMS.every((farm) => !placesOn(front, mill, farm)) ? "farm" : null;
export const buyScythe = (front: Front, mill: number): Front => (scytheNeeds(front, mill) ? front : { ...front, scythes: (front.scythes ?? 0) + 1 });

// ---- the way of a villager ------------------------------------------------------------------------------------------------------

/** Where a man without a trade waits, by the door of the hall; his pace, and how long he takes up a tool. */
export const IDLE_X = KEEP_X + 7, FOOT = FOLK_RUN, TAKES_MS = 600;
export const walkMs = (a: number, b: number) => Math.round(Math.abs(a - b) / FOOT * 1000);
/** When a man who was hired at `x` has come in to the hall. */
export const comesAt = (it: { since: number; x: number }) => it.since + walkMs(it.x, IDLE_X);
/** ms from his first step to the stall, and until he is at work on his field. */
export const toStall = walkMs(IDLE_X, STANDS.scythe.x);
export const toField = (farm: Farm) => toStall + TAKES_MS + walkMs(STANDS.scythe.x, farmX(farm));
export const atWork = (it: Farmer, now: number) => now >= it.since + toField(it.farm);

/** Villagers without a trade who are in the village by now. */
export const freeHands = (front: Told, now: number) => Math.max(0, (front.spare ?? 0) - (front.coming?.filter((it) => now < comesAt(it)).length ?? 0));
/** One of them has something to do now. */
export function spendHand(front: Front, now: number): Front {
	const coming = front.coming?.filter((it) => now < comesAt(it));
	return { ...front, spare: (front.spare ?? 0) - 1 || undefined, coming: coming?.length ? coming : undefined };
}
/** One of them sets out for a scythe on the rack, if there is work for him. The same front when there is not. */
export function takeScythe(front: Front, mill: number, now: number): Front {
	const farm = farmFor(front, mill);
	if (!front.scythes || !farm || !freeHands(front, now)) return front;
	const farmers = farmersOf(front, mill), id = farmers.reduce((most, it) => Math.max(most, it.id), -1) + 1;
	return { ...spendHand(front, now), scythes: front.scythes - 1 || undefined, farmers: [...farmers, { id, farm, since: now }] };
}

// ---- what becomes of him --------------------------------------------------------------------------------------------------------

/**
 * His scythe is gone. "villager": he is one of those who wait for work again. "vagrant": his last coin went as well, and he is back at the
 * fire in the wood while there is room. "taken": a flyer has carried him off.
 */
export function loseScythe(front: Front, mill: number, id: number, how: "villager" | "vagrant" | "taken"): Front {
	const farmers = farmersOf(front, mill);
	if (!farmers.some((it) => it.id === id)) return front;
	const next: Front = { ...front, farmers: farmers.filter((it) => it.id !== id) };
	if (how === "villager") return { ...next, spare: (front.spare ?? 0) + 1 };
	return how === "taken" || front.vagrants === undefined ? next : { ...next, vagrants: Math.min(2, front.vagrants + 1) };
}
/**
 * The book of the farmers is opened: a camp from before keeps the men its farms had, and the third man of the village, who used to stand in
 * the field, is one of them. A new campaign begins with nobody. Then whoever has no row of his own any more (a stone house that fell) looks for one on another farm.
 */
export function settleFarmers(front: Front, mill: number): Front {
	let next = front;
	if (!front.farmers) {
		const old = (front.days ?? 0) > 0 ? farmersOf(front, mill) : [], third = old.length > 0 && (front.recruits?.length ?? 0) > 2;
		const farm = third ? farmFor({ ...front, farmers: [...old] }, mill) : undefined;
		next = { ...front, farmers: farm ? [...old, { id: old.length, farm, since: 0 }] : [...old], ...(farm ? { recruits: front.recruits!.slice(0, 2) } : {}) };
	}
	for (const farm of FARMS) for (const it of onFarm(next, mill, farm).slice(placesOn(next, mill, farm))) {
		const other = roomy(next, mill) ?? (placesOn(next, mill, farm) ? farm : farmFor(next, mill));
		if (other === farm) continue;
		next = other ? { ...next, farmers: next.farmers!.map((man) => (man === it ? { ...man, farm: other } : man)) } : loseScythe(next, mill, it.id, "villager");
	}
	return next;
}

/** Coins of a harvest: one for every man on the field. */
export const cropOf = (front: Told, mill: number, farm: Farm, now: number, gone: (id: number) => boolean = () => false) => onFarm(front, mill, farm).filter((it) => atWork(it, now) && !gone(it.id)).length;

const whole = (n: unknown) => Number.isSafeInteger(n) && (n as number) >= 0;
export const farmersValid = (front: Pick<Front, "farmers" | "scythes">) => (front.scythes === undefined || (whole(front.scythes) && front.scythes <= RACK))
	&& (front.farmers === undefined || (Array.isArray(front.farmers) && new Set(front.farmers.map((it) => it?.id)).size === front.farmers.length
		&& front.farmers.every((it) => !!it && FARMS.includes(it.farm) && whole(it.id) && whole(it.since))));
