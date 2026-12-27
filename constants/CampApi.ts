import { supabase } from "./Supabase";
import { type HeroSlot, type HeroWear, heroOf, ownedHeroOf } from "./CampHero";
import { caveFields, DISTRICTS, SERVER_BUILDING_COSTS, SERVER_DISTRICT_COST, BUILDING_IDS, CAMP_MAX_LEVEL, emptyCamp, STYLE_IDS, ownedStylesOf, stylesOf, type BuildingId, type CampState, type CampStyles, type StyleId } from "./Camp";

// The camp on the server (supabase/migrations/20261202110000_siege_camps.sql). This file only asks and reads the answers;
// the server decides what is allowed (prices, daily limits, who may see a camp).

export interface ServerCamp {
	camp: CampState;
	boughtToday: number;
	buyLimit: number;
	stonePrice: number;
}

const DEFAULT_LIMIT = 3;
const DEFAULT_PRICE = 150;

const count = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

function levelsOf(raw: unknown): CampState["levels"] {
	const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
	const levels = emptyCamp().levels;
	for (const id of BUILDING_IDS) levels[id] = Math.min(CAMP_MAX_LEVEL, count(source[id]));
	return levels;
}

/** A camp answer of the server; null for anything that is not one (a refusal, an error, junk). */
export function parseServerCamp(data: unknown): ServerCamp | null {
	if (!data || typeof data !== "object") return null;
	const row = data as Record<string, unknown>;
	if (row.status !== "ok") return null;
	const stones = count(row.stones);
	return {
		camp: { ...caveFields(levelsOf(row.levels), row.cave_hits, row.cave_until, row.districts), stones, earned: Math.max(count(row.earned), stones), levels: levelsOf(row.levels), styles: stylesOf(row.styles, ownedStylesOf(row.owned_styles)), ownedStyles: ownedStylesOf(row.owned_styles), hero: heroOf(row.hero, ownedHeroOf(row.owned_hero)), ownedHero: ownedHeroOf(row.owned_hero) },
		boughtToday: count(row.bought_today),
		buyLimit: count(row.buy_limit) || DEFAULT_LIMIT,
		stonePrice: count(row.stone_price) || DEFAULT_PRICE,
	};
}

function statusOf(data: unknown): string {
	return data && typeof data === "object" && typeof (data as { status?: unknown }).status === "string" ? (data as { status: string }).status : "error";
}

export type FetchCamp = { kind: "ok"; server: ServerCamp } | { kind: "none" } | { kind: "unauthenticated" } | { kind: "error" };

export async function fetchServerCamp(): Promise<FetchCamp> {
	try {
		const { data, error } = await supabase.rpc("camp_get");
		if (error) return { kind: "error" };
		const status = statusOf(data);
		if (status === "none") return { kind: "none" };
		if (status === "unauthenticated") return { kind: "unauthenticated" };
		const server = parseServerCamp(data);
		return server ? { kind: "ok", server } : { kind: "error" };
	} catch {
		return { kind: "error" };
	}
}

export async function buildDistrictOnServer(id: string): Promise<ServerCamp | null> {
	try {
		const { data, error } = await supabase.rpc("camp_build_district", { p_id: id });
		return error ? null : parseServerCamp(data);
	} catch {
		return null;
	}
}

export async function breakHeartOnServer(): Promise<ServerCamp | null> {
	try {
		const { data, error } = await supabase.rpc("camp_break_heart");
		return error ? null : parseServerCamp(data);
	} catch {
		return null;
	}
}

export type CampCall = { kind: "ok"; server: ServerCamp } | { kind: "error" };
/** `granted`: how many of the coins the server took; it has a limit for a day. */
export type AddCall = { kind: "ok"; server: ServerCamp; granted?: number } | { kind: "error" };

/**
 * The stones of finished runs. The server caps them per day and answers with the camp as it is now. The same `request`
 * asked for again (its answer was lost) is answered and not paid a second time.
 */
export async function addServerStones(amount: number, request: string): Promise<AddCall> {
	try {
		const { data, error } = await supabase.rpc("camp_add_stones", { p_amount: Math.min(100, Math.max(1, Math.floor(amount))), p_request: request });
		const server = error ? null : parseServerCamp(data);
		const granted = (data as { granted?: unknown } | null)?.granted;
		return server ? { kind: "ok", server, ...(typeof granted === "number" ? { granted: count(granted) } : {}) } : { kind: "error" };
	} catch {
		return { kind: "error" };
	}
}

/** A camp made before the account existed moves in once (the server ignores it when the account already has one). */
export async function importServerCamp(camp: CampState): Promise<CampCall> {
	try {
		// the server counts what is built at its own prices, and takes only the coins that are left of `earned` after that
		const built = BUILDING_IDS.reduce((sum, id) => sum + SERVER_BUILDING_COSTS[id].slice(0, camp.levels[id]).reduce((a, b) => a + b, 0), 0)
			+ DISTRICTS.reduce((sum, id) => sum + SERVER_DISTRICT_COST.slice(0, camp.districts?.[id] ?? 0).reduce((a, b) => a + b, 0), 0);
		const { data, error } = await supabase.rpc("camp_import", {
			p_stones: camp.stones,
			p_earned: Math.max(camp.earned, built + camp.stones),
			p_wall: camp.levels.wall,
			p_tower: camp.levels.tower,
			p_fire: camp.levels.fire,
			p_flag: camp.levels.flag,
			p_districts: camp.districts ?? {},
			p_styles: camp.styles,
			p_owned_styles: camp.ownedStyles,
			p_hero: camp.hero,
			p_owned_hero: camp.ownedHero,
		});
		const server = error ? null : parseServerCamp(data);
		return server ? { kind: "ok", server } : { kind: "error" };
	} catch {
		return { kind: "error" };
	}
}

