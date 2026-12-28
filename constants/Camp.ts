import { type HeroWear, defaultHero, heroCost, heroKey, heroOf, isHeroItem, isHeroSlot, ownedHeroOf } from "@/constants/CampHero";

// The camp: what a Siege run builds. Every night survived in Siege earns a stone; stones buy levels of four buildings.
// Each building does two things: it makes the next Siege runs kinder, and it adds a small economy bonus to the whole game.
// The bonuses touch coins and prices only: no ranked board, rating or score is involved, so a camp never decides who wins.
//
//   wall   sortie: later first night, lighter rubble        camp: stronger walls
//   tower  sortie: rune blocks wake more often              camp: archers on towers shoot faster
//   fire   sortie: easy hands, the hero's skill sooner      whole game: every game pays more coins
//   flag   rises with the hall, for nothing                 the server: daily reward and price of a stone
// The farms (the mill and the two outer ones, constants/Works.activeFarm) are the fourth kind of the memo: more coins for lines
// in a sortie, and more from every harvest in the camp.

export type BuildingId = "wall" | "tower" | "fire" | "flag";
export const BUILDING_IDS: readonly BuildingId[] = ["wall", "tower", "fire", "flag"];
export const CAMP_MAX_LEVEL = 6;

/**
 * Coins for level 1 .. 6 of a building: wood, wood, stone, stone, iron, iron. Every wall and every tower pays for itself, so no price is
 * more than the rider sees in his purse on a good day. All the prices of the camp are held together by constants/Prices.test.ts.
 */
export const BUILDING_COSTS: Record<BuildingId, readonly number[]> = {
	wall: [1, 3, 6, 8, 10, 12],
	tower: [3, 5, 7, 8, 10, 12],
	fire: [3, 5, 8, 11, 14, 18],
	flag: [0, 0, 0, 0, 0, 0],
};
/**
 * What the server still takes for the same (camp_building_cost, camp_build_district; a jest test compares them). It was made for a dearer
 * camp. Before it is told of a purchase the difference is put into its purse (CampStore.sendFirst), so both end with the same coins.
 */
export const SERVER_BUILDING_COSTS: Record<BuildingId, readonly number[]> = {
	wall: [4, 10, 20, 35, 55, 80],
	tower: [6, 14, 28, 45, 70, 100],
	fire: [5, 12, 24, 40, 62, 90],
	flag: [3, 8, 16, 30, 50, 75],
};

/** What a new campaign starts with, the first one and any after a lost crown; a few more lie on the glade (camp/drops.tsx). */
export const STARTER_COINS = 8;

export interface CampState {
	districts?: Districts;
	caveHits?: number;
	caveUntil?: number;
	/** a reign of the Endless Siege has begun within the week of the reward: when that week ends its buildings stay (CampStore.adopt) */ vowed?: true;
	/** Stones to spend. */
	stones: number;
	/** Every stone ever earned (the camp's age). */
	earned: number;
	levels: Record<BuildingId, number>;
	/** The look each building wears (STYLE_IDS) and the looks bought so far, as "building:style". */
	styles: CampStyles;
	ownedStyles: string[];
	/** What the hero wears (constants/CampHero) and the items bought so far, as "slot:item". */
	hero: HeroWear;
	ownedHero: string[];
}

export function emptyCamp(): CampState {
	return { stones: 0, earned: 0, levels: { wall: 0, tower: 0, fire: 0, flag: 0 }, styles: defaultStyles(), ownedStyles: [], hero: defaultHero(), ownedHero: [] };
}

/**
 * Looks of the buildings: each building has a few, and a look is one set of art for all six levels of that building
 * (constants/CampArt.ts). A look is bought for one building only; the server has the same table (camp_style_cost).
 */
export const STYLE_IDS = ["classic", "ember", "jade", "bone", "royal", "crystal"] as const;
export type StyleId = (typeof STYLE_IDS)[number];
export type CampStyles = Record<BuildingId, StyleId>;
/** What a bought look costs in stones, by building (classic is free). */
export const STYLE_COSTS: Record<BuildingId, number> = { wall: 25, tower: 30, fire: 25, flag: 20 };

