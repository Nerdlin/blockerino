import { BoardBlockType, cloneBoard, newEmptyBoard } from "./Board";
import { playMove } from "./Move";
import type { PieceData } from "./Piece";

const color = { r: 1, g: 2, b: 3 };
const piece = (...rows: number[][]): PieceData => ({ matrix: rows, color, distributionPoints: 1 });
const fresh = { combo: 0, idleMoves: 0 };
const rules = { comboLife: 3 };

/** A board of 8 whose lowest row lacks its last cell. */
function almostFullRow() {
	const board = newEmptyBoard(8);
	for (let x = 0; x < 7; x++) board[7][x].blockType = BoardBlockType.FILLED;
	return board;
}

describe("a move", () => {
	it("puts the figure down, pays a point for a block and leaves what it was given alone", () => {
		const board = newEmptyBoard(8);
		const before = cloneBoard(board);
		const hand = [piece([1, 1]), piece([1])];
		const move = playMove(board, hand, 0, 2, 3, fresh, rules)!;
		expect(move.points).toBe(2);
		expect([move.board[3][2].blockType, move.board[3][3].blockType]).toEqual([BoardBlockType.FILLED, BoardBlockType.FILLED]);
		expect(move.hand).toEqual([null, hand[1]]);
		expect(move.handEmpty).toBe(false);
		expect(board).toEqual(before);
		expect(hand[0]).not.toBeNull();
	});

	it("is refused where the figure does not fit and for an empty place of the hand", () => {
		const board = almostFullRow();
		expect(playMove(board, [piece([1, 1])], 0, 6, 7, fresh, rules)).toBeNull();
		expect(playMove(board, [piece([1, 1])], 0, 7, 0, fresh, rules)).toBeNull();
		expect(playMove(board, [null], 0, 0, 0, fresh, rules)).toBeNull();
	});

	it("clears a line, raises the combo and pays by the line, the combo and the figure", () => {
		const move = playMove(almostFullRow(), [piece([1], [1])], 0, 7, 6, { combo: 3, idleMoves: 2 }, rules)!;
		expect(move).toMatchObject({ lines: 1, combo: 4, idleMoves: 0, handEmpty: true, cleared: { rows: [7], columns: [] } });
		// 2 blocks + 1 line x 8 cells x (combo 4 / 2) x 2 blocks
		expect(move.points).toBe(2 + 32);
	});

	it("pays a mode's extra for lines and for an empty board", () => {
		const move = playMove(almostFullRow(), [piece([1])], 0, 7, 7, { combo: 1, idleMoves: 0 }, { ...rules, lineBonus: 2, emptyBoardBonus: 500 })!;
		expect(move.points).toBe(1 + 16 + 500);
	});

	it("keeps the combo for as many idle moves as the mode allows", () => {
		const at = (idleMoves: number) => playMove(newEmptyBoard(8), [piece([1])], 0, 0, 0, { combo: 5, idleMoves }, rules)!;
		expect(at(1)).toMatchObject({ combo: 5, idleMoves: 2 });
		expect(at(2)).toMatchObject({ combo: 0, idleMoves: 3 });
	});
});
