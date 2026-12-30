import { GameModeType } from '@/hooks/useAppState';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Board } from './Board';
import { getDailyPuzzleKey, Hand } from './Hand';
import type { SiegePerk, SiegeState } from './Siege';

import { reportPlayGamesScore } from './PlayGamesSync';
import { getAccountSession } from './AccountSession';

/** The list of the ids of all results; every result is kept under its own id. Older versions saved the same way. */
const SCORE_LIST_KEY = "HIGH_SCORES";
const HIGH_SCORE_UPDATE_DEBOUNCE_MS = 250;
const ACTIVE_GAME_SAVE_DEBOUNCE_MS = 250;

export type HighScoreId = string;

/** The result of one game on this device. */
export interface HighScore {
    ownerUserId?: string | null;
    score: number;
    date: number;
    type: GameModeType;
}

const pendingHighScoreUpdates = new Map<HighScoreId, HighScore>();
const highScoreUpdateTimers = new Map<HighScoreId, ReturnType<typeof setTimeout>>();
let highScoreUpdateQueue: Promise<void> = Promise.resolve();

async function readScoreIds(): Promise<HighScoreId[]> {
    return JSON.parse((await AsyncStorage.getItem(SCORE_LIST_KEY)) ?? "[]");
}

/** Every saved result of a mode with its id, in the order they were played. Waits for the ones still being written. */
async function readScores(mode: GameModeType): Promise<[HighScoreId, HighScore][]> {
    await flushHighScoreUpdates();
    const ids = await readScoreIds();
    const saved = await Promise.all(ids.map((id) => AsyncStorage.getItem(id)));
    return ids
        .flatMap((id, i): [HighScoreId, HighScore][] => (saved[i] ? [[id, JSON.parse(saved[i])]] : []))
        .filter(([, result]) => result.type === mode);
}

const bestFirst = (a: HighScore, b: HighScore) => b.score - a.score;

export async function getHighScores(gameMode: GameModeType, filterZeroes: boolean = true, sort: boolean = true, limit: number = 0): Promise<HighScore[]> {
    const results = (await readScores(gameMode)).map(([, result]) => result).filter(({ score }) => score !== 0 || !filterZeroes);
    if (sort) results.sort(bestFirst);
    return limit > 0 ? results.slice(0, limit) : results;
}

async function persistHighScoreUpdate(key: HighScoreId, score: HighScore): Promise<void> {
    reportPlayGamesScore(score.type, score.score);
    highScoreUpdateQueue = highScoreUpdateQueue.catch(() => undefined).then(async () => {
        const previous = await AsyncStorage.getItem(key);
        const ownerUserId = previous ? (JSON.parse(previous) as HighScore).ownerUserId : score.ownerUserId;
        return AsyncStorage.setItem(key, JSON.stringify({ ...score, ownerUserId }));
    });
    await highScoreUpdateQueue;
}

export async function flushHighScoreUpdates(): Promise<void> {
    for (const timer of highScoreUpdateTimers.values()) {
        clearTimeout(timer);
    }
    highScoreUpdateTimers.clear();

    const updates = [...pendingHighScoreUpdates.entries()];
    pendingHighScoreUpdates.clear();

    for (const [key, score] of updates) {
        await persistHighScoreUpdate(key, score);
    }

    await highScoreUpdateQueue;
}

export async function updateHighScore(
    key: HighScoreId,
    score: HighScore,
    options: { immediate?: boolean } = {}
): Promise<void> {
    pendingHighScoreUpdates.set(key, score);

    if (options.immediate) {
        await flushHighScoreUpdates();
        return;
    }

    const existingTimer = highScoreUpdateTimers.get(key);
    if (existingTimer) {
        clearTimeout(existingTimer);
    }

    highScoreUpdateTimers.set(key, setTimeout(() => {
        highScoreUpdateTimers.delete(key);
        const pendingScore = pendingHighScoreUpdates.get(key);
        if (!pendingScore) return;

        pendingHighScoreUpdates.delete(key);
        void persistHighScoreUpdate(key, pendingScore).catch((error) => {
            console.error("Error saving high score:", error);
        });
    }, HIGH_SCORE_UPDATE_DEBOUNCE_MS));
}

