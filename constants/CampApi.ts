import { supabase } from "./Supabase";
import { BUILDING_IDS, CAMP_MAX_LEVEL, emptyCamp, isSkinId, skinsOf, type BuildingId, type CampSkinId, type CampState } from "./Camp";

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
		camp: { stones, earned: Math.max(count(row.earned), stones), levels: levelsOf(row.levels), skin: isSkinId(row.skin) ? row.skin : "night", skins: skinsOf(row.skins) },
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

export type CampCall = { kind: "ok"; server: ServerCamp } | { kind: "error" };

/** The stones of finished runs. The server caps them per day and answers with the camp as it is now. */
export async function addServerStones(amount: number): Promise<CampCall> {
	try {
		const { data, error } = await supabase.rpc("camp_add_stones", { p_amount: Math.min(100, Math.max(1, Math.floor(amount))) });
		const server = error ? null : parseServerCamp(data);
		return server ? { kind: "ok", server } : { kind: "error" };
	} catch {
		return { kind: "error" };
	}
}

/** A camp made before the account existed moves in once (the server ignores it when the account already has one). */
export async function importServerCamp(camp: CampState): Promise<CampCall> {
	try {
		const { data, error } = await supabase.rpc("camp_import", {
			p_stones: camp.stones,
			p_earned: camp.earned,
			p_wall: camp.levels.wall,
			p_tower: camp.levels.tower,
			p_fire: camp.levels.fire,
			p_flag: camp.levels.flag,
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

export type SkinCall = { kind: "ok"; server: ServerCamp } | { kind: "not_enough" | "owned" | "not_owned" | "no_camp" | "error"; server?: ServerCamp };

async function skinCall(fn: "camp_buy_skin" | "camp_set_skin", id: CampSkinId): Promise<SkinCall> {
	try {
		const { data, error } = await supabase.rpc(fn, { p_skin: id });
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

export const buySkinOnServer = (id: CampSkinId) => skinCall("camp_buy_skin", id);
export const wearSkinOnServer = (id: CampSkinId) => skinCall("camp_set_skin", id);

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
	skin: CampSkinId;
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
		camp: { name: row.name, hasCamp: row.has_camp === true, earned: count(row.earned), levels: levelsOf(row.levels), skin: isSkinId(row.skin) ? row.skin : "night", bestNights: count(row.best_nights) },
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
