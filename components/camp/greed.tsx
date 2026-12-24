import React from "react";
import Svg, { Path } from "react-native-svg";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { type PeopleSheet } from "@/constants/CampPeople";
import { styles } from "./parts";
import type { GreedStage } from "./raiders";

/** A greedling: it waits off the left edge, comes up to its spot in front of the wall as the night nears, hops along, and lunges when the night falls. */
export const GREED: Record<"walk" | "attack" | "die", PeopleSheet> = {
	walk: { src: require("../../assets/kingdom/greed-walk.png"), frames: 8, w: 64, h: 64, ppc: 21 },
	attack: { src: require("../../assets/kingdom/greed-attack.png"), frames: 8, w: 64, h: 64, ppc: 21 },
	die: { src: require("../../assets/kingdom/greed-death.png"), frames: 12, w: 64, h: 64, ppc: 21 },
};

// Head anchors in the original 64px walk, attack and collapse strips.
const sockets={
 walk:[[46,22],[46,23],[46,22],[46,21],[46,23],[46,22],[46,21],[46,19]],
 attack:[[45,22],[43,21],[40,19],[39,20],[52,24],[54,27],[49,25],[45,22]],
 die:[[45,22],[41,18],[40,15],[39,13],[38,13],[40,15],[42,19],[45,29],[47,35],[49,40],[50,43],[50,45]]
};

export function IvoryMask({frame,stage,unit}:{frame:SharedValue<number>;stage:GreedStage;unit:number}){
 const pin=useAnimatedStyle(()=>{
   const keys=sockets[stage==="away"?"walk":stage];
   const i=Math.min(keys.length-1,Math.round(frame.value));
   const [x,y]=keys[i];
   return {left:(x-48)*unit,top:(y-24)*unit,opacity:stage==="die"&&i>=7?0:1};
 });
 return <Animated.View style={[styles.actor,{width:64*unit,height:48*unit},pin]}>
   <Svg width={64*unit} height={48*unit} viewBox="0 0 64 48">
     <Path fill="#231628" d="M42 8h12v3h5v5h3v14h-3v5h-5v3H42v-3h-5v-5h-3V16h3v-5h5z"/>
     <Path fill="#c7bed2" d="M42 10h12v3h4v4h2v12h-2v4h-5v3H43v-3h-4v-4h-3V17h2v-4h4z"/>
     <Path fill="#fffaf2" d="M43 10h10v3h4v4h2v11h-3v4H44v-2h-4v-4h-2v-9h2v-4h3z"/>
     <Path fill="#490e2a" d="M48 16h7v3h3v9h-3v3h-7v-3h-3v-9h3z"/>
     <Path fill="#891038" d="M50 19h5v7h-2v2h-5v-7h2z"/>
   </Svg>
 </Animated.View>
}
