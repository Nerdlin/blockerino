import { BoardBlockType, type Board, type BoardBlock } from "@/constants/Board";

// Siege: a Classic-style run on an 8x8 board where the NIGHT comes every few moves. A night pushes the whole board up
// and fills the bottom with rubble rows (full but for a gap), so the board fills from below as well as from your pieces.
// You survive a night by clearing lines faster than the rubble rises; after each night you pick one of three perks for
// the rest of the run. An unguarded breach costs one coin; without a coin it ends the run, and so does having no legal move. The camp stays whole. Score = nights survived.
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

export type SiegePerk = "sweep" | "slow" | "calm" | "wide" | "wall" | "archers" | "farm" | "builders" | "bank" | "merchant" | "catapult";
/** The perks offered for free after a night. */
export const SIEGE_PERKS: readonly SiegePerk[] = ["sweep", "slow", "calm", "wide"];
/** What the village sells between nights, for the coins cleared lines bring (one coin per line). */
export const SIEGE_SHOP: Readonly<Partial<Record<SiegePerk, number>>> = { wall: 4, archers: 6, farm: 5, builders: 7, bank: 3, merchant: 1, catapult: 8 };
/** Coins one farm pays at nightfall. */
export const SIEGE_FARM_COINS = 2;
export function siegeSeason(completedNights: number) {
	"worklet";
	const season = Math.floor(Math.max(0, completedNights) / 2) % 4;
	return season === 0 ? "spring" : season === 1 ? "summer" : season === 2 ? "autumn" : "winter";
}

export function farmIncome(completedNights: number) {
	"worklet";
	const season = siegeSeason(completedNights);
	return SIEGE_FARM_COINS + (season === "autumn" ? 1 : season === "winter" ? -1 : 0);
}
/** Rubble blocks one builder clears after a night. */
export const SIEGE_BUILDER_BLOCKS = 2;
/** What is hired again and again in one sortie costs half its first price more each time: the camp's whole purse is at hand now. */
const DEARER: readonly SiegePerk[] = ["wall", "archers", "farm", "builders"];
export function perkPrice(state: Pick<SiegeState, "bought">, perk: SiegePerk): number | undefined {
	const price = SIEGE_SHOP[perk];
	return price === undefined || !DEARER.includes(perk) ? price : price + Math.ceil(price / 2) * (state.bought?.[perk] ?? 0);
}
export const SIEGE_SHOP_PERKS: readonly SiegePerk[] = ["wall", "archers", "farm", "builders", "bank", "merchant", "catapult"];

export interface VillageOrders {
	deposit?: number;
	// Two bits record whether the caravan has crossed a row and a column.
	route?: number;
	// A mounted catapult starts each new day with zero charge.
	charge?: number;
}

export function orderPlaced(orders: VillageOrders, perk: SiegePerk) {
	return (perk === "bank" && !!orders.deposit) || (perk === "merchant" && orders.route !== undefined)
		|| (perk === "catapult" && orders.charge !== undefined);
}

export interface SiegeState extends VillageOrders {
	districts?: import("./Camp").Districts;
	volley?: number;
	repairs?: number;
	/** Nights survived so far. */
	nights: number;
	/** Moves left before the next night. */
	movesToNight: number;
	/** How many of the next hands are easy. */
	calmHands: number;
	/** The next night's rubble rows have two gaps instead of one. */
	wideNext: boolean;
	/** The next night is held by a wall: a block pushed off the top is lost, but the run goes on (once). */
	wallNext: boolean;
	/** The purse of the camp (constants/CampStore.bankRun): lines and nights fill it, the village between the nights is paid from it. */
	coins: number;
	/** How many times each thing of the village has been bought in this run. */
	bought?: Partial<Record<SiegePerk, number>>;
	/** From the camp (constants/Camp.sortieAid): only a breach uses the shield up, and the rows the archers clear. */
	sturdy?: boolean;
	archerRows?: number;
	/** Farms bought this run: each pays coins when a night falls. */
	farms: number;
	/** Builders hired this run: each clears rubble blocks when a night has fallen. */
	builders: number;
	/** The rune blocks of this sortie (constants/RuneBlocks.ts). */
	runes?: import("./RuneBlocks").RuneRun;
	/** Moves the week's rule adds to (or takes from) the wait between nights (constants/SiegeEvent). */
	nightShift: number;
	/** From the walls of the camp: holes every rubble row has on top of its own. */
	lighter?: number;
	/** From the farms of the camp: percent more coins for lines, and the hundredths of a coin not paid yet. */
	farmPay?: number;
	farmRest?: number;
}