export function defaultStyles(): CampStyles {
	return { wall: "classic", tower: "classic", fire: "classic", flag: "classic" };
}

export function isStyleId(value: unknown): value is StyleId {
	return typeof value === "string" && (STYLE_IDS as readonly string[]).includes(value);
}

export function styleCost(building: BuildingId, style: StyleId): number {
	return style === "classic" ? 0 : STYLE_COSTS[building];
}

export const ownedKey = (building: BuildingId, style: StyleId): string => building + ":" + style;

/** The looks owned in a stored camp: known "building:style" pairs only, no repeats, never the free look. */
export function ownedStylesOf(raw: unknown): string[] {
	if (!Array.isArray(raw)) return [];
	const owned: string[] = [];
	for (const key of raw) {
		if (typeof key !== "string") continue;
		const [building, style] = key.split(":");
		if (!(BUILDING_IDS as readonly string[]).includes(building) || !isStyleId(style) || style === "classic" || owned.includes(key)) continue;
		owned.push(key);
	}
	return owned;
}

/** The look worn by each building; a look that is not owned (or unknown) falls back to classic. */
export function stylesOf(raw: unknown, owned: readonly string[]): CampStyles {
	const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
	const styles = defaultStyles();
	for (const id of BUILDING_IDS) {
		const style = source[id];
		if (isStyleId(style) && (style === "classic" || owned.includes(ownedKey(id, style)))) styles[id] = style;
	}
	return styles;
}

/** A coin bonus on top of the campfire's: one percent of the score coins for every look the camp owns. */
export function styleBonusPercent(camp: Pick<CampState, "ownedStyles">): number {
	return camp.ownedStyles.length;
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
	const ownedStyles = ownedStylesOf(source.ownedStyles);
	const ownedHero = ownedHeroOf(source.ownedHero);
	return { ...caveFields(levels, source.caveHits, source.caveUntil, source.districts), ...(source.vowed === true ? { vowed: true as const } : {}), stones, earned: Math.max(toCount(source.earned), stones), levels, styles: stylesOf(source.styles, ownedStyles), ownedStyles, hero: heroOf(source.hero, ownedHero), ownedHero };
}

// Both ways of playing fill one purse and neither waits for the other. The island pays by its own rules (a harvest, a hunt, a
// raider brought down: so much a day and no more), a sortie over the board pays for lines and nights. For an account the
// server limits what it takes in a day (camp_add_stones); the rest waits in the ledger.
export const STONES_PER_NIGHT = 2;
/** Extra stones for the first run of a UTC day that survives at least two nights. */
export const FIRST_RUN_BONUS = 4;
/** The stones a finished Siege run pays: so many per night survived. */
export function stonesForRun(nights: number, multiplier = 1): number {
	const base = toCount(nights) * STONES_PER_NIGHT;
	return multiplier > 1 && Number.isFinite(multiplier) ? Math.ceil(base * multiplier) : base;
}

export const CAVE_HP = 12;
export const CAVE_WEEK = 7 * 86400000;
export const DISTRICTS = ["mill", "forge", "range"] as const;
export type District = (typeof DISTRICTS)[number];
export type Districts = Partial<Record<District, number>>;
export const DISTRICT_COST = [3, 5, 8];
export const SERVER_DISTRICT_COST = [5, 15, 35];
export function districtsOf(raw: unknown): Districts {
	const result: Districts = {};
	if (raw && typeof raw === "object") for (const id of DISTRICTS) {
		const level = Math.min(3, toCount((raw as Record<string, unknown>)[id]));
		if (level) result[id] = level;
	}
	return result;
}

export function buildDistrict(camp: CampState, id: District, price: number | undefined = DISTRICT_COST[camp.districts?.[id] ?? 0]) {
	const level = camp.districts?.[id] ?? 0;
	if (level >= DISTRICT_COST.length || price === undefined || price > camp.stones) return camp;
	return { ...camp, stones: camp.stones - price, districts: { ...camp.districts, [id]: level + 1 } };
}

