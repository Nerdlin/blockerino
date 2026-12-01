import type { SiegePerk } from "@/constants/Siege";

// The camp: what a Siege run builds. Every night survived in Siege earns a stone; stones buy levels of four buildings.
// Each building does two things: it makes the next Siege runs kinder, and it adds a small economy bonus to the whole game.
// The bonuses touch coins and prices only: no ranked board, rating or score is involved, so a camp never decides who wins.
//
//   wall   Siege: the first night comes later          whole game: the first game of each day pays extra coins
//   tower  Siege: free perk picks at the start         whole game: medal coins pay more
//   fire   Siege: easy hands at the start              whole game: every game pays more coins
//   flag   for show (and on the profile)               whole game: stones cost fewer coins in the shop of the camp

export type BuildingId = "wall" | "tower" | "fire" | "flag";
export const BUILDING_IDS: readonly BuildingId[] = ["wall", "tower", "fire", "flag"];
export const CAMP_MAX_LEVEL = 6;

/** Stones for level 1 .. 6 of a building. The server has the same table (camp_building_cost); a jest test compares both. */
export const BUILDING_COSTS: Record<BuildingId, readonly number[]> = {
	wall: [4, 10, 20, 35, 55, 80],
	tower: [6, 14, 28, 45, 70, 100],
	fire: [5, 12, 24, 40, 62, 90],
	flag: [3, 8, 16, 30, 50, 75],
};

export interface CampState {
	/** Stones to spend. */
	stones: number;
	/** Every stone ever earned (the camp's age). */
	earned: number;
	levels: Record<BuildingId, number>;
	/** The look the camp wears (one of CAMP_SKINS) and the looks it owns besides the free one. */
	skin: CampSkinId;
	skins: CampSkinId[];
}

export function emptyCamp(): CampState {
	return { stones: 0, earned: 0, levels: { wall: 0, tower: 0, fire: 0, flag: 0 }, skin: "night", skins: [] };
}

/** Camp looks (palettes of the scene, constants/CampArt.ts) and what each costs in stones; the server has the same table (camp_skin_cost). */
export const CAMP_SKINS = ["night", "autumn", "winter", "desert", "neon"] as const;
export type CampSkinId = (typeof CAMP_SKINS)[number];
export const SKIN_COSTS: Record<CampSkinId, number> = { night: 0, autumn: 20, winter: 20, desert: 30, neon: 40 };

export function isSkinId(value: unknown): value is CampSkinId {
	return typeof value === "string" && (CAMP_SKINS as readonly string[]).includes(value);
}

/** The owned looks in a stored camp: known ids only, no repeats, never the free one. */
export function skinsOf(raw: unknown): CampSkinId[] {
	if (!Array.isArray(raw)) return [];
	const owned: CampSkinId[] = [];
	for (const id of raw) if (isSkinId(id) && id !== "night" && !owned.includes(id)) owned.push(id);
	return owned;
}

/** A coin bonus on top of the campfire's: one percent of the score coins for every look the camp owns. */
export function skinBonusPercent(camp: Pick<CampState, "skins">): number {
	return camp.skins.length;
}

const toCount = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/** A camp read from storage: anything damaged becomes an empty camp, levels stay within 0..6. */
export function normalizeCamp(raw: unknown): CampState {
	if (!raw || typeof raw !== "object") return emptyCamp();
	const source = raw as Partial<Record<string, unknown>>;
	const levels = emptyCamp().levels;
	const stored = source.levels && typeof source.levels === "object" ? (source.levels as Record<string, unknown>) : {};
	for (const id of BUILDING_IDS) levels[id] = Math.min(CAMP_MAX_LEVEL, toCount(stored[id]));
	const stones = toCount(source.stones);
	const skins = skinsOf(source.skins);
	const skin = isSkinId(source.skin) && (source.skin === "night" || skins.includes(source.skin)) ? source.skin : "night";
	return { stones, earned: Math.max(toCount(source.earned), stones), levels, skin, skins };
}

