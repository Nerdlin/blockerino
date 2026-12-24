import { SIZE, folkHeight, riderPpc } from "@/constants/SceneScale";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { FrontArt, MarchArt } from "../FrontArt";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import { saddleOffset } from "@/constants/CampHero";
import { PEOPLE, type PeopleSheet } from "@/constants/CampPeople";
import { FOLK } from "@/constants/CampFolk";

export const GROUND = 24;

const BOW_SHOT: PeopleSheet = { ...FOLK.classic.archer, src: require("../../assets/kingdom/archer-attack.png") };

/** The archer of a squad: a helmet, mail and the colours of the banner instead of the hunter's hood. */
export const SQUAD_ARCHER: PeopleSheet = { ...FOLK.classic.archer, src: require("../../assets/camp/squad-archer.png") };
const SQUAD_SHOT: PeopleSheet = { ...SQUAD_ARCHER, src: require("../../assets/camp/squad-archer-attack.png") };

export const HAMMER_SWING: PeopleSheet = { ...FOLK.classic.builder, src: require("../../assets/kingdom/builder-attack.png") };

export const HARVEST: PeopleSheet = { ...FOLK.classic.farmer, src: require("../../assets/kingdom/farmer-idle.png") };

export const RESTING = new Map<PeopleSheet, PeopleSheet>([
	[FOLK.classic.archer, { ...FOLK.classic.archer, src: require("../../assets/kingdom/archer-idle.png") }],
	[FOLK.classic.builder, { ...FOLK.classic.builder, src: require("../../assets/kingdom/builder-idle.png") }],
	[FOLK.classic.poor, { ...FOLK.classic.poor, src: require("../../assets/kingdom/vagrant-idle.png") }],
	[FOLK.classic.villager, { ...FOLK.classic.villager, src: require("../../assets/kingdom/peasant-idle.png") }],
	[FOLK.classic.farmer, HARVEST],
	[SQUAD_ARCHER, { ...SQUAD_ARCHER, src: require("../../assets/camp/squad-archer-idle.png") }],
]);

const classicPoseHeight=new Map<PeopleSheet,number>();
for(const [walk,idle] of RESTING) classicPoseHeight.set(idle,folkHeight(walk)??folkHeight(FOLK.classic.archer)!);
classicPoseHeight.set(HAMMER_SWING,folkHeight(FOLK.classic.builder)!);
for(const sheet of [BOW_SHOT,SQUAD_ARCHER,SQUAD_SHOT]) classicPoseHeight.set(sheet,folkHeight(FOLK.classic.archer)!);

export function seeded(i: number, salt: number): number {
	const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
	return v - Math.floor(v);
}

// the sprites are scaled by whole-ish factors: keep their pixels hard on the web
export const PIXELATED = { imageRendering: "pixelated" } as object;

// ---- Walking figures -------------------------------------------------------------------------------------------
// The figures are pixel-art sprite sheets (constants/CampPeople.ts) at the pixel density of the backdrop: eight frames of a
// walk. The frame follows the distance walked, so the feet keep up with the ground; a standing figure shows the rest frame.

export const STRIDE_CELLS = 1.9; // the distance of one full walk cycle

/** Where a figure is on its walk, how far it has gone, which way it faces and whether it is walking. */
function gait(t: number, span: number, stride: number = STRIDE_CELLS): { pos: number; dir: number; phase: number; amp: number } {
	"worklet";
	const ease = (x: number) => {
		const a = 0.12;
		const v = 1 / (1 - a);
		if (x < a) return (v * x * x) / (2 * a);
		if (x > 1 - a) return 1 - (v * (1 - x) * (1 - x)) / (2 * a);
		return v * (x - a / 2);
	};
	let local = -1;
	let dir = 1;
	let pos = 0;
	let travelled = 0;
	if (t < 0.4) {
		local = t / 0.4;
		pos = ease(local);
		travelled = pos * span;
	} else if (t < 0.5) {
		pos = 1;
		travelled = span;
	} else if (t < 0.9) {
		local = (t - 0.5) / 0.4;
		dir = -1;
		pos = 1 - ease(local);
		travelled = span + (1 - pos) * span;
	} else {
		dir = -1;
		travelled = 2 * span;
	}
	return { pos, dir, phase: travelled / stride, amp: local < 0 ? 0 : 1 };
}

