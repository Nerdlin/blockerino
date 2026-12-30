import { setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import { siegeTag, useSiegeEngineOn } from "@/siege-engine/tag";
import { riderPpc, mirrorScene, SIZE } from "@/constants/SceneScale";
import type { Guide } from "@/constants/CampFront";
import React, { useEffect } from "react";
import { View } from "react-native";
import { Sage } from "../CampExpedition";
import Svg, { Rect } from "react-native-svg";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useDerivedValue, useFrameCallback, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { chewDuration, grazingFrame } from "@/constants/Grazing";
import { saddleOffset } from "@/constants/CampHero";
import { strideAt, strideOf, TURNS } from "@/constants/Stride";
import { PEOPLE } from "@/constants/CampPeople";
import { GRID_FOLK } from "@/constants/GridFolk";
import { WATER_TOP } from "@/constants/CampArt";
import { CORE_X } from "@/constants/CampWorld";
import { GROUND, SheetView, styles } from "./parts";
import { emitFx } from "@/siege-engine/fx";
import { heroBlink, heroKnock } from "./HeroLoot";

/** one beat of the griffin's wings */
const FLAP_MS = 620;
/** the walking frame lies so many pixels inside the wider one of the beat */
const FLAP_AT = [12, 20] as const;
// rows of a legend's sheet that are the crown, and the hair that covers the clipped head: pixels of the king's own sheet, 76 rows high
const CROWN_ROWS = 16, KING_ROWS = 76;
const HAIR = [[34, 13, 5, 1, "#2A1620"], [33, 14, 7, 1, "#7A4430"], [32, 15, 9, 1, "#5C3128"]] as const;

/**
 * The monarch riding the camp: his place is `x` (cells), driven from outside so the camera can follow him as it does in Kingdom Two Crowns.
 * He faces the way he goes and his gait follows the ground covered.
 */
export function Rider({ peer = false, eating = false, flap = 0, guide, uncrowned, passenger, quiet = false, sprite, scale, x, gallop, fighting }: { /** the other rider of a camp for two: the renderer's spring and the blows on this one are not his */ peer?: boolean; /** the mount has its head down in the grass */ eating?: boolean; /** the griffin beats his wings: changes with every beat */ flap?: number; guide?:Guide; uncrowned?: boolean; passenger?: boolean; quiet?: boolean; sprite: string[]; scale: number; x: SharedValue<number>; gallop: SharedValue<number>; fighting: boolean }) {
	const tag: typeof siegeTag = peer ? () => ({}) : siegeTag;
	const [beating, setBeating] = React.useState(false);
	useEffect(() => {
		if (!flap || quiet) return;
		setBeating(true);
		const rest = setTimeout(() => setBeating(false), FLAP_MS);
		return () => { clearTimeout(rest); setBeating(false); };
	}, [flap, quiet]);
	const wings = beating && !quiet ? PEOPLE[sprite[0] + "_flap"] : undefined;
	// the built hero's crown is the top of the king's clothes: without it his own head shows
	const worn = sprite.map((name) => uncrowned && name === "hero_outfit_king" ? "hero_outfit_king_bare" : name);
	const layers = worn.map((name) => ({ ...PEOPLE[name], ppc: riderPpc(sprite[0]) }));
	const sheet = layers[0];
	const meal = eating ? PEOPLE[sprite[0].replace(/^hero_(mount_)?/, "hero_graze_")] : undefined;
	const dir = useSharedValue(1);
	const bite = useSharedValue(3);
	const lowered = useSharedValue(0);
	const chewing = !!meal && !quiet;
	useEffect(() => {
		lowered.value = 0;
		if (!chewing) { bite.value = 3; return; }
		let n = 0;
		const crop = () => {
			emitFx({ t: "graze", x: x.value + dir.value * 3 });
			timer = setTimeout(crop, chewDuration(n++));
		};
		let timer = setTimeout(crop, 450);
		return () => clearTimeout(timer);
	}, [chewing, bite, lowered, x, dir]);
	const flapFrame = useSharedValue(0);
	useEffect(() => {
		flapFrame.value = 0;
		if (wings) flapFrame.value = withTiming(wings.frames - .01, { duration: FLAP_MS, easing: Easing.linear });
		return () => cancelAnimation(flapFrame);
	}, [!!wings, flapFrame]);
	// a trot shows the walk, a gallop swaps to the sheets of the gallop: the mount and all he wears have their own
	const gallops = worn.map((name) => PEOPLE[`${name}_run`]);
	const run = gallops.every(Boolean) ? gallops[0] : undefined;
	const frame = useSharedValue(0);
	const runFrame = useSharedValue(0);
	const last = useSharedValue(0);
  const turns=useSharedValue(0),lastFrame=useSharedValue(0),legs=strideOf(sprite[0]);
	const moving = useSharedValue(false);
 const lastMotion=useSharedValue(-100);
	const idleFrame = useSharedValue(0);
	const idle = !quiet && PEOPLE[sprite[0] + "_idle"];
	// a mount with a sheet of its rest breathes and switches its tail; the rider on it keeps still
	const breathes = GRID_FOLK[sprite[0].replace("hero_mount_", "mount-idle-")];
	const engine = useSiegeEngineOn();
	useEffect(() => {
		idleFrame.value = 0;
		if (quiet) return;
		idleFrame.value = withRepeat(withTiming(7.99, { duration: idle ? 1280 : breathes ? 2000 : 2600, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(idleFrame);
	}, [idleFrame, idle, breathes, quiet]);
	useFrameCallback(({timestamp}) => {
		if (chewing) {
			if (!lowered.value) lowered.value = timestamp;
			bite.value = grazingFrame(timestamp - lowered.value);
		}
		const dx = last.value ? x.value - last.value : 0;
		if (Math.abs(dx) > .002) {
   const speed=Math.abs(dx)*1000/Math.max(8,timestamp-lastFrame.value);
   lastMotion.value=timestamp;
   dir.value = dx > 0 ? 1 : -1;
   turns.value+=Math.abs(dx)/(gallop.value>0?strideAt(legs.run,speed,TURNS.run):strideAt(legs.walk,speed,TURNS.walk));
  }
  lastFrame.value=timestamp;
  moving.value=timestamp-lastMotion.value<70;
		last.value = x.value;
	});
	const body = useAnimatedStyle(() => {
		const walking = moving.value;
		frame.value = walking ? Math.floor(turns.value % 1 * sheet.frames) % sheet.frames : 0;
		if (run) runFrame.value = walking ? Math.floor(turns.value % 1 * run.frames) % run.frames : 0;
		const facing = fighting && !walking ? (x.value < CORE_X + 32 ? -1 : 1) : dir.value;
		// struck: thrown a little and blinking while he cannot be struck again
		return { opacity: peer ? 1 : heroBlink.value, transform: [{ translateX: (x.value + (peer ? 0 : heroKnock.value) - sheet.w / (sheet.ppc ?? 6) / 2) * scale }, { scaleX: facing < 0 ? -1 : 1 }] };
	});
	const walkStyle = useAnimatedStyle(() => ({
		transformOrigin: "50% 100%",
		// a breath takes one row out of him: nothing of the picture is ever squeezed
		transform: [{ scaleY: quiet || moving.value || idle || breathes || idleFrame.value < 4.2 ? 1 : 1 - 1 / sheet.h }],
		opacity: wings || ((idle || breathes || meal) && !moving.value) || (run && moving.value && gallop.value > 0) ? 0 : 1 }));
	const runStyle = useAnimatedStyle(() => ({ opacity: !wings && moving.value && gallop.value > 0 ? 1 : 0 }));
	const idleStyle = useAnimatedStyle(() => ({ opacity: wings || moving.value || meal ? 0 : 1 }));
	const mealStyle = useAnimatedStyle(() => ({ opacity: wings || moving.value ? 0 : 1 }));
	const saddle = useSharedValue(0);
	const flapPose = useDerivedValue(() => Math.floor(flapFrame.value));
	const idlePose = useDerivedValue(() => Math.floor(idleFrame.value));
	const ppc = sheet.ppc ?? 6;
	const w = sheet.w / ppc;
	const h = sheet.h / ppc;
	// The original rider strips include the crown. Clip it on both banks during a chase.
	const trim = uncrowned && layers.length === 1 ? Math.round(sheet.h * CROWN_ROWS / KING_ROWS) / ppc * scale : 0;
	const model = (
		<>
			{passenger && <View testID="mounted-sage" style={[styles.actor, { left: (w / 2 - 3.15) * scale, top: (h - 2.5 - SIZE.foot) * scale }]}>
				<Sage guide={guide} scale={scale * SIZE.foot / 5} riding />
			</View>}
			<View style={{ height: h * scale - trim, marginTop: trim, overflow: trim ? "hidden" : "visible" }}>
			<View style={{top: -trim}}>
			<Animated.View {...tag({ siege: "hero-walk" })} style={walkStyle}>
				{layers.map((layer, i) => (
					<View key={i} style={i === 0 ? undefined : [styles.layer,{top: saddleOffset(sprite[0])*scale/ppc}]}>
						<SheetView full sheet={layer} scale={scale} frame={frame} />
					</View>
				))}
			</Animated.View>
			{wings && <View testID="hero-flap" {...tag({ siege: "hero-flap" })} style={styles.layer}>
				{layers.map((layer, i) => (
					<View key={i} style={i === 0 ? { marginLeft: -FLAP_AT[0] * scale / ppc, marginTop: -FLAP_AT[1] * scale / ppc } : [styles.layer,{top: saddleOffset(sprite[0])*scale/ppc}]}>
						<SheetView full sheet={!i ? { ...wings, ppc } : layer} scale={scale} frame={i ? saddle : flapPose} />
					</View>
				))}
			</View>}
			{meal && <Animated.View testID="hero-graze" {...tag({ siege: "hero-graze" })} style={[styles.layer, mealStyle]}>
				{layers.map((layer, i) => (
					<View key={i} style={i === 0 ? undefined : [styles.layer,{top: saddleOffset(sprite[0])*scale/ppc}]}>
						<SheetView full sheet={!i ? { ...meal, ppc } : layer} scale={scale} frame={i ? saddle : bite} />
					</View>
				))}
			</Animated.View>}
			{run && <Animated.View {...tag({ siege: "hero-run" })} style={[styles.layer, runStyle]}>
				{gallops.map((layer, i) => (
					<View key={i} style={i === 0 ? undefined : [styles.layer,{top: saddleOffset(sprite[0])*scale/ppc}]}>
						<SheetView full sheet={{...layer,ppc}} scale={scale} frame={runFrame} />
					</View>
				))}
			</Animated.View>}
			{breathes && <Animated.View testID="hero-breathes" {...tag({ siege: "hero-idle" })} style={[styles.layer, idleStyle]}>
				{layers.map((layer, i) => (
					<View key={i} style={i === 0 ? undefined : [styles.layer,{top: saddleOffset(sprite[0])*scale/ppc}]}>
						<SheetView full sheet={!i ? { ...breathes, ppc } : layer} scale={scale} frame={i ? saddle : idlePose} />
					</View>
				))}
			</Animated.View>}
			{idle && <Animated.View {...tag({ siege: "hero-idle" })} style={[styles.layer, idleStyle]}>
				<SheetView full sheet={{ ...idle, ppc }} scale={scale} frame={idlePose} />
			</Animated.View>}
			</View>
			</View>
			{/* his hair where the crown sat, in sheet pixels */}
			{!!trim && HAIR.map(([left, top, width, height, color]) => <View key={top} style={[styles.actor, { left: Math.round(left * sheet.h / KING_ROWS) * scale / ppc, top: Math.round(top * sheet.h / KING_ROWS) * scale / ppc, width: width * scale / ppc, height: height * scale / ppc, backgroundColor: color }]} />)}
		</>
	);
	return (
		<Animated.View {...tag({ siege: "rider" })} style={[styles.actor, { top: (GROUND - h) * scale, width: w * scale, height: h * scale }, body]}>
			{model}
			{!mirrorScene && !engine && <View style={[styles.layer, { top: (h + 2 * (WATER_TOP - GROUND)) * scale, opacity: 0.26, transform: [{ scaleY: -1 }] }]}>
				{model}
 </View>}
			{fighting && !engine && <Slash scale={scale} left={w * 0.8} />}
		</Animated.View>
	);
}

/** A sword's arc in front of the monarch, flashing while he fights. */
function Slash({ scale, left }: { scale: number; left: number }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withRepeat(withTiming(1, { duration: 380, easing: Easing.out(Easing.quad) }), -1, false);
		return () => cancelAnimation(t);
	}, [t]);
	const style = useAnimatedStyle(() => ({ opacity: 1 - t.value, transform: [{ rotate: `${-40 + t.value * 80}deg` }, { scale: 0.8 + t.value * 0.4 }] }));
	return (
		<Animated.View style={[{ position: "absolute", left: left * scale, top: scale * 0.6, width: 2.4 * scale, height: 2.4 * scale }, style]}>
			<Svg width={2.4 * scale} height={2.4 * scale} viewBox="0 0 12 12">
				<Rect x={1} y={9} width={2} height={2} fill="#FFFFFF" />
				<Rect x={3} y={7} width={2} height={2} fill="#FFFFFF" />
				<Rect x={5} y={5} width={2} height={2} fill="#E2E8F0" />
				<Rect x={7} y={3} width={2} height={2} fill="#E2E8F0" />
				<Rect x={9} y={1} width={2} height={2} fill="#FFE08A" />
			</Svg>
		</Animated.View>
	);
}
