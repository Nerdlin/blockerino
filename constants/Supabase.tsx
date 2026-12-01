import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import { createClient, processLock, User } from '@supabase/supabase-js';
import { getStaleRoomCutoffs, ROOM_CLEANUP_RPC } from './Multiplayer';
import { isDiscordActivityLocation } from './DiscordEnvironment';
import { notifyNetworkFailure } from './NetworkFailure';

// Supabase configuration
function isDiscordEmbed(): boolean {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
    try {
        return isDiscordActivityLocation(window.location.hostname, window.location.search);
    } catch {
        return false;
    }
}

export const SUPABASE_URL = isDiscordEmbed()
    ? `${window.location.origin}/supabase`
    : process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://ptcglecvavdvpxadqfqd.supabase.co';
// EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY point the app at a local `supabase start` for testing.
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB0Y2dsZWN2YXZkdnB4YWRxZnFkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAxNDExODAsImV4cCI6MjA5NTcxNzE4MH0.ZL-xsoBqBTbcgZ-ZETyKzFtrJad0QgiSftBuDV5s_fE';

const webStorage = {
    getItem: async (key: string) => {
        if (typeof window === 'undefined') return null;
        return window.localStorage.getItem(key);
    },
    setItem: async (key: string, value: string) => {
        if (typeof window === 'undefined') return;
        window.localStorage.setItem(key, value);
    },
    removeItem: async (key: string) => {
        if (typeof window === 'undefined') return;
        window.localStorage.removeItem(key);
    },
};

function getSupabaseAuthStorage() {
    return Platform.OS === 'web' ? webStorage : AsyncStorage;
}

// A request that fails with a network error tells constants/NetworkStatus.ts the player is offline, so screens stop
// asking for a few seconds instead of each waiting for its own failure.
const reportingFetch: typeof fetch = async (input, init) => {
    try {
        return await fetch(input, init);
    } catch (error) {
        const aborted = (error as { name?: string } | null)?.name === 'AbortError';
        if (!aborted) notifyNetworkFailure();
        throw error;
    }
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { fetch: reportingFetch },
    auth: {
        storage: getSupabaseAuthStorage(),
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: Platform.OS === 'web',
        flowType: 'pkce',
        lock: processLock,
    },
});

// A guest's anonymous session (online matches only) reads as signed out; see constants/AccountSession.ts.
async function getAccountSession(): ReturnType<typeof supabase.auth.getSession> {
    const result = await supabase.auth.getSession();
    if (result.data.session?.user?.is_anonymous) {
        return { ...result, data: { session: null } } as Awaited<ReturnType<typeof supabase.auth.getSession>>;
    }
    return result;
}

if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (state) => {
        if (state === 'active') {
            supabase.auth.startAutoRefresh();
        } else {
            supabase.auth.stopAutoRefresh();
        }
    });
}

export interface PlayerProfile {
    id: string;
    auth_user_id?: string | null;
    player_id?: string | null;
    player_name: string;
    avatar_url?: string | null;
    coins?: number | null;
    elo?: number | null;
    owned_item_ids?: string[] | null;
    equipped?: Record<string, unknown> | null;
    updated_at?: string | null;
}

function escapeIlike(value: string): string {
    return value.replace(/[%_]/g, '\\$&');
}

function getUserDisplayName(user: User, preferredName?: string): string {
    const metadata = user.user_metadata || {};
    const candidate = [
        preferredName,
        metadata.player_name,
        metadata.name,
        metadata.full_name,
        user.email?.split('@')[0],
        `player_${user.id.slice(0, 6)}`,
    ].find((value) => typeof value === 'string' && value.trim().length > 0);

    return String(candidate).trim().slice(0, 20);
}

function getUserProviders(user: User): string[] {
    const providers = new Set<string>();
    const appProviders = user.app_metadata?.providers;
    if (Array.isArray(appProviders)) {
        appProviders.forEach((provider) => {
            if (typeof provider === 'string') providers.add(provider);
        });
    }
    user.identities?.forEach((identity) => {
        if (identity.provider) providers.add(identity.provider);
    });
    return [...providers];
}

