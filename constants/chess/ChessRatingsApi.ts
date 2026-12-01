import { supabase } from "@/constants/Supabase";
import { Color } from "./ChessClock";
import { ChessResult } from "./ChessPgn";
import { TIME_CLASSES, TimeClass } from "./TimeControls";
import { getAccountSession } from '../AccountSession';

// The client side of the chess_ratings migration: read my ratings, report how an online game ended. Ratings are
// computed and stored only on the server; a guest (not signed in) simply has none.

export type ChessRatings = Record<TimeClass, { rating: number; games: number } | null>;

export const NO_RATINGS: ChessRatings = { bullet: null, blitz: null, rapid: null };

export function parseRatings(rows: unknown): ChessRatings {
	const result: ChessRatings = { bullet: null, blitz: null, rapid: null };
	if (!Array.isArray(rows)) return result;
	for (const row of rows) {
		if (!row || typeof row !== "object") continue;
		const entry = row as Record<string, unknown>;
		const timeClass = entry.time_class as TimeClass;
		if (!TIME_CLASSES.includes(timeClass)) continue;
		if (typeof entry.rating !== "number" || typeof entry.games_played !== "number") continue;
		result[timeClass] = { rating: entry.rating, games: entry.games_played };
	}
	return result;
}

export async function fetchMyChessRatings(): Promise<ChessRatings> {
	try {
		const { data: { session } } = await getAccountSession();
		if (!session?.user) return { ...NO_RATINGS };
		const { data, error } = await supabase.rpc("get_my_chess_ratings");
		if (error) return { ...NO_RATINGS };
		return parseRatings(data);
	} catch {
		return { ...NO_RATINGS };
	}
}

// capped: the same two players already had 10 rated games today, so this one is not rated
export type ReportStatus = "applied" | "pending" | "capped" | "disputed" | "too_short" | "opponent_unknown" | "unauthenticated" | "failed";

export interface ReportOutcome {
	status: ReportStatus;
	before?: number;
	after?: number;
}

export function parseReport(data: unknown): ReportOutcome {
	if (!data || typeof data !== "object") return { status: "failed" };
	const row = data as Record<string, unknown>;
	const known: ReportStatus[] = ["applied", "pending", "capped", "disputed", "too_short", "opponent_unknown", "unauthenticated"];
	const status = known.includes(row.status as ReportStatus) ? (row.status as ReportStatus) : "failed";
	return {
		status,
		before: typeof row.before === "number" ? row.before : undefined,
		after: typeof row.after === "number" ? row.after : undefined,
	};
}

export type SeatResult = "seated" | "not_rated" | "failed";
const SEAT_RETRY_MS = [1000, 3000];

/**
 * Tells the server this player sat down at the board of a room; a one-sided result is only rated for seated players.
 * Retries a network failure twice. "not_rated": the server answered but will not rate this player (a guest, a full
 * room); "failed": the server could not be reached, so the game may end up unrated.
 */
export async function joinChessGame(roomCode: string, wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))): Promise<SeatResult> {
	for (let attempt = 0; ; attempt++) {
		try {
			const { data, error } = await supabase.rpc("chess_join_game", { p_room_code: roomCode });
			if (!error) return (data as { status?: unknown } | null)?.status === "seated" ? "seated" : "not_rated";
		} catch {
			// network trouble: try again below
		}
		if (attempt >= SEAT_RETRY_MS.length) return "failed";
		await wait(SEAT_RETRY_MS[attempt]);
	}
}

/** Reports a finished friend game. Null-safe: a failure only means the result is not rated. */
export async function reportChessMatch(input: {
	roomCode: string;
	timeClass: TimeClass;
	myColor: Color;
	opponentName: string;
	result: ChessResult;
	plies: number;
}): Promise<ReportOutcome> {
	try {
		if (input.result === "*") return { status: "failed" };
		const { data, error } = await supabase.rpc("report_chess_match", {
			p_room_code: input.roomCode,
			p_time_class: input.timeClass,
			p_my_color: input.myColor,
			p_opponent_name: input.opponentName,
			p_result: input.result,
			p_plies: input.plies,
		});
		if (error) return { status: "failed" };
		return parseReport(data);
	} catch {
		return { status: "failed" };
	}
}

export type QuickMatchResult =
	| { status: "matched"; code: string; color: Color; opponent: string; control: string }
	| { status: "searching"; waited: number }
	| { status: "unauthenticated" | "no_profile" | "bad_request" | "failed" };

export function parseQuickMatch(data: unknown): QuickMatchResult {
	if (!data || typeof data !== "object") return { status: "failed" };
	const row = data as Record<string, unknown>;
	if (row.status === "matched" && typeof row.code === "string" && (row.color === "w" || row.color === "b") && typeof row.opponent === "string" && typeof row.control === "string") {
		return { status: "matched", code: row.code.toUpperCase(), color: row.color, opponent: row.opponent, control: row.control };
	}
	if (row.status === "searching") return { status: "searching", waited: typeof row.waited === "number" ? row.waited : 0 };
	if (row.status === "unauthenticated" || row.status === "no_profile" || row.status === "bad_request") return { status: row.status };
	return { status: "failed" };
}

/** One step of the search: joins or refreshes the queue and returns a match when there is one. Call every ~2 s. */
export async function quickMatchStep(control: string): Promise<QuickMatchResult> {
	try {
		const { data, error } = await supabase.rpc("chess_quick_match", { p_control: control });
		if (error) return { status: "failed" };
		return parseQuickMatch(data);
	} catch {
		return { status: "failed" };
	}
}

export async function cancelQuickMatch(): Promise<void> {
	try {
		await supabase.rpc("chess_cancel_search");
	} catch {
		// the queue entry expires by itself after 15 seconds
	}
}

/** Ratings of the caller's friends, keyed by the friend's account id. Empty for guests and on any failure. */
export function parseFriendRatings(rows: unknown): Record<string, ChessRatings> {
	const result: Record<string, ChessRatings> = {};
	if (!Array.isArray(rows)) return result;
	for (const row of rows) {
		if (!row || typeof row !== "object") continue;
		const entry = row as Record<string, unknown>;
		const id = entry.friend_ref;
		const timeClass = entry.time_class as TimeClass;
		if (typeof id !== "string" || !TIME_CLASSES.includes(timeClass)) continue;
		if (typeof entry.rating !== "number" || typeof entry.games_played !== "number") continue;
		(result[id] ??= { bullet: null, blitz: null, rapid: null })[timeClass] = { rating: entry.rating, games: entry.games_played };
	}
	return result;
}

export async function fetchFriendChessRatings(): Promise<Record<string, ChessRatings>> {
	try {
		const { data, error } = await supabase.rpc("get_friend_chess_ratings");
		if (error) return {};
		return parseFriendRatings(data);
	} catch {
		return {};
	}
}
