import { BoardBlockType, type Board, type BoardBlock } from "@/constants/Board";

// Siege: a Classic-style run on an 8x8 board where the NIGHT comes every few moves. A night pushes the whole board up
// and fills the bottom with rubble rows (full but for a gap), so the board fills from below as well as from your pieces.
// You survive a night by clearing lines faster than the rubble rises; after each night you pick one of three perks for
// the rest of the run. The run ends when the rubble pushes a block off the top or no piece fits. Score = nights survived.
//
// All of it is plain functions on a board and a small state object, so the game can call it from the UI thread.

export const SIEGE_BOARD_LENGTH = 8;
/** Moves before the first night. */
export const SIEGE_FIRST_NIGHT_MOVES = 10;
/** The fewest moves ever between two nights. */
export const SIEGE_MIN_NIGHT_MOVES = 5;
/** What the "slow night" perk adds to the wait for the next night. */
export const SIEGE_SLOW_BONUS_MOVES = 4;
/** How many of the next hands the "calm hands" perk makes easy. */
export const SIEGE_CALM_HANDS = 2;
export const SIEGE_RUBBLE_COLOR = { r: 96, g: 96, b: 112 };

export type SiegePerk = "sweep" | "slow" | "calm" | "wide";
export const SIEGE_PERKS: readonly SiegePerk[] = ["sweep", "slow", "calm", "wide"];

export interface SiegeState {
	/** Nights survived so far. */
	nights: number;
	/** Moves left before the next night. */
	movesToNight: number;
	/** How many of the next hands are easy. */
	calmHands: number;
	/** The next night's rubble rows have two gaps instead of one. */
	wideNext: boolean;
	/** Moves the week's rule adds to (or takes from) the wait between nights (constants/SiegeEvent). */
	nightShift: number;
}

export function initialSiegeState(bonus: { firstNightExtra?: number; calmHands?: number; nightShift?: number } = {}): SiegeState {
	return { nights: 0, movesToNight: SIEGE_FIRST_NIGHT_MOVES + (bonus.firstNightExtra ?? 0), calmHands: bonus.calmHands ?? 0, wideNext: false, nightShift: bonus.nightShift ?? 0 };
}

/** The wait between night n and night n + 1 (n nights survived): shrinks slowly, never below the floor. */
export function movesBetweenNights(survived: number, shift = 0): number {
	"worklet";
	// a week of fast nights may go two moves below the usual floor
	return Math.max(5 + Math.min(0, shift), 10 - Math.floor(survived / 2) + shift);
}

/** How many rubble rows night n (1-based) raises. */
export function rowsForNight(night: number): number {
	"worklet";
	return night >= 10 ? 3 : night >= 4 ? 2 : 1;
}

/** 0 .. 1 difficulty of the pieces in a hand (see constants/RunGoals.getDifficulty): rises with the nights; a calm hand is 0. */
export function siegeDifficulty(state: SiegeState): number {
	"worklet";
	if (state.calmHands > 0) return 0;
	return Math.min(1, 0.15 + state.nights * 0.08);
}

function emptyCell(): BoardBlock {
	"worklet";
	return { blockType: BoardBlockType.EMPTY, color: { r: 0, g: 0, b: 0 }, hoveredBreakColor: { r: 0, g: 0, b: 0 } };
}

function copyCell(cell: BoardBlock): BoardBlock {
	"worklet";
	return {
		blockType: cell.blockType === BoardBlockType.FILLED ? BoardBlockType.FILLED : BoardBlockType.EMPTY,
		color: { r: cell.color.r, g: cell.color.g, b: cell.color.b },
		hoveredBreakColor: { r: cell.hoveredBreakColor.r, g: cell.hoveredBreakColor.g, b: cell.hoveredBreakColor.b },
	};
}

function rubbleRow(length: number, gaps: number, rng: () => number): BoardBlock[] {
	"worklet";
	const gapColumns = new Set<number>();
	const wanted = Math.max(1, Math.min(gaps, length - 1));
	while (gapColumns.size < wanted) gapColumns.add(Math.floor(rng() * length) % length);
	const row: BoardBlock[] = [];
	for (let col = 0; col < length; col++) {
		row.push(
			gapColumns.has(col)
				? emptyCell()
				: { blockType: BoardBlockType.FILLED, color: { r: SIEGE_RUBBLE_COLOR.r, g: SIEGE_RUBBLE_COLOR.g, b: SIEGE_RUBBLE_COLOR.b }, hoveredBreakColor: { r: 0, g: 0, b: 0 } }
		);
	}
	return row;
}

