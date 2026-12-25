import React from "react";
import {Image,View,StyleSheet} from "react-native";
import Animated,{useSharedValue,useAnimatedStyle,withTiming,withRepeat,cancelAnimation,Easing} from "react-native-reanimated";
import {WORLD_W} from "@/constants/CampWorld";
import {SHORE_SLOPE,SHORE_X,SITE,CAMERA_WEST} from "@/constants/CampLayout";
import {useSiegeEngineOn} from "@/siege-engine/tag";
import type {Season} from "@/siege-engine/scenery";
import {LOAM,SeasonTurn} from "./camp/Wood";
const abs={position:"absolute"} as const;
const pixel={imageRendering:"pixelated"} as object;
export function Disc({night,blood,scale}:{night:boolean;blood:boolean;scale:number}){
 return <Image source={blood?require("../assets/camp/disc-eclipse.png"):night?require("../assets/camp/disc-moon.png"):require("../assets/camp/disc-sun.png")} style={[pixel,{width:8*scale,height:8*scale}]}/>;
}
/** Stones and foam where the island ends (scripts/shore-art.py), in cells. */
const ROCKS={w:12,h:4};
/** half of the broken piece of the pier ("brokenpier" in constants/SpotArt.ts), in cells */
const PIER_GAP=31/6-.1;
export function Shore({scale:s,pier,west,east,paved=true,broken=false,snow,season}:{/** the middle of the pier has fallen in: its remains are drawn by the scene */ broken?:boolean;/** the quay of dressed stone: a camp of wood and canvas stands on the bare earth */ paved?:boolean;scale:number;pier:number;west:number;east:number;snow:boolean;season:Season}){
 const engine=useSiegeEngineOn();
 /** `from`: where its first tile would lie, for a strip that begins in the middle of one */
 const strip=(x:number,end:number,w:number,src:number,top=23.55,from=x)=>{
  if(end<=x)return null;
  return <View style={{...abs,left:Math.floor(x*s),width:Math.ceil((end-x)*s)+1,top:top*s,height:(27-top)*s,overflow:"hidden"}}>
   {Array.from({length:Math.ceil((end-from)/w)},(_,i)=><Image key={i} source={src} resizeMode="stretch" style={[pixel,{...abs,left:Math.floor((i*w+from-x)*s),width:Math.ceil(w*s)+1,height:"100%"}]}/>)}
  </View>;
 };
 const TURF_W=1024/6, TOP=23.5;
 // the island ends west of the ship's berth; the pier carries the island's inset
 const toe=pier+SHORE_X-SITE.pier, land=toe+SHORE_SLOPE;
 // the same turf let down step by step into the water, grass and all
 const steps=Array.from({length:SHORE_SLOPE},(_,i)=>({x:toe+i,top:TOP+2.9*(1-i/SHORE_SLOPE)}));
 const snowOn=(x:number,w:number,top:number)=><View key={x} style={{...abs,left:x*s,top:(top+.15)*s,width:w*s+1,height:.36*s,backgroundColor:"#dce6f2"}}/>;
 return <>
  {/* the renderer draws the open sea itself; the plain scene gets two bands of it */}
  {!engine&&<View testID="camp-sea" style={{...abs,left:(CAMERA_WEST+pier-SITE.pier)*s,width:(land-CAMERA_WEST-pier+SITE.pier)*s,top:25.4*s,height:1.6*s,backgroundColor:"#2e5672",borderTopWidth:1,borderTopColor:"#9fc4d8"}}/>}
  {/* the bank rises in front of the jetty's last piles */}
  {strip(pier-9,broken?pier-PIER_GAP:land+1,16,require("../assets/camp/jetty.png"),24)}
  {broken&&strip(pier+PIER_GAP,land+1,16,require("../assets/camp/jetty.png"),24,pier-9)}
  <SeasonTurn season={snow?"winter":season}>{hour=>{const turf=LOAM[hour] as number;return <>
  {steps.map(({x,top})=><View key={x} testID="camp-shore-step" style={{...abs,left:Math.floor(x*s),width:Math.ceil(s)+1,top:top*s,height:(27-top)*s,overflow:"hidden"}}>
   <Image source={turf} resizeMode="stretch" style={[pixel,{...abs,left:-((x-toe)*5%30)*s,top:0,width:TURF_W*s,height:3.5*s}]}/>
  </View>)}
  {strip(land,WORLD_W,TURF_W,turf,TOP)}
  </>;}}</SeasonTurn>
  <Image testID="camp-rocks" source={require("../assets/camp/shore-rocks.png")} resizeMode="stretch" style={[pixel,{...abs,left:(toe-4)*s,top:(27.3-ROCKS.h)*s,width:ROCKS.w*s,height:ROCKS.h*s}]}/>
  {paved&&strip(west,east,20,require("../assets/camp/bank.png"))}
  {/* the earth has its own snow; the stone bank of the village gets a line of it */}
  {paved&&snow&&snowOn(west,east-west,23.55)}
 </>;
}
// Reflect the camera composite once. Each ripple samples only a 1–2px horizontal strip.
export function Water({y,animate}:{y:number;animate:boolean}){
 const clock=useSharedValue(0);
 const id="shore"+React.useId().replace(/[^a-z0-9]/gi,"");
 const bands=animate?[6,15,29,38,54,76,89]:[];
 const el=React.createElement;
 React.useEffect(()=>{
  if(!animate)return;
  clock.value=withRepeat(withTiming(1,{duration:10500,easing:Easing.linear}),-1,true);
  return ()=>cancelAnimation(clock);
 },[animate,clock]);
 const ripple=useAnimatedStyle(()=>({transform:[{translateX:Math.round(1.5*Math.sin(clock.value*6.283))}],opacity:.48+.24*Math.sin(clock.value*6.283)}));
 return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{top:y,overflow:"hidden",backgroundColor:"rgba(17,34,55,.61)"},{backdropFilter:`url(#${id})`} as object]}>
  {el("svg",{width:0,height:0,style:{position:"absolute"}},
   el("filter",{id,x:0,y:0,width:"100%",height:"100%",colorInterpolationFilters:"sRGB"},
    el("feGaussianBlur",{stdDeviation:"0 0.9",result:"reflection"}),
    ...bands.map((top,i)=>el("feOffset",{key:i,in:"reflection",y:top+"%",height:1+i%2,result:"strip"+i},
     el("animate",{attributeName:"dx",values:"0;1;2;1;0;-1;-2;-1;0",dur:(9+i)+"s",begin:-i*3+"s",repeatCount:"indefinite",calcMode:"discrete"}))),
    el("feMerge",null,el("feMergeNode",{in:"reflection"}),...bands.map((_,i)=>el("feMergeNode",{key:i,in:"strip"+i})))
   ))}

  <Animated.View style={[StyleSheet.absoluteFill,ripple]}>
   {Array.from({length:54},(_,i)=><View key={i} style={{...abs,left:`${i*37%101}%`,top:`${(i*17%97)}%`,height:1+i%2,width:6+(i*19%49),backgroundColor:i%4?"#c6e8fc44":"#13253366"}}/>)}
  </Animated.View>
 </View>;
}
