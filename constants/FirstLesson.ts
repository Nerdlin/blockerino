import { BoardBlockType, newEmptyBoard, type Board } from "./Board";
import type { Hand } from "./Hand";
import { pieceColors, type PieceData } from "./Piece";

// The very first game teaches by itself: one row of the board is almost full, the figure it wants lies in the middle of the hand,
// and a ghost of it shows the way (components/game/FirstLesson.tsx). Nobody has to read anything or to close a window first.

/** The row that is almost full, near the hand, and the cells it still wants. */
export const LESSON_ROW = 6, LESSON_GAP = { from: 3, cells: 3 } as const;
/** The place of the wanted figure in the hand. */
export const LESSON_SLOT = 1;

const bar: PieceData = { matrix: [[1, 1, 1]], distributionPoints: 6, color: pieceColors[5 % pieceColors.length] };
const square: PieceData = { matrix: [[1, 1], [1, 1]], distributionPoints: 6, color: pieceColors[2 % pieceColors.length] };
const corner: PieceData = { matrix: [[1, 0], [1, 1]], distributionPoints: 6, color: pieceColors[0] };

const inGap = (x: number) => x >= LESSON_GAP.from && x < LESSON_GAP.from + LESSON_GAP.cells;

export function lessonOpening(boardLength: number): { board: Board; hand: Hand } {
	const board = newEmptyBoard(boardLength);
	board[LESSON_ROW].forEach((cell, x) => {
		if (!inGap(x)) board[LESSON_ROW][x] = { ...cell, blockType: BoardBlockType.FILLED, color: pieceColors[(x * 3 + 1) % pieceColors.length] };
	});
	return { board, hand: [square, bar, corner] };
}

/** Can the ghost still show the way: the figure is in the hand, and its place is free? */
export function lessonHolds(board: Board, hand: Hand): boolean {
	"worklet";
	const piece = hand[LESSON_SLOT];
	if (!piece || piece.matrix.length !== 1 || piece.matrix[0].length !== LESSON_GAP.cells) return false;
	return board[LESSON_ROW].every((cell, x) => (cell.blockType === BoardBlockType.FILLED) !== (x >= LESSON_GAP.from && x < LESSON_GAP.from + LESSON_GAP.cells));
}

/** How far from its place the wanted figure may be let go, in cells, and still go there: the first drag of a new player is never exact. */
const LESSON_REACH = 2;

/** Where the figure lands while the lesson goes on: near its place it goes right there. */
export function lessonCell(board: Board, hand: Hand, place: number, cell: { x: number; y: number } | null): { x: number; y: number } | null {
	"worklet";
	if (!cell || place !== LESSON_SLOT || !lessonHolds(board, hand)) return cell;
	const near = Math.abs(cell.x - LESSON_GAP.from) <= LESSON_REACH && Math.abs(cell.y - LESSON_ROW) <= LESSON_REACH;
	return near ? { x: LESSON_GAP.from, y: LESSON_ROW } : cell;
}
