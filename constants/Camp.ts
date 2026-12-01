import type { SiegePerk } from "@/constants/Siege";

// The camp: what a Siege run builds. Every night survived in Siege earns a stone; stones buy levels of four buildings
// that make the next runs a little kinder. Nothing here touches a ranked mode, and Siege has no server board, so the
// camp lives on the device.

export type BuildingId = "wall" | "tower" | "fire" | "flag";
export const BUILDING_IDS: readonly BuildingId[] = ["wall", "tower", "fire", "flag"];
export const CAMP_MAX_LEVEL = 3;

/** Stones for level 1, 2 and 3 of a building. */
export const BUILDING_COSTS: Record<BuildingId, readonly [number, number, number]> = {
	wall: [4, 10, 20],
	tower: [6, 14, 28],
	fire: [5, 12, 24],
	flag: [3, 8, 16],
};

export interface CampState {
	/** Stones to spend. */
	stones: number;
	/** Every stone ever earned (the camp's age). */
	earned: number;
	levels: Record<BuildingId, number>;
}

export function emptyCamp(): CampState {
	return { stones: 0, earned: 0, levels: { wall: 0, tower: 0, fire: 0, flag: 0 } };
}

const toCount = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/** A camp read from storage: anything damaged becomes an empty camp, levels stay within 0..3. */
export function normalizeCamp(raw: unknown): CampState {
	if (!raw || typeof raw !== "object") return emptyCamp();
	const source = raw as Partial<Record<string, unknown>>;
	const levels = emptyCamp().levels;
	const stored = source.levels && typeof source.levels === "object" ? (source.levels as Record<string, unknown>) : {};
	for (const id of BUILDING_IDS) levels[id] = Math.min(CAMP_MAX_LEVEL, toCount(stored[id]));
	const stones = toCount(source.stones);
	return { stones, earned: Math.max(toCount(source.earned), stones), levels };
}

/** The stones a finished Siege run pays: one per night survived. */
export function stonesForRun(nights: number): number {
	return toCount(nights);
}

export function earnStones(camp: CampState, amount: number): CampState {
	const add = toCount(amount);
	return add === 0 ? camp : { ...camp, stones: camp.stones + add, earned: camp.earned + add };
}

/** What the next level of a building costs, or null when it is at the top. */
export function nextCost(camp: CampState, id: BuildingId): number | null {
	const level = camp.levels[id];
	return level >= CAMP_MAX_LEVEL ? null : BUILDING_COSTS[id][level];
}

export function canUpgrade(camp: CampState, id: BuildingId): boolean {
	const cost = nextCost(camp, id);
	return cost !== null && camp.stones >= cost;
}

export type UpgradeResult = { ok: true; camp: CampState } | { ok: false; camp: CampState; reason: "max" | "stones" };

export function upgradeBuilding(camp: CampState, id: BuildingId): UpgradeResult {
	const cost = nextCost(camp, id);
	if (cost === null) return { ok: false, camp, reason: "max" };
	if (camp.stones < cost) return { ok: false, camp, reason: "stones" };
	return { ok: true, camp: { ...camp, stones: camp.stones - cost, levels: { ...camp.levels, [id]: camp.levels[id] + 1 } } };
}

/** What the camp gives a new Siege run. */
export interface SiegeBonuses {
	/** Extra moves before the first night. */
	firstNightExtra: number;
	/** Perks to pick for free before the first move. */
	freePicks: number;
	/** Hands after the first that are made easy. */
	calmHands: number;
}

const WALL_EXTRA = [0, 2, 4, 6] as const;
const TOWER_PICKS = [0, 1, 1, 2] as const;
const FIRE_CALM = [0, 1, 2, 3] as const;

export function siegeBonuses(camp: CampState): SiegeBonuses {
	return {
		firstNightExtra: WALL_EXTRA[camp.levels.wall],
		freePicks: TOWER_PICKS[camp.levels.tower],
		calmHands: FIRE_CALM[camp.levels.fire],
	};
}

/** The bonus a building gives at a level (what the card shows); the flag is for looks only. */
export function bonusAtLevel(id: BuildingId, level: number): number {
	const at = Math.max(0, Math.min(CAMP_MAX_LEVEL, level));
	return id === "wall" ? WALL_EXTRA[at] : id === "tower" ? TOWER_PICKS[at] : id === "fire" ? FIRE_CALM[at] : 0;
}

// What the camp gives the whole game, not only Siege. Only the economy: no ranked board, rating or score is touched,
// so a camp never decides who wins. The campfire adds a share to the shop coins every finished solo game pays.
const FIRE_COIN_PERCENT = [0, 5, 10, 15] as const;

/** The extra share (percent) of shop coins a finished solo game pays, from the campfire. */
export function coinBonusPercent(camp: CampState): number {
	return FIRE_COIN_PERCENT[camp.levels.fire];
}

/** What a campfire level adds, for its card (0 at level 0). */
export function coinBonusAtLevel(level: number): number {
	return FIRE_COIN_PERCENT[Math.max(0, Math.min(CAMP_MAX_LEVEL, level))];
}

/** The extra coins on a base payout (whole coins, rounded down, never negative). */
export function bonusCoins(base: number, percent: number): number {
	return base > 0 && percent > 0 ? Math.floor((Math.floor(base) * percent) / 100) : 0;
}

/** Perks that make sense before the first move: sweeping an empty board is no gift. */
export const START_PERK_EXCLUDE: readonly SiegePerk[] = ["sweep"];
