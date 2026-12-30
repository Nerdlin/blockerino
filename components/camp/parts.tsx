import { setTimeout, clearTimeout } from "@/constants/CampTime";
import { GRID_PPC, isGridPpc, SIZE, folkHeight, riderPpc } from "@/constants/SceneScale";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { FrontArt, MarchArt } from "../FrontArt";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import { saddleOffset } from "@/constants/CampHero";
import { PEOPLE, type PeopleSheet } from "@/constants/CampPeople";
import { FOLK, FOLK_LOOKS, FOLK_POSES, FOLK_ROLES, SQUAD_ART, type FolkPose, type FolkRole } from "@/constants/CampFolk";
import { GRID_FOLK } from "@/constants/GridFolk";
import { RUN_LENGTH, FOOT_STRIDE } from "@/constants/Stride";
import { watchFx } from "@/siege-engine/fx";

export const GROUND = 24;

/** The archer of a squad: the blue of the squads instead of the hunter's green. */
export const SQUAD_ARCHER: PeopleSheet = SQUAD_ART.walk;

/** What the man of a walk sheet does otherwise, in the clothes of that sheet. A look whose pose has not been drawn has none. */
const posesOf = (pose: FolkPose, role: FolkRole) => new Map<PeopleSheet, PeopleSheet>(FOLK_LOOKS.flatMap(look => FOLK_POSES[look][pose] ? [[FOLK[look][role], FOLK_POSES[look][pose]!] as const] : []));
/** From the hammer over his shoulder to the blow. */
export const HAMMERING = posesOf("hammer", "builder");
/** The scythe comes round. */
export const REAPING = posesOf("reap", "farmer");
/** Legs of somebody who runs for his life. */
export const RUN_LENGTHS = new Map<PeopleSheet, number>(FOLK_ROLES.flatMap(role =>
	FOLK_LOOKS.map(look => [FOLK[look][role], RUN_LENGTH[role]] as const)
)).set(SQUAD_ARCHER, RUN_LENGTH.archer);
export const RUNNING = new Map(FOLK_ROLES.flatMap(role => [...posesOf(`run-${role}`, role)])).set(SQUAD_ARCHER, SQUAD_ART.run);
export const SHOOTING = posesOf("shot", "archer").set(SQUAD_ARCHER, SQUAD_ART.shot);
/** at work with the hammer, for whoever has no sheet of his own of it */
export const HAMMER_SWING: PeopleSheet = FOLK_POSES.classic.hammer!;

export const RESTING = new Map<PeopleSheet, PeopleSheet>([
	...FOLK_ROLES.flatMap(role => [...(role === "farmer" ? REAPING : []), ...posesOf(`rest-${role}`, role)]),
	[SQUAD_ARCHER, SQUAD_ART.rest],
]);

/** Where a place in the code is the left edge of a man, his box was this wide, in cells: whoever has a narrower one stands in the middle of it. */
const MAN_BOX = 104 / 27;
export const inBox = (sheet: PeopleSheet) => isGridPpc(sheet.ppc) ? (MAN_BOX - sheet.w / sheet.ppc!) / 2 : 0;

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
	// a sheet of the grid is never resized; an older, denser one is brought to the height of a man
	const bodyPixels = folkHeight(sheet);
	const footScale = isGridPpc(sheet.ppc) ? 1 : bodyPixels ? SIZE.foot * (sheet.ppc ?? 6) / bodyPixels : .74;
	const style = useAnimatedStyle(() => ({ transform: [{ translateX: -Math.min(sheet.frames - 1, Math.max(0, Math.round(frame.value))) * sheet.w * k }] }));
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
  : [PEOPLE[sprite!]];
	const sheet = layers[0]; // the layers share one size and one number of frames
	const resting = RESTING.get(sheet);
	const span = Math.abs(to - from), inset = own ? inBox(own) : 0;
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
		frame.value = g.amp > 0 ? Math.floor((g.phase % 1) * sheet.frames) % sheet.frames : resting ? Math.floor(t.value * cycleMs / 150) % resting.frames : 0;
		return { transform: [{ scaleY: g.amp === 0 && !resting && Math.sin(t.value * cycleMs / 420) > 0 ? BREATH : 1 }, { translateX: (from + inset + (to - from) * g.pos) * scale }, { scaleX: to < from ? -g.dir : g.dir }] };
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

