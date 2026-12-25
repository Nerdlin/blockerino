import { useEffect } from "react";
import { atom, useAtom } from "jotai";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./Supabase";
import { getAccountSession } from './AccountSession';

// The game's administrator (the accounts in public.admins). The client only decides what to show; every admin
// function on the server checks is_admin() itself, so a modified client gains nothing.

const isAdminAtom = atom<boolean | null>(null);
const WIN_BUTTON_KEY = "ADMIN_WIN_BUTTON";
export const adminWinButtonAtom = atom<boolean>(false);

let checkedFor: string | null = null;

/** True when the signed-in account is an admin. Asked once per account, then cached. */
export function useIsAdmin(): boolean {
	const [isAdmin, setIsAdmin] = useAtom(isAdminAtom);
	useEffect(() => {
		let active = true;
		const check = async () => {
			const { data: { session } } = await getAccountSession();
			const userId = session?.user.id ?? null;
			if (!userId) {
				checkedFor = null;
				if (active) setIsAdmin(false);
				return;
			}
			if (checkedFor === userId && isAdmin !== null) return;
			checkedFor = userId;
			const { data, error } = await supabase.rpc("is_admin");
			if (active) setIsAdmin(!error && data === true);
		};
		void check();
		const { data } = supabase.auth.onAuthStateChange((event) => {
			if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
				checkedFor = null;
				void check();
			}
		});
		return () => {
			active = false;
			data.subscription.unsubscribe();
		};
	}, [isAdmin, setIsAdmin]);
	return isAdmin === true;
}

/** The "Win" button in games against a bot: an admin testing tool, off until switched on in the panel. */
export function useAdminWinButton(): [boolean, (on: boolean) => void] {
	const isAdmin = useIsAdmin();
	const [enabled, setEnabled] = useAtom(adminWinButtonAtom);
	useEffect(() => {
		AsyncStorage.getItem(WIN_BUTTON_KEY).then((value) => setEnabled(value === "1")).catch(() => undefined);
	}, [setEnabled]);
	const set = (on: boolean) => {
		setEnabled(on);
		AsyncStorage.setItem(WIN_BUTTON_KEY, on ? "1" : "0").catch(() => undefined);
	};
	return [isAdmin && enabled, set];
}

export interface AdminOverview {
	players: number;
	accounts: number;
	new_today: number;
	active_today: number;
	active_week: number;
	coins_total: number;
	season_players: number;
	duels_today: number;
	android_version: AndroidVersionConfig | null;
}

export interface AndroidVersionConfig {
	latestVersion: string;
	latestBuildNumber: number;
	downloadUrl: string;
	releaseNotes?: string;
	isMandatory?: boolean;
}

/** Every mode that keeps a best score on the server (profiles.highscore_*), with its name in the panel. */
export const RECORD_MODES = [
	{ mode: "classic", column: "highscore_classic", title: "Классика" },
	{ mode: "chaos", column: "highscore_chaos", title: "Хаос" },
	{ mode: "time_attack", column: "highscore_time_attack", title: "На скорость" },
	{ mode: "move_limit", column: "highscore_move_limit", title: "Лимит ходов" },
	{ mode: "rescue", column: "highscore_rescue", title: "Спасение" },
	{ mode: "combo_trial", column: "highscore_combo_trial", title: "Комбо" },
	{ mode: "daily", column: "highscore_daily", title: "Головоломка дня" },
] as const;
export type RecordMode = (typeof RECORD_MODES)[number]["mode"];

export interface AdminPlayer {
	id: string;
	player_name: string;
	avatar_url: string | null;
	coins: number;
	elo: number;
	highscore_classic: number;
	highscore_chaos: number;
	// the other modes; missing on a server that does not send them yet
	highscore_time_attack?: number;
	highscore_move_limit?: number;
	highscore_rescue?: number;
	highscore_combo_trial?: number;
	highscore_daily?: number;
	streak_count: number;
	created_at: string;
	login_providers: string[] | null;
	last_login_at: string | null;
	last_seen: string | null;
	has_account: boolean;
	is_admin: boolean;
	/** Versus matches shown on the profile (history plus the admin offset); missing on an older server. */
	matches?: number;
}

export interface AdminSeasonRow {
	profile_id: string;
	player_name: string;
	score: number;
	updated_at: string;
	account_created: string;
}

export const GAME_TITLES: Record<string, string> = {
	versus: "Дуэль 1 на 1", chess: "Шахматы", battleship: "Морской бой", durak: "Дурак", tictactoe: "Крестики-нолики",
	sudoku: "Судоку", mahjong: "Маджонг", checkers: "Шашки", backgammon: "Нарды",
};
/** Games that have an online rating of their own (more_game_ratings) and games that count wins and losses (player_game_records). */
export const RATED_GAMES = ["battleship", "durak", "chess", "tictactoe", "sudoku", "mahjong", "checkers", "backgammon"] as const;
export const COUNTED_GAMES = ["versus", "chess", "battleship", "durak", "tictactoe", "sudoku", "mahjong", "checkers", "backgammon"] as const;
export const CHESS_CLASSES = [{ key: "bullet", label: "Пуля" }, { key: "blitz", label: "Блиц" }, { key: "rapid", label: "Рапид" }] as const;

export interface AdminPlayerDetails {
	has_account: boolean;
	/** level id (1-1 .. 5-10) to stars */
	levels: Record<string, number>;
	chess: { time_class: string; rating: number; wins: number; losses: number; draws: number }[];
	more: { game_id: string; elo: number; wins: number; losses: number; draws: number }[];
	records: { game_id: string; wins: number; losses: number; draws: number; bot_wins: number; bot_losses: number; bot_draws: number }[];
}

