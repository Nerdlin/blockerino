// The hero of the camp: a rider on a mount who rides along the bank when the village is shown full screen. The hero is
// dressed from four slots, each a layer of sprite sheet (scripts/bake-people.js, "hero_<slot>_<item>" in CampPeople.ts).
// The first item of a slot is free; the others are bought with stones, like the looks of the buildings. The server keeps
// the same table (hero_item_cost in the migration 20261210100000_camp_hero.sql); a jest test compares both.
export const HERO_SLOTS = ["legend", "mount", "cape", "body", "outfit", "weapon"] as const;
export type HeroSlot = (typeof HERO_SLOTS)[number];

export const HERO_ITEMS: Record<HeroSlot, readonly string[]> = {
	legend: ["silver", "none", "fire", "frost", "toxic", "void", "sun"],
	mount: ["chestnut", "bone", "unicorn", "wolf", "fire", "crocodile"],
	cape: ["red", "blue", "violet", "green", "starry", "flame"],
	body: ["human", "skeleton", "orc", "robot", "demon"],
	outfit: ["king", "knight", "ranger", "wizard", "pirate", "ninja"],
	weapon: ["sword", "spear", "bow", "hammer", "staff", "flame"],
};

/** What each item costs in stones, as "slot:item" (the first item of a slot is free). */
export const HERO_PRICES: Record<string, number> = {
	"legend:fire": 120,
	"legend:frost": 120,
	"legend:toxic": 120,
	"legend:void": 140,
	"legend:sun": 160,
	"mount:bone": 30,
	"mount:unicorn": 40,
	"mount:wolf": 45,
	"mount:fire": 50,
	"mount:crocodile": 60,
	"cape:blue": 10,
	"cape:violet": 10,
	"cape:green": 10,
	"cape:starry": 25,
	"cape:flame": 35,
	"body:skeleton": 30,
	"body:orc": 30,
	"body:robot": 40,
	"body:demon": 50,
	"outfit:knight": 25,
	"outfit:ranger": 25,
	"outfit:wizard": 35,
	"outfit:pirate": 35,
	"outfit:ninja": 40,
	"weapon:spear": 15,
	"weapon:bow": 15,
	"weapon:hammer": 25,
	"weapon:staff": 30,
	"weapon:flame": 40,
};

export type HeroWear = Record<HeroSlot, string>;

export function defaultHero(): HeroWear {
	return { legend: "silver", mount: "chestnut", cape: "red", body: "human", outfit: "king", weapon: "sword" };
}

export const isHeroSlot = (value: unknown): value is HeroSlot => typeof value === "string" && (HERO_SLOTS as readonly string[]).includes(value);
export const isHeroItem = (slot: HeroSlot, value: unknown): boolean => typeof value === "string" && HERO_ITEMS[slot].includes(value);

export const heroKey = (slot: HeroSlot, item: string): string => slot + ":" + item;

export function heroCost(slot: HeroSlot, item: string): number {
	return HERO_PRICES[slot + ":" + item] ?? 0;
}

/** The items owned in a stored camp: known "slot:item" pairs only, no repeats, never a free item. */
export function ownedHeroOf(raw: unknown): string[] {
	if (!Array.isArray(raw)) return [];
	const owned: string[] = [];
	for (const key of raw) {
		if (typeof key !== "string") continue;
		const [slot, item] = key.split(":");
		if (!isHeroSlot(slot) || !isHeroItem(slot, item) || heroCost(slot,item) === 0 || owned.includes(key)) continue;
		owned.push(key);
	}
	return owned;
}

/** What the hero wears: an item that is not owned (or unknown) falls back to the free one. Owned = null trusts the list (a profile). */
export function heroOf(raw: unknown, owned: readonly string[] | null): HeroWear {
	const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
	const wear = defaultHero();
	for (const slot of HERO_SLOTS) {
		const item = source[slot];
		if (!isHeroItem(slot, item)) continue;
		if (heroCost(slot,item as string) === 0 || owned === null || owned.includes(heroKey(slot, item as string))) wear[slot] = item as string;
	}
	return wear;
}

/**
 * The sprite sheets that make the hero, bottom layer first. A legend is a whole hero drawn by hand (mount and rider together,
 * assets/source/hero-*-ride-raw.png), so while one is worn it stands in for all the layers.
 */
export function heroSheets(wear: HeroWear): string[] {
	if (wear.legend !== "none") return [`hero_legend_${wear.legend}`];
	return HERO_SLOTS.filter((slot) => slot !== "legend").map((slot) => `hero_${slot}_${wear[slot]}`);
}

/** The back of every mount above the ground, in sheet pixels: scripts/mounts_sheets.py lays each of them on such a line, scripts/rider_grid.py brings it to the grid. */
export const MOUNT_BACK: Record<string, number> = { chestnut: 23, bone: 22, unicorn: 22, fire: 20, wolf: 20, crocodile: 11, stag: 19, griffin: 18 };

/** How far the rider's layers sit below their place on the chestnut, in sheet pixels: he goes down with the back he sits on. */
export function saddleOffset(base: string): number {
	const back = MOUNT_BACK[base.replace("hero_mount_", "")];
	return back ? MOUNT_BACK.chestnut - back : 0;
}
