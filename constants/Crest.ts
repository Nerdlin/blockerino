import { createPersistedSetting } from "./PersistedSetting";

// The coat of arms of the realm: a field of two colours and a symbol on it. The player sets it in the pause menu
// (components/camp/CrestEditor.tsx), and the renderer paints it on the cloth and the shields of the world (siege-engine/crest.ts).

/** How the field is divided between its two colours. */
export const DIVISIONS = ["plain", "pale", "fess", "bend", "quarterly", "chevron", "cross", "saltire", "pallet", "bar", "paly", "chief"] as const;
export type Division = (typeof DIVISIONS)[number];

/** In the order of the cells of assets/camp/crest-symbols.png. */
export const SYMBOLS = ["tower", "sword", "swords", "axe", "bow", "crown", "stag", "wolf", "griffin", "horse", "boar", "raven", "tree", "leaf", "sun", "moon"] as const;
export type CrestSymbol = (typeof SYMBOLS)[number];

/** Dyed wool and old paint, no brighter than the roofs of the castle. */
export const TINCTURES = ["#CFC4A8", "#8A8F94", "#2E2C34", "#8C2F33", "#A8553A", "#B98A3E", "#4F6B45", "#2F5148", "#3B5A80", "#3A3E66", "#5E3E5C", "#6B4A35"] as const;

export type Crest = {
	division: Division; symbol: CrestSymbol;
	/** places in TINCTURES: the first colour of the field, the second one, the symbol */
	a: number; b: number; c: number;
};
export type CrestColor = "a" | "b" | "c";

/** The tower on blue that hung in the first camps. */
export const DEFAULT_CREST: Crest = { division: "plain", symbol: "tower", a: 8, b: 9, c: 0 };

export const writeCrest = ({ division, symbol, a, b, c }: Crest) => [division, symbol, a, b, c].join(" ");

/** What was stored, if it still makes sense. */
export function readCrest(raw: string): Crest | null {
	const [division, symbol, ...rest] = raw.split(" ");
	const colors = rest.map((n) => (/^\d{1,2}$/.test(n) ? Number(n) : -1));
	if (!DIVISIONS.includes(division as Division) || !SYMBOLS.includes(symbol as CrestSymbol)) return null;
	if (colors.length !== 3 || colors.some((n) => n < 0 || n >= TINCTURES.length)) return null;
	return { division: division as Division, symbol: symbol as CrestSymbol, a: colors[0], b: colors[1], c: colors[2] };
}

/** Empty until the player has made one of their own. */
export const crestSetting = createPersistedSetting<string>("SIEGE_CREST", "", (raw) => (readCrest(raw) ? raw : null));
export const crestOf = (raw: string): Crest => readCrest(raw) ?? DEFAULT_CREST;

/** Which of the two colours lies at a point of the field, 0..1 across and down. */
export function fieldAt(division: Division, u: number, v: number): 0 | 1 {
	const x = Math.abs(u - .5);
	const second = {
		plain: false,
		pale: u >= .5,
		fess: v >= .5,
		bend: v > u,
		quarterly: u >= .5 !== v >= .5,
		chevron: v > .38 + x * .9 && v < .68 + x * .9,
		cross: x < .13 || Math.abs(v - .5) < .11,
		saltire: Math.abs(u - v) < .14 || Math.abs(u + v - 1) < .14,
		pallet: x < .19,
		bar: Math.abs(v - .5) < .18,
		paly: Math.floor(u * 4) % 2 === 1,
		chief: v < .3,
	}[division];
	return second ? 1 : 0;
}

/** The one before or after in a ring. */
export const turn = <T,>(list: readonly T[], at: T, by: 1 | -1): T => list[(list.indexOf(at) + by + list.length) % list.length];

const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
export const tincture = (n: number): [number, number, number] => rgb(TINCTURES[n]);
const light = (n: number) => { const [r, g, b] = tincture(n); return r * .3 + g * .55 + b * .15; };
/** Can the symbol be told from this colour a long way off? */
export const readable = (symbol: number, field: number) => Math.abs(light(symbol) - light(field)) >= 45;

/** The next colour in the ring. */
export const recolor = (crest: Crest, which: CrestColor): Crest => ({ ...crest, [which]: (crest[which] + 1) % TINCTURES.length });

/** The dice: any field and any symbol, but the symbol is always seen on both of the colours under it. */
export function randomCrest(random: () => number = Math.random): Crest {
	const pick = <T,>(list: readonly T[]) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];
	const all = TINCTURES.map((_, i) => i);
	const a = pick(all), c = pick(all.filter((n) => readable(n, a)));
	const b = pick(all.filter((n) => n !== a && readable(c, n)));
	return { division: pick(DIVISIONS), symbol: pick(SYMBOLS), a, b, c };
}
