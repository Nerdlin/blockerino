import { BoardBlockType, newEmptyBoard, type Board } from "@/constants/Board";
import {
	SIEGE_CALM_HANDS,
	SIEGE_FIRST_NIGHT_MOVES,
	SIEGE_MIN_NIGHT_MOVES,
	SIEGE_PERKS,
	SIEGE_SLOW_BONUS_MOVES,
	applyPerk,
	initialSiegeState,
	movesBetweenNights,
	pickPerkOffer,
	raiseRubble,
	rowsForNight,
	siegeAfterMove,
	siegeDifficulty,
	sweepFullestRow,
} from "./Siege";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

function boardOf(rows: string[]): Board {
	const board = newEmptyBoard(rows.length);
	rows.forEach((row, y) => [...row].forEach((ch, x) => (board[y][x].blockType = ch === "#" ? BoardBlockType.FILLED : BoardBlockType.EMPTY)));
	return board;
}
const shape = (board: Board) => board.map((row) => row.map((cell) => (cell.blockType === BoardBlockType.FILLED ? "#" : ".")).join(""));
// a generator that walks through fixed values, so gaps land in known columns
const walk = (...values: number[]) => {
	let i = 0;
	return () => values[i++ % values.length];
};
const EMPTY8 = Array(8).fill("........");

describe("a run that starts with camp bonuses", () => {
	it("waits longer for the first night and starts with calm hands", () => {
		const state = initialSiegeState({ firstNightExtra: 4, calmHands: 2 });
		expect(state.movesToNight).toBe(SIEGE_FIRST_NIGHT_MOVES + 4);
		expect(state.calmHands).toBe(2);
		expect(initialSiegeState()).toEqual(initialSiegeState({}));
	});

	it("adds the calm-hands perk to the calm hands the camp gave", () => {
		const state = initialSiegeState({ calmHands: 3 });
		expect(applyPerk(state, newEmptyBoard(8), "calm").state.calmHands).toBe(3 + SIEGE_CALM_HANDS);
	});
});

describe("night schedule", () => {
	it("waits 10 moves for the first night, then a little less now and then, never below 5", () => {
		expect(SIEGE_FIRST_NIGHT_MOVES).toBe(10);
		expect(movesBetweenNights(1)).toBe(10);
		expect(movesBetweenNights(2)).toBe(9);
		expect(movesBetweenNights(6)).toBe(7);
		expect(movesBetweenNights(10)).toBe(5);
		expect(movesBetweenNights(500)).toBe(SIEGE_MIN_NIGHT_MOVES);
	});

	it("raises one row early on, two from night 4, three from night 10", () => {
		expect([1, 3].map(rowsForNight)).toEqual([1, 1]);
		expect([4, 9].map(rowsForNight)).toEqual([2, 2]);
		expect([10, 30].map(rowsForNight)).toEqual([3, 3]);
	});

	it("makes the pieces harder with the nights, and easy during calm hands", () => {
		const state = initialSiegeState();
		expect(siegeDifficulty(state)).toBeCloseTo(0.15);
		expect(siegeDifficulty({ ...state, nights: 5 })).toBeGreaterThan(siegeDifficulty(state));
		expect(siegeDifficulty({ ...state, nights: 50 })).toBe(1);
		expect(siegeDifficulty({ ...state, nights: 5, calmHands: 1 })).toBe(0);
	});
});

describe("rubble rising", () => {
	it("lifts everything one row and adds a rubble row with one gap at the bottom", () => {
		const board = boardOf(["........", "........", "........", "........", "........", "........", "..#.....", "#......#"]);
		const { board: next, overflow } = raiseRubble(board, 1, 1, walk(0.5)); // gap at column 4
		expect(overflow).toBe(false);
		expect(shape(next)).toEqual(["........", "........", "........", "........", "........", "..#.....", "#......#", "####.###"]);
	});

	it("raises several rows at once, each with its own gap", () => {
		const { board: next } = raiseRubble(boardOf(EMPTY8), 2, 1, walk(0, 0.99));
		expect(shape(next).slice(0, 6)).toEqual(Array(6).fill("........"));
		expect(shape(next).slice(6)).toEqual([".#######", "#######."]);
	});

	it("leaves two gaps when asked", () => {
		const { board: next } = raiseRubble(boardOf(EMPTY8), 1, 2, walk(0, 0, 0.99));
		expect(shape(next)[7]).toBe(".######.");
	});

	it("is the end when a block is pushed off the top", () => {
		const board = boardOf(["...#....", ...EMPTY8.slice(1)]);
		expect(raiseRubble(board, 1, 1, walk(0.5)).overflow).toBe(true);
		const two = boardOf(["........", "#.......", ...EMPTY8.slice(2)]);
		expect(raiseRubble(two, 2, 1, walk(0.5)).overflow).toBe(true);
		expect(raiseRubble(two, 1, 1, walk(0.5)).overflow).toBe(false);
	});

	it("does not change the board it was given", () => {
		const board = boardOf(["........", ...EMPTY8.slice(1, 7), "#......#"]);
		const before = shape(board);
		raiseRubble(board, 1, 1, walk(0.5));
		expect(shape(board)).toEqual(before);
	});

	it("never leaves a rubble row without a gap, so it never clears by itself", () => {
		for (let seed = 0; seed < 50; seed++) {
			const { board: next } = raiseRubble(boardOf(EMPTY8), 3, 1, () => Math.random());
			for (const row of shape(next).slice(5)) expect(row).toContain(".");
		}
	});
});