function getUserAvatarUrl(user: User): string | null {
    const metadata = user.user_metadata || {};
    return (metadata.avatar_url || metadata.picture || null) as string | null;
}

async function getExistingProfileForAuthUser(userId: string): Promise<PlayerProfile | null> {
    const { data, error } = await supabase
        .from('profiles')
        .select('id, auth_user_id, player_id, player_name, avatar_url, coins, elo, owned_item_ids, equipped, updated_at')
        .or(`auth_user_id.eq.${userId},player_id.eq.${userId}`)
        .limit(1);

    if (error) {
        console.error('Error fetching auth profile:', error);
        return null;
    }

    return (data?.[0] as PlayerProfile | undefined) || null;
}

async function getReusableProfileByName(playerName: string, userId: string): Promise<PlayerProfile | null> {
    const { data, error } = await supabase
        .from('profiles')
        .select('id, auth_user_id, player_id, player_name, avatar_url, coins, elo, owned_item_ids, equipped, updated_at')
        .ilike('player_name', escapeIlike(playerName))
        .limit(1);

    if (error) {
        console.error('Error fetching named profile:', error);
        return null;
    }

    const profile = data?.[0] as PlayerProfile | undefined;
    if (!profile) return null;
    // A matching nickname is not proof of ownership.
    return profile.auth_user_id === userId ? profile : null;
}

export async function upsertAuthenticatedProfile(user: User, preferredName?: string): Promise<PlayerProfile | null> {
    const baseName = getUserDisplayName(user, preferredName);
    const providers = getUserProviders(user);
    const byAuth = await getExistingProfileForAuthUser(user.id);
    const reusableByName = byAuth ? null : await getReusableProfileByName(baseName, user.id);
    const targetProfile = byAuth || reusableByName;
    let playerName = targetProfile?.player_name || baseName;

    const newAvatar = getUserAvatarUrl(user);
    const payload = {
        auth_user_id: user.id,
        player_id: user.id,
        player_name: playerName,
        // a picture the player already chose (an uploaded photo) wins over the one the sign-in provider offers
        avatar_url: targetProfile?.avatar_url || newAvatar || null,
        login_providers: providers,
        last_login_at: new Date().toISOString(),
    } as any;

    let resultData = null;
    let attempt = 0;
    const MAX_ATTEMPTS = 5;

    while (attempt < MAX_ATTEMPTS) {
        payload.player_name = playerName;

        if (targetProfile?.id) {
            const { data, error } = await supabase
                .from('profiles')
                .update(payload)
                .eq('id', targetProfile.id)
                .select('id, auth_user_id, player_id, player_name, avatar_url, coins, elo, owned_item_ids, equipped, updated_at')
                .single();

            if (error) {
                if (error.code === '23505' && error.message.includes('profiles_player_name_key')) {
                    playerName = `${baseName.slice(0, 15)}_${Math.floor(Math.random() * 10000)}`;
                    attempt++;
                    continue;
                }
                console.error('Error updating auth profile:', error);
                return null;
            }
            resultData = data;
            break;
        } else {
            const { data, error } = await supabase
                .from('profiles')
                .insert({ ...payload, updated_at: new Date().toISOString() })
                .select('id, auth_user_id, player_id, player_name, avatar_url, coins, elo, owned_item_ids, equipped, updated_at')
                .single();

            if (error) {
                if (error.code === '23505' && error.message.includes('profiles_player_name_key')) {
                    playerName = `${baseName.slice(0, 15)}_${Math.floor(Math.random() * 10000)}`;
                    attempt++;
                    continue;
                }
                console.error('Error creating auth profile:', error);
                return null;
            }
            resultData = data;
            break;
        }
    }

    return (resultData as PlayerProfile) || null;
}

export type RenameStatus = "ok" | "taken" | "invalid" | "cooldown" | "unauthorized" | "no_profile" | "failed";
export interface RenameResult {
	status: RenameStatus;
	name?: string;
	/** For "cooldown": when the next rename is allowed. */
	nextAt?: string;
}

