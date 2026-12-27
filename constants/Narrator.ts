// The herald: a few short lines at the great moments of the Siege, in the language of the app. He never talks over himself, a
// weightier line cuts a lighter one short, and none comes twice in quick succession. The sound of it: siege-engine/audio/director.ts.

export type Line = "isle" | "blood" | "winter" | "breach" | "cave" | "crown" | "dawn" | "brute" | "pact" | "crypt" | "colossus" | "triumph";
export const LINES: readonly Line[] = ["isle", "blood", "winter", "breach", "cave", "crown", "dawn", "brute", "pact", "crypt", "colossus", "triumph"];
/** How much it matters, and how many seconds it is not said again. */
export const RULES: Readonly<Record<Line, { weight: number; rest: number }>> = {
	isle: { weight: 2, rest: 20 }, blood: { weight: 3, rest: 60 }, winter: { weight: 1, rest: 60 }, breach: { weight: 4, rest: 45 },
	cave: { weight: 4, rest: 30 }, crown: { weight: 5, rest: 20 }, dawn: { weight: 2, rest: 60 }, brute: { weight: 3, rest: 60 },
	pact: { weight: 2, rest: 20 }, crypt: { weight: 3, rest: 60 }, colossus: { weight: 4, rest: 60 }, triumph: { weight: 5, rest: 20 },
};
/** May `line` be said now? `last`: when each was begun; `speaking`: the one that is being said and when it ends. Seconds. */
export function maySay(line: Line, now: number, last: Partial<Record<Line, number>>, speaking?: { line: Line; until: number }): boolean {
	const before = last[line];
	if (before !== undefined && now - before < RULES[line].rest) return false;
	return !speaking || now >= speaking.until || RULES[line].weight > RULES[speaking.line].weight;
}