/** Starts the record of a new game and gives the id to update it by. */
export async function createHighScore(score: HighScore): Promise<HighScoreId> {
    const { data: { session } } = await getAccountSession();
    const id: HighScoreId = Crypto.randomUUID();
    const ids = await readScoreIds();
    await AsyncStorage.setItem(SCORE_LIST_KEY, JSON.stringify([...ids, id]));
    await AsyncStorage.setItem(id, JSON.stringify({ ...score, ownerUserId: session?.user.id ?? null }));
    return id;
}

/** The results of one account, the best first. */
export async function getOwnedHighScores(gameMode: GameModeType, userId: string): Promise<HighScore[]> {
    const owned: HighScore[] = [];
    for (const [id, result] of await readScores(gameMode)) {
        // Claim legacy/guest records once, so switching accounts cannot copy them again.
        if (!result.ownerUserId) {
            result.ownerUserId = userId;
            await AsyncStorage.setItem(id, JSON.stringify(result));
        }
        if (result.ownerUserId === userId) owned.push(result);
    }
    return owned.sort(bestFirst);
}

const ACTIVE_GAME_KEY = "ACTIVE_GAME";

export interface SavedGameState {
    gameMode: GameModeType;
    board: Board;
    hand: Hand;
    score: number;
    combo: number;
    lastBrokenLine: number;
    scoreStorageId: string | undefined;
    timeRemaining?: number;
    movesRemaining?: number;
    handCount?: number;
    recyclesUsed?: number;
    dailyKey?: string;
    secondChancesUsed?: number;
    /** A sortie of the Siege: the night it is in, a choice that waits for the player, and what it has earned so far. */
    siege?: { state: SiegeState; offer?: SiegeOffer; haul: number; bonus: number; /** big clears and long combos so far (SortieGift.ts) */ feats?: import("./SortieGift").Feats };
}

export type SiegeOffer = { night: number; perks: SiegePerk[]; stolen?: number; proceeds?: number; shot?: number };

let pendingActiveGameState: SavedGameState | null = null;
let activeGameSaveTimer: ReturnType<typeof setTimeout> | null = null;
let activeGameSaveQueue: Promise<void> = Promise.resolve();

async function persistActiveGameState(state: SavedGameState): Promise<void> {
    activeGameSaveQueue = activeGameSaveQueue.catch(() => undefined).then(() => {
        return AsyncStorage.setItem(ACTIVE_GAME_KEY, JSON.stringify(state));
    });
    await activeGameSaveQueue;
}

export async function flushActiveGameSave(): Promise<void> {
    if (activeGameSaveTimer) {
        clearTimeout(activeGameSaveTimer);
        activeGameSaveTimer = null;
    }

    if (!pendingActiveGameState) {
        await activeGameSaveQueue;
        return;
    }

    const state = pendingActiveGameState;
    pendingActiveGameState = null;
    await persistActiveGameState(state);
}

export async function saveActiveGame(
    state: SavedGameState,
    options: { immediate?: boolean } = {}
): Promise<void> {
    try {
        pendingActiveGameState = state;

        if (options.immediate) {
            await flushActiveGameSave();
            return;
        }

        if (activeGameSaveTimer) {
            clearTimeout(activeGameSaveTimer);
        }

        activeGameSaveTimer = setTimeout(() => {
            void flushActiveGameSave().catch((error) => {
                console.error("Error saving active game:", error);
            });
        }, ACTIVE_GAME_SAVE_DEBOUNCE_MS);
    } catch (e) {
        console.error("Error saving active game:", e);
    }
}

export async function getActiveGame(): Promise<SavedGameState | null> {
    try {
        await flushActiveGameSave();
        const val = await AsyncStorage.getItem(ACTIVE_GAME_KEY);
        if (!val) {
            return null;
        }

        const state = JSON.parse(val) as SavedGameState;
        if (state.gameMode === GameModeType.DailyPuzzle && state.dailyKey !== getDailyPuzzleKey()) {
            await AsyncStorage.removeItem(ACTIVE_GAME_KEY);
            return null;
        }

        return state;
    } catch (e) {
        console.error("Error getting active game:", e);
        return null;
    }
}

export async function clearActiveGame(): Promise<void> {
    try {
        if (activeGameSaveTimer) {
            clearTimeout(activeGameSaveTimer);
            activeGameSaveTimer = null;
        }
        pendingActiveGameState = null;
        await activeGameSaveQueue;
        await AsyncStorage.removeItem(ACTIVE_GAME_KEY);
    } catch (e) {
        console.error("Error clearing active game:", e);
    }
}
