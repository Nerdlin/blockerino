import type { Front, Landmark, Station } from "./CampFront";
import { canPayAt, expeditionAction, hireable, islandOf, dockLeft, ruinX } from "./CampFront";
import { DOG_X, SITE } from "./CampLayout";
import { BOOTHS, HEARTH_X, STANDS, type Booth } from "./CampWorld";
import { FARM_TIER } from "./Works";
import { campsOf, seatedIn } from "./Camps";
import { emptyLand, houseHires, houseStands, plots, treeOf } from "./Frontier";

/**
 * A thing that has something to offer: it takes on a golden light while the rider is `reach` cells from `x`. `lit` is where the
 * thing itself stands, when that is not `x`; `mark` lights only what is tagged for it (a shield on the keep, not the keep).
 */
export type Glow = { x: number; reach: number; lit?: readonly number[]; mark?: boolean };

const MARKED: readonly Station[] = ["westShield", "eastShield", "westCoin", "eastCoin", "westFlag", "eastFlag", "forge", "barrel", "bomb", "pikes", "engine", "deposit", "caravan"];
const SPOTS: Partial<Record<Landmark, number>> = { mount: SITE.wildMount, treasure: SITE.forestChest, crystal: SITE.gemChest, purse: SITE.firstChest, sage: SITE.hermit, shrine: SITE.shrine, tower: SITE.tower, stocks: SITE.stocks, mine: SITE.mine };

/** Everything that can be bought, built, felled or taken now. */
export function glowTargets({ front, stands, lots = [], stations, tier, tower, cold, ready, trees = [], scythe = false }: {
	/** a scythe can be bought (Farmers.ts) */ scythe?: boolean;
	/** the trees of the edge that can be marked (Axe.ts) */ trees?: readonly { x: number }[];
	front: Front; /** the stands that have something for sale */ stands: readonly Booth[]; /** the walls, the towers and the yards that can be raised now */ lots?: readonly { x: number }[]; stations: Record<Station, number>;
	tier: number; tower: number; /** nobody has lit the fire yet */ cold: boolean; /** the reward of the account can be fetched */ ready: boolean;
}): Glow[] {
	if (front.sailing || front.tunnel || front.defeated) return [];
	const list: Glow[] = [], inset = islandOf(front).inset;
	for (const id of stands) list.push(id === "hall" && cold ? { x: HEARTH_X, reach: 7 } : { x: BOOTHS[id].x, reach: 5 });
	if (scythe) list.push({ x: STANDS.scythe.x, reach: 5 });
	for (const { x } of lots) list.push({ x, reach: 6 });
	const land = front.land ?? emptyLand;
	if (!land.job && !land.axe && !front.assault && !front.bomb) plots.forEach(({ x }, i) => {
		if (land.built & (1 << i)) return;
		if (land.cleared & (1 << i) && plots[i].type === "farm" && tier < FARM_TIER) return;
		list.push(land.cleared & (1 << i) ? { x, reach: 6 } : { x, reach: 6, lit: [treeOf(i)] });
	});
	if (!land.job && !land.axe && !front.assault && !front.bomb) for (const { x } of trees) list.push({ x, reach: 5 });
	for (const slot of MARKED) if (canPayAt(front, slot, tier)) list.push({ x: stations[slot], reach: 5, mark: true });
	for (const [spot, x] of Object.entries(SPOTS) as [Landmark, number][]) if (expeditionAction(front, spot, tower, ready)) list.push({ x, reach: 7, mark: spot !== "tower" });
	if (expeditionAction(front, "bell", tower, ready)) list.push({ x: SITE.bell + inset, reach: 6, mark: true });
	if (houseStands(land)) { if (houseHires(front)) list.push({ x: SITE.tent, reach: 12 }); }
	else if (hireable(front)) list.push({ x: SITE.hearth, reach: 10, lit: [SITE.hearth, SITE.tent] });
	for (const { id, hearth, tent } of campsOf(front)) if (seatedIn(front, id)) list.push({ x: hearth, reach: 8, lit: [hearth, tent] });
	if (!front.dog) list.push({ x: DOG_X, reach: 6, mark: true });
	if (!dockLeft(front) && (front.beacon ?? 0) < 3) list.push({ x: SITE.beacon + inset, reach: 6 });
	(["west", "east"] as const).forEach((side, i) => { if (!front.hp[side] && !((front.gates ?? 0) & (1 << i))) list.push({ x: ruinX(front, side), reach: 8 }); });
	return list;
}
/** The one the rider means: the nearest within reach. */
export function glowAt(list: readonly Glow[], x: number): Glow | undefined {
	let best: Glow | undefined, near = Infinity;
	for (const glow of list) {
		const away = Math.abs(glow.x - x);
		if (away <= glow.reach && away < near) { best = glow; near = away; }
	}
	return best;
}