/** One sheet of frames shown through a window: `frame` picks the frame, the sheet slides behind the window. */
export function SheetView({ sheet, scale, frame, full = false }: { full?: boolean; sheet: PeopleSheet; scale: number; frame: SharedValue<number> }) {
	const k = scale / (sheet.ppc ?? 6); // screen pixels to a sprite pixel
 const bodyPixels=folkHeight(sheet) ?? classicPoseHeight.get(sheet);
 const footScale=bodyPixels?SIZE.foot*(sheet.ppc??6)/bodyPixels:.74;
	const style = useAnimatedStyle(() => ({ transform: [{ translateX: -Math.round(frame.value) * sheet.w * k }] }));
	return (
		<View style={{ width: sheet.w * k, height: sheet.h * k, overflow: "hidden", transformOrigin: "50% 100%", transform: [{scale: full ? 1 : footScale}] }}>
			<Animated.Image source={sheet.src} resizeMode="stretch" style={[{ width: sheet.w * sheet.frames * k, height: sheet.h * k }, PIXELATED, style]} />
		</View>
	);
}

/**
 * Walks between two spots and back at `speed` cells a second, pausing at each end. A standing figure breathes.
 */
export function Mover({ sprite, scale, from, to, speed, delay, stride = STRIDE_CELLS, sheet: own }: { sprite?: string | string[]; scale: number; from: number; to: number; speed: number; delay: number; stride?: number; sheet?: PeopleSheet }) {
	const layers = own ? [own] : Array.isArray(sprite)
  ? sprite.map(name=>({...PEOPLE[name],ppc:riderPpc(sprite[0])}))
  : [PEOPLE[sprite ?? "v0"]];
	const sheet = layers[0]; // the layers share one size and one number of frames
	const resting = RESTING.get(sheet);
	const span = Math.abs(to - from);
	const cycleMs = (span / speed / 0.4) * 1000;
	const t = useSharedValue(0);
	const frame = useSharedValue(0);
	useEffect(() => {
		t.value = 0;
		t.value = withDelay(delay, withRepeat(withTiming(1, { duration: cycleMs, easing: Easing.linear }), -1, false));
		return () => cancelAnimation(t);
	}, [t, cycleMs, delay]);
	const rest = useAnimatedStyle(() => ({ opacity: gait(t.value, span, stride).amp === 0 ? 1 : 0 }));
	const walking = useAnimatedStyle(() => ({ opacity: gait(t.value, span, stride).amp === 0 ? 0 : 1 }));
	const body = useAnimatedStyle(() => {
		const g = gait(t.value, span, stride);
		frame.value = g.amp > 0 ? Math.floor((g.phase % 1) * sheet.frames) % sheet.frames : resting ? Math.floor(t.value * cycleMs / 150) % sheet.frames : 0;
		return { transform: [{ scaleY: g.amp === 0 ? 1 + 0.018 * Math.sin(t.value * cycleMs / 280) : 1 }, { translateX: (from + (to - from) * g.pos) * scale }, { scaleX: to < from ? -g.dir : g.dir }] };
	});
	return (
		<Animated.View style={[styles.actor, { transformOrigin: "50% 100%", top: (GROUND - sheet.h / (sheet.ppc ?? 6)) * scale, width: (sheet.w / (sheet.ppc ?? 6)) * scale, height: (sheet.h / (sheet.ppc ?? 6)) * scale }, body]}>
			{resting && <Animated.View style={[styles.layer, rest]}><SheetView sheet={resting} scale={scale} frame={frame} /></Animated.View>}
			{layers.map((layer, i) => (
				<Animated.View key={i} style={[i === 0 ? undefined : [styles.layer,{top:Array.isArray(sprite)?saddleOffset(sprite[0])*scale/(sheet.ppc??6):0}], resting ? walking : undefined]}>
					<SheetView full={Array.isArray(sprite)} sheet={layer} scale={scale} frame={frame} />
				</Animated.View>
			))}
		</Animated.View>
	);
}