/** A row pays so many hundredths of a coin more for each level of the farm by the castle: with the third nearly a whole one. */
export const MILL_ROW = 30;
/** Rows harvest grain, columns prepare a volley and multi-line clears load the forge.
 * Crossing lines brace the gate even in a new village. Resolve before the night check. */
export function siegeLines(state: SiegeState, rows: number, columns: number): SiegeState {
	"worklet";
	const total = rows + columns;
	if (!total) return state;
	const d = state.districts;
	const charge = Math.min(d?.range ?? 0, (state.volley ?? 0) + columns);
	const tools = total >= 2 ? d?.forge ?? 0 : 0;
	const pay = total;
	// whole coins only: what is left of a coin waits for the next line
	const share = (state.farmRest ?? 0) + pay * (state.farmPay ?? 0) + rows * MILL_ROW * (d?.mill ?? 0);
	return {
		...state,
		...(state.route === undefined ? {} : { route: state.route | (rows ? 1 : 0) | (columns ? 2 : 0) }),
		...(state.charge === undefined ? {} : { charge: Math.min(2, state.charge + total) }),
		coins: state.coins + pay + Math.floor(share / 100),
		...(state.farmPay || d?.mill ? { farmRest: share % 100 } : {}),
		wallNext: state.wallNext || (rows > 0 && columns > 0),
		volley: charge,
		repairs: Math.max(state.repairs ?? 0, tools),
	};
}

export function initialSiegeState(bonus: { firstNightExtra?: number; calmHands?: number; nightShift?: number; coins?: number; sturdy?: boolean; archerRows?: number; lighter?: number; farmPay?: number } = {}): SiegeState {
	"worklet";
	return { ...(bonus.sturdy ? { sturdy: true } : {}), ...(bonus.lighter ? { lighter: bonus.lighter } : {}), ...(bonus.farmPay ? { farmPay: bonus.farmPay } : {}), ...(bonus.archerRows ? { archerRows: bonus.archerRows } : {}), nights: 0, movesToNight: SIEGE_FIRST_NIGHT_MOVES + (bonus.firstNightExtra ?? 0), calmHands: bonus.calmHands ?? 0, wideNext: false, wallNext: false, coins: bonus.coins ?? 0, farms: 0, builders: 0, nightShift: bonus.nightShift ?? 0 };
}

/** The wait between night n and night n + 1 (n nights survived): shrinks slowly, never below the floor. */
export function movesBetweenNights(survived: number, shift = 0): number {
	"worklet";
	// a week of fast nights may go two moves below the usual floor
	return Math.max(5 + Math.min(0, shift), 10 - Math.floor(survived / 2) + shift);
}

/** Every seventh night of an eight-night year is followed by a truce. */
export function moonForNight(n: number) {
	"worklet";
	return n > 0 && n % 8 === 7 ? "blood" : n > 0 && n % 8 === 0 ? "rest" : "ordinary";
}

/** How many rubble rows night n (1-based) raises. */
export function rowsForNight(night: number): number {
	"worklet";
	const moon = moonForNight(night);
	return moon === "rest" ? 0 : (night >= 10 ? 3 : night >= 4 ? 2 : 1) + Number(moon === "blood");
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
		case "wall":
			return { state: { ...state, wallNext: true }, board };
		case "builders":
			return { state: { ...state, builders: state.builders + 1 }, board };
		case "farm":
			return { state: { ...state, farms: state.farms + 1 }, board };
		case "bank":
			return { state: { ...state, deposit: SIEGE_SHOP.bank }, board };
		case "merchant":
			return { state: { ...state, route: 0 }, board };
		case "catapult":
			return { state: { ...state, charge: 0 }, board };
		case "archers": {
			let cleared = board;
			for (let n = state.archerRows ?? 2; n > 0; n--) cleared = sweepFullestRow(cleared).board;
			return { state, board: cleared };
		}
	}
}

