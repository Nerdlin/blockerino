import { BoardBlockType, hasAnyPossibleMove } from "./Board";
import { lessonCell, lessonHolds, lessonOpening, LESSON_GAP, LESSON_ROW, LESSON_SLOT } from "./FirstLesson";
import { playMove } from "./Move";

const rules = { comboLife: 3, lineBonus: 1, emptyBoardBonus: 0 };
const at = { combo: 0, idleMoves: 0 };

describe("the first game", () => {
	it("is won back by its very first move: the figure in the middle fills the row", () => {
		const { board, hand } = lessonOpening(8);
		expect(hand).toHaveLength(3);
		expect(board.flat().filter((cell) => cell.blockType === BoardBlockType.FILLED)).toHaveLength(8 - LESSON_GAP.cells);
		expect(lessonHolds(board, hand)).toBe(true);
		const move = playMove(board, hand, LESSON_SLOT, LESSON_GAP.from, LESSON_ROW, at, rules)!;
		expect(move.lines).toBe(1);
		expect(move.points).toBeGreaterThan(0);
		expect(move.board.flat().every((cell) => cell.blockType === BoardBlockType.EMPTY)).toBe(true);
		expect(lessonHolds(move.board, move.hand)).toBe(false);
	});
	it("goes on showing the way after another move, and stops when the place is taken", () => {
		const { board, hand } = lessonOpening(8);
		const aside = playMove(board, hand, 0, 0, 0, at, rules)!;
		expect(lessonHolds(aside.board, aside.hand)).toBe(true);
		const across = playMove(board, hand, 0, 3, 5, at, rules)!;
		expect(lessonHolds(across.board, across.hand)).toBe(false);
		expect(hasAnyPossibleMove(across.board, across.hand)).toBe(true);
	});
	it("draws the wanted figure to its place from two cells away, and nothing else", () => {
		const { board, hand } = lessonOpening(8);
		const place = { x: LESSON_GAP.from, y: LESSON_ROW };
		expect(lessonCell(board, hand, LESSON_SLOT, { x: 4, y: 7 })).toEqual(place);
		expect(lessonCell(board, hand, LESSON_SLOT, { x: 1, y: 4 })).toEqual(place);
		expect(lessonCell(board, hand, LESSON_SLOT, { x: 3, y: 3 })).toEqual({ x: 3, y: 3 });
		expect(lessonCell(board, hand, 0, { x: 3, y: 5 })).toEqual({ x: 3, y: 5 });
		expect(lessonCell(board, hand, LESSON_SLOT, null)).toBeNull();
	});
	it("does not hold for a figure put down elsewhere", () => {
		const { board, hand } = lessonOpening(8);
		const wasted = playMove(board, hand, LESSON_SLOT, 0, 0, at, rules)!;
		expect(lessonHolds(wasted.board, wasted.hand)).toBe(false);
	});
});
