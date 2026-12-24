import { SiegeMachine } from "../SiegeMachine";
import { SIZE } from "@/constants/SceneScale";
import { IslandArt } from "../IslandArt";
import { Alive, FrontArt } from "../FrontArt";
import { HAMMER_SWING, RESTING, SheetView, STRIDE_CELLS } from "../camp/parts";
import { FOLK } from "@/constants/CampFolk";
import type { PeopleSheet } from "@/constants/CampPeople";
import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Path, Rect } from "react-native-svg";
import { CORE_X, siegeProjectile, ENGINE_X, FIRE_REACH } from "@/constants/CampWorld";
import { SITE } from "@/constants/CampLayout";
import type { VillageOrders } from "@/constants/Siege";
import { siegeTag } from "@/siege-engine/tag";

export type VillageActivity = VillageOrders & { incendiary?: boolean; shot?: number; proceeds?: number };

const ink = "#251728";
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
	const arm = useAnimatedStyle(() => {
		const t = phase.value;
		const turn = Math.min(1, t / 0.19, (1 - t) / 0.35);
 return {transform:[{rotate:`${-4*turn}deg`}]};
	});
	const stone = useAnimatedStyle(() => {
		const t = Math.max(0, Math.min(1, (phase.value - 0.19) / 0.69));
		const arc = siegeProjectile(t, offset);
		return {
			opacity: t > 0 && t < 1 ? 1 : 0,
			transform: [{ translateX: (arc.x - offset - .75) * scale }, { translateY: (6.25 - arc.height) * scale }],
		};
	});
	const burst = useAnimatedStyle(() => {
		const t = (phase.value - 0.88) / 0.12;
		return { opacity: t < 0 ? 0 : Math.max(0, 1 - t), transform: [{ scale: 1 + Math.max(0, t) }] };
	});
	const loaded = useAnimatedStyle(() => ({ opacity: charge === 2 || (hit && phase.value < 0.19 && !quiet) ? 1 : 0 }));
	return <>
 <Animated.View style={[{position:"absolute",top:(7-SIZE.rider)*scale,transformOrigin:"20% 100%"},arm]}>
 <SiegeMachine scale={scale}/>
 <Animated.View style={[{position:"absolute",top:-.55*scale,right:.1*scale,width:.8*scale,height:.8*scale,backgroundColor:"#64617b",borderColor:ink,borderWidth:1},loaded]}/>
 </Animated.View>
			{!!hit && !quiet && <>
				<Animated.View testID={incendiary ? "siege-fire-barrel" : "siege-boulder"} style={[{ position: "absolute", top: 0, left: 0, width: 6 * k, height: 6 * k, borderRadius: 2 * k, backgroundColor: incendiary ? "#EF6524" : "#B1B4CD", borderWidth: k, borderColor: incendiary ? "#FFC554" : ink }, stone]}>
					{/* a view around the flame: that is what the renderer lights */}
					{incendiary && <View {...siegeTag({ siegeLight: "torch" })} style={{ position: "absolute", top: -7 * k, width: 6 * k, height: 10 * k }}>
						<Svg width={6 * k} height={10 * k} viewBox="0 0 6 10">
							<Path fill="#FF8633" d="M0 8L1 3l2 2V0l3 8z" /><Path fill="#FFEA83" d="M2 8l1-3 2 3z"/>
						</Svg>
					</View>}
				</Animated.View>
				<Animated.View style={[{ position: "absolute", top: 14 * k, left: -(offset + FIRE_REACH / 2 + 2) * scale }, burst]}>
					<Svg width={16 * k} height={14 * k} viewBox="0 0 16 14">
						<Path d="M1 12l4-2-4-7 6 4L9 0l1 7 6-3-4 6 4 2z" fill="#FF8826" />
						<Path d="M4 12l4-5 3 5z" fill="#FFF699" />
					</Svg>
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
		<View testID="siege-operator" style={{position:"absolute",left:10.6*scale,top:0}}><Hand role="builder" pose={cranking ? "work" : rolling ? "walk" : "rest"} scale={scale} floor={7} flip /></View>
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
			<IslandArt id={1} x={3.5} h={5.3} floor={7} scale={scale}/>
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
				<Alive sway={!quiet} ms={2600}><FrontArt name="banker" height={SIZE.foot * scale}/></Alive>
				<View style={{position: "absolute", bottom: 0, left: 3.4 * scale}}><FrontArt name="chest" height={1.6 * scale}/></View>
				
			</View>}
		</>
	);
}

