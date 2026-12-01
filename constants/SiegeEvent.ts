// The Siege week: every Monday (UTC) a rule for the week replaces the last one, and the three rules take turns. The server picks the
// same one by the same count of weeks (siege_event_index in supabase/migrations/20261204100000_siege_event_push.sql), so a push about a
// new week names the rule the game then shows. The rules only touch pace and stones; no board or score of a leaderboard changes.

export type SiegeEventId = "doubleStones" | "fastNights" | "longDays";
export const SIEGE_EVENT_ORDER: readonly SiegeEventId[] = ["doubleStones", "fastNights", "longDays"];

/** Monday 2026-01-05, 00:00 UTC: week 0. */
const EPOCH_MS = Date.UTC(2026, 0, 5);
const WEEK_MS = 7 * 86_400_000;

export interface SiegeEvent {
	id: SiegeEventId;
	/** Stones a run pays are multiplied by this (rounded up). */
	stoneMultiplier: number;
	/** Moves added to (or taken from) the wait between two nights. */
	nightShift: number;
	/** Whole days left, counting today (7 on the first day, 1 on the last). */
	daysLeft: number;
}

const RULES: Record<SiegeEventId, { stoneMultiplier: number; nightShift: number }> = {
	doubleStones: { stoneMultiplier: 2, nightShift: 0 },
	fastNights: { stoneMultiplier: 1.5, nightShift: -2 },
	longDays: { stoneMultiplier: 1, nightShift: 3 },
};

/** Whole weeks since the first Monday; 0 for anything before it or not a date. */
export function siegeEventIndex(now: Date = new Date()): number {
	const time = now.getTime();
	if (!Number.isFinite(time) || time < EPOCH_MS) return 0;
	return Math.floor((time - EPOCH_MS) / WEEK_MS);
}

export function siegeEventAt(now: Date = new Date()): SiegeEvent {
	const index = siegeEventIndex(now);
	const id = SIEGE_EVENT_ORDER[index % SIEGE_EVENT_ORDER.length];
	const weekEnd = EPOCH_MS + (index + 1) * WEEK_MS;
	const daysLeft = Math.max(1, Math.min(7, Math.ceil((weekEnd - now.getTime()) / 86_400_000)));
	return { id, ...RULES[id], daysLeft };
}
