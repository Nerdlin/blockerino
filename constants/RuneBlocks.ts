import { type Board, BoardBlockType, type ClearedLines } from "./Board";
import type { Color } from "./Color";
import type { Rune } from "./Runes";

// Rune blocks of the sortie: now and then a block that lies on the board wakes with the sign of an element. A line through it
// gives one shard of that element for the camp (Runes.ts), three of them in one sortie. The colour is the mark, as with the
// gems of the levels: so it goes up with the rubble, into the save and back by itself. Worklets: the board lives there.

export const RUNE_COLORS: Readonly<Record<Rune, Color>> = {
	fire: { r: 226, g: 88, b: 35 }, ice: { r: 91, g: 184, b: 233 }, bolt: { r: 142, g: 108, b: 238 }, gold: { r: 232, g: 178, b: 49 },
};
const KINDS: readonly Rune[] = ["fire", "ice", "bolt", "gold"];
export function runeOf(color: Color): Rune | null {
	"worklet";
	for (const kind of KINDS) { const c = RUNE_COLORS[kind]; if (c.r === color.r && c.g === color.g && c.b === color.b) return kind; }
	return null;
}

/** Shards of one sortie, and how many blocks may be awake at once. */
export const RUNES_A_RUN = 3, AWAKE_MOST = 2;
/** Moves from one waking to the next; whoever has the doctrine of the runes waits less (Doctrines.ts). */
export const WAKES = { least: 5, spread: 3, master: 3 } as const;
/** `wait`: moves until the next one wakes; `won`: what this sortie has earned so far; `haste`: percent sooner, from the towers. */
export type RuneRun = { wait: number; won: Rune[]; master?: boolean; haste?: number };
export function freshRunes(master = false, haste = 0): RuneRun {
	"worklet";
	return { wait: master ? 3 : 4, won: [], ...(master ? { master: true } : {}), ...(haste > 0 ? { haste } : {}) };
}

/** The runes in the lines that have just been cleared. Their colour is wiped, so that nobody counts them again. */
export function harvestRunes(board: Board, cleared: ClearedLines): Rune[] {
	"worklet";
	const found: Rune[] = [];
	for (let y = 0; y < board.length; y++) for (let x = 0; x < board.length; x++) {
		if (!cleared.rows.includes(y) && !cleared.columns.includes(x)) continue;
		const rune = runeOf(board[y][x].color);
		if (!rune) continue;
		found.push(rune);
		board[y][x].color = { r: 0, g: 0, b: 0 };
	}
	return found;
}
export function awake(board: Board): number {
	"worklet";
	let n = 0;
	for (const row of board) for (const cell of row) if (cell.blockType === BoardBlockType.FILLED && runeOf(cell.color)) n++;
	return n;
}
/** One move is over: what it has won, and whether another block wakes. The board is changed in place, as the move itself does it. */
export function runeMove(run: RuneRun, board: Board, won: Rune[], rng: () => number = Math.random): RuneRun {
	"worklet";
	// with haste a move counts for more than one; kept to hundredths, so nothing drifts
	const all = run.won.concat(won).slice(0, RUNES_A_RUN), wait = Math.round((run.wait - 1) * 100 - (run.haste ?? 0)) / 100;
	const next = { ...run, won: all };
	if (wait > 0) return { ...next, wait };
	const lit = awake(board);
	if (all.length + lit >= RUNES_A_RUN || lit >= AWAKE_MOST) return { ...next, wait: 1 };
	// a block in the line that is nearest to being full: a sign nobody can reach is no fun
	let best = -1, y0 = -1, x0 = -1;
	const n = board.length;
	for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
		const cell = board[y][x];
		if (cell.blockType !== BoardBlockType.FILLED || runeOf(cell.color)) continue;
		let row = 0, column = 0;
		for (let i = 0; i < n; i++) { if (board[y][i].blockType === BoardBlockType.FILLED) row++; if (board[i][x].blockType === BoardBlockType.FILLED) column++; }
		const worth = Math.max(row, column) + rng() * 2;
		if (worth > best) { best = worth; y0 = y; x0 = x; }
	}
	if (y0 < 0) return { ...next, wait: 1 };
	board[y0][x0].color = { ...RUNE_COLORS[KINDS[Math.min(KINDS.length - 1, Math.floor(rng() * KINDS.length))]] };
	// what the last move had over counts for the next wait
	return { ...next, wait: Math.round(((run.master ? WAKES.master : WAKES.least + Math.floor(rng() * WAKES.spread)) + wait) * 100) / 100 };
}
