import { useCallback, useEffect, useState } from "react";
import { supabase } from "./Supabase";
import { getAccountSession } from "./AccountSession";

// The "Winter Event" (10 December - 15 January): one star per finished solo game, five steps with coins, keys and (on the
// 3rd and 5th) chest-only cosmetics. The server counts the stars inside the window and pays (migration
// 20261209110000_winter_event); the dates, the steps and the daily limit are mirrored there and a jest test compares them.

export const WINTER_START = Date.parse("2026-12-10T00:00:00Z");
export const WINTER_END = Date.parse("2027-01-16T00:00:00Z");
/** Games that count per day. */
export const WINTER_GAMES_PER_DAY = 5;

export interface WinterStepDef {
	stars: number;
	coins: number;
	keys: number;
	items: string[];
}

export const WINTER_STEPS: WinterStepDef[] = [
	{ stars: 3, coins: 500, keys: 2, items: [] },
	{ stars: 8, coins: 1100, keys: 3, items: [] },
	{ stars: 15, coins: 1500, keys: 4, items: ["background_chest_northern"] },
	{ stars: 25, coins: 2200, keys: 5, items: [] },
	{ stars: 40, coins: 3300, keys: 8, items: ["piece_chest_prism"] },
];

export function isWinterEventActive(now: number = Date.now()): boolean {
	// EXPO_PUBLIC_WINTER_PREVIEW=1 shows the banner and the snow before the event starts (a local look at the screens)
	if (process.env.EXPO_PUBLIC_WINTER_PREVIEW === "1") return true;
	return now >= WINTER_START && now < WINTER_END;
}

/** Whole days left (at least 0); the last day counts as 1. */
export function winterDaysLeft(now: number = Date.now()): number {
	return Math.max(0, Math.ceil((WINTER_END - now) / 86_400_000));
}

export interface WinterStep extends WinterStepDef {
	index: number;
	claimed: boolean;
	ready: boolean;
}

export interface WinterState {
	stars: number;
	steps: WinterStep[];
}

export function parseWinterState(data: unknown): WinterState | null {
	if (!data || typeof data !== "object") return null;
	const raw = data as Record<string, unknown>;
	if (raw.status !== "ok" && raw.status !== "inactive" && raw.status !== "locked" && raw.status !== "already") return null;
	const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
	const rows = Array.isArray(raw.steps) ? raw.steps : [];
	const steps = rows.flatMap((entry): WinterStep[] => {
		if (!entry || typeof entry !== "object") return [];
		const row = entry as Record<string, unknown>;
		const index = num(row.i);
		if (index < 1 || index > WINTER_STEPS.length) return [];
		return [{
			index,
			stars: num(row.stars),
			coins: num(row.coins),
			keys: num(row.keys),
			items: Array.isArray(row.items) ? row.items.filter((id): id is string => typeof id === "string") : [],
			claimed: row.claimed === true,
			ready: row.ready === true,
		}];
	});
	const stars = num(raw.stars);
	return {
		stars,
		steps: steps.length > 0 ? steps : WINTER_STEPS.map((s, i) => ({ ...s, index: i + 1, claimed: false, ready: stars >= s.stars })),
	};
}

export async function fetchWinterEvent(): Promise<WinterState | null> {
	try {
		const { data: { session } } = await getAccountSession();
		if (!session?.user) return null;
		const { data, error } = await supabase.rpc("winter_event_state");
		if (error) return null;
		return parseWinterState(data);
	} catch {
		return null;
	}
}

/** After a finished solo game: its star. A failure is dropped. */
export async function reportWinterGame(): Promise<void> {
	if (!isWinterEventActive()) return;
	try {
		const { data: { session } } = await getAccountSession();
		if (!session?.user) return;
		await supabase.rpc("winter_event_report", { p_games: 1 });
	} catch {
		// the event is optional
	}
}

export type WinterClaimStatus = "ok" | "already" | "locked" | "guest" | "failed";

export interface WinterClaimResult {
	status: WinterClaimStatus;
	state: WinterState | null;
	coins: number;
	keys: number;
	items: string[];
	wallet: number | null;
}

export async function claimWinterStep(step: number): Promise<WinterClaimResult> {
	const failed: WinterClaimResult = { status: "failed", state: null, coins: 0, keys: 0, items: [], wallet: null };
	try {
		const { data, error } = await supabase.rpc("claim_winter_event", { p_step: step });
		if (error || !data || typeof data !== "object") return failed;
		const raw = data as Record<string, unknown>;
		const status = raw.status === "ok" || raw.status === "already" || raw.status === "locked" || raw.status === "guest" ? raw.status : "failed";
		return {
			status,
			state: parseWinterState(data),
			coins: typeof raw.coins === "number" ? raw.coins : 0,
			keys: typeof raw.keys === "number" ? raw.keys : 0,
			items: Array.isArray(raw.items) ? raw.items.filter((id): id is string => typeof id === "string") : [],
			wallet: typeof raw.wallet === "number" ? raw.wallet : null,
		};
	} catch {
		return failed;
	}
}

export function useWinterEvent(): { state: WinterState | null; set: (next: WinterState | null) => void; refresh: () => Promise<void> } {
	const [state, setState] = useState<WinterState | null>(null);
	const refresh = useCallback(async () => {
		if (isWinterEventActive()) setState(await fetchWinterEvent());
	}, []);
	useEffect(() => {
		void refresh();
	}, [refresh]);
	return { state, set: setState, refresh };
}