/** Changes a signed-in player's nickname through the server (form, uniqueness and the 30-day limit are checked there). */
export async function renamePlayer(newName: string): Promise<RenameResult> {
	try {
		const { data, error } = await supabase.rpc("rename_player", { p_new_name: newName });
		if (error || !data) return { status: "failed" };
		const row = data as { status?: string; name?: string; next_at?: string };
		return { status: (row.status as RenameStatus) ?? "failed", name: row.name, nextAt: row.next_at };
	} catch {
		return { status: "failed" };
	}
}

export async function updateProfileAvatar(userId: string, avatarUrl: string | null): Promise<boolean> {
    try {
        const { error } = await supabase
            .from('profiles')
            .update({ avatar_url: avatarUrl })
            .eq('auth_user_id', userId);
        
        if (error) {
            console.error('Error updating profile avatar:', error);
            return false;
        }
        return true;
    } catch (e) {
        console.error('Exception updating profile avatar:', e);
        return false;
    }
}

export interface GlobalHighScore {
	id?: number;
	player_name: string;
	score: number;
	game_mode: string;
	created_at?: string;
	avatar_url?: string;
}

// Получить топ N глобальных рекордов
type HighScoreColumn = 'highscore_classic' | 'highscore_chaos' | 'highscore_time_attack' | 'highscore_daily' | 'highscore_move_limit' | 'highscore_rescue' | 'highscore_combo_trial';
type HighScoreProfileRow = {
	id?: string | number;
	player_name?: string;
	avatar_url?: string;
	created_at?: string;
} & Partial<Record<HighScoreColumn, number>>;
const MISSING_HIGH_SCORE_COLUMN_RETRY_MS = 5 * 60 * 1000;
const missingHighScoreColumnRetryAt: Partial<Record<HighScoreColumn, number>> = {};

function getHighScoreColumnsSelect(scoreColumn: HighScoreColumn): string {
    return `id, player_name, avatar_url, created_at, ${scoreColumn}`;
}

function getHighScoreColumn(gameMode: string): HighScoreColumn {
    if (gameMode === 'daily_puzzle') return 'highscore_daily';
    return `highscore_${gameMode}` as HighScoreColumn;
}

/** The signed-in player's own best result in a mode as the server has it (null: signed out, no row or no column). */
export async function getMyServerHighScore(gameMode: string): Promise<number | null> {
    try {
        const { data: session } = await getAccountSession();
        const userId = session.session?.user?.id;
        if (!userId) return null;
        const column = getHighScoreColumn(gameMode);
        const { data, error } = await supabase.from('profiles').select(column).eq('auth_user_id', userId).limit(1);
        if (error || !data || data.length === 0) return null;
        const value = (data[0] as unknown as Record<string, unknown>)[column];
        return typeof value === 'number' ? value : null;
    } catch {
        return null;
    }
}

function isMissingHighScoreColumnError(error: unknown, scoreColumn: HighScoreColumn): boolean {
    const err = error as { code?: string; message?: string; details?: string; hint?: string } | null;
    const message = `${err?.code || ''} ${err?.message || ''} ${err?.details || ''} ${err?.hint || ''}`.toLowerCase();
    return message.includes(scoreColumn.toLowerCase()) && (
        message.includes('42703') ||
        message.includes('does not exist') ||
        message.includes('could not find')
    );
}

function isHighScoreColumnTemporarilyUnavailable(scoreColumn: HighScoreColumn): boolean {
    const retryAt = missingHighScoreColumnRetryAt[scoreColumn];
    if (!retryAt) return false;

    if (Date.now() >= retryAt) {
        delete missingHighScoreColumnRetryAt[scoreColumn];
        return false;
    }

    return true;
}

function rememberMissingHighScoreColumn(scoreColumn: HighScoreColumn): void {
    missingHighScoreColumnRetryAt[scoreColumn] = Date.now() + MISSING_HIGH_SCORE_COLUMN_RETRY_MS;
}