export interface AdminDiscordUsage {
	days: number;
	total: number;
	devices: number;
	surfaces: { surface: string | null; platform: string | null; sessions: number; devices: number }[];
	servers: { guild: string; sessions: number; devices: number; last_seen: string }[];
}

export interface AdminLogRow {
	action: string;
	details: Record<string, unknown>;
	created_at: string;
	target: string | null;
}

export interface AdminChatReport {
	/** One of the complaints about this message, player or guild; resolving it closes them all. */
	id: number;
	kind: "message" | "user" | "guild";
	reasons: string[];
	reporters: number;
	first_at: string;
	user: string | null;
	name: string | null;
	body: string | null;
	image: string | null;
	room: "global" | "guild" | "dm" | "group" | null;
	/** The message is already deleted. */
	gone: boolean;
	muted_until: string | null;
	/** Earlier complaints about this player that were acted on. */
	past: number;
	/** For a complaint about a player: their latest messages in the global chat. */
	recent: string[] | null;
}

export interface AdminChatReports {
	open: number;
	reports: AdminChatReport[];
	muted: { user: string; name: string; until: string }[];
}

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
	const { data, error } = await supabase.rpc(name, args);
	if (error) throw new Error(error.message);
	return data as T;
}

export const adminApi = {
	overview: () => call<AdminOverview>("admin_overview"),
	discordUsage: (days: number) => call<AdminDiscordUsage>("admin_discord_usage", { p_days: days }),
	findPlayers: (query: string) => call<AdminPlayer[]>("admin_find_players", { p_query: query }),
	adjustCoins: (profileId: string, delta: number, reason: string) =>
		call<{ coins: number }>("admin_adjust_coins", { p_profile_id: profileId, p_delta: delta, p_reason: reason }),
	adjustStones: (profileId: string, delta: number, reason: string) =>
		call<{ stones: number }>("admin_adjust_stones", { p_profile_id: profileId, p_delta: delta, p_reason: reason }),
	resetRecord: (profileId: string, mode: "classic" | "chaos") => call<{ ok: boolean }>("admin_reset_record", { p_profile_id: profileId, p_mode: mode }),
	setRecord: (profileId: string, mode: RecordMode, score: number, reason: string) =>
		call<{ ok: boolean; mode: string; score: number }>("admin_set_record", { p_profile_id: profileId, p_mode: mode, p_score: score, p_reason: reason }),
	playerDetails: (profileId: string) => call<AdminPlayerDetails>("admin_player_details", { p_profile_id: profileId }),
	setLevelStars: (profileId: string, level: string, stars: number, reason: string) =>
		call<{ ok: boolean }>("admin_set_level_stars", { p_profile_id: profileId, p_level_id: level, p_stars: stars, p_reason: reason }),
	setChessRating: (profileId: string, timeClass: string, v: { rating: number | null; wins: number | null; losses: number | null; draws: number | null }, reason: string) =>
		call<{ ok: boolean }>("admin_set_chess_rating", { p_profile_id: profileId, p_time_class: timeClass, p_rating: v.rating, p_wins: v.wins, p_losses: v.losses, p_draws: v.draws, p_reason: reason }),
	setMoreGameRating: (profileId: string, game: string, v: { elo: number | null; wins: number | null; losses: number | null; draws: number | null }, reason: string) =>
		call<{ ok: boolean }>("admin_set_more_game_rating", { p_profile_id: profileId, p_game_id: game, p_elo: v.elo, p_wins: v.wins, p_losses: v.losses, p_draws: v.draws, p_reason: reason }),
	setGameRecord: (profileId: string, game: string, v: Record<"wins" | "losses" | "draws" | "bot_wins" | "bot_losses" | "bot_draws", number | null>, reason: string) =>
		call<{ ok: boolean }>("admin_set_game_record", { p_profile_id: profileId, p_game_id: game, p_wins: v.wins, p_losses: v.losses, p_draws: v.draws, p_bot_wins: v.bot_wins, p_bot_losses: v.bot_losses, p_bot_draws: v.bot_draws, p_reason: reason }),
	seasonTop: (board: "classic" | "chaos") => call<AdminSeasonRow[]>("admin_season_top", { p_board: board }),
	setAndroidVersion: (value: AndroidVersionConfig) => call<AndroidVersionConfig>("admin_set_android_version", { p_value: value }),
	setElo: (profileId: string, elo: number, reason: string) =>
		call<{ elo: number }>("admin_set_elo", { p_profile_id: profileId, p_elo: elo, p_reason: reason }),
	setMatches: (profileId: string, matches: number, reason: string) =>
		call<{ matches: number }>("admin_set_matches", { p_profile_id: profileId, p_matches: matches, p_reason: reason }),
	chatReports: () => call<AdminChatReports>("admin_chat_reports"),
	/** Neither remove nor mute: the complaint is dismissed. */
	resolveChatReport: (id: number, remove: boolean, muteHours: number) =>
		call<{ status: "ok" | "gone"; image?: string | null }>("admin_chat_resolve", { p_report: id, p_delete: remove, p_mute_hours: muteHours }),
	unmuteChat: (user: string) => call<boolean>("admin_chat_unmute", { p_user: user }),
	recentLog: () => call<AdminLogRow[]>("admin_recent_log"),
};
