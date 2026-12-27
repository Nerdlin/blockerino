import React from "react";
import { Image } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import type { Attacker } from "@/constants/CampFront";
import type { PeopleSheet } from "@/constants/CampPeople";
import { MONSTER_SIZE } from "@/constants/CampWorld";
import { GRID_FOLK } from "@/constants/GridFolk";
import { GRID_PPC } from "@/constants/SceneScale";

/** What a raider is doing. `loot`: he runs home with the coin or the crown in his hands; `dive`: a flyer comes down on somebody. */
export type FoeAct = "walk" | "attack" | "die" | "loot" | "dive";
/** Every act is counted in eighths, however many pictures a sheet has: a blow is wound up in 1 and 2, he leaps in 3 and strikes in 4. */
export const ACT = 8;
/** A death is counted on to here, and he lies from the eighth on. */
export const DEATH = 12;

const of = (name: string) => GRID_FOLK[name]!;
const FOES: Record<Attacker, { walk: PeopleSheet } & Partial<Record<FoeAct, PeopleSheet>>> = {
	raider: { walk: of("greed-walk"), attack: of("greed-attack"), die: of("greed-death"), loot: of("greed-coin") },
	mask: { walk: of("mask-walk"), attack: of("mask-attack"), die: of("mask-death"), loot: of("mask-coin") },
	flyer: { walk: of("flyer"), dive: of("flyer-dive"), loot: of("flyer-carry"), die: of("flyer-death") },
	hunter: { walk: of("hunter"), attack: of("hunter-leap"), loot: of("hunter-crown"), die: of("hunter-death") },
	brute: { walk: of("brute") },
};
/** The picture for each eighth of a blow, for those who have fewer than eight of it. */
const BLOWS: Partial<Record<Attacker, readonly number[]>> = { hunter: [0, 0, 1, 2, 2, 3, 3, 3], brute: [0, 2, 2, 3, 3, 0, 0, 0] };
/** How high over the ground the sign of a coming blow stands, cells. */
export const OVER_HEAD: Record<Attacker, number> = { raider: 4.25, mask: 4.75, flyer: 6, hunter: 6, brute: 7 };

/** and how far before his middle his head is */
export const HEAD_AT: Record<Attacker, number> = { raider: .7, mask: .7, flyer: 1.1, hunter: 2.4, brute: 1.3 };
/** Every sheet of theirs, unseen: the renderer has them at hand before a raider changes from one to the next. */
export const FoeSheets = React.memo(function FoeSheets() {
	return <>{Object.values(FOES).flatMap(acts => Object.values(acts)).map(({ src, w, h }, i) => <Image key={i} source={src} style={{ position: "absolute", left: 0, top: 0, width: w, height: h, opacity: 0 }} />)}</>;
});

/** Which picture of a sheet of `n` is shown at `t` of an act. */
export function foePicture(kind: Attacker, act: FoeAct, n: number, t: number): number {
	"worklet";
	const i = Math.max(0, Math.floor(t));
	// the brute has four pictures in all: two of his walk, and two of the blow
	if (act === "die") return kind === "brute" ? 1 : Math.min(n - 1, Math.floor(i / ACT * n));
	if (act === "attack") { const blow = BLOWS[kind]; if (blow) return blow[i % ACT]; }
	if (act === "dive") return Math.min(n - 1, i);
	return kind === "brute" ? Math.floor(i / 2) % 2 : i % n;
}

/** A raider in a box of MONSTER_SIZE: his own frame is wider, stands on its lower edge and has the same middle. A pixel of him is a pixel of the grid. */
export function FoeArt({ kind, act, frame, scale }: { kind: Attacker; act: FoeAct; frame: SharedValue<number>; scale: number }) {
	const own = FOES[kind][act], { src, w, h, frames } = own ?? FOES[kind].walk, k = scale / GRID_PPC;
	const fades = act === "die" && !own;
	// all his sheets are mounted by turns in one place, so a mask that is knocked off changes the sheet and not the picture he is in
	const strip = useAnimatedStyle(() => ({ transform: [{ translateX: -foePicture(kind, act, frames, frame.value) * w * k }] }));
	// in the one picture he has for it the stride is a row up and a row down
	const bounds = useAnimatedStyle(() => ({ opacity: fades ? 1 - .85 * Math.min(1, frame.value / (DEATH - 1)) : 1, transform: [{ translateY: act === "loot" && kind === "hunter" && Math.floor(frame.value / 2) % 2 ? -k : 0 }] }));
	return <Animated.View testID={`foe-${kind}-${act}`} style={[{ position: "absolute", left: (MONSTER_SIZE * scale - w * k) / 2, top: MONSTER_SIZE * scale - h * k, width: w * k, height: h * k, overflow: "hidden" }, bounds]}>
		<Animated.Image source={src} resizeMode="stretch" style={[{ width: w * frames * k, height: h * k }, { imageRendering: "pixelated" } as object, strip]} />
	</Animated.View>;
}

/** The box of a raider in the world; his place in the code is its left edge. */
export const foeBox = (scale: number) => ({ width: MONSTER_SIZE * scale, height: MONSTER_SIZE * scale, transformOrigin: "50% 100%" }) as const;
