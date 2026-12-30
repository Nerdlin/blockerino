// What just happened in the scene, for everything that only shows or sounds: sparks, a shake, a hoof on stone. The rules
// of the game never listen here, so losing an event changes nothing but the look.

import type { SkillKind } from "@/constants/HeroSkill";
import type { Rune } from "@/constants/Runes";

export type HoofGait = "walk" | "trot" | "gallop";
export type Surface = "grass" | "stone" | "wood" | "snow" | "cave";

/** `x` is always in cells of the world (constants/CampWorld.ts). */
export type SiegeFx =
	| { t: "hoof"; x: number; gait: HoofGait; surface: Surface; gain: number }
	| { t: "arrowLoose"; x: number; toX: number; flightMs: number }
	| { t: "arrowHit"; x: number; magic?: boolean }
	/** `vel` 1 at the first bounce, less at the next ones */ | { t: "coinBounce"; x: number; vel: number }
	| { t: "coinPick"; x: number }
	| { t: "paid"; x: number }
	/** a coin settles in the purse, the n-th of a handful */ | { t: "purse"; n: number }
	/** a paid coin lands in slot `n` of the price, `row` cells from the top */ | { t: "coinSlot"; x: number; row: number; n: number }
	/** `wood` a palisade, `out` the side the blow came from */ | { t: "wallBlow"; x: number; breach: boolean; wood?: boolean; tentacle?: boolean; out?: 1 | -1 }
	/** a blow that finds a body: a sword, a spear, the teeth of the wolf */ | { t: "clash"; x: number; by: "blade" | "spear" | "bite" }
	/** a raider rears back before he leaps at the rider */ | { t: "snarl"; x: number }
	/** a deer runs for its life, said again with every bound */ | { t: "bolting"; x: number }
	/** a bow, a hammer or a scythe struck out of somebody's hands lands on the road */ | { t: "toolFall"; x: number }
	/** virtual pixels */ | { t: "shake"; px: number }
	/** 0 is silence, 0.3 the loudest */ | { t: "rumble"; level: number }
	| { t: "hammer"; x: number; kind: "build" | "chop" }
	/** somebody takes up a tool, a shield or a sword */ | { t: "spark"; x: number }
	/** a building grows by a step, `w` cells wide */ | { t: "raise"; x: number; w: number }
	/** a tree `h` cells high goes over, eastward with `way` 1 */ | { t: "treeFall"; x: number; h: number; way: 1 | -1 }
	| { t: "chest"; x: number; row: number }
	| { t: "nightFalls"; night: number; blood: boolean }
	/** the last light: three slow strokes call everybody behind the walls */ | { t: "duskBell" }
	/** a portal is broken, and what lived behind it roars */ | { t: "wrath" }
	/** the cave: a core opens, an incubator comes down, the sea mouth bubbles */ | { t: "caveOpen" | "caveBreak" | "ooze"; x: number }
	/** a brute throws a rock, it flies `flightMs` to `toX` */ | { t: "stoneThrow"; x: number; toX: number; flightMs: number }
	/** the rock bursts, `row` cells from the top (the ground without it) */ | { t: "stoneHit"; x: number; row?: number }
	/** the brute spits out small raiders */ | { t: "spit"; x: number }
	/** a flyer takes hold of somebody, `row` cells from the top */ | { t: "grab"; x: number; row: number }
	/** a beat of great wings sweeps the dust and leaves towards `dir` */ | { t: "wingBeat"; x: number; dir: 1 | -1 }
	/** the long war horn */ | { t: "horn"; x: number }
	/** a fish leaps out of the water by the bank */ | { t: "splash"; x: number }
	/** a flock bursts out of the crowns at `x` */ | { t: "flush"; x: number }
	/** a spear breaks */ | { t: "spearBreak"; x: number }
	/** the heavy ballista looses its bolt */ | { t: "bolt"; x: number; toX: number; flightMs: number }
	/** the shock wave out of a cave mouth, mostly towards `dir` */ | { t: "caveBlast"; x: number; dir: 1 | -1 }
	/** rocks fall and close the mouth, `w` cells wide */ | { t: "collapse"; x: number; w: number }
	/** a beast crops the grass */ | { t: "graze"; x: number }
	/** the golden shield goes up */ | { t: "aegis"; x: number }
	/** a jet of fire along the ground */ | { t: "breath"; x: number; toX: number; ms: number }
	/** voices without words: the alarm at a breach, archers who answer a volley, builders who are done, the rider himself, and quiet village greetings/chatter */ | { t: "shout"; x: number; who: "alarm" | "archers" | "builders" | "rider" | "greet" | "chatter" }
	/** quiet daytime craft sounds by zone: distant workshop anvil, farm scythe swish, bowstring creak */ | { t: "craft"; x: number; kind: "anvil" | "scythe" | "bow" }
	/** the skill of the rider: at `x`, the dash as far as `toX`; it goes on for `ms` */ | { t: "skill"; kind: SkillKind; x: number; toX: number; ms: number }
	/** a rune at work: on whoever it has hit, or `up` cells over the road at the building it is set into; `set` when it has just been put there */ | { t: "rune"; kind: Rune; x: number; up?: number; set?: boolean }
	/** lightning goes from one to the next along the road */ | { t: "arc"; x: number; toX: number }
	/** a wall flares up and blinds whoever stands at its gate */ | { t: "flare"; x: number }
	/** a stroke of lightning comes down at `x`; without it only the clouds light up */ | { t: "thunder"; x?: number }
	/** something stirs in a cursed place, `row` cells over the road; `loud` when a nest breaks */ | { t: "curse"; x: number; up: number; loud?: boolean }
	/** the wolf leaps at somebody */ | { t: "pounce"; x: number; dir: 1 | -1 }
	/** sparks from under the hooves of the fire horse, going `dir` */ | { t: "hoofFire"; x: number; dir: 1 | -1 }
	/** the ship's bell calls the crew */ | { t: "bell"; x: number }
	/** the sail falls open from its yard */ | { t: "sailFalls"; x: number }
	/** she casts off: the ropes and the water along her side */ | { t: "castOff"; x: number }
	/** the catapult lets go: a rock for the wall, or a barrel of fire */ | { t: "catapult"; x: number; toX: number; flightMs: number }
	/** the barrel bursts and the ground goes on burning */ | { t: "fireBurst"; x: number }
	/** the horse blows after a hard ride */ | { t: "snort"; x: number }
	/** another horse is under him */ | { t: "neigh"; x: number }
	/** the same for a beast that has no whinny */ | { t: "growl"; x: number }
	/** the scaffold is off: a building stands, or stands higher */ | { t: "built"; x: number }
	/** one spark left behind the flying crown, `h` cells over the road */ | { t: "crownSpark"; x: number; h: number }
	/** the crown rolls over the stones; it is on his head again */ | { t: "crownFall" | "crownUp"; x: number }
	/** a hermit gets up behind the rider, or climbs down */ | { t: "seat"; x: number }
	/** the fuse of the bomb burns, said again for as long as it does */ | { t: "fuse"; x: number }
	/** a heavy cart on the road, said again for as long as it rolls */ | { t: "wheels"; x: number }
	/** a price that cannot be paid: the purse is shaken, and there is little in it */ | { t: "denied"; x: number }
	/** a blow on a portal */ | { t: "riftHit"; x: number }
	/** a raider is down; `big` a brute */ | { t: "foeDown"; x: number; big: boolean }
	/** through the blue portal */ | { t: "teleport"; x: number }
	/** the statue in the wood wakes */ | { t: "bless"; x: number }
	/** the cave is gone, or the war is won; the crown is lost */ | { t: "victory" | "defeat" };

type Handler = (e: SiegeFx) => void;
const handlers = new Set<Handler>(), players = new Set<Handler>();

export function emitFx(e: SiegeFx) {
	for (const handler of [...handlers, ...players]) handler(e);
}

/** For a figure of the scene that moves with what it has just done, an archer with his arrow: it does not count as a renderer. */
export function watchFx(handler: Handler): () => void {
	players.add(handler);
	return () => void players.delete(handler);
}

/** Returns the way to stop listening. */
export function onFx(handler: Handler): () => void {
	handlers.add(handler);
	return () => void handlers.delete(handler);
}

/** Whether a renderer is awake and listening. */
export const fxHeard = () => handlers.size > 0;

let shown = false;
/** The renderer draws its first pictures in the dark: what must be seen waits until the curtain is up. */
export const curtain = (up: boolean) => void (shown = up);
export const fxSeen = () => shown && fxHeard();