export async function getGlobalHighScores(
    gameMode: string,
    limit: number = 10
): Promise<GlobalHighScore[]> {
    try {
        const scoreColumn = getHighScoreColumn(gameMode);
        if (isHighScoreColumnTemporarilyUnavailable(scoreColumn)) return [];

        const { data, error } = await supabase
            .from('profiles')
            .select(getHighScoreColumnsSelect(scoreColumn))
            .order(scoreColumn, { ascending: false })
            .limit(limit * 5); // Fetch extra to account for duplicates

        if (error) {
            if (isMissingHighScoreColumnError(error, scoreColumn)) {
                rememberMissingHighScoreColumn(scoreColumn);
                return [];
            }
            console.error('Error fetching global high scores:', error);
            return [];
        }

        if (!data) return [];

        const rows = data as HighScoreProfileRow[];
        const uniquePlayers = new Set();
        const filteredData = rows.filter((record) => {
            if ((record[scoreColumn] || 0) <= 0) return false;
            // Case-insensitive duplicate check
            const lowerName = (record.player_name || '').toLowerCase();
            if (uniquePlayers.has(lowerName)) {
                return false;
            }
            uniquePlayers.add(lowerName);
            return true;
        });

        return filteredData.slice(0, limit).map((r) => ({
            id: typeof r.id === 'number' ? r.id : undefined,
            player_name: r.player_name || 'Player',
            score: r[scoreColumn] || 0,
            game_mode: gameMode,
            created_at: r.created_at,
            avatar_url: r.avatar_url
        }));
    } catch (error) {
        console.error('Error fetching global high scores:', error);
        return [];
    }
}

// Получить локальный/глобальный рекорд игрока
export async function getPlayerGlobalHighScore(
    playerName: string,
    gameMode: string
): Promise<number | null> {
    try {
        const finalPlayerName = playerName.trim();
        if (!finalPlayerName) return null;

        const escapedName = escapeIlike(finalPlayerName);
        const scoreColumn = getHighScoreColumn(gameMode);
        if (isHighScoreColumnTemporarilyUnavailable(scoreColumn)) return null;

        const { data, error } = await supabase
            .from('profiles')
            .select(getHighScoreColumnsSelect(scoreColumn))
            .ilike('player_name', escapedName)
            .limit(1);

        if (error || !data || data.length === 0) {
            if (error && isMissingHighScoreColumnError(error, scoreColumn)) {
                rememberMissingHighScoreColumn(scoreColumn);
                return null;
            }
            return null;
        }

        const row = (data as HighScoreProfileRow[])[0];
        return row[scoreColumn] ?? null;
    } catch (error) {
        console.error('Error fetching player global high score:', error);
        return null;
    }
}

export async function submitGlobalHighScore(
    playerName: string,
    score: number,
    gameMode: string
): Promise<boolean> {
    try {
        const finalPlayerName = playerName.trim();
        if (!finalPlayerName || score <= 0) return false;

        const { data: { session }, error: sessionError } = await getAccountSession();
        if (sessionError || !session?.user) return false;
        // Creates the profile and syncs the nickname. The score itself only travels through the
        // submit_high_score RPC: the server rejects direct client writes to highscore_* columns.
        const profile = await upsertAuthenticatedProfile(session.user, finalPlayerName);
        if (!profile) return false;
        const scoreColumn = getHighScoreColumn(gameMode);
        if (isHighScoreColumnTemporarilyUnavailable(scoreColumn)) return false;

        const { data, error } = await supabase.rpc('submit_high_score', {
            p_mode: gameMode,
            p_score: Math.floor(score),
        });

        if (error) {
            if (isMissingHighScoreColumnError(error, scoreColumn)) {
                rememberMissingHighScoreColumn(scoreColumn);
            }
            console.error('Error submitting high score:', error);
            return false;
        }
        return data === true;
    } catch (error) {
        console.error('Error submitting high score:', error);
        return false;
    }
}

/** Today's (or another puzzle day's) best Daily Puzzle score of the signed-in player. Day key: YYYY-MM-DD. */
export async function submitDailyPuzzleScore(day: string, score: number): Promise<boolean> {
    try {
        if (!(score > 0)) return false;
        const { data: { session } } = await getAccountSession();
        if (!session?.user) return false;
        const { data, error } = await supabase.rpc('submit_daily_puzzle_score', { p_day: day, p_score: Math.floor(score) });
        return !error && data === true;
    } catch {
        return false;
    }
}