describe("the sweep perk", () => {
	it("empties the fullest row", () => {
		const board = boardOf(["........", "###.....", "#######.", "##......", ...EMPTY8.slice(4)]);
		const { board: next, removed } = sweepFullestRow(board);
		expect(removed).toBe(7);
		expect(shape(next)[2]).toBe("........");
		expect(shape(next)[1]).toBe("###.....");
	});

	it("takes the lower row of two equally full ones, and does nothing to an empty board", () => {
		const board = boardOf(["........", "###.....", "........", "........", "........", "........", "###.....", "........"]);
		expect(shape(sweepFullestRow(board).board)[6]).toBe("........");
		const empty = boardOf(EMPTY8);
		expect(sweepFullestRow(empty).removed).toBe(0);
		expect(shape(sweepFullestRow(empty).board)).toEqual(EMPTY8);
	});
});

describe("perks", () => {
	const state = initialSiegeState();
	const board = boardOf(["........", ...EMPTY8.slice(1, 7), "###.....",]);

	it("offers three different perks every time", () => {
		for (let i = 0; i < 40; i++) {
			const offer = pickPerkOffer();
			expect(new Set(offer).size).toBe(3);
			for (const perk of offer) expect(SIEGE_PERKS).toContain(perk);
		}
	});

	it("leaves out the perks it is told to (before the first move a sweep is no gift)", () => {
		for (let i = 0; i < 40; i++) {
			const offer = pickPerkOffer(Math.random, ["sweep"]);
			expect(offer).toHaveLength(3);
			expect(offer).not.toContain("sweep");
		}
	});

	it("slow night gives more moves before the next night", () => {
		expect(applyPerk(state, board, "slow").state.movesToNight).toBe(state.movesToNight + SIEGE_SLOW_BONUS_MOVES);
	});

	it("calm hands makes the next hands easy, wide gaps marks the next night", () => {
		expect(applyPerk(state, board, "calm").state.calmHands).toBe(SIEGE_CALM_HANDS);
		expect(applyPerk(state, board, "wide").state.wideNext).toBe(true);
	});

	it("sweep clears a row and leaves the state alone", () => {
		const result = applyPerk(state, board, "sweep");
		expect(result.state).toEqual(state);
		expect(shape(result.board)[7]).toBe("........");
	});
});

describe("a run", () => {
	it("counts down, and when the night falls raises the rubble and resets the wait", () => {
		let state = { ...initialSiegeState(), movesToNight: 2 };
		let board = boardOf(EMPTY8);
		let step = siegeAfterMove(state, board, false, walk(0.5));
		expect(step.night).toBeNull();
		expect(step.state.movesToNight).toBe(1);
		expect(step.board).toBe(board);
		step = siegeAfterMove(step.state, step.board, false, walk(0.5));
		expect(step.night).toBe(1);
		expect(step.state.nights).toBe(1);
		expect(step.state.movesToNight).toBe(movesBetweenNights(1));
		expect(shape(step.board)[7]).toBe("####.###");
		expect(step.overflow).toBe(false);
	});

	it("uses up the wide-gaps perk on the next night only", () => {
		let state = { ...initialSiegeState(), movesToNight: 1, wideNext: true };
		let step = siegeAfterMove(state, boardOf(EMPTY8), false, walk(0, 0.5, 0.9));
		expect(shape(step.board)[7].split(".").length - 1).toBe(2);
		expect(step.state.wideNext).toBe(false);
	});

	it("spends one calm hand each time a hand is used up", () => {
		const state = { ...initialSiegeState(), calmHands: 2 };
		const board = boardOf(EMPTY8);
		expect(siegeAfterMove(state, board, false).state.calmHands).toBe(2);
		expect(siegeAfterMove(state, board, true).state.calmHands).toBe(1);
		expect(siegeAfterMove({ ...state, calmHands: 0 }, board, true).state.calmHands).toBe(0);
	});

	it("ends the run when the night pushes a block off the top", () => {
		const state = { ...initialSiegeState(), movesToNight: 1 };
		const board = boardOf(["#.......", ...EMPTY8.slice(1)]);
		expect(siegeAfterMove(state, board, false, walk(0.5)).overflow).toBe(true);
	});

	it("survives many nights on an empty board only while the player clears the rubble", () => {
		// without any play the rubble reaches the top within a few nights
		let state = initialSiegeState();
		let board = boardOf(EMPTY8);
		let over = false;
		let nights = 0;
		for (let move = 0; move < 400 && !over; move++) {
			const step = siegeAfterMove(state, board, false, () => Math.random());
			state = step.state;
			board = step.board;
			if (step.night) nights = step.night;
			over = step.overflow;
		}
		expect(over).toBe(true);
		expect(nights).toBeLessThan(12);
	});
});
