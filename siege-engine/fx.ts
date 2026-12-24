// What just happened in the scene, for everything that only shows or sounds: sparks, a shake, a hoof on stone. The rules
// of the game never listen here, so losing an event changes nothing but the look.

export type HoofGait = "walk" | "trot" | "gallop";
export type Surface = "grass" | "stone" | "wood" | "snow" | "cave";

/** `x` is always in cells of the world (constants/CampWorld.ts). */
export type SiegeFx =
	| { t: "hoof"; x: number; gait: HoofGait; surface: Surface; gain: number }
	| { t: "arrowLoose"; x: number; toX: number; flightMs: number }
	| { t: "arrowHit"; x: number }
	/** `vel` 1 at the first bounce, less at the next ones */ | { t: "coinBounce"; x: number; vel: number }
	| { t: "coinPick"; x: number }
	/** a coin settles in the purse, the n-th of a handful */ | { t: "purse"; n: number }
	/** a paid coin lands in slot `n` of the price, `row` cells from the top */ | { t: "coinSlot"; x: number; row: number; n: number }
	| { t: "wallBlow"; x: number; breach: boolean }
	/** virtual pixels */ | { t: "shake"; px: number }
	/** 0 is silence, 0.3 the loudest */ | { t: "rumble"; level: number }
	| { t: "hammer"; x: number; kind: "build" | "chop" }
	/** somebody takes up a tool, a shield or a sword */ | { t: "spark"; x: number }
	/** a building grows by a step, `w` cells wide */ | { t: "raise"; x: number; w: number }
	/** a tree `h` cells high goes over, eastward with `way` 1 */ | { t: "treeFall"; x: number; h: number; way: 1 | -1 }
	| { t: "chest"; x: number; row: number }
	| { t: "nightFalls"; night: number; blood: boolean }
	/** the cave: a core opens, an incubator comes down, the sea mouth bubbles */ | { t: "caveOpen" | "caveBreak" | "ooze"; x: number };

type Handler = (e: SiegeFx) => void;
const handlers = new Set<Handler>();

export function emitFx(e: SiegeFx) {
	for (const handler of [...handlers]) handler(e);
}

/** Returns the way to stop listening. */
export function onFx(handler: Handler): () => void {
	handlers.add(handler);
	return () => void handlers.delete(handler);
}
