import { Board, BoardBlockType, breakLines, canPlacePiece, ClearedLines, cloneBoard, isBoardEmpty, placePieceOntoBoard } from "./Board";
import type { Hand } from "./Hand";
import { getBlockCount, PieceData } from "./Piece";

/** The combo of a run and how many moves have gone by without a line. */
export interface Streak {
	combo: number;
	idleMoves: number;
}

export interface MoveRules {
	/** This many moves in a row without a line end the combo. */
	comboLife: number;
	/** What a line is worth in this mode next to the usual. */
	lineBonus?: number;
	/** Points for leaving the board empty. */
	emptyBoardBonus?: number;
}

export interface Move extends Streak {
	piece: PieceData;
	board: Board;
	/** The hand without the figure; its places stay where they are. */
	hand: Hand;
	/** That was the last figure: time to deal new ones. */
	handEmpty: boolean;
	cleared: ClearedLines;
	lines: number;
	points: number;
}

/**
 * One move by the rules every mode shares: the figure goes down, full lines go away, the combo grows or runs out, the points
 * are counted. Null when the figure does not fit there. The board and the hand it is given stay as they are.
 */
export function playMove(board: Board, hand: Hand, place: number, x: number, y: number, before: Streak, rules: MoveRules): Move | null {
	"worklet";
	const piece = hand[place];
	if (!piece || !canPlacePiece(board, piece, x, y)) return null;

	const after = cloneBoard(board);
	placePieceOntoBoard(after, piece, x, y, BoardBlockType.FILLED);
	const cleared: ClearedLines = { rows: [], columns: [] };
	const lines = breakLines(after, cleared);
	const left = hand.map((other, i) => (i === place ? null : other));

	const blocks = getBlockCount(piece);
	let { combo, idleMoves } = before;
	let points = blocks;
	if (lines > 0) {
		combo += lines;
		idleMoves = 0;
		// a line pays by its length, by the combo and by the size of the figure that finished it
		points += (lines * board.length * blocks * combo * (rules.lineBonus ?? 1)) / 2;
		if (isBoardEmpty(after)) points += rules.emptyBoardBonus ?? 0;
	} else {
		idleMoves += 1;
		if (idleMoves >= rules.comboLife) combo = 0;
	}
	return { piece, board: after, hand: left, handEmpty: left.every((other) => !other), cleared, lines, points, combo, idleMoves };
}
