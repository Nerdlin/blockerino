import React from "react";
import {Image,View,StyleSheet} from "react-native";
import Animated,{useSharedValue,useAnimatedStyle,withTiming,withRepeat,cancelAnimation,Easing} from "react-native-reanimated";
import {WORLD_W} from "@/constants/CampWorld";
import {useSiegeEngineOn} from "@/siege-engine/tag";
const abs={position:"absolute"} as const;
const pixel={imageRendering:"pixelated"} as object;
export function Disc({night,blood,scale}:{night:boolean;blood:boolean;scale:number}){
 return <Image source={blood?require("../assets/camp/disc-eclipse.png"):night?require("../assets/camp/disc-moon.png"):require("../assets/camp/disc-sun.png")} style={[pixel,{width:8*scale,height:8*scale}]}/>;
}
export function Shore({scale:s,pier,west,east,snow}:{scale:number;pier:number;west:number;east:number;snow:boolean}){
 const engine=useSiegeEngineOn();
 const strip=(x:number,end:number,w:number,src:number,top=23.55)=>{
  if(end<=x)return null;
  return <View style={{...abs,left:Math.floor(x*s),width:Math.ceil((end-x)*s)+1,top:top*s,height:(27-top)*s,overflow:"hidden"}}>
   {Array.from({length:Math.ceil((end-x)/w)},(_,i)=><Image key={i} source={src} resizeMode="stretch" style={[pixel,{...abs,left:Math.floor(i*w*s),width:Math.ceil(w*s)+1,height:"100%"}]}/>)}
  </View>;
 };
 const turf=require("../assets/camp/loam.png");
 return <>
  {strip(0,pier-14,42,turf)}
  {strip(pier+12,WORLD_W,42,turf)}
  <View style={{...abs,left:(pier-14)*s,top:24*s,width:26*s,height:3*s,backgroundColor:engine?"#1d3042":"#42586a"}}/>
  {strip(pier-15,pier+21,16,require("../assets/camp/jetty.png"),24)}
  {strip(west,east,20,require("../assets/camp/bank.png"))}
  {snow&&[0,pier+21].map(x=><View key={x} style={{...abs,left:x*s,top:23.7*s,width:(x?WORLD_W-x:pier-15)*s,height:.36*s,backgroundColor:"#dce6f2"}}/>)}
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