export function villagePower(camp: Pick<CampState, "levels" | "districts">) {
	return BUILDING_IDS.reduce((n, id) => n + camp.levels[id], 0) + DISTRICTS.reduce((n, id) => n + (camp.districts?.[id] ?? 0), 0);
}
/** Nothing earned, nothing built: the camp of a campaign that is about to begin. */
export const campBare = (camp: Pick<CampState, "stones" | "earned" | "levels">) =>
	!camp.stones && !camp.earned && BUILDING_IDS.every((id) => !camp.levels[id]);
export const caveOpen = (camp: Pick<CampState, "levels" | "districts">) => villagePower(camp) >= 16;
export const caveActive = (camp: CampState, now = Date.now()) => (camp.caveUntil ?? 0) > now;
export const caveWinCoins = (camp: CampState, outcome: string) => outcome === "win" && caveActive(camp) ? 25 : 0;

export function caveFields(levels: CampState["levels"], hits: unknown, until: unknown, raw?: unknown) {
	const districts = districtsOf(raw);
	const plots = Object.keys(districts).length ? { districts } : {};
	const caveHits = Math.min(CAVE_HP, toCount(hits));
	const caveUntil = toCount(until);
	if (caveUntil && caveUntil < 8640000000000000) return { ...plots, caveHits: CAVE_HP, caveUntil };
	return caveHits && caveOpen({ levels, districts }) ? { ...plots, caveHits } : plots;
}

export function breakHeart(camp: CampState, now: number): CampState {
	if (!caveOpen(camp) || camp.caveHits !== CAVE_HP || camp.caveUntil) return camp;
	return { ...camp, caveUntil: now + CAVE_WEEK };
}

export function settleCave(camp: CampState, now: number): CampState {
	if (!camp.caveUntil || now < camp.caveUntil) return camp;
	const { caveHits, caveUntil, districts, ...rest } = camp;
	if (camp.vowed) return { ...rest, ...(districts ? { districts } : {}), stones: camp.stones + 60, earned: camp.earned + 60 };
	return { ...rest, levels: emptyCamp().levels, stones: camp.stones + 60, earned: camp.earned + 60 };
}

