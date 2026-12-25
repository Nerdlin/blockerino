import { GameModeType } from "@/hooks/useAppState";

export const MOVE_LIMIT_STARTING_MOVES = 30;

export type GameOverReason = "moves" | "time" | "move_limit" | "rubble" | /** raiders broke into a sortie of the Siege; the camp is not touched */ "breach";

export interface GameModeConfig {
	id: GameModeType;
	title: string;
	shortTitle: string;
	leaderboardTitle: string;
	boardLength: number;
	handSize: number;
	allowSecondChance: boolean;
	timeLimitSeconds?: number;
	moveLimit?: number;
	seedKind?: "daily";
	seedSalt?: string;
	// Challenge modes that start from a pre-filled board (random block count in [min, max]).
	startBoard?: { minBlocks: number; maxBlocks: number };
	// Moves without a line clear before the combo drops (default: the hand size).
	comboResetMoves?: number;
	lineScoreMultiplier?: number;
	perfectClearBonus?: number;
	challenge?: {
		color: string;
		buttonText: string;
		description: string;
		tags: string[];
	};
}

export interface PlayableChallengeCard {
	type: "playable";
	mode: GameModeType;
}

export type ChallengeCard = PlayableChallengeCard;

export const GAME_MODE_CONFIGS: Record<GameModeType, GameModeConfig> = {
	[GameModeType.Classic]: {
		id: GameModeType.Classic,
		title: "Classic",
		shortTitle: "Classic",
		leaderboardTitle: "Classic",
		boardLength: 8,
		handSize: 3,
		allowSecondChance: true,
	},
	[GameModeType.Chaos]: {
		id: GameModeType.Chaos,
		title: "Chaos",
		shortTitle: "Chaos",
		leaderboardTitle: "Chaos",
		boardLength: 10,
		handSize: 5,
		allowSecondChance: true,
	},
	[GameModeType.DailyPuzzle]: {
		id: GameModeType.DailyPuzzle,
		title: "Daily Puzzle",
		shortTitle: "Daily",
		leaderboardTitle: "Daily Puzzle",
		boardLength: 8,
		handSize: 3,
		allowSecondChance: true,
		seedKind: "daily",
		seedSalt: "daily-puzzle-v2",
		challenge: {
			color: "#FFD700",
			buttonText: "Play Daily",
			description: "Today's seeded board and piece order.",
			tags: ["daily", "seeded", "8x8"],
		},
	},
	[GameModeType.TimeAttack]: {
		id: GameModeType.TimeAttack,
		title: "Speed Game",
		shortTitle: "Speed",
		leaderboardTitle: "Speed Game",
		boardLength: 8,
		handSize: 3,
		allowSecondChance: true,
		timeLimitSeconds: 60,
		challenge: {
			color: "#00FFCC",
			buttonText: "Play Speed",
			description: "60 seconds. Lines and points extend time.",
			tags: ["60 sec", "time+", "fast"],
		},
	},
	[GameModeType.MoveLimit]: {
		id: GameModeType.MoveLimit,
		title: "Move Limit",
		shortTitle: "Moves",
		leaderboardTitle: "Move Limit",
		boardLength: 8,
		handSize: 3,
		allowSecondChance: false,
		moveLimit: MOVE_LIMIT_STARTING_MOVES,
		challenge: {
			color: "#FF5A66",
			buttonText: "Play Limit",
			description: "30 moves. Clear lines to earn bonus moves.",
			tags: ["30 moves", "line +1", "combo +3"],
		},
	},
	[GameModeType.Rescue]: {
		id: GameModeType.Rescue,
		title: "Rescue",
		shortTitle: "Rescue",
		leaderboardTitle: "Rescue",
		boardLength: 8,
		handSize: 3,
		allowSecondChance: false,
		startBoard: { minBlocks: 28, maxBlocks: 34 },
		perfectClearBonus: 300,
		challenge: {
			color: "#FF8A3D",
			buttonText: "Play Rescue",
			description: "Crowded start. Full clear gives +300.",
			tags: ["crowded", "survive", "clean +300"],
		},
	},
	[GameModeType.ComboTrial]: {
		id: GameModeType.ComboTrial,
		title: "Combo Trial",
		shortTitle: "Combo",
		leaderboardTitle: "Combo Trial",
		boardLength: 8,
		handSize: 3,
		allowSecondChance: true,
		startBoard: { minBlocks: 14, maxBlocks: 18 },
		comboResetMoves: 2,
		lineScoreMultiplier: 2,
		challenge: {
			color: "#B57CFF",
			buttonText: "Play Combo",
			description: "Lines x2. Two misses break the chain.",
			tags: ["combo", "x2 lines", "chain"],
		},
	},
	// Siege (constants/Siege.ts): night falls every few moves and rubble rises from below; the nights survived are the result.
	[GameModeType.Siege]: {
		id: GameModeType.Siege,
		title: "Siege",
		shortTitle: "Siege",
		leaderboardTitle: "Siege",
		boardLength: 8,
		handSize: 3,
		allowSecondChance: false,
		challenge: {
			color: "#7C8CF8",
			buttonText: "Play Siege",
			description: "Night falls every few moves and rubble rises. Survive.",
			tags: ["nights", "rubble", "perks"],
		},
	},
	// The level map (constants/Levels.ts): each level sets its own board, goal and limit.
	[GameModeType.Level]: {
		id: GameModeType.Level,
		title: "Level",
		shortTitle: "Level",
		leaderboardTitle: "Level",
		boardLength: 8,
		handSize: 3,
		allowSecondChance: false,
	},
};

