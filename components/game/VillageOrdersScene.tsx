import { setTimeout, clearTimeout } from "@/constants/CampTime";
import { CATAPULT, SiegeMachine } from "../SiegeMachine";
import { SIZE } from "@/constants/SceneScale";
import { IslandArt } from "../IslandArt";
import { Alive, FrontArt, Standing } from "../FrontArt";
import { HAMMER_SWING, RESTING, SheetView, STRIDE_CELLS } from "../camp/parts";
import { FOLK } from "@/constants/CampFolk";
import type { PeopleSheet } from "@/constants/CampPeople";
import { Spot } from "../camp/Spot";
import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Path, Rect } from "react-native-svg";
import { CORE_X, siegeProjectile, ENGINE_WIDE, ENGINE_X } from "@/constants/CampWorld";
import { SITE } from "@/constants/CampLayout";
import type { VillageOrders } from "@/constants/Siege";
import { siegeTag } from "@/siege-engine/tag";

export type VillageActivity = VillageOrders & { incendiary?: boolean; shot?: number; proceeds?: number };

const ground = 24;

/** A villager or a builder of the village, his feet `floor` cells down: walking, resting or at his hammer. */
function Hand({ role, pose, scale, floor, flip }: { role: "villager" | "builder"; pose: "walk" | "rest" | "work"; scale: number; floor: number; flip?: boolean }) {
	const walk = FOLK.classic[role];
	const sheet: PeopleSheet = pose === "walk" ? walk : pose === "work" ? HAMMER_SWING : RESTING.get(walk)!;
	const frame = useSharedValue(0);
	useEffect(() => {
		frame.value = 0;
		frame.value = withRepeat(withTiming(sheet.frames - .51, { duration: pose === "walk" ? STRIDE_CELLS * 360 : sheet.frames * 130, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(frame);
	}, [frame, sheet.frames, pose]);
	const w = sheet.w / (sheet.ppc ?? 6), h = sheet.h / (sheet.ppc ?? 6);
	return <View testID={"hand-" + role + "-" + pose} style={{ position: "absolute", left: -w / 2 * scale, top: (floor - h) * scale, transform: [{ scaleX: flip ? -1 : 1 }] }}>
		<SheetView key={pose} sheet={sheet} scale={scale} frame={frame} />
	</View>;
}

/** Walking while it rolls in, hammering for a moment after a shot, otherwise resting. */
function usePose(rolling: number, key: number) {
	const [busy, setBusy] = React.useState(false);
	useEffect(() => {
		if (!rolling) return;
		setBusy(true);
		const done = setTimeout(() => setBusy(false), rolling);
		return () => { clearTimeout(done); setBusy(false); };
	}, [rolling, key]);
	return busy;
}

/** The engine itself, its arm and what it throws, `offset` cells behind the wall. Seven cells high, its left edge at 0. */
export function EngineBody({ incendiary, scale, offset, charge, hit, quiet }: {
	incendiary?: boolean; scale: number; offset: number; charge: number; hit: number; quiet: boolean;
}) {
	const k = scale / 4;
	const phase = useSharedValue(0);
	useEffect(() => {
		phase.value = 0;
		if (hit && !quiet) phase.value = withTiming(1, { duration: 820, easing: Easing.linear });
		return () => cancelAnimation(phase);
	}, [phase, hit, quiet]);
	// the arm flies up in a blink, hangs there, and the men wind it down again with the next stone in its cup
	const rest = charge === 2 ? 0 : 1;
	const arm = useSharedValue(rest);
	useEffect(() => {
		arm.value = rest;
		if (hit && !quiet) arm.value = withSequence(withTiming(1, { duration: 0 }), withTiming(6, { duration: 155, easing: Easing.in(Easing.quad) }),
			withDelay(420, withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) })), withDelay(380, withTiming(rest, { duration: 0 })));
		return () => cancelAnimation(arm);
	}, [arm, hit, quiet, rest]);
	const stone = useAnimatedStyle(() => {
		const t = Math.max(0, Math.min(1, (phase.value - 0.19) / 0.69));
		const arc = siegeProjectile(t, offset);
		return {
			opacity: t > 0 && t < 1 ? 1 : 0,
			transform: [{ translateX: (arc.x - offset - .75) * scale }, { translateY: (6.25 - arc.height) * scale }],
		};
	});
	// it tumbles over itself, a quarter turn at a time
	const spin = useAnimatedStyle(() => ({ transform: [{ rotate: -90 * Math.floor(Math.max(0, phase.value - .19) * 9) + "deg" }] }));
	return <>
		<View style={{ position: "absolute", left: 0, top: (7 - CATAPULT.h / CATAPULT.ppc!) * scale }}><SiegeMachine scale={scale} frame={arm} /></View>
			{!!hit && !quiet && <>
				<Animated.View testID={incendiary ? "siege-fire-barrel" : "siege-boulder"} style={[{ position: "absolute", top: 0, left: 0, width: 6 * k, height: 6 * k }, stone]}>
					<Animated.View style={[{ width: 6 * k, height: 6 * k }, spin]}><Spot name={incendiary ? "firebarrel" : "rock"} x={.75} floor={incendiary ? 1.92 : 1.58} scale={scale} /></Animated.View>
					{/* a view around the flame: that is what the renderer lights */}
					{incendiary && <View {...siegeTag({ siegeLight: "torch" })} style={{ position: "absolute", top: -7 * k, width: 6 * k, height: 10 * k }}>
						<Svg width={6 * k} height={10 * k} viewBox="0 0 6 10">
							<Path fill="#FF8633" d="M0 8L1 3l2 2V0l3 8z" /><Path fill="#FFEA83" d="M2 8l1-3 2 3z"/>
						</Svg>
					</View>}
				</Animated.View>
			</>}
	</>;
}