export interface RaiseResult {
	board: Board;
	/** A block was pushed off the top: the run is over. */
	overflow: boolean;
}

/** Pushes the board up by `rows` and fills the bottom with rubble rows that have `gaps` gaps each. */
export function raiseRubble(board: Board, rows: number, gaps: number, rng: () => number = Math.random): RaiseResult {
	"worklet";
	const length = board.length;
	const lift = Math.max(0, Math.min(rows, length));
	let overflow = false;
	for (let row = 0; row < lift; row++) {
		if (board[row].some((cell) => cell.blockType === BoardBlockType.FILLED)) overflow = true;
	}
	const next: Board = [];
	for (let row = 0; row < length - lift; row++) next.push(board[row + lift].map(copyCell));
	for (let row = 0; row < lift; row++) next.push(rubbleRow(length, gaps, rng));
	return { board: next, overflow };
}

/** Empties the fullest row that is not already full (a full row would have cleared). Returns how many blocks went. */
export function sweepFullestRow(board: Board): { board: Board; removed: number } {
	"worklet";
	let best = -1;
	let bestCount = 0;
	for (let row = board.length - 1; row >= 0; row--) {
		let count = 0;
		for (const cell of board[row]) if (cell.blockType === BoardBlockType.FILLED) count++;
		if (count > bestCount) {
			best = row;
			bestCount = count;
		}
	}
	if (best < 0) return { board, removed: 0 };
	const next = board.map((row, index) => (index === best ? row.map(() => emptyCell()) : row.map(copyCell)));
	return { board: next, removed: bestCount };
}

/** Three different perks to choose from after a night. */
export function pickPerkOffer(rng: () => number = Math.random, exclude: readonly SiegePerk[] = []): SiegePerk[] {
	const pool = SIEGE_PERKS.filter((perk) => !exclude.includes(perk));
	const offer: SiegePerk[] = [];
	while (offer.length < 3 && pool.length > 0) offer.push(pool.splice(Math.floor(rng() * pool.length) % pool.length, 1)[0]);
	return offer;
}

/** Applies the perk the player picked; returns the new state and board. */
export function applyPerk(state: SiegeState, board: Board, perk: SiegePerk): { state: SiegeState; board: Board } {
	switch (perk) {
		case "sweep":
			return { state, board: sweepFullestRow(board).board };
		case "slow":
			return { state: { ...state, movesToNight: state.movesToNight + SIEGE_SLOW_BONUS_MOVES }, board };
		case "calm":
			return { state: { ...state, calmHands: state.calmHands + SIEGE_CALM_HANDS }, board };
		case "wide":
			return { state: { ...state, wideNext: true }, board };
	}
}

export interface SiegeStep {
	state: SiegeState;
	board: Board;
	/** The number of the night that just fell, or null when this move brought none. */
	night: number | null;
	overflow: boolean;
}

/**
 * One move has been played on `board`: counts down to the night and, when it falls, raises the rubble.
 * `handRefilled`: the move used up the hand, so one calm hand has been spent.
 */
export function siegeAfterMove(state: SiegeState, board: Board, handRefilled: boolean, rng: () => number = Math.random): SiegeStep {
	"worklet";
	const calmHands = handRefilled && state.calmHands > 0 ? state.calmHands - 1 : state.calmHands;
	const movesToNight = state.movesToNight - 1;
	if (movesToNight > 0) return { state: { ...state, calmHands, movesToNight }, board, night: null, overflow: false };
	const night = state.nights + 1;
	const raised = raiseRubble(board, rowsForNight(night), state.wideNext ? 2 : 1, rng);
	return {
		state: { nights: night, movesToNight: movesBetweenNights(night, state.nightShift), calmHands, wideNext: false, nightShift: state.nightShift },
		board: raised.board,
		night,
		overflow: raised.overflow,
	};
}