export const CHALLENGE_MODE_CARDS: ChallengeCard[] = [
	{ type: "playable", mode: GameModeType.DailyPuzzle },
	{ type: "playable", mode: GameModeType.TimeAttack },
	{ type: "playable", mode: GameModeType.MoveLimit },
	{ type: "playable", mode: GameModeType.Rescue },
	{ type: "playable", mode: GameModeType.ComboTrial },
];

/** Modes whose results go to a server board. Siege is kept on the device for now (its nights are its record). */
export function hasGlobalBoard(mode: GameModeType): boolean {
	return mode !== GameModeType.Siege && mode !== GameModeType.Level;
}

export const LEADERBOARD_GAME_MODES = [
	GameModeType.Classic,
	GameModeType.Chaos,
	GameModeType.DailyPuzzle,
	GameModeType.TimeAttack,
	GameModeType.MoveLimit,
] as const;

export const MAIN_LEADERBOARD_GAME_MODES = [
	GameModeType.Classic,
	GameModeType.Chaos,
] as const;

export const CHALLENGE_LEADERBOARD_GAME_MODES = [
	GameModeType.DailyPuzzle,
	GameModeType.TimeAttack,
	GameModeType.MoveLimit,
	GameModeType.Rescue,
	GameModeType.ComboTrial,
] as const;

export function getGameModeConfig(mode: GameModeType): GameModeConfig {
	"worklet";
	return GAME_MODE_CONFIGS[mode];
}

export function getInitialTimeRemaining(mode: GameModeType): number {
	return getGameModeConfig(mode).timeLimitSeconds ?? 0;
}

export function getInitialMovesRemaining(mode: GameModeType): number {
	return getGameModeConfig(mode).moveLimit ?? 0;
}

export function consumeMoveLimitMove(
	mode: GameModeType,
	movesRemaining: number,
	linesBroken: number = 0,
	comboCount: number = 0,
): number {
	"worklet";
	if (getGameModeConfig(mode).moveLimit === undefined) {
		return movesRemaining;
	}

	const bonusMoves = linesBroken > 0 ? (comboCount >= 2 ? 3 : 1) : 0;
	return Math.max(0, movesRemaining - 1 + bonusMoves);
}

export function isMoveLimitComplete(mode: GameModeType, movesRemaining: number): boolean {
	"worklet";
	return getGameModeConfig(mode).moveLimit !== undefined && movesRemaining <= 0;
}

export function getGameOverMessage(mode: GameModeType, reason?: GameOverReason | null): string {
	if (reason === "time") return "Time ran out!";
	if (reason === "move_limit") return "Move limit reached.";
	if (reason === "moves") return "No more space for blocks on the board.";
	if (getGameModeConfig(mode).timeLimitSeconds !== undefined) return "Time ran out!";
	return "No more space for blocks on the board.";
}
