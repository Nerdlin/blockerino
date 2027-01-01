import { useMemo } from "react";
import { atom, useAtomValue, useSetAtom } from "jotai";

export enum MenuStateType {
	MENU = 'menu',
	HIGH_SCORES = 'highscores',
	OPTIONS = 'options',
	ACHIEVEMENTS = 'achievements',
	SHOP = 'shop',
	MULTIPLAYER = 'multiplayer',
	MULTIPLAYER_GAME = 'multiplayer_game',
	DAILY_CHALLENGES = 'daily_challenges',
	MORE_GAMES = 'more_games',
	PROFILE = 'profile',
	SEASON_RESULTS = 'season_results',
	SEASON_PASS = 'season_pass',
	SIEGE_CAMP = 'siege_camp',
	KINGDOM = 'kingdom',
	CHAT = 'chat',
	ADMIN = 'admin'
}

export enum GameModeType {
	Classic = 'classic',
	Chaos = 'chaos',
	DailyPuzzle = 'daily_puzzle',
	TimeAttack = 'time_attack',
	MoveLimit = 'move_limit',
	Rescue = 'rescue',
	ComboTrial = 'combo_trial',
	Siege = 'siege',
	Level = 'level'
}

export const multiplayerRoomIdAtom = atom<string | null>(null);
export const multiplayerRoleAtom = atom<'player1' | 'player2' | 'spectator'>('player1');
export const multiplayerGameModeAtom = atom<GameModeType>(GameModeType.Classic);
export const multiplayerOpponentNameAtom = atom<string>('');
export const multiplayerPlayerEloAtom = atom<number>(0);

type Screen = GameModeType | MenuStateType;

const GAME_MODES = new Set<Screen>(Object.values(GameModeType));

/** A screen and the ones under it: `prev` is where the back button leads. */
export class AppState {
	constructor(public readonly current: Screen, public readonly prev?: AppState) {}

	/** The nearest entry, this one first, that is a game of any mode. */
	containsGameMode(): AppState | undefined {
		return this.nearest((screen) => GAME_MODES.has(screen));
	}

	/** The nearest entry with this screen: is it open, on top or underneath. */
	containsState(wanted: Screen): AppState | undefined {
		return this.nearest((screen) => screen === wanted);
	}

	private nearest(matches: (screen: Screen) => boolean): AppState | undefined {
		for (let entry: AppState | undefined = this; entry; entry = entry.prev) {
			if (matches(entry.current)) return entry;
		}
		return undefined;
	}
}

export const activeComboAtom = atom<number>(0);
/** How deep into the night the current run is (0 day .. 1 full night), see constants/NightSky.ts. Only Classic and Chaos move it. */
export const nightDepthAtom = atom<number>(0);

const appStateAtom = atom(new AppState(MenuStateType.MENU));

type ReplaceScreen = (next: Screen | AppState) => void;
type OpenScreen = (next: Screen) => void;
type GoBack = () => void;

/** Replace everything, open a screen over the present one, go back. The three stay the same functions between renders. */
export function useSetAppState(): [ReplaceScreen, OpenScreen, GoBack] {
	const update = useSetAtom(appStateAtom);
	return useMemo(() => [
		(next) => update(next instanceof AppState ? next : new AppState(next)),
		(next) => update((now) => {
			if (now.current === next) console.warn(`The screen "${next}" is opened over itself.`);
			return new AppState(next, now);
		}),
		() => update((now) => {
			if (!now.prev) console.warn("There is no screen to go back to.");
			return now.prev ?? now;
		}),
	], [update]);
}

/** The screen that is open now, for a component that never changes it. */
export const useAppStateValue = (): AppState => useAtomValue(appStateAtom);

export function useAppState(): [AppState, ReplaceScreen, OpenScreen, GoBack] {
	return [useAppStateValue(), ...useSetAppState()];
}
