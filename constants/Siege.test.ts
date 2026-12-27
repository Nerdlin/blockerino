import { BoardBlockType, newEmptyBoard, type Board } from "@/constants/Board";
import {
	buyPerk,
	perkPrice,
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
	siegeLines,
	siegeAfterMove,
	siegeDifficulty,
	sweepFullestRow,
} from "./Siege";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

it("rewards cross clears before a breach and spends charged shots and tools once", () => {
	const base = { ...initialSiegeState(), movesToNight: 1, districts: { mill: 2, forge: 3, range: 2 } };
	const charged = siegeLines(siegeLines(base, 0, 2), 1, 1);
	expect(charged).toMatchObject({ wallNext: true, repairs: 3, volley: 2, coins: 4, farmRest: 60 });
	const night = siegeAfterMove(charged, newEmptyBoard(8), false, () => 0);
	expect(night.board.flat().filter(c => c.blockType === BoardBlockType.FILLED)).toHaveLength(2);
	expect(night.state.volley ?? 0).toBe(0);
	expect(night.state.repairs ?? 0).toBe(0);
	expect(night.state.districts).toEqual(base.districts);
	expect(siegeLines(initialSiegeState(), 1, 1).wallNext).toBe(true);
	expect(siegeLines(initialSiegeState(), 2, 0).wallNext).toBe(false);
});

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
		expect(applyPerk(state, board, "wall").state.wallNext).toBe(true);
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

	it("the village sells a perk only for enough coins", () => {
		const board = boardOf(["#.......", ...EMPTY8.slice(1)]);
		expect(buyPerk({ ...initialSiegeState(), coins: 3 }, board, "wall")).toBeNull();
		const bought = buyPerk({ ...initialSiegeState(), coins: 5 }, board, "wall");
		expect(bought?.state.coins).toBe(1);
		expect(bought?.state.wallNext).toBe(true);
		expect(buyPerk({ ...initialSiegeState(), coins: 9 }, board, "sweep")).toBeNull();
	});

	it("harvest peaks in autumn and falls in winter without changing a full year's income", () => {
		const board = boardOf(EMPTY8);
		const crops = Array.from({ length: 9 }, (_, nights) => siegeAfterMove({
			...initialSiegeState(), nights, movesToNight: 1, farms: 1,
		}, board, false, walk(0.5)).state.coins);
		expect(crops).toEqual([2, 2, 2, 2, 3, 3, 1, 1, 2]);
	});

	it("a farm pays coins at every nightfall", () => {
		const board = boardOf(["........", ...EMPTY8.slice(1)]);
		const farmed = applyPerk({ ...initialSiegeState(), movesToNight: 1 }, board, "farm");
		const twice = applyPerk(farmed.state, board, "farm");
		expect(siegeAfterMove(twice.state, board, false, walk(0.5)).state.coins).toBe(4);
	});

	it("builders clear rubble after a night", () => {
		const board = boardOf(["........", ...EMPTY8.slice(1)]);
		const hired = applyPerk(applyPerk({ ...initialSiegeState(), movesToNight: 1 }, board, "builders").state, board, "builders");
		const without = siegeAfterMove({ ...initialSiegeState(), movesToNight: 1 }, board, false, walk(0.5));
		const withBuilders = siegeAfterMove(hired.state, board, false, walk(0.5));
		const count = (b: Board) => shape(b).join("").split("#").length - 1;
		expect(count(withBuilders.board)).toBe(count(without.board) - 4);
	});

	it("a wall holds one night, then is spent", () => {
		const board = boardOf(["#.......", ...EMPTY8.slice(1)]);
		const held = applyPerk({ ...initialSiegeState(), movesToNight: 1 }, board, "wall");
		const step = siegeAfterMove(held.state, board, false, walk(0.5));
		expect(step.overflow).toBe(false);
		expect(step.state.wallNext).toBe(false);
	});

	it("archers clear the two fullest rows", () => {
		const board = boardOf(["........", "........", "........", "........", "........", "###.....", "####....", "#######."]);
		const out = shape(applyPerk(initialSiegeState(), board, "archers").board);
		expect(out[7]).toBe("........");
		expect(out[6]).toBe("........");
		expect(out[5]).toBe("###.....");
	});

	it("takes a run coin before the harvest and ends the run only on an unpaid breach", () => {
		const board = boardOf(["#.......", ...EMPTY8.slice(1)]);
		const rich = { ...initialSiegeState(), nights: 2, movesToNight: 1, coins: 1, farms: 1, builders: 1 };
		const paid = siegeAfterMove(rich, board, false, walk(0.5));
		expect(paid).toMatchObject({ stolen: 1, overflow: false, state: { nights: 3, coins: 2, builders: 1 } });
		const lost = siegeAfterMove({ ...rich, coins: 0 }, board, false, walk(0.5));
		expect(lost).toMatchObject({ stolen: 0, overflow: true, state: { nights: 2, coins: 0, farms: 0, builders: 0 } });
		const guarded = siegeAfterMove({ ...rich, wallNext: true }, board, false, walk(0.5));
		expect(guarded).toMatchObject({ stolen: 0, overflow: false, state: { coins: 3, wallNext: false } });
		expect(rich.coins).toBe(1);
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

describe("village orders on the board", () => {
	const start = { ...initialSiegeState(), nights: 1, coins: 12, movesToNight: 1 };
	const board = boardOf(EMPTY8);
	it("charges only once and returns a deposit plus interest after the breach", () => {
		const paid = buyPerk(start, board, "bank")!.state;
		expect(paid.coins).toBe(9);
		expect(buyPerk(paid, board, "bank")).toBeNull();
		const step = siegeAfterMove(paid, board, false, walk(0.5));
		expect(step.state.coins).toBe(13);
		expect(step.proceeds).toBe(4);
		expect(step.state.deposit).toBeUndefined();
		const lost = siegeAfterMove({ ...paid, coins: 0 }, boardOf(["#.......", ...EMPTY8.slice(1)]), false);
		expect(lost.overflow).toBe(true);
		expect(lost.state.deposit).toBeUndefined();
	});
	it("counts either order of line clears and expires unfinished trade routes", () => {
		const hired = buyPerk(start, board, "merchant")!.state;
		expect(buyPerk(hired, board, "merchant")).toBeNull();
		for (const first of [0, 1]) {
			const half = siegeLines(hired, first, 1 - first);
			expect(siegeAfterMove(half, board, false).proceeds).toBe(0);
			const full = siegeLines(half, 1 - first, first);
			const step = siegeAfterMove(full, board, false);
			expect(step.proceeds).toBe(3);
			expect(step.state.coins).toBe(16);
			expect(step.state.route).toBeUndefined();
		}
	});
	it("fires before a breach, then keeps the machine but resets the charge", () => {
		const danger = boardOf(["###.....", ...EMPTY8.slice(1)]);
		const built = buyPerk(start, danger, "catapult")!.state;
		expect(buyPerk(built, danger, "catapult")).toBeNull();
		const charging = siegeLines(built, 1, 0);
		expect(siegeAfterMove(charging, danger, false).stolen).toBe(1);
		const step = siegeAfterMove(siegeLines(charging, 1, 0), danger, false);
		expect(step).toMatchObject({ shot: 3, stolen: 0, state: { charge: 0 } });
		expect(danger[0][0].blockType).toBe(BoardBlockType.FILLED);
	});
});

describe("what the camp gives a sortie", () => {
	it("a shield of a stone wall holds until it is broken, an ordinary one for a night", () => {
		const quiet = boardOf(EMPTY8), high = boardOf(["#.......", ...EMPTY8.slice(1)]);
		const night = (state: object, board: Board) => siegeAfterMove({ ...initialSiegeState({ coins: 5 }), movesToNight: 1, wallNext: true, ...state }, board, false, walk(0.5));
		expect(night({}, quiet).state.wallNext).toBe(false);
		const kept = night({ sturdy: true }, quiet).state;
		expect(kept).toMatchObject({ wallNext: true, sturdy: true, coins: 5 });
		const broken = night({ sturdy: true }, high);
		expect(broken.stolen).toBe(0);
		expect(broken.state.wallNext).toBe(false);
	});

	it("the archers of the camp clear more rows", () => {
		const board = boardOf([...EMPTY8.slice(4), "#######.", "######..", "#####...", "####...."]);
		const left = (rows?: number) => shape(applyPerk(initialSiegeState({ archerRows: rows }), board, "archers").board).filter((row) => row.includes("#")).length;
		expect([left(), left(3), left(4)]).toEqual([2, 1, 0]);
	});

	it("starts with the camp's purse, and what is hired again costs more each time, for this run only", () => {
		const board = boardOf(["#######.", "######..", ...EMPTY8.slice(2)]);
		let state = initialSiegeState({ coins: 100 });
		const paid: number[] = [];
		for (let i = 0; i < 4; i++) { const next = buyPerk(state, board, "archers")!; paid.push(state.coins - next.state.coins); state = next.state; }
		expect(paid).toEqual([6, 9, 12, 15]);
		// a night does not forget it, a new run does
		expect(perkPrice(siegeAfterMove({ ...state, movesToNight: 1 }, boardOf(EMPTY8), false, walk(0.5)).state, "archers")).toBe(18);
		expect(perkPrice(initialSiegeState(), "archers")).toBe(6);
		// an order for the morning has its fixed price
		expect(perkPrice({ bought: { bank: 3 } }, "bank")).toBe(3);
	});
});

describe("what the walls and the farms of the camp give", () => {
	const holes = (board: ReturnType<typeof newEmptyBoard>) => board[7].filter((cell) => cell.blockType !== BoardBlockType.FILLED).length;
	// a different column every time: a row asks until it has as many holes as it wants
	const night = (bonus: Parameters<typeof initialSiegeState>[0], wide = false) => {
		let n = 0;
		return siegeAfterMove({ ...initialSiegeState(bonus), movesToNight: 1, wideNext: wide }, newEmptyBoard(8), false, () => (n++ % 8) / 8);
	};

	it("lighter rubble: more holes in every row, night after night", () => {
		expect([0, 1, 2].map((lighter) => holes(night({ lighter }).board))).toEqual([1, 2, 3]);
		expect(holes(night({ lighter: 1 }, true).board)).toBe(3);
		expect(night({ lighter: 1 }).state.lighter).toBe(1);
		// a sortie saved before this has no such field
		expect("lighter" in night({}).state).toBe(false);
	});

	it("farms: more coins for lines, in whole coins", () => {
		const paid = (farmPay: number) => {
			let state = initialSiegeState({ farmPay });
			for (let i = 0; i < 20; i++) state = siegeLines(state, 1, 0);
			expect(Number.isInteger(state.coins)).toBe(true);
			return state.coins;
		};
		expect([0, 10, 20, 30].map(paid)).toEqual([20, 22, 24, 26]);
		const kept = night({ farmPay: 30 }).state;
		expect([kept.farmPay, kept.farmRest]).toEqual([30, 0]);
	});
});