/** The stones a finished Siege run pays: one per night survived. */
export function stonesForRun(nights: number, multiplier = 1): number {
	const base = toCount(nights);
	return multiplier > 1 && Number.isFinite(multiplier) ? Math.ceil(base * multiplier) : base;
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

const clampLevel = (level: number) => Math.max(0, Math.min(CAMP_MAX_LEVEL, Math.floor(Number.isFinite(level) ? level : 0)));

// ---- Siege: what the camp gives a new run ---------------------------------------------------------------------------

export interface SiegeBonuses {
	/** Extra moves before the first night. */
	firstNightExtra: number;
	/** Perks to pick for free before the first move. */
	freePicks: number;
	/** Hands after the first that are made easy. */
	calmHands: number;
}

const WALL_EXTRA = [0, 2, 4, 6, 8, 10, 12] as const;
const TOWER_PICKS = [0, 1, 1, 2, 2, 3, 3] as const;
const FIRE_CALM = [0, 1, 2, 3, 3, 4, 4] as const;

export function siegeBonuses(camp: CampState): SiegeBonuses {
	return {
		firstNightExtra: WALL_EXTRA[clampLevel(camp.levels.wall)],
		freePicks: TOWER_PICKS[clampLevel(camp.levels.tower)],
		calmHands: FIRE_CALM[clampLevel(camp.levels.fire)],
	};
}

/** The Siege bonus a building gives at a level (what the card shows); the flag is for looks only. */
export function bonusAtLevel(id: BuildingId, level: number): number {
	const at = clampLevel(level);
	return id === "wall" ? WALL_EXTRA[at] : id === "tower" ? TOWER_PICKS[at] : id === "fire" ? FIRE_CALM[at] : 0;
}

/** Perks that make sense before the first move: sweeping an empty board is no gift. */
export const START_PERK_EXCLUDE: readonly SiegePerk[] = ["sweep"];

// ---- the whole game: economy only ------------------------------------------------------------------------------------

const FIRE_COIN_PERCENT = [0, 5, 10, 15, 20, 25, 30] as const;
const TOWER_MEDAL_PERCENT = [0, 10, 20, 30, 40, 50, 60] as const;
const WALL_FIRST_GAME_COINS = [0, 10, 20, 30, 45, 60, 80] as const;
/** Coins off the price of a stone per flag level (the server has the same rule: camp_stone_price_for). */
const FLAG_STONE_DISCOUNT = 5;
export const BASE_STONE_PRICE = 150;
export const MIN_STONE_PRICE = 120;

/** The extra share (percent) of the coins a finished solo game pays for its score, from the campfire. */
export function coinBonusPercent(camp: CampState): number {
	return FIRE_COIN_PERCENT[clampLevel(camp.levels.fire)] + skinBonusPercent(camp);
}

export function coinBonusAtLevel(level: number): number {
	return FIRE_COIN_PERCENT[clampLevel(level)];
}

/** The extra share (percent) of the medal coins of a finished run, from the tower. */
export function medalBonusPercent(camp: CampState): number {
	return TOWER_MEDAL_PERCENT[clampLevel(camp.levels.tower)];
}

export function medalBonusAtLevel(level: number): number {
	return TOWER_MEDAL_PERCENT[clampLevel(level)];
}

/** Coins the first finished game of a day pays on top, from the wall. */
export function firstGameCoins(camp: CampState): number {
	return WALL_FIRST_GAME_COINS[clampLevel(camp.levels.wall)];
}

export function firstGameCoinsAtLevel(level: number): number {
	return WALL_FIRST_GAME_COINS[clampLevel(level)];
}

/** What a stone costs in coins with a banner of this level. */
export function stonePriceAtLevel(flagLevel: number): number {
	return Math.max(MIN_STONE_PRICE, BASE_STONE_PRICE - FLAG_STONE_DISCOUNT * clampLevel(flagLevel));
}

/** The extra coins on a base payout (whole coins, rounded down, never negative). */
export function bonusCoins(base: number, percent: number): number {
	return base > 0 && percent > 0 ? Math.floor((Math.floor(base) * percent) / 100) : 0;
}

export interface GamePayout {
	/** What the camp adds on top of the score coins and the medal coins. */
	extra: number;
	/** Whether the wall's first-game-of-the-day coins are part of it. */
	firstGame: boolean;
}

/** The camp's extra coins for one finished game: shares of the score and medal coins, and the wall's daily bonus once a day. */
export function campPayout(camp: CampState, scoreCoins: number, medalCoins: number, firstOfDay: boolean): GamePayout {
	const firstGame = firstOfDay && firstGameCoins(camp) > 0;
	return {
		extra: bonusCoins(scoreCoins, coinBonusPercent(camp)) + bonusCoins(medalCoins, medalBonusPercent(camp)) + (firstGame ? firstGameCoins(camp) : 0),
		firstGame,
	};
}

export type SkinResult = { ok: true; camp: CampState } | { ok: false; camp: CampState; reason: "owned" | "stones" | "unknown" };

/** Buys a look with stones and puts it on. */
export function buySkin(camp: CampState, id: CampSkinId): SkinResult {
	const cost = SKIN_COSTS[id];
	if (!isSkinId(id) || !(cost > 0)) return { ok: false, camp, reason: "unknown" };
	if (camp.skins.includes(id)) return { ok: false, camp, reason: "owned" };
	if (camp.stones < cost) return { ok: false, camp, reason: "stones" };
	return { ok: true, camp: { ...camp, stones: camp.stones - cost, skins: [...camp.skins, id], skin: id } };
}

/** Puts on a look the camp owns (the free one always counts). */
export function wearSkin(camp: CampState, id: CampSkinId): CampState {
	if (!isSkinId(id) || (id !== "night" && !camp.skins.includes(id))) return camp;
	return { ...camp, skin: id };
}

/** Coins the banner adds to the daily reward, 5 per level (the server pays it: camp_daily_bonus). */
export function dailyBonusAtLevel(level: number): number {
	return 5 * clampLevel(level);
}