/** Pays the three-star reward of a Daily Puzzle day (once). Null when the server could not be reached. */
export async function claimDailyPuzzleReward(day: string): Promise<{ status: string; coins: number | null } | null> {
    try {
        const { data: { session } } = await getAccountSession();
        if (!session?.user) return { status: 'unauthenticated', coins: null };
        const { data, error } = await supabase.rpc('claim_daily_puzzle_reward', { p_day: day });
        if (error || !data || typeof data !== 'object') return null;
        const row = data as { status?: unknown; coins?: unknown };
        return { status: typeof row.status === 'string' ? row.status : 'unknown', coins: typeof row.coins === 'number' ? row.coins : null };
    } catch {
        return null;
    }
}

/** The board of one Daily Puzzle day, best first. Empty when the server does not have it yet. */
export async function getDailyPuzzleLeaderboard(day: string, limit: number = 50): Promise<(GlobalHighScore & { is_me?: boolean })[]> {
    try {
        const { data, error } = await supabase.rpc('get_daily_puzzle_leaderboard', { p_day: day, p_limit: limit });
        if (error || !Array.isArray(data)) return [];
        return (data as { player_name?: string; avatar_url?: string | null; score?: number; updated_at?: string; is_me?: boolean }[]).map((row) => ({
            player_name: row.player_name || 'Player',
            avatar_url: row.avatar_url ?? undefined,
            score: Number(row.score) || 0,
            game_mode: 'daily_puzzle',
            created_at: row.updated_at,
            is_me: Boolean(row.is_me),
        }));
    } catch {
        return [];
    }
}

/** The best Siege run (nights survived) of the signed-in player goes to the nights board; the server keeps the greatest. */
export async function submitSiegeNights(nights: number): Promise<boolean> {
    try {
        const { data: { session } } = await getAccountSession();
        if (!session?.user || !(nights > 0)) return false;
        const { data, error } = await supabase.rpc('submit_siege_nights', { p_nights: Math.floor(nights) });
        return !error && data === true;
    } catch {
        return false;
    }
}

export interface SiegeBoardRow {
    player_name: string;
    avatar_url?: string;
    nights: number;
    is_me: boolean;
}

/** The nights board, best first. Empty when the server does not have it (yet). */
export async function getSiegeLeaderboard(limit: number = 10): Promise<SiegeBoardRow[]> {
    try {
        const { data, error } = await supabase.rpc('get_siege_leaderboard', { p_limit: limit });
        if (error || !Array.isArray(data)) return [];
        return (data as { player_name?: string; avatar_url?: string | null; nights?: number; is_me?: boolean }[]).map((row) => ({
            player_name: row.player_name || 'Player',
            avatar_url: row.avatar_url ?? undefined,
            nights: Number(row.nights) || 0,
            is_me: Boolean(row.is_me),
        }));
    } catch {
        return [];
    }
}

export interface EloRating {
    id?: number | string;
    player_name: string;
    avatar_url?: string | null;
    elo: number;
    updated_at?: string;
}

export interface DurakStakeOutcome {
    /** paid | already | pending | won | refunded | disputed | not_enough_coins | table_mismatch | table_full | table_closed | unauthenticated | ... */
    status: string;
    coins: number | null;
}

// Stakes at a betting Durak table are held by the server. Returns null when the call must be retried.
async function callDurakRpc(fn: 'durak_pay_ante' | 'durak_report', args: Record<string, unknown>): Promise<DurakStakeOutcome | null> {
    try {
        const { data: { session } } = await getAccountSession();
        if (!session?.user) return { status: 'unauthenticated', coins: null };

        const { data, error } = await supabase.rpc(fn, args);
        if (error || !data || typeof data !== 'object') {
            if (error) console.error('Error calling ' + fn + ':', error);
            return null;
        }
        const payload = data as { status?: unknown; coins?: unknown };
        return {
            status: typeof payload.status === 'string' ? payload.status : 'invalid',
            coins: typeof payload.coins === 'number' ? payload.coins : null,
        };
    } catch (error) {
        console.error('Error calling ' + fn + ':', error);
        return null;
    }
}

export function durakPayAnte(tableId: string, bet: number, playerCount: number): Promise<DurakStakeOutcome | null> {
    return callDurakRpc('durak_pay_ante', { p_table_id: tableId, p_bet: bet, p_player_count: playerCount });
}

