import { atom, useAtom, useAtomValue, useSetAtom } from "jotai";

export enum MenuStateType {
	MENU = 'menu',
	OPTIONS = 'options', 
	HIGH_SCORES = 'highscores',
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

type AppStateType = GameModeType | MenuStateType;
type SetAppState = (value: AppStateType | AppState) => void;
type AppendAppState = (value: AppStateType) => void;
type PopAppState = () => void;

export class AppState {
	public current: AppStateType;
	public prev?: AppState;

	constructor(current: AppStateType, prev?: AppState) {
		this.current = current;
		this.prev = prev;
	}

	public containsGameMode(): AppState | undefined {
		return this.containsStateComparator((type) => {
			return Object.values(GameModeType).includes(type as any);
		}) as AppState | undefined;
	}

	public containsState(type: AppStateType): AppState | undefined {
		return this.containsStateComparator((val: AppStateType) => { return val === type; })
	}

	public containsStateComparator(comparator: (type: AppStateType) => boolean): AppState | undefined {
		if (comparator(this.current))
			return this;
		if (!this.prev)
			return undefined;
		let s: AppState | undefined = this.prev;
		while (s) {
			if (comparator(s.current)) {
				return s;
			}
			s = s.prev;
		}
		return undefined;
	}
}

export const activeComboAtom = atom<number>(0);
/** How deep into the night the current run is (0 day .. 1 full night), see constants/NightSky.ts. Only Classic and Chaos move it. */
export const nightDepthAtom = atom<number>(0);

const appStateAtom = atom<AppState>(new AppState(MenuStateType.MENU));

function createAppStateFunctions(setAppStateAtom: (...args: any) => void): [SetAppState, AppendAppState, PopAppState] {
	const setAppState = (value: AppStateType | AppState) => {
		setAppStateAtom(value instanceof AppState ? value : new AppState(value));
	}
	const appendAppState = (value: AppStateType) => {
		setAppStateAtom((current: AppState) => {
			if (value === current.current) {
				console.warn("Bug? - appending the same state type onto itself.");
			}
			return new AppState(value, current);
		});
	}
	const popAppState = () => {
		setAppStateAtom((current: AppState) => {
			if (current.prev) {
				return current.prev;
			} else {
				console.warn("Tried to pop app state with no previous state!");
				return current;
			}
		});
	}
	return [ setAppState, appendAppState, popAppState ];
}

export function useAppState(): [AppState, SetAppState, AppendAppState, PopAppState] {
	const [ appState, setAppStateAtom ] = useAtom(appStateAtom);

	// Проверяем, чтобы состояние всегда было корректным
	if (!appState) {
		console.warn("AppState is undefined. Resetting to default state.");
		setAppStateAtom(new AppState(MenuStateType.MENU));
	}

	return [ appState, ...createAppStateFunctions(setAppStateAtom) ];
}

export function useAppStateValue(): AppState {
	return useAtomValue(appStateAtom);
}

export function useSetAppState(): [SetAppState, AppendAppState, PopAppState] {
	const setState = useSetAtom(appStateAtom);
	return createAppStateFunctions(setState);
}
