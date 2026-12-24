// Small looping pictures of our own, drawn from rows of letters (16 x 16) and moved by code, for PixelLoop.
// Each one rests most of the time and moves briefly, so a screen never looks busy; frame 0 is the still picture.

export type Grid = (string | null)[][];
export interface PixelAnim { frames: Grid[]; timing: number[] }

const paint = (rows: string[], inks: Record<string, string>): Grid =>
	Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => inks[rows[y]?.[x] ?? "."] ?? null));

const copy = (grid: Grid): Grid => grid.map((row) => [...row]);

/** A light that crosses the metal from the upper left: the inks named in `bright` turn lighter under it. */
const glint = (grid: Grid, at: number, bright: Record<string, string>): Grid =>
	grid.map((row, y) => row.map((ink, x) => (ink && bright[ink] && (x + y === at || x + y === at - 1) ? bright[ink] : ink)));

/** A four-pointed spark; `size` 0 is one pixel. */
const spark = (grid: Grid, x: number, y: number, size: number, ink = "#ffffff"): Grid => {
	const next = copy(grid);
	const put = (px: number, py: number, tone: string) => { if (next[py]?.[px] !== undefined) next[py][px] = tone; };
	put(x, y, ink);
	for (let step = 1; step <= size; step++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + dx * step, y + dy * step, step === 1 ? "#fff6c2" : "#ffd84a");
	return next;
};

const GOLD = { o: "#4a2a06", d: "#b87608", g: "#f5b50c", l: "#ffd03a", h: "#ffeb8a" };
const SHINE = { [GOLD.d]: "#f5b50c", [GOLD.g]: "#fff2a8", [GOLD.l]: "#ffffff", [GOLD.h]: "#ffffff" };

/** A light sweeps across once, leaves a spark behind and everything rests for a few seconds. */
function shining(base: Grid, sparkAt: [number, number], rest: number): PixelAnim {
	const sweep = [6, 9, 12, 15, 18, 21, 24].map((at) => glint(base, at, SHINE));
	const sparks = [0, 1, 2, 1].map((size) => spark(base, sparkAt[0], sparkAt[1], size));
	return { frames: [base, ...sweep, ...sparks], timing: [rest, ...sweep.map(() => 70), 90, 90, 140, 90] };
}

export const cup = shining(paint([
	"................",
	"...oooooooooo...",
	"oooohhllgggdoooo",
	"o.ohhllggggddo.o",
	"o.ohllgggggddo.o",
	"oo.ohlggggddo.oo",
	".ooohlgggggdooo.",
	"....ohlgggdo....",
	".....ohggdo.....",
	"......olgo......",
	"......ogdo......",
	".....ohgddo.....",
	"....oooooooo....",
	"...ohllggggdo...",
	"...oddddddddo...",
	"...oooooooooo...",
], GOLD), [12, 3], 3800);

export const coin = shining(paint([
	"................",
	".....oooooo.....",
	"...ooglllggoo...",
	"..ohlgggggggdo..",
	"..olggddddggdo..",
	".ohggdhhlgdggdo.",
	".olggdhlggdggdo.",
	".olggdlgggdggdo.",
	".olggdlgggdggdo.",
	".ogggdggggdggdo.",
	".oggggddddgggdo.",
	"..oggggggggddo..",
	"..odggggggdddo..",
	"...ooddddddoo...",
	".....oooooo.....",
], GOLD), [12, 3], 4600);

export const key = shining(paint([
	"................",
	"................",
	"...oooo.........",
	"..ohllgo........",
	".ohloogdo.......",
	".olo..ogdoooooo.",
	".olo..ogllllgggo",
	".ogo..ogdddddddo",
	".ogdooddoogoodo.",
	"..ogddgo.odo.oo.",
	"...oooo..ooo....",
], GOLD), [4, 3], 5200);

const WOOD = { o: "#2c1608", w: "#8b5a2b", L: "#b07a3f", d: "#5c3a1a", b: "#f5b50c", B: "#ffeb8a", k: "#3a2408" };
const BIG = { o: "#3a2404", w: "#b8860b", L: "#e0ac1c", d: "#7a5a00", b: "#fff3b0", B: "#ffffff", k: "#5c3a1a" };

