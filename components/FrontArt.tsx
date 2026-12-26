import Animated, { cancelAnimation, Easing, useAnimatedStyle, useFrameCallback, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { DEER_STRIDE } from "@/constants/Stride";
import { GRID, GRID_CELL } from "@/constants/GridArt";
import { GridArt } from "./camp/GridArt";
import React from "react";
import { GRID_FOLK } from "@/constants/GridFolk";
import { FOOT_STRIDE, strideAt, TURNS } from "@/constants/Stride";
import { GRID_PPC, SIZE } from "@/constants/SceneScale";
import type { PeopleSheet } from "@/constants/CampPeople";
import { Image, View } from "react-native";

// Bounds of the sixteen original sprites in the 200 px expedition atlas.
const art = {
 "shield": [7, 9, 36, 35],
 "anvil": [56, 17, 38, 27],
 "barrel": [115, 7, 20, 36],
 "bomb": [159, 10, 32, 34],
 "knight": [10, 51, 31, 47],
 "spear": [57, 54, 43, 44],
 "sage": [110, 54, 35, 44],
 "banker": [160, 60, 33, 36],
 "stag": [9, 102, 37, 46],
 "berries": [60, 114, 32, 29],
 "chest": [109, 115, 33, 28],
 "statue": [157, 105, 36, 43],
} as const;
export type PropName = keyof typeof art;
/** Grid pixels on the screen, when a man is `height` high: his sheet is drawn as it is and never brought to a size. */
const pixelOf = (height: number) => height / SIZE.foot / GRID_PPC;
/** A sheet of the grid in a box as high as a man, his feet at its lower edge. */
function Exact({ sheet, height, flip, children }: { sheet: PeopleSheet; height: number; flip?: boolean; children: React.ReactNode }) {
	const k = pixelOf(height);
	return <View style={{ width: sheet.w * k, height: sheet.h * k, marginTop: height - sheet.h * k, overflow: "hidden", transform: [{ scaleX: flip ? -1 : 1 }] }}>{children}</View>;
}
/** how high each was asked for before it was drawn one to one, cells: tells the size of a cell to whoever does not pass it */
const ASKED: Partial<Record<PropName, number>> = { anvil: 1.8, bomb: 4, berries: 3.75, banker: .59 * 31 / 6, chest: 1.6 };
export function FrontArt({ name, height, scale, flip = false }: { name: PropName; height: number; /** screen pixels to a cell */ scale?: number; flip?: boolean }) {
	const drawn = GRID["prop-" + name];
	if (drawn) {
		const k = (scale ?? height / (ASKED[name] ?? drawn.h / GRID_CELL)) / GRID_CELL;
		return <View style={{ height, width: drawn.w * k }}><View style={{ position: "absolute", left: 0, top: height - drawn.h * k }}><GridArt name={"prop-" + name} k={k} flip={flip} /></View></View>;
	}
	const exact = GRID_FOLK["rest-" + name] ?? GRID_FOLK[name];
	if (exact) {
		const k = pixelOf(height);
		return <Exact sheet={exact} height={height} flip={flip}><Image source={exact.src} resizeMode="stretch" style={{ position: "absolute", left: 0, top: 0, width: exact.w * exact.frames * k, height: exact.h * k, imageRendering: "pixelated" } as object} /></Exact>;
	}
	const [x, y, w, h] = art[name];
	const unit = height / h;
	return <View style={{ width: w * unit, height, overflow: "hidden", transform: [{scaleX: flip ? -1 : 1}] }}>
		<Image resizeMode="stretch" source={require("../scripts/art/siege/expedition.png")}
			style={{ position: "absolute", top: -y * unit, left: -x * unit, width: 200 * unit, height: 200 * unit, imageRendering: "pixelated" } as object}/>
	</View>;
}

type March = {
	/** the spear goes forward: the strips of the squire and the pikeman are this blow, they have none of a walk */ thrust?: boolean;
	name: "squire" | "knight" | "spear" | "stag"; height: number; /** he stands and breathes */ still?: boolean; /** nothing moves */ quiet?: boolean; /** played once, in so many ms, and held on its last picture */ once?: number; distance?: SharedValue<number>; /** where he is, cells: his legs go with the ground he covers */ travel?: SharedValue<number>;
};
export function MarchArt(props: March) {
	const { name, thrust, still } = props;
	// the strips named after the squire and the pikeman are the blow
	if (name === "stag") return <Deer {...props} />;
	return <Step {...props} sheet={GRID_FOLK[still ? "rest-" + name : thrust ? name === "knight" ? "knight-attack" : name : name + "-walk"]!} />;
}
/** ms of a blow, of a turn of the legs where nobody says how fast he goes, and of a breath */
const BLOW_MS = 710, TURN_MS = 480, BREATH_MS = 2600;
function Step({ sheet, height, still = false, thrust = false, quiet = false, once, travel }: March & { sheet: PeopleSheet }) {
	const phase = useSharedValue(0), from = useSharedValue<number | undefined>(undefined), k = pixelOf(height);
	const follows = !!travel && !still && !thrust;
	React.useEffect(() => {
		phase.value = 0;
		if (once && !quiet) phase.value = withTiming(sheet.frames - .001, { duration: once, easing: Easing.linear });
		else if (!follows && !quiet) phase.value = withRepeat(withTiming(sheet.frames - .001, { duration: still ? BREATH_MS : thrust ? BLOW_MS : TURN_MS, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(phase);
	}, [phase, still, follows, thrust, quiet, once, sheet.frames]);
	useFrameCallback(({ timeSincePreviousFrame }) => {
		if (!follows) return;
		const gone = from.value === undefined ? 0 : Math.abs(travel!.value - from.value);
		from.value = travel!.value;
		if (gone > 0 && gone < 3) phase.value = (phase.value + gone / strideAt(FOOT_STRIDE, gone * 1000 / Math.max(8, timeSincePreviousFrame ?? 16), TURNS.foot) * sheet.frames) % sheet.frames;
	}, follows);
	const strip = useAnimatedStyle(() => ({ transform: [{ translateX: -Math.floor(phase.value) * sheet.w * k }] }));
	return <Exact sheet={sheet} height={height}><Animated.Image source={sheet.src} resizeMode="stretch" style={[{ width: sheet.w * sheet.frames * k, height: sheet.h * k, imageRendering: "pixelated" } as object, strip]} /></Exact>;
}
/** Somebody who keeps one place and has a sheet of it: he breathes. */
export function Standing({ name, height, quiet, once, flip }: { name: string; height: number; quiet?: boolean; once?: number; flip?: boolean }) {
	return <View style={{ transform: [{ scaleX: flip ? -1 : 1 }] }}><Step name="spear" sheet={GRID_FOLK[name]!} height={height} still quiet={quiet} once={once} /></View>;
}
function Deer({ height, distance }: March) {
	// one drawn one to one is asked for as six cells high, and is as high as it is
	const [old, side, stands] = [require("../assets/camp/front-stag.png"), 54, 46];
	const drawn = GRID.stag ?? { src: old, w: side, h: side }, visible = GRID.stag ? 6 * GRID_CELL : stands;
	const size = drawn.w / visible * height, tall = drawn.h / visible * height;
	const phase = useSharedValue(0);
	React.useEffect(() => {
		if (!distance) phase.value = withRepeat(withTiming(7.999, { duration: 580, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(phase);
	}, [phase, distance]);
	const track = useAnimatedStyle(() => ({ transform: [{ translateX: -size * Math.floor(distance ? Math.abs(distance.value - 171) / DEER_STRIDE * 8 % 8 : phase.value) }] }));
	return <View style={{ width: size, height: tall, marginTop: height - tall, overflow: "hidden" }}>
		<Animated.Image source={drawn.src} resizeMode="stretch" style={[{ width: size * 8, height: tall, imageRendering: "pixelated" } as object, track]} />
	</View>;
}

/** Somebody who keeps one place still breathes: one row of pixels down and up again. */
export function Alive({ children, sway = false, ms = 2000 }: { children: React.ReactNode; sway?: boolean; ms?: number }) {
	const t = useSharedValue(0);
	React.useEffect(() => {
		t.value = withRepeat(withTiming(1, { duration: ms * 3, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(t);
	}, [t, ms]);
	const style = useAnimatedStyle(() => {
		// three breaths, and with `sway` a slower one: a drawn man is not tipped from side to side
		return { transform: [{ scaleY: Math.sin(t.value * Math.PI * (sway ? 4 : 6)) > 0 ? .965 : 1 }] };
	});
	return <Animated.View style={[{ transformOrigin: "50% 100%" }, style]}>{children}</Animated.View>;
}