function Engine({ west, ...body }: Omit<React.ComponentProps<typeof EngineBody>, "offset"> & { west: number }) {
	const { scale, hit, quiet } = body;
	const travel = useSharedValue(quiet ? 1 : 0);
	useEffect(() => {
		travel.value = quiet || hit ? 1 : withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.quad) });
		return () => cancelAnimation(travel);
	}, [quiet, hit, travel]);
	const push = useAnimatedStyle(() => ({
		transform: [{ translateX: (1 - travel.value) * 8 * scale }],
	}));
	const rolling = usePose(quiet || hit ? 0 : 1800, 0);
	const cranking = usePose(hit && !quiet ? 800 : 0, hit);
	return <Animated.View testID="siege-engine" {...siegeTag({ siegeGlow: "yes" })} style={[{ position: "absolute", top: (ground - 7) * scale, left: (west + ENGINE_X) * scale }, push]}>
		<EngineBody offset={ENGINE_X} {...body} />
		<View testID="siege-operator" style={{position:"absolute",left:(ENGINE_WIDE + .7)*scale,top:0}}><Hand role="builder" pose={cranking ? "work" : rolling ? "walk" : "rest"} scale={scale} floor={7} flip /></View>
	</Animated.View>;
}

function Caravan({ scale, route, quiet, hub }: { hub?: boolean; scale: number; route: number; quiet: boolean }) {
	const k = scale / 4;
	const parked = SITE.caravan - 4.8 - CORE_X;
	const destination = hub ? (route ? parked : 162) : route === 3 ? 31 : route ? 35 : 39;
	const x = useSharedValue(hub ? parked : 52);
	const [going, setGoing] = React.useState<{ back: boolean }>();
	useEffect(() => {
		const ms = hub ? 7400 : 1350;
		const far = Math.abs(x.value - destination) > .5;
		if (!quiet && far) setGoing({ back: destination < x.value });
		x.value = quiet ? destination : withTiming(destination, { duration: ms, easing: Easing.inOut(Easing.quad) });
		const stop = setTimeout(() => setGoing(undefined), quiet || !far ? 0 : ms);
		return () => { clearTimeout(stop); cancelAnimation(x); };
	}, [destination, quiet, x]);
	const position = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * scale }] }));
	return (
		<Animated.View testID="siege-caravan" {...siegeTag({ siegeGlow: "yes" })} style={[{ position: "absolute", top: (ground - 7) * scale, left: CORE_X * scale }, position]}>
			<View {...siegeTag({ siegeCold: "yes" })}><IslandArt id={1} x={3.5} h={5.3} floor={7} scale={scale}/></View>
			<View testID="caravan-driver" style={{position:"absolute",left:8.6*scale,top:0}}>
				<Hand role="villager" pose={going ? "walk" : "rest"} scale={scale} floor={7} flip={going ? going.back : route === 3} />
			</View>
		</Animated.View>
	);
}

export default function VillageOrdersScene({ hub, activity, scale, west, quiet }: {
	hub?: boolean; activity: VillageActivity; scale: number; west: number; quiet: boolean;
}) {
	const k = scale / 4;
	const proceeds = activity.proceeds ?? 0;
	const route = activity.route ?? (proceeds === 3 || proceeds === 7 ? 3 : undefined);
	return (
		<>
			{activity.charge !== undefined && <Engine incendiary={activity.incendiary} scale={scale} west={west} charge={activity.charge} quiet={quiet} hit={activity.shot ?? 0} />}
			{route !== undefined && <Caravan hub={hub} scale={scale} route={route} quiet={quiet} />}
			{(!!activity.deposit || proceeds >= 4) && <View testID="siege-treasury" {...siegeTag({ siegeGlow: "yes" })} style={{ position: "absolute", top: (ground - SIZE.foot) * scale, left: (SITE.treasury - 3.2) * scale }}>
				<Standing name="banker" height={SIZE.foot * scale} quiet={quiet} />
				<View style={{position: "absolute", bottom: 0, left: 3.4 * scale}}><FrontArt name="chest" height={1.6 * scale}/></View>
				
			</View>}
		</>
	);
}