export type UpgradeCall = { kind: "ok"; server: ServerCamp } | { kind: "max" | "not_enough" | "no_camp" | "error"; server?: ServerCamp };

export async function upgradeOnServer(id: BuildingId): Promise<UpgradeCall> {
	try {
		const { data, error } = await supabase.rpc("camp_upgrade", { p_building: id });
		if (error) return { kind: "error" };
		const status = statusOf(data);
		const server = parseServerCamp({ ...(data as object), status: "ok" }) ?? undefined;
		if (status === "ok") return server ? { kind: "ok", server } : { kind: "error" };
		if (status === "max" || status === "not_enough" || status === "no_camp") return { kind: "max" === status ? "max" : status, server };
		return { kind: "error" };
	} catch {
		return { kind: "error" };
	}
}

export type StyleCall = { kind: "ok"; server: ServerCamp } | { kind: "not_enough" | "owned" | "not_owned" | "no_camp" | "error"; server?: ServerCamp };

async function styleCall(fn: "camp_buy_style" | "camp_set_style", building: BuildingId, style: StyleId): Promise<StyleCall> {
	try {
		const { data, error } = await supabase.rpc(fn, { p_building: building, p_style: style });
		if (error) return { kind: "error" };
		const status = statusOf(data);
		const server = parseServerCamp({ ...(data as object), status: "ok" }) ?? undefined;
		if (status === "ok") return server ? { kind: "ok", server } : { kind: "error" };
		if (status === "not_enough" || status === "owned" || status === "not_owned" || status === "no_camp") return { kind: status, server };
		return { kind: "error" };
	} catch {
		return { kind: "error" };
	}
}

export const buyStyleOnServer = (building: BuildingId, style: StyleId) => styleCall("camp_buy_style", building, style);
export const wearStyleOnServer = (building: BuildingId, style: StyleId) => styleCall("camp_set_style", building, style);

async function heroCall(fn: "camp_buy_hero" | "camp_set_hero", slot: HeroSlot, item: string): Promise<StyleCall> {
	try {
		const { data, error } = await supabase.rpc(fn, { p_slot: slot, p_item: item });
		if (error) return { kind: "error" };
		const status = statusOf(data);
		const server = parseServerCamp({ ...(data as object), status: "ok" }) ?? undefined;
		if (status === "ok") return server ? { kind: "ok", server } : { kind: "error" };
		if (status === "not_enough" || status === "owned" || status === "not_owned" || status === "no_camp") return { kind: status, server };
		return { kind: "error" };
	} catch {
		return { kind: "error" };
	}
}

export const buyHeroOnServer = (slot: HeroSlot, item: string) => heroCall("camp_buy_hero", slot, item);
export const wearHeroOnServer = (slot: HeroSlot, item: string) => heroCall("camp_set_hero", slot, item);

export type BuyCall =
	| { kind: "ok"; server: ServerCamp; coins: number }
	| { kind: "daily_limit" | "not_enough_coins"; server?: ServerCamp; coins?: number }
	| { kind: "error" };

export async function buyServerStones(stones: number): Promise<BuyCall> {
	try {
		const { data, error } = await supabase.rpc("camp_buy_stones", { p_count: stones });
		if (error) return { kind: "error" };
		const status = statusOf(data);
		const coins = data && typeof data === "object" && typeof (data as { coins?: unknown }).coins === "number" ? (data as { coins: number }).coins : undefined;
		const server = parseServerCamp({ ...(data as object), status: "ok" }) ?? undefined;
		if (status === "ok") return server && coins !== undefined ? { kind: "ok", server, coins } : { kind: "error" };
		if (status === "daily_limit" || status === "not_enough_coins") return { kind: status, server, coins };
		return { kind: "error" };
	} catch {
		return { kind: "error" };
	}
}

/** Another player's camp as the profile shows it. */
export interface PlayerCamp {
	name: string;
	hasCamp: boolean;
	earned: number;
	levels: CampState["levels"];
	styles: CampStyles;
	hero: HeroWear;
	bestNights: number;
}

export type PlayerCampLoad = { kind: "ok"; camp: PlayerCamp } | { kind: "hidden" } | { kind: "not_found" } | { kind: "error" };

export function parsePlayerCamp(data: unknown): PlayerCampLoad {
	if (!data || typeof data !== "object") return { kind: "error" };
	const row = data as Record<string, unknown>;
	if (row.status === "not_found") return { kind: "not_found" };
	if (row.status === "hidden") return { kind: "hidden" };
	if (row.status !== "ok" || typeof row.name !== "string") return { kind: "error" };
	return {
		kind: "ok",
		camp: { name: row.name, hasCamp: row.has_camp === true, earned: count(row.earned), levels: levelsOf(row.levels), styles: stylesOf(row.styles, BUILDING_IDS.flatMap((id) => STYLE_IDS.filter((style) => style !== "classic").map((style) => id + ":" + style))), hero: heroOf(row.hero, null), bestNights: count(row.best_nights) },
	};
}

export async function fetchPlayerCamp(name: string): Promise<PlayerCampLoad> {
	try {
		const { data, error } = await supabase.rpc("get_player_camp", { p_name: name });
		return error ? { kind: "error" } : parsePlayerCamp(data);
	} catch {
		return { kind: "error" };
	}
}