export function earnStones(camp: CampState, amount: number): CampState {
	const add = toCount(amount);
	const damage = caveOpen(camp) && !camp.caveUntil ? { caveHits: Math.min(CAVE_HP, (camp.caveHits ?? 0) + add) } : {};
	return add === 0 ? camp : { ...camp, ...damage, stones: camp.stones + add, earned: camp.earned + add };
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

/** `price`: what it was sold for, when that is not today's price (constants/CampLedger.ts). */
export function upgradeBuilding(camp: CampState, id: BuildingId, price?: number): UpgradeResult {
	const next = nextCost(camp, id), cost = next === null ? null : price ?? next;
	if (cost === null) return { ok: false, camp, reason: "max" };
	if (camp.stones < cost) return { ok: false, camp, reason: "stones" };
	return { ok: true, camp: { ...camp, stones: camp.stones - cost, levels: { ...camp.levels, [id]: camp.levels[id] + 1 } } };
}

const clampLevel = (level: number) => Math.max(0, Math.min(CAMP_MAX_LEVEL, Math.floor(Number.isFinite(level) ? level : 0)));

// ---- Siege: what the camp gives a new run ---------------------------------------------------------------------------

export interface SiegeBonuses {
	/** Extra moves before the first night. */
	firstNightExtra: number;
	/** Holes every rubble row has on top of its own. */
	lighterRubble: number;
	/** Percent sooner the rune blocks wake. */
	runeHaste: number;
	/** Hands after the first that are made easy. */
	calmHands: number;
	/** Percent more the feats of the sortie take off the wait for the hero's skill. */
	skillHaste: number;
	/** Percent more coins for lines. */
	farmCoins: number;
}

const WALL_EXTRA = [0, 2, 4, 6, 8, 10, 12] as const;
const WALL_LIGHTER = [0, 0, 0, 1, 1, 1, 2] as const;
const FIRE_CALM = [0, 1, 2, 3, 3, 4, 4] as const;
const FARM_LINES = [0, 10, 20, 30] as const;
const FARM_EXTRA = [0, 1, 1, 2] as const;

const clampFarm = (level: number) => Math.min(3, clampLevel(level));

/** `camp` with the active levels (Works.bonusCamp), `farm`: the active level of the farms (Works.activeFarm). */
export function siegeBonuses(camp: Pick<CampState, "levels">, farm = 0): SiegeBonuses {
	const wall = clampLevel(camp.levels.wall), fire = clampLevel(camp.levels.fire);
	return {
		firstNightExtra: WALL_EXTRA[wall],
		lighterRubble: WALL_LIGHTER[wall],
		runeHaste: 10 * clampLevel(camp.levels.tower),
		calmHands: FIRE_CALM[fire],
		skillHaste: 10 * fire,
		farmCoins: FARM_LINES[clampFarm(farm)],
	};
}

// ---- the camp itself: what the active levels do on the island ----------------------------------------------------------

/** The strength of the walls, times. */
export const wallStrength = (level: number) => (100 + 3 * clampLevel(level)) / 100;
/** What is left of the pause between the shots of an archer on a tower, times. */
export const towerPace = (level: number) => (100 - 3 * clampLevel(level)) / 100;
/** Coins the farmers bring on top, every harvest. */
export const farmExtra = (level: number): number => FARM_EXTRA[clampFarm(level)];

// ---- a sortie over the board: what stands in the camp fights along ------------------------------------------------------

export interface SortieAid {
	/** Moves every day is longer by: the castle. */
	longerDays: number;
	/** The shield is used up only by a breach, not by every night: a wall of stone. */
	sturdyShield: boolean;
	/** Archers of the camp, on its walls and in its squads, and the rows the archers of the village clear because of them. */
	archers: number;
	archerRows: number;
}
export const ARCHER_ROWS = 2;
/** From so many archers on they clear three rows, then four. */
export const ARCHERS_FOR_ROWS = [4, 10] as const;
/** Size of the castle, 0..6, as the scene counts it. The banner is never needed for it: walls, towers and hall are enough. */
export const castleTier = (levels: Record<BuildingId, number>) => Math.max(
	Math.ceil(BUILDING_IDS.reduce((n, id) => n + clampLevel(levels[id]), 0) / 4),
	Math.ceil((clampLevel(levels.wall) + clampLevel(levels.tower) + clampLevel(levels.fire)) / 3),
);
export const wallArchers = (levels: Record<BuildingId, number>) => Math.min(4, Math.ceil(clampLevel(levels.tower) / 2));

/** `bows`: archers the village has armed (Works.toolsOf); by the tower when nobody has counted them. */
export function sortieAid(camp: Pick<CampState, "levels">, squads: readonly { archers: number }[] = [], bows = wallArchers(camp.levels)): SortieAid {
	const tier = castleTier(camp.levels), archers = bows + squads.reduce((n, team) => n + team.archers, 0);
	return {
		longerDays: tier >= 5 ? 2 : tier >= 3 ? 1 : 0,
		sturdyShield: camp.levels.wall >= 3,
		archers, archerRows: ARCHER_ROWS + ARCHERS_FOR_ROWS.filter((n) => archers >= n).length,
	};
}

// ---- Kingdom: what the camp gives a new realm ------------------------------------------------------------------------

export interface KingdomBoost {
	/** Coins in the pouch at the start. */
	coins: number;
	/** Archers already at the fire. */
	archers: number;
	/** Level the first walls start at (0: none). */
	wall: number;
	/** Peasants already at the fire, waiting for a tool. */
	peasants: number;
}

const FIRE_COINS = [0, 2, 3, 4, 5, 6, 8] as const;
export const TOWER_ARCHERS = [0, 1, 1, 2, 2, 3, 3] as const;
const WALL_START = [0, 0, 1, 1, 2, 2, 2] as const;
const FLAG_PEASANTS = [0, 0, 1, 1, 2, 2, 3] as const;

/** The camp's buildings pay a new Kingdom run in a head start; nothing here touches a ranking. */
export function kingdomBoost(camp: CampState): KingdomBoost {
	return {
		coins: FIRE_COINS[clampLevel(camp.levels.fire)],
		archers: TOWER_ARCHERS[clampLevel(camp.levels.tower)],
		wall: WALL_START[clampLevel(camp.levels.wall)],
		peasants: FLAG_PEASANTS[clampLevel(camp.levels.flag)],
	};
}

// ---- the whole game: economy only ------------------------------------------------------------------------------------

const FIRE_COIN_PERCENT = [0, 5, 10, 15, 20, 25, 30] as const;
/** Coins off the price of a stone per flag level (the server has the same rule: camp_stone_price_for). */
const FLAG_STONE_DISCOUNT = 5;
export const BASE_STONE_PRICE = 150;
export const MIN_STONE_PRICE = 120;

/** The extra share (percent) of the coins a finished solo game pays for its score, from the campfire. */
export function coinBonusPercent(camp: CampState): number {
	return FIRE_COIN_PERCENT[clampLevel(camp.levels.fire)] + styleBonusPercent(camp);
}

export function coinBonusAtLevel(level: number): number {
	return FIRE_COIN_PERCENT[clampLevel(level)];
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
}

/** The camp's extra coins for one finished game: a share of the score coins; a blown up cave doubles the whole payout. */
export function campPayout(camp: CampState, scoreCoins: number, medalCoins: number): GamePayout {
	const extra = bonusCoins(scoreCoins, coinBonusPercent(camp));
	return { extra: caveActive(camp) ? extra * 2 + scoreCoins + medalCoins : extra };
}

export type StyleResult = { ok: true; camp: CampState } | { ok: false; camp: CampState; reason: "owned" | "stones" | "unknown" };

/** Buys a look of one building with stones and puts it on. */
export function buyStyle(camp: CampState, building: BuildingId, style: StyleId): StyleResult {
	if (!(BUILDING_IDS as readonly string[]).includes(building) || !isStyleId(style) || style === "classic") return { ok: false, camp, reason: "unknown" };
	const key = ownedKey(building, style);
	if (camp.ownedStyles.includes(key)) return { ok: false, camp, reason: "owned" };
	const cost = styleCost(building, style);
	if (camp.stones < cost) return { ok: false, camp, reason: "stones" };
	return { ok: true, camp: { ...camp, stones: camp.stones - cost, ownedStyles: [...camp.ownedStyles, key], styles: { ...camp.styles, [building]: style } } };
}

/** Puts on a look the camp owns for that building (classic always counts). */
export function wearStyle(camp: CampState, building: BuildingId, style: StyleId): CampState {
	if (!(BUILDING_IDS as readonly string[]).includes(building) || !isStyleId(style)) return camp;
	if (style !== "classic" && !camp.ownedStyles.includes(ownedKey(building, style))) return camp;
	return { ...camp, styles: { ...camp.styles, [building]: style } };
}

export type HeroBuyResult = { ok: true; camp: CampState } | { ok: false; camp: CampState; reason: "owned" | "stones" | "unknown" };

/** Buys an item of the hero with stones and puts it on. */
export function buyHero(camp: CampState, slot: string, item: string): HeroBuyResult {
	if (!isHeroSlot(slot) || !isHeroItem(slot, item) || heroCost(slot, item) === 0) return { ok: false, camp, reason: "unknown" };
	const key = heroKey(slot, item);
	if (camp.ownedHero.includes(key)) return { ok: false, camp, reason: "owned" };
	const cost = heroCost(slot, item);
	if (camp.stones < cost) return { ok: false, camp, reason: "stones" };
	return { ok: true, camp: { ...camp, stones: camp.stones - cost, ownedHero: [...camp.ownedHero, key], hero: { ...camp.hero, [slot]: item } } };
}

/** Puts on an item the camp owns (the free item of a slot always counts). */
export function wearHero(camp: CampState, slot: string, item: string): CampState {
	if (!isHeroSlot(slot) || !isHeroItem(slot, item)) return camp;
	if (heroCost(slot, item) > 0 && !camp.ownedHero.includes(heroKey(slot, item))) return camp;
	return { ...camp, hero: { ...camp.hero, [slot]: item } };
}

/** Coins the banner adds to the daily reward, 5 per level (the server pays it: camp_daily_bonus). */
export function dailyBonusAtLevel(level: number): number {
	return 5 * clampLevel(level);
}