const CHEST_LID = [
	"...oooooooooo...",
	"..oLLLLBbLLLLo..",
	".oLwwwwBbwwwwdo.",
	".owwwwwBbwwwwdo.",
	".oooooobbooooooo",
];
const CHEST_BODY = [
	".obbbbbBBbbbbbo.",
	".owwwwbkkbwwwdo.",
	".owwwwbbkbwwwdo.",
	".owwwwwBbwwwwdo.",
	".owwwwwBbwwwwdo.",
	".oddddwBbwddddo.",
	".oooooooooooooo.",
];

function chest(inks: Record<string, string>): PixelAnim {
	const blank = "................";
	const closed = [blank, blank, blank, ...CHEST_LID, ...CHEST_BODY, blank];
	// the lid lifts by one row and by two: the light inside shows
	const crack = [blank, blank, ...CHEST_LID, "..yYYYYYYYYYYy..", ...CHEST_BODY, blank];
	const rest = paint(closed, inks);
	const glow = paint(crack, { ...inks, y: "#ffb52e", Y: "#fff6c2" });
	// it rocks on its bottom edge: the upper rows lean a pixel
	const lean = (side: number): Grid => rest.map((row, y) => (y < 8 ? row.map((_, x) => row[x - side] ?? null) : [...row]));
	return {
		frames: [rest, lean(-1), rest, lean(1), rest, lean(-1), rest, glow, spark(spark(glow, 2, 3, 1), 13, 1, 0), spark(spark(glow, 2, 3, 0), 13, 2, 1), glow],
		timing: [2600, 90, 70, 90, 70, 90, 180, 130, 160, 160, 130],
	};
}

export const chestSmall = chest(WOOD);
export const chestBig = chest(BIG);

const ICE = { w: "#ffffff", a: "#bae6fd", b: "#7dd3fc", c: "#38bdf8" };
const flake = paint([
	"................",
	".......a........",
	".....a.b.a......",
	"......aba.......",
	"..a....b....a...",
	"...b...b...b....",
	".a..b..b..b..a..",
	"..ab.b.c.b.ba...",
	".....ccwcc......",
	"..ab.b.c.b.ba...",
	".a..b..b..b..a..",
	"...b...b...b....",
	"..a....b....a...",
	"......aba.......",
	".....a.b.a......",
	".......a........",
], ICE);
/** A winter star: it brightens from the middle to the tips and fades back. */
function brighter(reach: number): Grid {
	return flake.map((row, y) => row.map((ink, x) => (ink && Math.max(Math.abs(x - 7), Math.abs(y - 8)) <= reach ? (ink === ICE.c ? "#bae6fd" : "#ffffff") : ink)));
}
export const snowflake: PixelAnim = {
	frames: [flake, brighter(1), brighter(3), brighter(5), brighter(7), brighter(3), spark(flake, 13, 2, 1, "#ffffff")],
	timing: [2400, 130, 130, 130, 220, 130, 220],
};

const BUBBLE = [
	"................",
	"..oooooooooooo..",
	".occcccccccccco.",
	".ocaaaaaaaaaabo.",
	".ocaaaaaaaaaabo.",
	".ocaaaaaaaaaabo.",
	".ocaaaaaaaaaabo.",
	".ocaaaaaaaaaabo.",
	".ocaaaaaaaaaabo.",
	".obbbbbbbbbbbbo.",
	"..ooooaaoooooo..",
	".....oabo.......",
	".....obo........",
	".....oo.........",
];
const bubble = paint(BUBBLE, { o: "#0b3a57", a: "#38bdf8", b: "#0369a1", c: "#bae6fd" });
/** Three dots, one hopping after another: someone has written. */
function dots(raised: number): Grid {
	const next = copy(bubble);
	[4, 7, 10].forEach((x, index) => {
		const y = index === raised ? 4 : 5;
		for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) next[y + dy][x + dx] = dy ? "#e0f2fe" : "#ffffff";
	});
	return next;
}
export const chatSignal: PixelAnim = { frames: [dots(-1), dots(0), dots(1), dots(2)], timing: [1800, 160, 160, 160] };
