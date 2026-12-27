import { BoardBlockType, breakLines, cloneBoard, newEmptyBoard, type Board, type ClearedLines } from "./Board";
import { awake, freshRunes, harvestRunes, RUNES_A_RUN, RUNE_COLORS, runeMove, runeOf, WAKES } from "./RuneBlocks";
import { RUNES } from "./Runes";
import { initialSiegeState, raiseRubble, SIEGE_RUBBLE_COLOR, siegeAfterMove } from "./Siege";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
const fill = (board: Board, y: number, xs: number[], color = { r: 1, g: 2, b: 3 }) => { for (const x of xs) board[y][x] = { ...board[y][x], blockType: BoardBlockType.FILLED, color: { ...color } }; return board; };
const row = [0, 1, 2, 3, 4, 5, 6, 7];

it("tells the four elements by their colours, and no other block", () => {
	for (const rune of RUNES) expect(runeOf({ ...RUNE_COLORS[rune] })).toBe(rune);
	expect([runeOf(SIEGE_RUBBLE_COLOR), runeOf({ r: 0, g: 0, b: 0 })]).toEqual([null, null]);
});

it("wakes a block of the fullest line after a few moves, one at a time", () => {
	let run = freshRunes();
	const board = fill(fill(newEmptyBoard(8), 7, [0, 1, 2, 3, 4, 5]), 2, [3]);
	for (let i = 0; i < 3; i++) { run = runeMove(run, board, [], () => 0); expect(awake(board)).toBe(0); }
	run = runeMove(run, board, [], () => 0);
	expect(awake(board)).toBe(1);
	expect(board[7].some(cell => runeOf(cell.color) === "fire")).toBe(true);
	expect(run.wait).toBe(WAKES.least);
	// nothing lies there: nothing wakes, and it is tried again with the next move
	expect(runeMove({ ...run, wait: 1 }, newEmptyBoard(8), [])).toEqual({ wait: 1, won: [] });
});

it("comes sooner to whoever knows the runes", () => {
	const run = runeMove({ ...freshRunes(true), wait: 1 }, fill(newEmptyBoard(8), 7, [0]), [], () => .99);
	expect(run.wait).toBe(WAKES.master);
	expect(run.master).toBe(true);
});

it("gives one shard for every rune in a cleared line, once", () => {
	const board = fill(fill(newEmptyBoard(8), 7, row), 7, [2], RUNE_COLORS.ice);
	fill(board, 5, [4], RUNE_COLORS.gold);
	const cleared: ClearedLines = { rows: [], columns: [] };
	expect(breakLines(board, cleared)).toBe(1);
	expect(harvestRunes(board, cleared)).toEqual(["ice"]);
	expect(harvestRunes(board, cleared)).toEqual([]);
	expect(awake(board)).toBe(1);
});

it("never has more than three of them in a sortie, those on the board counted", () => {
	let run = { wait: 1, won: ["fire" as const, "ice" as const] };
	const board = fill(newEmptyBoard(8), 7, [0, 1, 2]);
	run = runeMove(run, board, []) as typeof run;
	expect(awake(board)).toBe(1);
	runeMove({ ...run, wait: 1 }, board, []);
	expect(awake(board)).toBe(1);
	expect(runeMove({ wait: 9, won: ["fire", "fire"] }, board, ["ice", "ice", "ice"]).won).toHaveLength(RUNES_A_RUN);
});

it("rides up on the rubble of a night, and lives through a copy and the save", () => {
	const board = fill(newEmptyBoard(8), 7, [2], RUNE_COLORS.bolt);
	const { board: raised } = raiseRubble(board, 1, 1, () => .5);
	expect(runeOf(raised[6][2].color)).toBe("bolt");
	expect(awake(JSON.parse(JSON.stringify(cloneBoard(raised))) as Board)).toBe(1);
});

it("the night of the board keeps the count of the sortie", () => {
	const runes = { wait: 2, won: ["gold" as const], master: true };
	const { state, night } = siegeAfterMove({ ...initialSiegeState(), movesToNight: 1, runes }, newEmptyBoard(8), false);
	expect(night).toBe(1);
	expect(state.runes).toEqual(runes);
});

it("wakes sooner with higher towers: ten percent more often a level", () => {
	// the board is wiped each time, so only the wait decides
	const wakes = (haste: number) => {
		let run = freshRunes(false, haste), woke = 0;
		for (let move = 0; move < 1000; move++) {
			const board = fill(newEmptyBoard(8), 7, [0]);
			run = runeMove(run, board, [], () => 0);
			woke += awake(board);
		}
		return woke;
	};
	const plain = wakes(0);
	for (const haste of [10, 30, 60]) expect(Math.abs(wakes(haste) / plain - (1 + haste / 100))).toBeLessThan(.01);
	expect(freshRunes(false, 0)).toEqual(freshRunes());
	expect(siegeAfterMove({ ...initialSiegeState(), movesToNight: 1, runes: freshRunes(false, 40) }, newEmptyBoard(8), false).state.runes?.haste).toBe(40);
});
