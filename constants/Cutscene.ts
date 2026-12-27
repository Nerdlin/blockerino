import type { Front } from "./CampFront";
import { KEEP_X, MARCH_MS, OPEN_MS, SPAWN_GAP_MS } from "./CampWorld";
import type { Party } from "./Raids";

// A few seconds of cinema in the world itself: black bars, the eye goes somewhere, one line of words. Each is shown once for
// its event and never again, not in a later reign either; a touch ends it. While it lasts nothing can hurt the rider or the
// walls. Pure: components/camp/Cutscene.tsx plays it.

export type CutId = `isle${1 | 2 | 3 | 4 | 5}` | `cave${1 | 2 | 3 | 4 | 5}` | "blood" | "brute" | "crown" | "colossus" | "freed";
export const CUTS: readonly CutId[] = ["isle1", "isle2", "isle3", "isle4", "isle5", "cave1", "cave2", "cave3", "cave4", "cave5", "blood", "brute", "crown", "colossus", "freed"];
export type Cut = {
	id: CutId; /** ms */ ms: number;
	/** the cells the eye goes along; without them it stays with whoever has it */ from?: number; to?: number;
	/** it is somewhere else at once, over a blink of black, and back the same way */ far?: boolean;
	/** the hour of the island stands still behind it */ held?: boolean;
	/** ms from its beginning that the world goes slowly */ slow?: number;
};
/** The blink of black at either end of a scene that is far away, and when the words come and go. */
export const BLINK_MS = 240, WORDS_IN = 420, WORDS_OUT = 380;
/** Of so many frames the world goes on in one while it is slowed. */
export const SLOW_BY = 3;

/** The landmark of every island stands behind the camp (siege-engine/scenery.ts): the eye goes past it, with the castle left to the side. */
export const isleCut = (island: number): Cut => ({ id: `isle${island}` as CutId, ms: 3600, from: KEEP_X + 12, to: KEEP_X + 34, far: true, held: true });
/** The sky goes red over the sea, or over the edge of the wood, while the first of them step out. */
export const bloodCut = (portal: number): Cut => ({ id: "blood", ms: 4000, from: portal - inward(portal) * 17, to: portal - inward(portal) * 7, far: true });
/** ms after the call: the red has begun to rise */
export const BLOOD_WAITS_MS = 1900;
export const bruteCut = (portal: number): Cut => ({ id: "brute", ms: 3400, from: portal + inward(portal) * 3, to: portal + inward(portal) * 6, far: true });
/** The last of them steps out of the dark, and the eye goes up to him. */
export const colossusCut = (portal: number): Cut => ({ id: "colossus", ms: 4000, from: portal + inward(portal) * 14, to: portal + inward(portal) * 4, far: true });
/** The heap of blocks lies still, and the land behind it is free. */
export const freedCut = (x: number): Cut => ({ id: "freed", ms: 4000, from: x, to: x + (x < KEEP_X ? 14 : -14) });
/** He is out, and the rock comes down behind him. */
export const caveCut = (island: number, rock: number): Cut => ({ id: `cave${island}` as CutId, ms: 3400, from: rock - 7, to: rock - 3 });
/** The thief bends down for the crown: the eye is with it already (HeroHit.gazeAt). */
export const crownCut: Cut = { id: "crown", ms: 3000, slow: 1500 };
const inward = (portal: number) => (portal < KEEP_X ? 1 : -1);

/** ms after the call that the first brute of a raid steps out of his portal, and on which side; null when none comes. */
export function bruteSteps(party: Party): { side: "west" | "east"; ms: number } | null {
	let first: { side: "west" | "east"; ms: number } | null = null;
	for (const side of ["west", "east"] as const) {
		const i = party[side].indexOf("brute");
		if (i < 0) continue;
		// as Invaders.tsx sends them out
		const ms = Math.round(OPEN_MS + i * Math.min(SPAWN_GAP_MS, 9000 / party[side].length)) + (side === "west" ? 0 : 300);
		if (ms < MARCH_MS && (!first || ms < first.ms)) first = { side, ms };
	}
	return first;
}

export const cutSeen = (front: Pick<Front, "scenes">, id: CutId) => !!front.scenes?.includes(id);
export const markCut = (front: Front, id: CutId): Front => cutSeen(front, id) ? front : { ...front, scenes: [...(front.scenes ?? []), id] };
/** What a rider keeps when he loses everything: what he has learned and what he has seen. */
export const remembered = (front: Front): Partial<Front> => ({ ...(front.taught ? { taught: true } : {}), ...(front.scenes?.length ? { scenes: front.scenes } : {}), ...(front.known?.length ? { known: front.known } : {}),
	// the war he has won stays won (Endless.ts)
	...(front.crowned || (front.colossus === 0 && (front.detonated && (front.island ?? 1) % 5 === 0 || front.coasts?.[5]?.cave)) ? { crowned: true as const } : {}) });

export type CutFrame = { /** the cell the eye is at, or -1 */ eye: number; /** black over the picture */ dark: boolean; words: boolean; slow: boolean; over: boolean };
/** The scene `t` ms after its beginning. */
export function cutAt(cut: Cut, t: number): CutFrame {
	const over = t >= cut.ms, first = cut.far ? BLINK_MS : 0, u = Math.max(0, Math.min(1, (t - first) / (cut.ms - 2 * first)));
	// it starts and stops softly
	const go = u * u * (3 - 2 * u), away = cut.from !== undefined && cut.to !== undefined && t >= first && !over;
	return {
		eye: away ? cut.from! + (cut.to! - cut.from!) * go : -1, over,
		dark: !!cut.far && (t < first || t >= cut.ms - BLINK_MS), words: t >= first + WORDS_IN && t < cut.ms - first - WORDS_OUT, slow: !over && t < (cut.slow ?? 0),
	};
}
