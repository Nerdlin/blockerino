import { setTimeout, clearTimeout } from "@/constants/CampTime";
import { SIZE, folkHeight, riderPpc } from "@/constants/SceneScale";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { FrontArt, MarchArt } from "../FrontArt";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import { saddleOffset } from "@/constants/CampHero";
import { PEOPLE, type PeopleSheet } from "@/constants/CampPeople";
import { FOLK } from "@/constants/CampFolk";
import { FOOT_STRIDE } from "@/constants/Stride";
import { watchFx } from "@/siege-engine/fx";

export const GROUND = 24;

const pose = (src: PeopleSheet["src"]): PeopleSheet => ({ ...FOLK.classic.archer, src });
const BOW_SHOT = pose(require("../../assets/camp/folk/shot-archer.png"));

/** The archer of a squad: a helmet, mail and the blue of the squads instead of the hunter's hood. */
export const SQUAD_ARCHER = pose(require("../../assets/camp/squad-archer.png"));
const SQUAD_SHOT = pose(require("../../assets/camp/squad-archer-attack.png"));

/** From the hammer over his shoulder to the blow. */
export const HAMMER_SWING = pose(require("../../assets/camp/folk/hammer-builder.png"));

export const HARVEST = pose(require("../../assets/camp/folk/rest-farmer.png"));

export const RESTING = new Map<PeopleSheet, PeopleSheet>([
	[FOLK.classic.archer, pose(require("../../assets/camp/folk/rest-archer.png"))],
	[FOLK.classic.builder, pose(require("../../assets/camp/folk/rest-builder.png"))],
	[FOLK.classic.poor, pose(require("../../assets/camp/folk/rest-poor.png"))],
	[FOLK.classic.villager, pose(require("../../assets/camp/folk/rest-villager.png"))],
	[FOLK.classic.farmer, HARVEST],
	[SQUAD_ARCHER, pose(require("../../assets/camp/squad-archer-idle.png"))],
]);

// all of them are painted at the size of the walk
const poseHeight = new Map<PeopleSheet, number>([BOW_SHOT, SQUAD_ARCHER, SQUAD_SHOT, HAMMER_SWING, ...RESTING.values()].map(sheet => [sheet, folkHeight(FOLK.classic.archer)!]));

export function seeded(i: number, salt: number): number {
	const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
	return v - Math.floor(v);
}

// the sprites are scaled by whole-ish factors: keep their pixels hard on the web
export const PIXELATED = { imageRendering: "pixelated" } as object;

// ---- Walking figures -------------------------------------------------------------------------------------------
// The figures are pixel-art sprite sheets (constants/CampPeople.ts) at the pixel density of the backdrop: eight frames of a
// walk. The frame follows the distance walked, so the feet keep up with the ground; a standing figure shows the rest frame.

/** the distance of one full walk cycle, as the feet of the sheets cover it */
export const STRIDE_CELLS = FOOT_STRIDE;
/** A body that breathes out is drawn so much lower: the renderer takes it as one row of pixels less, and squeezes nothing. */
export const BREATH = .965, BOW_DOWN = .89;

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
 const bodyPixels=folkHeight(sheet) ?? poseHeight.get(sheet);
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
		return { transform: [{ scaleY: g.amp === 0 && !resting && Math.sin(t.value * cycleMs / 420) > 0 ? BREATH : 1 }, { translateX: (from + (to - from) * g.pos) * scale }, { scaleX: to < from ? -g.dir : g.dir }] };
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

/** The strip of the bow: he draws up to the fifth picture and holds it; the last one is the string let go. */
const DRAWN = 5.4, LOOSED = 7;
/** so long after an arrow he keeps the bow up, ms */
const ROUSED_MS = 2600;
/** An archer on the tower, breathing. When monsters are about he stands with the bow drawn, and lets go with the arrow that leaves it. */
const PERCH_SIZE = 1;