export function durakReport(tableId: string, result: 'win' | 'loss' | 'draw' | 'cancelled'): Promise<DurakStakeOutcome | null> {
    return callDurakRpc('durak_report', { p_table_id: tableId, p_result: result });
}

export type VersusResult = 'win' | 'loss' | 'draw';

export interface VersusReportOutcome {
    /** pending | already | p1_win | p2_win | draw | disputed | capped | void | guest | not_participant | invalid_room | invalid | unauthenticated */
    status: string;
    /** The caller's Elo after the report, when they have an account. */
    elo: number | null;
}

// Elo belongs to the server. A player only reports how their own match ended; the server checks that
// they sat in that room and changes the rating itself. Returns null when the report must be retried.
export async function reportVersusResult(roomId: string, result: VersusResult): Promise<VersusReportOutcome | null> {
    try {
        const { data: { session } } = await getAccountSession();
        if (!session?.user) return { status: 'guest', elo: null };

        const { data, error } = await supabase.rpc('report_versus_result', { p_room_id: roomId, p_result: result });
        if (error || !data || typeof data !== 'object') {
            if (error) console.error('Error reporting versus result:', error);
            return null;
        }
        const payload = data as { status?: unknown; elo?: unknown };
        return {
            status: typeof payload.status === 'string' ? payload.status : 'invalid',
            elo: typeof payload.elo === 'number' ? payload.elo : null,
        };
    } catch (error) {
        console.error('Error reporting versus result:', error);
        return null;
    }
}

export async function getPlayerElo(playerName: string): Promise<number | null> {
    try {
        const finalPlayerName = playerName.trim();
        if (!finalPlayerName) return null;

        const { data, error } = await supabase
            .from('profiles')
            .select('elo')
            .ilike('player_name', escapeIlike(finalPlayerName))
            .limit(1);

        if (error || !data || data.length === 0) {
            return null;
        }
        return data[0].elo;
    } catch (error) {
        console.error('Error fetching player elo:', error);
        return null;
    }
}

export async function getPlayerProfileData(playerName: string): Promise<{ elo: number, avatar_url: string | null } | null> {
    try {
        const finalPlayerName = playerName.trim();
        if (!finalPlayerName) return null;

        const { data, error } = await supabase
            .from('profiles')
            .select('elo, avatar_url')
            .ilike('player_name', escapeIlike(finalPlayerName))
            .limit(1);

        if (error || !data || data.length === 0) {
            return null;
        }
        return { elo: data[0].elo, avatar_url: data[0].avatar_url };
    } catch (error) {
        console.error('Error fetching player profile data:', error);
        return null;
    }
}

export async function getTopEloRatings(limit: number = 100): Promise<EloRating[]> {
    try {
        const { data, error } = await supabase
            .from('profiles')
            .select('id, player_name, avatar_url, elo, updated_at')
            .order('elo', { ascending: false })
            .limit(limit);

        if (error) {
            console.error('Error fetching top elo ratings:', error);
            return [];
        }
        return data || [];
    } catch (error) {
        console.error('Error fetching top elo ratings:', error);
        return [];
    }
}

// Проверить, попал ли счет в топ N
export type MoreGameRatingGameId = 'battleship' | 'durak' | 'chess' | 'tictactoe' | 'sudoku' | 'mahjong' | 'checkers' | 'backgammon';
export type MoreGameMatchResult = 'player1' | 'player2' | 'draw';

export interface MoreGameRating {
    id?: string;
    game_id: MoreGameRatingGameId;
    player_key?: string;
    player_name: string;
    elo: number;
    wins: number;
    losses: number;
    draws: number;
    games_played: number;
    last_result?: 'win' | 'loss' | 'draw' | null;
    last_played_at?: string | null;
    updated_at?: string | null;
    avatar_url?: string | null;
}

export interface MoreGameRatingResult extends MoreGameRating {
    old_elo?: number;
    elo_change?: number;
}

function normalizeMoreGameName(playerName: string): string {
    return playerName.trim().slice(0, 24);
}