/** An archer on the tower, breathing; the bow is drawn a little when monsters are about. */
const PERCH_SIZE = 1;

export function Perch({ left, row, scale, delay, alert, faceLeft = false, sheet = PEOPLE.archer }: { faceLeft?: boolean; left: number; row: number; scale: number; delay: number; alert: boolean; sheet?: PeopleSheet }) {
	if (sheet === FOLK.classic.archer || sheet === SQUAD_ARCHER) sheet = alert ? (sheet === SQUAD_ARCHER ? SQUAD_SHOT : BOW_SHOT) : RESTING.get(sheet)!;
	const breathe = useSharedValue(0);
	const frame = useSharedValue(0);
	useEffect(() => {
		breathe.value = withDelay(delay, withRepeat(withSequence(withTiming(-0.15, { duration: 1100 }), withTiming(0, { duration: 1100 })), -1, false));
		frame.value = withDelay(delay, withRepeat(withTiming(sheet.frames - 1, { duration: alert ? 2150 : 1400, easing: Easing.linear }), -1, !alert));
		return () => { cancelAnimation(breathe); cancelAnimation(frame); };
	}, [breathe, frame, delay, sheet.frames, alert]);
	const style = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + breathe.value * 0.05 }, { scaleX: faceLeft ? -1 : 1 }] }));
	const ppc = sheet.ppc ?? 6;
	const w = (sheet.w / ppc) * PERCH_SIZE;
	const h = (sheet.h / ppc) * PERCH_SIZE;
	return (
		<Animated.View style={[styles.actor, { transformOrigin: "50% 100%", left: (left + 1.5 - w / 2) * scale, top: (row - h) * scale, width: w * scale, height: h * scale }, style]}>
			<SheetView sheet={sheet} scale={scale * PERCH_SIZE} frame={frame} />
		</Animated.View>
	);
}

/** A man at his post. A `squire` has a light shield and a short spear, a `knight` full armour; without either he is a pikeman. */
export function Guard({ x, scale, walking = false, west = false, knight = false, squire = false, attack, quiet }: {
	x: number; scale: number; walking?: boolean; west?: boolean; knight?: boolean; squire?: boolean; attack: boolean; quiet: boolean;
}) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = attack && !quiet ? withRepeat(withSequence(withTiming(1, { duration: 240 }), withTiming(0, { duration: 470 })), -1, false) : 0;
		return () => cancelAnimation(t);
	}, [attack, quiet, t]);
	const thrust = useAnimatedStyle(() => ({ transform: [{ translateX: t.value * scale * .72 }, { rotate: (t.value * 13) + "deg" }] }));
 const h = SIZE.foot;
	return <View testID={knight ? "camp-knight" : squire ? "camp-squire" : "camp-pike"} style={[styles.actor, { top: (GROUND - h) * scale, left: (x - 2) * scale, transform: [{ scaleX: west ? -1 : 1 }] }]}>
		<Animated.View style={[{ transformOrigin: "50% 100%" }, thrust]}>
			{squire && !knight ? <MarchArt name="squire" height={scale * h} still={quiet || !(walking || attack)} /> : !quiet && (knight ? walking : attack) ? <MarchArt name={knight ? "knight" : "spear"} height={scale * h} /> : <FrontArt name={knight ? "knight" : "spear"} height={scale * h} />}
		</Animated.View>
	</View>;
}

export const styles = StyleSheet.create({
	actor: { position: "absolute", left: 0 },
	layer: { position: "absolute", left: 0, top: 0 },
});