/** The strip of the bow: he draws up to a picture and holds it, and there is one of the string let go. The two drawings differ in which. */
const bowOf = (sheet: PeopleSheet) => isGridPpc(sheet.ppc) ? { drawn: 5.4, loosed: 6, ms: 620 } : { drawn: 5.4, loosed: 7, ms: 620 };
/** so long after an arrow he keeps the bow up, ms */
const ROUSED_MS = 2600;
/** An archer on the tower, breathing. When monsters are about he stands with the bow drawn, and lets go with the arrow that leaves it. */

export function Perch({ left, row, scale, size = 1, delay, alert: called, faceLeft = false, sheet }: { faceLeft?: boolean; left: number; row: number; scale: number; size?: number; delay: number; alert: boolean; sheet: PeopleSheet }) {
	const bow = SHOOTING.get(sheet), drawn = !!bow;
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
	if (bow) sheet = alert ? bow : RESTING.get(sheet) ?? bow;
	const { drawn: DRAWN, loosed: LOOSED, ms: DRAW_MS } = bowOf(sheet);
	const breathe = useSharedValue(0);
	const frame = useSharedValue(0);
	useEffect(() => {
		breathe.value = withDelay(delay, withRepeat(withSequence(withTiming(-0.15, { duration: 1100 }), withTiming(0, { duration: 1100 })), -1, false));
		frame.value = 0;
		// the other looks have only the sheet of their walk: nobody marches on the spot up there
		if (!drawn) return () => cancelAnimation(breathe);
		const draw = () => withTiming(DRAWN, { duration: DRAW_MS, easing: Easing.linear });
		const loosed = () => withSequence(
			withTiming(LOOSED, { duration: 0 }),
			withDelay(120, withTiming(sheet.frames - 1, { duration: 0 })),
			withDelay(120, withTiming(0, { duration: 0 })),
			withDelay(260, draw())
		);
		if (!alert) frame.value = withDelay(delay, withRepeat(withTiming(sheet.frames - 1, { duration: 1400, easing: Easing.linear }), -1, true));
		else frame.value = shot.current ? loosed() : withDelay(delay, draw());
		shot.current = false;
		const loose = alert ? watchFx(e => {
			if (e.t !== "arrowLoose" || Math.abs(e.x - middle) > .9) return;
			frame.value = loosed();
		}) : undefined;
		return () => { loose?.(); cancelAnimation(breathe); cancelAnimation(frame); };
	}, [breathe, frame, delay, sheet.frames, alert, drawn, middle, DRAWN, LOOSED, DRAW_MS]);
	const style = useAnimatedStyle(() => ({ transform: [{ scaleY: breathe.value < -.075 && (alert || !drawn) ? BREATH : 1 }, { scaleX: faceLeft ? -1 : 1 }] }));
	const ppc = sheet.ppc ?? 6;
	const w = (sheet.w / ppc) * size;
	const h = (sheet.h / ppc) * size;
	return <Animated.View style={[styles.actor, { transformOrigin: "50% 100%", left: (left + 1.5 - w / 2) * scale, top: (row - h) * scale, width: w * scale, height: h * scale }, style]}>
		<SheetView sheet={sheet} scale={scale * size} frame={frame} />
	</Animated.View>;
}

/** A man at his post. A `squire` has a light shield and a short spear, a `knight` full armour; without either he is a pikeman. */
export function Guard({ x, scale, walking = false, west = false, knight = false, squire = false, attack, quiet, travel, run = false }: {
	/** where he is, when he goes there on his own legs */ travel?: SharedValue<number>; /** and in a hurry */ run?: boolean; x: number; scale: number; walking?: boolean; west?: boolean; knight?: boolean; squire?: boolean; attack: boolean; quiet: boolean;
}) {
	const name = squire && !knight ? "squire" : knight ? "knight" : "spear", rest = GRID_FOLK["rest-" + name]!, box = rest.w / (rest.ppc ?? GRID_PPC);
 const h = SIZE.foot;
	const act = quiet ? "stand" : attack ? "blow" : walking ? "walk" : "stand";
	return <View testID={knight ? "camp-knight" : squire ? "camp-squire" : "camp-pike"} style={[styles.actor, { top: (GROUND - h) * scale, left: (x - box / 2) * scale, transform: [{ scaleX: west ? -1 : 1 }] }]}>
		<MarchArt key={act} name={name} height={scale * h} still={act === "stand"} quiet={quiet} thrust={act === "blow"} run={run && act === "walk"} travel={travel} />
	</View>;
}

export const styles = StyleSheet.create({
	actor: { position: "absolute", left: 0 },
	layer: { position: "absolute", left: 0, top: 0 },
});