function isMoreGameRatingsUnavailable(error: unknown): boolean {
    const err = error as { code?: string; message?: string; details?: string; hint?: string } | null;
    const message = `${err?.code || ''} ${err?.message || ''} ${err?.details || ''} ${err?.hint || ''}`.toLowerCase();
    return message.includes('more_game_ratings') ||
        message.includes('record_more_game_match') ||
        message.includes('record_more_game_solo_result') ||
        message.includes('pgrst202') ||
        message.includes('42p01') ||
        message.includes('does not exist') ||
        message.includes('could not find');
}

export async function getMoreGameLeaderboard(
    gameId: MoreGameRatingGameId,
    limit: number = 100
): Promise<MoreGameRating[]> {
    try {
        const { data, error } = await supabase
            .from('more_game_ratings')
            .select('id, game_id, player_key, player_name, elo, wins, losses, draws, games_played, last_result, last_played_at, updated_at')
            .eq('game_id', gameId)
            // Only players with a win: someone who has only lost (or failed a puzzle) is not a "top player".
            .gt('wins', 0)
            // Most wins first; with equal wins the better win rate (fewer games played) is ahead.
            .order('wins', { ascending: false })
            .order('games_played', { ascending: true })
            .order('updated_at', { ascending: false })
            .limit(limit);

        if (error) {
            if (!isMoreGameRatingsUnavailable(error)) {
                console.error('Error fetching more game leaderboard:', error);
            }
            return [];
        }

        const ratings = (data || []) as MoreGameRating[];
        
        if (ratings.length > 0) {
            const playerNames = ratings.map(r => r.player_name);
            const { data: profiles } = await supabase
                .from('profiles')
                .select('player_name, avatar_url')
                .in('player_name', playerNames);
                
            if (profiles) {
                const avatarMap = new Map(profiles.map(p => [p.player_name.toLowerCase(), p.avatar_url]));
                ratings.forEach(r => {
                    r.avatar_url = avatarMap.get(r.player_name.toLowerCase()) || null;
                });
            }
        }
        
        return ratings;
    } catch (error) {
        console.error('Error fetching more game leaderboard:', error);
        return [];
    }
}

export async function getPlayerMoreGameRating(
    playerName: string,
    gameId: MoreGameRatingGameId
): Promise<MoreGameRating | null> {
    try {
        const finalPlayerName = normalizeMoreGameName(playerName);
        if (!finalPlayerName) return null;

        const { data, error } = await supabase
            .from('more_game_ratings')
            .select('id, game_id, player_key, player_name, elo, wins, losses, draws, games_played, last_result, last_played_at, updated_at')
            .eq('game_id', gameId)
            .eq('player_key', finalPlayerName.toLowerCase())
            .limit(1);

        if (error) {
            if (!isMoreGameRatingsUnavailable(error)) {
                console.error('Error fetching more game rating:', error);
            }
            return null;
        }

        return ((data || []) as MoreGameRating[])[0] || null;
    } catch (error) {
        console.error('Error fetching more game rating:', error);
        return null;
    }
}

export async function submitMoreGameMatchResult({
    gameId,
    player1Name,
    player2Name,
    result,
    roomCode,
    metadata = {},
}: {
    gameId: MoreGameRatingGameId;
    player1Name: string;
    player2Name: string;
    result: MoreGameMatchResult;
    roomCode?: string;
    metadata?: Record<string, unknown>;
}): Promise<MoreGameRatingResult[]> {
    try {
        const finalPlayer1Name = normalizeMoreGameName(player1Name);
        const finalPlayer2Name = normalizeMoreGameName(player2Name);
        if (!finalPlayer1Name || !finalPlayer2Name || finalPlayer1Name.toLowerCase() === finalPlayer2Name.toLowerCase()) return [];

        const { data, error } = await supabase.rpc('record_more_game_match', {
            p_game_id: gameId,
            p_player1_name: finalPlayer1Name,
            p_player2_name: finalPlayer2Name,
            p_result: result,
            p_room_code: roomCode || null,
            p_metadata: metadata,
        });

        if (error) {
            if (!isMoreGameRatingsUnavailable(error)) {
                console.error('Error submitting more game match result:', error);
            }
            return [];
        }

        return (data || []) as MoreGameRatingResult[];
    } catch (error) {
        console.error('Error submitting more game match result:', error);
        return [];
    }
}