/** Removes up to `count` blocks, always from the fullest row (a builder takes the rubble that hurts most). */
export function clearBlocks(board: Board, count: number): { board: Board; removed: number } {
	"worklet";
	let next = board.map((row) => row.map(copyCell));
	let removed = 0;
	for (let n = 0; n < count; n++) {
		let best = -1;
		let bestCount = 0;
		for (let row = next.length - 1; row >= 0; row--) {
			let filled = 0;
			for (const cell of next[row]) if (cell.blockType === BoardBlockType.FILLED) filled++;
			if (filled > bestCount) {
				best = row;
				bestCount = filled;
			}
		}
		if (best < 0) break;
		const col = next[best].findIndex((cell) => cell.blockType === BoardBlockType.FILLED);
		next = next.map((row, y) => (y === best ? row.map((cell, x) => (x === col ? emptyCell() : cell)) : row));
		removed++;
	}
	return { board: next, removed };
}

/** Buys a village perk with coins; null when it is not for sale or the purse is too thin. */
export function buyPerk(state: SiegeState, board: Board, perk: SiegePerk): { state: SiegeState; board: Board } | null {
	const price = perkPrice(state, perk);
	if (price === undefined || state.coins < price || orderPlaced(state, perk)) return null;
	const applied = applyPerk({ ...state, coins: state.coins - price, bought: { ...state.bought, [perk]: (state.bought?.[perk] ?? 0) + 1 } }, board, perk);
	return applied;
}

export interface SiegeStep {
	proceeds?: number;
	shot?: number;
	state: SiegeState;
	board: Board;
	/** The number of the night that just fell, or null when this move brought none. */
	night: number | null;
	/** Coins the raiders took in a breach; a breach that cannot be paid ends the run (`overflow`). */
	stolen: number;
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
	if (movesToNight > 0) return { state: { ...state, calmHands, movesToNight }, board, night: null, stolen: 0, overflow: false };
	const night = state.nights + 1;
	const shot = state.charge === 2 ? sweepFullestRow(board) : null;
	const raised = raiseRubble(shot?.board ?? board, rowsForNight(night), (state.wideNext ? 2 : 1) + (state.lighter ?? 0), rng);
	const relief = state.builders * SIEGE_BUILDER_BLOCKS + (state.volley ?? 0) + (state.repairs ?? 0);
	// Resolve the breach before the harvest. The line just cleared can still pay the raiders.
	const breach = raised.overflow && !state.wallNext;
	if (breach && state.coins < 1) {
		return {
			state: { ...initialSiegeState({ nightShift: state.nightShift }), ...(state.runes ? { runes: state.runes } : {}), nights: state.nights, movesToNight: 0 },
			board: raised.board, night, stolen: 0, overflow: true,
		};
	}
	const stolen = breach ? 1 : 0;
	// Morning proceeds cannot rescue an empty purse during a breach.
	const interest = state.deposit ? state.deposit + 1 : 0;
	const delivery = state.route === 3 ? 3 : 0;
	return {
		state: { ...(state.lighter ? { lighter: state.lighter } : {}), ...(state.farmPay ? { farmPay: state.farmPay, farmRest: state.farmRest ?? 0 } : {}), ...(state.sturdy ? { sturdy: true } : {}), ...(state.archerRows ? { archerRows: state.archerRows } : {}), ...(state.runes ? { runes: state.runes } : {}), ...(state.bought ? { bought: state.bought } : {}), ...(state.charge === undefined ? {} : { charge: 0 }), ...(state.districts ? { districts: state.districts } : {}), nights: night, movesToNight: movesBetweenNights(night, state.nightShift), calmHands, wideNext: false, wallNext: !!state.sturdy && state.wallNext && !raised.overflow, coins: state.coins - stolen + interest + delivery + state.farms * farmIncome(state.nights), farms: state.farms, builders: state.builders, nightShift: state.nightShift },
		proceeds: interest + delivery, shot: shot?.removed ?? 0,
		board: relief > 0 ? clearBlocks(raised.board, relief).board : raised.board,
		night,
		stolen, overflow: false,
	};
}
