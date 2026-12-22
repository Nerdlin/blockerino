import { SiegeMachine } from "../SiegeMachine";
import { SIZE } from "@/constants/SceneScale";
import { CoastArt } from "../Coast";
import { IslandArt } from "../IslandArt";
import { FrontArt } from "../FrontArt";
import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Path, Rect } from "react-native-svg";
import { CORE_X, siegeProjectile, ENGINE_X, FIRE_REACH } from "@/constants/CampWorld";
import type { VillageOrders } from "@/constants/Siege";
import { siegeTag } from "@/siege-engine/tag";

export type VillageActivity = VillageOrders & { incendiary?: boolean; shot?: number; proceeds?: number };

const ink = "#251728";
const ground = 24;

function Engine({ incendiary, scale, west, charge, hit, quiet }: {
	incendiary?: boolean; scale: number; west: number; charge: number; hit: number; quiet: boolean;
}) {
	const k = scale / 4;
	const travel = useSharedValue(quiet ? 1 : 0);
	const phase = useSharedValue(0);
	useEffect(() => {
		travel.value = quiet || hit ? 1 : withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.quad) });
		return () => cancelAnimation(travel);
	}, [quiet, hit, travel]);
	useEffect(() => {
		phase.value = 0;
		if (hit && !quiet) phase.value = withTiming(1, { duration: 820, easing: Easing.linear });
		return () => cancelAnimation(phase);
	}, [phase, hit, quiet]);
	const push = useAnimatedStyle(() => ({
		transform: [{ translateX: (1 - travel.value) * 8 * scale }],
	}));
	const steps = useAnimatedStyle(() => ({
		transform: [{ translateX: Math.sin(travel.value * Math.PI * 12) * k }],
	}));
	const arm = useAnimatedStyle(() => {
		const t = phase.value;
		const turn = Math.min(1, t / 0.19, (1 - t) / 0.35);
 return {transform:[{rotate:`${-4*turn}deg`}]};
	});
	const stone = useAnimatedStyle(() => {
		const t = Math.max(0, Math.min(1, (phase.value - 0.19) / 0.69));
		const arc = siegeProjectile(t);
		return {
			opacity: t > 0 && t < 1 ? 1 : 0,
			transform: [{ translateX: (arc.x - ENGINE_X - .75) * scale }, { translateY: (6.25 - arc.height) * scale }],
		};
	});
	const burst = useAnimatedStyle(() => {
		const t = (phase.value - 0.88) / 0.12;
		return { opacity: t < 0 ? 0 : Math.max(0, 1 - t), transform: [{ scale: 1 + Math.max(0, t) }] };
	});
	const loaded = useAnimatedStyle(() => ({ opacity: charge === 2 || (hit && phase.value < 0.19 && !quiet) ? 1 : 0 }));
	return (
		<Animated.View testID="siege-engine" style={[{ position: "absolute", top: (ground - 7) * scale, left: (west + ENGINE_X) * scale }, push]}>
 <Animated.View style={[{position:"absolute",top:(7-SIZE.rider)*scale,transformOrigin:"20% 100%"},arm]}>
 <SiegeMachine scale={scale}/>
 <Animated.View style={[{position:"absolute",top:-.55*scale,right:.1*scale,width:.8*scale,height:.8*scale,backgroundColor:"#64617b",borderColor:ink,borderWidth:1},loaded]}/>
 </Animated.View>
 <Animated.View style={[{position:"absolute",left:10*scale,top:7*scale},steps]}><CoastArt id={2} h={SIZE.foot*scale} flip/></Animated.View>
			{!!hit && !quiet && <>
				<Animated.View testID={incendiary ? "siege-fire-barrel" : "siege-boulder"} style={[{ position: "absolute", top: 0, left: 0, width: 6 * k, height: 6 * k, borderRadius: 2 * k, backgroundColor: incendiary ? "#EF6524" : "#B1B4CD", borderWidth: k, borderColor: incendiary ? "#FFC554" : ink }, stone]}>
					{incendiary && <Svg {...siegeTag({ siegeLight: "torch" })} width={6 * k} height={10 * k} viewBox="0 0 6 10" style={{ position: "absolute", top: -7 * k }}>
						<Path fill="#FF8633" d="M0 8L1 3l2 2V0l3 8z" /><Path fill="#FFEA83" d="M2 8l1-3 2 3z"/>
					</Svg>}
				</Animated.View>
				<Animated.View style={[{ position: "absolute", top: 14 * k, left: -(ENGINE_X + FIRE_REACH / 2 + 2) * scale }, burst]}>
					<Svg width={16 * k} height={14 * k} viewBox="0 0 16 14">
						<Path d="M1 12l4-2-4-7 6 4L9 0l1 7 6-3-4 6 4 2z" fill="#FF8826" />
						<Path d="M4 12l4-5 3 5z" fill="#FFF699" />
					</Svg>
				</Animated.View>
			</>}
		</Animated.View>
	);
}

function Caravan({ scale, route, quiet, hub }: { hub?: boolean; scale: number; route: number; quiet: boolean }) {
	const k = scale / 4;
	const destination = hub ? (route ? 119 : 162) : route === 3 ? 31 : route ? 35 : 39;
	const x = useSharedValue(hub ? 119 : 52);
	useEffect(() => {
		x.value = quiet ? destination : withTiming(destination, { duration: hub ? 7400 : 1350, easing: Easing.inOut(Easing.quad) });
		return () => cancelAnimation(x);
	}, [destination, quiet, x]);
	const position = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * scale }] }));
	return (
		<Animated.View testID="siege-caravan" style={[{ position: "absolute", top: (ground - 7) * scale, left: CORE_X * scale }, position]}>
			<IslandArt id={1} x={3.5} h={5.3} floor={7} scale={scale}/>
			<View style={{position:"absolute",left:7.3*scale,top:(7-SIZE.foot)*scale}}>
				<FrontArt name="banker" height={SIZE.foot*scale} flip={route!==3}/>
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
			{(!!activity.deposit || proceeds >= 4) && <View testID="siege-treasury" style={{ position: "absolute", top: (ground - SIZE.foot) * scale, left: (CORE_X + (hub ? 1 : 23)) * scale }}>
				<FrontArt name="banker" height={SIZE.foot * scale}/>
				<View style={{position: "absolute", bottom: 0, left: 3.4 * scale}}><FrontArt name="chest" height={2.6 * scale}/></View>
				
			</View>}
		</>
	);
}