export async function submitMoreGameSoloResult({
    gameId,
    playerName,
    won = true,
    score,
    metadata = {},
}: {
    gameId: Extract<MoreGameRatingGameId, 'sudoku' | 'mahjong'>;
    playerName: string;
    won?: boolean;
    score?: number;
    metadata?: Record<string, unknown>;
}): Promise<MoreGameRatingResult | null> {
    try {
        const finalPlayerName = normalizeMoreGameName(playerName);
        if (!finalPlayerName) return null;

        const { data, error } = await supabase.rpc('record_more_game_solo_result', {
            p_game_id: gameId,
            p_player_name: finalPlayerName,
            p_won: won,
            p_score: typeof score === 'number' ? score : null,
            p_metadata: metadata,
        });

        if (error) {
            if (!isMoreGameRatingsUnavailable(error)) {
                console.error('Error submitting more game solo result:', error);
            }
            return null;
        }

        return ((data || []) as MoreGameRatingResult[])[0] || null;
    } catch (error) {
        console.error('Error submitting more game solo result:', error);
        return null;
    }
}

export async function cleanupMatchmakingRooms(): Promise<boolean> {
    try {
        const { error } = await supabase.rpc(ROOM_CLEANUP_RPC);
        if (!error) return true;

        const message = `${error.code || ''} ${error.message || ''}`;
        const isMissingCleanupRpc = message.includes('PGRST202') ||
            message.includes(ROOM_CLEANUP_RPC) ||
            message.includes('Could not find the function');
        if (!isMissingCleanupRpc) {
            console.error('Error running matchmaking cleanup RPC:', error);
        }
    } catch (error) {
        console.error('Error calling matchmaking cleanup RPC:', error);
    }

    const cutoffs = getStaleRoomCutoffs();
    let success = true;

    const cleanupQueries = [
        supabase
            .from('matchmaking_rooms')
            .delete()
            .eq('status', 'waiting')
            .eq('is_private', false)
            .lt('created_at', cutoffs.publicWaiting),
        supabase
            .from('matchmaking_rooms')
            .delete()
            .eq('status', 'waiting')
            .eq('is_private', true)
            .lt('created_at', cutoffs.privateWaiting),
        supabase
            .from('matchmaking_rooms')
            .delete()
            .eq('status', 'playing')
            .lt('created_at', cutoffs.playing),
        supabase
            .from('matchmaking_rooms')
            .delete()
            .eq('status', 'finished')
            .lt('created_at', cutoffs.finished),
        supabase
            .from('matchmaking_rooms')
            .delete()
            .lt('created_at', cutoffs.absolute),
    ];

    for (const query of cleanupQueries) {
        const { error } = await query;
        if (error) {
            success = false;
            console.error('Error cleaning up matchmaking rooms:', error);
        }
    }

    return success;
}

export async function isTopScore(
    score: number,
    gameMode: string,
    topN: number = 100
): Promise<boolean> {
    try {
        const scoreColumn = getHighScoreColumn(gameMode);
        if (isHighScoreColumnTemporarilyUnavailable(scoreColumn)) return false;

        const { data, error } = await supabase
            .from('profiles')
            .select(getHighScoreColumnsSelect(scoreColumn))
            .gt(scoreColumn, 0)
            .order(scoreColumn, { ascending: false })
            .limit(topN);

        if (error) {
            if (isMissingHighScoreColumnError(error, scoreColumn)) {
                rememberMissingHighScoreColumn(scoreColumn);
                return false;
            }
            console.error('Error checking top score:', error);
            return true; // В случае ошибки разрешаем отправку
        }

        // Если записей меньше topN, то это точно топ
        if (!data || data.length < topN) {
            return true;
        }

        // Проверяем, больше ли наш счет минимального в топе
        const rows = data as HighScoreProfileRow[];
        const minTopScore = rows[rows.length - 1][scoreColumn] || 0;
        return score > minTopScore;
    } catch (error) {
        console.error('Error checking top score:', error);
        return true;
    }
}
