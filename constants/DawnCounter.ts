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

const OUTLINE = 0x2a1b36, NIGHT = [0xb9bfe6, 0x969dce, 0x767cb0], GOLD = [0xfff0b8, 0xffcf5e, 0xe8973c], FLASH = 0xffffff, WARM = 0xffd98c;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (v: number) => 1 - (1 - clamp(v)) ** 3;
const hash = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const shade = (colors: number[], y: number) => colors[y < 3 ? 0 : y < 6 ? 1 : 2];

export const dawnLength = (moment: Pick<DawnMoment, "from">, still: boolean) => (still ? DAWN.stillLength : moment.from === null ? DAWN.greetLength : DAWN.length);

/** The picture at a moment. `room` is how many pixels the number may take across; a long number is drawn in small squares. */
export function dawnFrame({ from, to }: Pick<DawnMoment, "from" | "to">, ms: number, room: number, still: boolean): DawnFrame {
	const length = dawnLength({ from }, still);
	if (ms < 0 || ms >= length) return { alpha: 0, dots: [] };
	const size = Math.max(numeralWidth(to), from ? numeralWidth(from) : 0) * 2 > room ? 1 : 2;
	const dots: DawnDot[] = [];
	const greeting = from === null;
	const change = still || greeting ? 1 : clamp((ms - DAWN.bell) / DAWN.change);
	const since = still ? 0 : greeting ? ms - DAWN.appear : ms - DAWN.bell;
	const out = still ? 0 : clamp((ms - (length - (DAWN.length - DAWN.fadeFrom))) / (DAWN.length - DAWN.fadeFrom));
	const alpha = still ? 1 : easeOut(ms / DAWN.appear) * (1 - out);
	const lift = still ? 0 : Math.round(4 * (1 - easeOut(ms / DAWN.appear)) - 3 * out);

	const wide = numeralWidth(to) * size, tall = GLYPH_ROWS * size;
	// the light behind the number: strong when the bell rings, then a calm breath
	if (since >= 0) {
		const power = still ? 0.5 : easeOut(since / 160) * (0.45 + 0.55 * Math.exp(-since / 420) + 0.06 * Math.sin(since / 420));
		for (let ring = 3; ring >= 1; ring--) {
			const rx = wide / 2 + 5 * ring, ry = tall / 2 + 4 * ring;
			for (let y = -ry; y < ry; y += 2) {
				const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((y + 1) / ry) ** 2)));
				if (half > 0) dots.push({ x: -half, y: Math.round(tall / 2 + y) + lift, w: half * 2, h: 2, color: WARM, alpha: 0.13 * power });
			}
		}
		// two rays run from the number along the horizon
		const reach = Math.round((still ? 1 : easeOut(since / 620)) * 26);
		for (const side of [-1, 1]) {
			const start = Math.round(wide / 2) + 6, y = Math.floor(tall / 2) + lift;
			for (let i = 0; i < reach; i += 2) dots.push({ x: side > 0 ? start + i : -start - i - 2, y, w: 2, h: i < 8 ? 2 : 1, color: i < 8 ? GOLD[1] : WARM, alpha: 1 - i / 28 });
			if (reach > 6) dots.push({ x: side > 0 ? start - 3 : -start + 1, y, w: 2, h: 2, color: GOLD[0], alpha: 1 });
		}
	}

	// the squares themselves: the old number goes out and the new one lights up from the bottom, square by square
	const turn = (x: number, y: number) => 0.62 * (1 - y / (GLYPH_ROWS - 1)) + 0.2 * hash(x, y);
	const lit = [
		...(from && change < 1 ? numeralCells(from).filter((c) => change <= turn(c.x, c.y)).map((c) => ({ ...c, color: shade(NIGHT, c.y) })) : []),
		...(change > 0 ? numeralCells(to).filter((c) => change >= 1 || change > turn(c.x, c.y)).map((c) => ({ ...c, color: change < 1 && change - turn(c.x, c.y) < 0.18 ? FLASH : shade(GOLD, c.y) })) : []),
	].sort((a, b) => a.y - b.y || a.x - b.x);
	const runs: DawnDot[] = [];
	for (const c of lit) {
		const last = runs[runs.length - 1], x = c.x * size, y = c.y * size + lift;
		if (last && last.y === y && last.color === c.color && last.x + last.w === x) last.w += size;
		else runs.push({ x, y, w: size, h: size, color: c.color, alpha: 1 });
	}
	for (const r of runs) dots.push({ x: r.x - 1, y: r.y - 1, w: r.w + 2, h: r.h + 2, color: OUTLINE, alpha }); // goes out faster, or it would show through the squares
	dots.push(...runs);

	// sparks thrown up by the bell
	if (!still && !greeting && since >= 0 && since < 1500) {
		for (let i = 0; i < 18; i++) {
			const life = 700 + 700 * hash(i, 1), t = since / 1000;
			if (since >= life) continue;
			const x = (hash(i, 2) - 0.5) * wide + (hash(i, 3) - 0.5) * 46 * t, y = tall * hash(i, 4) - (22 + 26 * hash(i, 5)) * t + 30 * t * t;
			dots.push({ x: Math.round(x), y: Math.round(y), w: i % 4 ? 1 : 2, h: i % 4 ? 1 : 2, color: GOLD[Math.min(2, Math.floor((since / life) * 3))], alpha: since < life * 0.6 ? 1 : (1 - since / life) / 0.4 });
		}
	}
	return { alpha, dots };
}
