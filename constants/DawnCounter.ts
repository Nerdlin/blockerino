// The day counter that hangs in the sky for a few seconds every morning of the Siege. Only numbers and rectangles here:
// the WebGL scene and the plain one draw the same frame. The letters are our own, two pixels to a stroke, like the blocks.

/** Milliseconds from the first light. The bell and the change of the number fall on the same moment. */
export const DAWN = { appear: 350, bell: 1250, change: 520, fadeFrom: 5000, length: 5600, stillLength: 3500, greetLength: 3200 } as const;

const LETTERS: Record<string, string[]> = {
	I: ["####", ".##.", ".##.", ".##.", ".##.", ".##.", ".##.", ".##.", "####"],
	V: ["###....###", ".##....##.", ".##....##.", ".##....##.", "..##..##..", "..##..##..", "...####...", "...####...", "....##...."],
	X: ["###....###", ".##....##.", "..##..##..", "...####...", "....##....", "...####...", "..##..##..", ".##....##.", "###....###"],
	L: ["####...", ".##....", ".##....", ".##....", ".##....", ".##....", ".##....", ".##..##", "#######"],
	C: ["..#####", ".##..##", "##.....", "##.....", "##.....", "##.....", "##.....", ".##..##", "..#####"],
	D: ["######..", ".##..##.", ".##...##", ".##...##", ".##...##", ".##...##", ".##...##", ".##..##.", "######.."],
	M: ["###....###", ".##....##.", ".###..###.", ".########.", ".##.##.##.", ".##.##.##.", ".##....##.", ".##....##.", "###....###"],
};
export const GLYPH_ROWS = 9;
const GAP = 2;

export function roman(day: number): string {
	let out = "";
	for (const [value, letters] of [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]] as const) {
		out += letters.repeat(Math.floor(day / value));
		day %= value;
	}
	return out;
}

/** Filled squares of a number, x counted from its middle. */
export function numeralCells(text: string): { x: number; y: number }[] {
	const cells: { x: number; y: number }[] = [];
	let at = -Math.floor(numeralWidth(text) / 2);
	for (const letter of text) {
		const rows = LETTERS[letter];
		rows.forEach((row, y) => [...row].forEach((c, x) => c === "#" && cells.push({ x: at + x, y })));
		at += rows[0].length + GAP;
	}
	return cells;
}
export function numeralWidth(text: string): number {
	return [...text].reduce((sum, letter) => sum + LETTERS[letter][0].length + GAP, -GAP);
}

/** What the morning shows: the day that ended (none when the player has just come in) and the day that begins. */
export type DawnMoment = { from: string | null; to: string; start: number };
export type DawnDot = { x: number; y: number; w: number; h: number; color: number; alpha: number };
/** Rectangles around the middle of the top edge of the number, in whole pixels of the picture. */
export type DawnFrame = { alpha: number; dots: DawnDot[] };

/** the number is a dark mark on the morning sky, as if inked there; the day that has ended is a shade paler */
export const INK = 0x15111c, FADED = 0x3a3448;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (v: number) => 1 - (1 - clamp(v)) ** 3;
const hash = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };

export const dawnLength = (moment: Pick<DawnMoment, "from">, still: boolean) => (still ? DAWN.stillLength : moment.from === null ? DAWN.greetLength : DAWN.length);

/** The picture at a moment. `room` is how many pixels the number may take across; a long number is drawn in small squares. */
export function dawnFrame({ from, to }: Pick<DawnMoment, "from" | "to">, ms: number, room: number, still: boolean, /** pixels to a square, where there is room for them */ square = 2): DawnFrame {
	const length = dawnLength({ from }, still);
	if (ms < 0 || ms >= length) return { alpha: 0, dots: [] };
	const size = Math.max(numeralWidth(to), from ? numeralWidth(from) : 0) * square > room ? square - 1 : square;
	const dots: DawnDot[] = [];
	const greeting = from === null;
	const change = still || greeting ? 1 : clamp((ms - DAWN.bell) / DAWN.change);
	const out = still ? 0 : clamp((ms - (length - (DAWN.length - DAWN.fadeFrom))) / (DAWN.length - DAWN.fadeFrom));
	const alpha = still ? 1 : easeOut(ms / DAWN.appear) * (1 - out);
	const lift = still ? 0 : Math.round((2 * (1 - easeOut(ms / DAWN.appear)) - 1.5 * out) * square);

	// the squares themselves: the old number goes and the new one comes from the bottom, square by square
	const turn = (x: number, y: number) => 0.62 * (1 - y / (GLYPH_ROWS - 1)) + 0.2 * hash(x, y);
	const lit = [
		...(from && change < 1 ? numeralCells(from).filter((c) => change <= turn(c.x, c.y)).map((c) => ({ ...c, color: FADED })) : []),
		...(change > 0 ? numeralCells(to).filter((c) => change >= 1 || change > turn(c.x, c.y)).map((c) => ({ ...c, color: INK })) : []),
	].sort((a, b) => a.y - b.y || a.x - b.x);
	const runs: DawnDot[] = [];
	for (const c of lit) {
		const last = runs[runs.length - 1], x = c.x * size, y = c.y * size + lift;
		if (last && last.y === y && last.color === c.color && last.x + last.w === x) last.w += size;
		else runs.push({ x, y, w: size, h: size, color: c.color, alpha: 1 });
	}
	dots.push(...runs);
	return { alpha, dots };
}