export function Perch({ left, row, scale, delay, alert: called, faceLeft = false, sheet = PEOPLE.archer }: { faceLeft?: boolean; left: number; row: number; scale: number; delay: number; alert: boolean; sheet?: PeopleSheet }) {
	const drawn = sheet === FOLK.classic.archer || sheet === SQUAD_ARCHER;
	const middle = left + 1.5;
	// his arrow may be the first thing anybody hears of the raid: then he has the bow up from that moment on
	const [roused, rouse] = React.useState(false);
	const shot = React.useRef(false);
	useEffect(() => {
		if (!drawn || called) return;
		let calm: number | undefined;
		const stop = watchFx(e => {
			if (e.t !== "arrowLoose" || Math.abs(e.x - middle) > .9) return;
			shot.current = true;
			rouse(true);
			clearTimeout(calm);
			calm = setTimeout(() => rouse(false), ROUSED_MS);
		});
		return () => { stop(); clearTimeout(calm); rouse(false); };
	}, [drawn, called, middle]);
	const alert = called || roused;
	if (drawn) sheet = alert ? (sheet === SQUAD_ARCHER ? SQUAD_SHOT : BOW_SHOT) : RESTING.get(sheet)!;
	const breathe = useSharedValue(0);
	const frame = useSharedValue(0);
	useEffect(() => {
		breathe.value = withDelay(delay, withRepeat(withSequence(withTiming(-0.15, { duration: 1100 }), withTiming(0, { duration: 1100 })), -1, false));
		frame.value = 0;
		// the other looks have only the sheet of their walk: nobody marches on the spot up there
		if (!drawn) return () => cancelAnimation(breathe);
		const draw = () => withTiming(DRAWN, { duration: 620, easing: Easing.linear });
		const loosed = () => withSequence(withTiming(LOOSED, { duration: 0 }), withDelay(240, withTiming(0, { duration: 0 })), withDelay(260, draw()));
		if (!alert) frame.value = withDelay(delay, withRepeat(withTiming(sheet.frames - 1, { duration: 1400, easing: Easing.linear }), -1, true));
		else frame.value = shot.current ? loosed() : withDelay(delay, draw());
		shot.current = false;
		const loose = alert ? watchFx(e => {
			if (e.t !== "arrowLoose" || Math.abs(e.x - middle) > .9) return;
			frame.value = loosed();
		}) : undefined;
		return () => { loose?.(); cancelAnimation(breathe); cancelAnimation(frame); };
	}, [breathe, frame, delay, sheet.frames, alert, drawn, middle]);
	const style = useAnimatedStyle(() => ({ transform: [{ scaleY: breathe.value < -.075 && (alert || !drawn) ? BREATH : 1 }, { scaleX: faceLeft ? -1 : 1 }] }));
	const ppc = sheet.ppc ?? 6;
	const w = (sheet.w / ppc) * PERCH_SIZE;
	const h = (sheet.h / ppc) * PERCH_SIZE;
	return <Animated.View style={[styles.actor, { transformOrigin: "50% 100%", left: (left + 1.5 - w / 2) * scale, top: (row - h) * scale, width: w * scale, height: h * scale }, style]}>
		<SheetView sheet={sheet} scale={scale * PERCH_SIZE} frame={frame} />
	</Animated.View>;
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
	// a step into the blow and back: a drawn man is never tipped over
	const thrust = useAnimatedStyle(() => ({ transform: [{ translateX: t.value * scale * .72 }] }));
 const h = SIZE.foot;
	return <View testID={knight ? "camp-knight" : squire ? "camp-squire" : "camp-pike"} style={[styles.actor, { top: (GROUND - h) * scale, left: (x - 2) * scale, transform: [{ scaleX: west ? -1 : 1 }] }]}>
		<Animated.View style={[{ transformOrigin: "50% 100%" }, thrust]}>
			{squire && !knight ? <MarchArt name="squire" height={scale * h} still={quiet || !(walking || attack)} thrust={attack} /> : !quiet && (knight ? walking : attack) ? <MarchArt name={knight ? "knight" : "spear"} height={scale * h} thrust /> : <FrontArt name={knight ? "knight" : "spear"} height={scale * h} />}
		</Animated.View>
	</View>;
}

export const styles = StyleSheet.create({
	actor: { position: "absolute", left: 0 },
	layer: { position: "absolute", left: 0, top: 0 },
});
