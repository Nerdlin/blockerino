import React from "react";
import { Image, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { abyss, wilds, outpost } from "@/constants/IslandAtlas";


const pixel = { imageRendering: "pixelated" } as object;
const buildings = require("../scripts/art/siege/outpost.png");
const nature = require("../scripts/art/siege/wilds.png");


// The bottom centre of every cropped cell is the contact point in world units.
export function IslandArt({id, wild, x, h, floor = 24, scale, flip = false}: {
	id: number; wild?: boolean; x: number; h: number; floor?: number; scale: number; flip?: boolean;
}) {
	const [u,v,w,height] = (wild ? wilds : outpost)[id];
	const k = h * scale / height;
	return <View style={{position:"absolute", left: x * scale - w*k/2, top: (floor-h)*scale, width:w*k, height:h*scale, overflow:"hidden", transform:[{scaleX:flip?-1:1}]}}>
		<Image source={wild ? nature : buildings} resizeMode="stretch" style={[{position:"absolute",left:-u*k,top:-v*k,width:320*k,height:320*k},pixel]}/>
	</View>;
}


const sky = require("../scripts/art/siege/skyart.png");
const cells = [[11,0,39,67],[68,2,60,62],[142,9,47,47],[9,76,43,49],[76,88,44,27],[142,93,47,29],[10,148,41,39],[72,145,51,46],[139,140,52,52]];
export function Detail({id,x,floor=24,h,scale,tint}:{id:number;x:number;floor?:number;h:number;scale:number;tint?:string}) {
 const [u,v,w,b]=cells[id], k=h*scale/b;
 return <View style={{position:"absolute",left:x*scale-w*k/2,top:(floor-h)*scale,width:w*k,height:b*k,overflow:"hidden"}}>
  <Image source={sky} resizeMode="stretch" style={[{position:"absolute",left:-u*k,top:-v*k,width:200*k,height:200*k,tintColor:tint},pixel]}/>
 </View>;
}

export function Swallow({scale}:{scale:number}) {
 const t=useSharedValue(0);
 React.useEffect(()=>{
  t.value=withRepeat(withTiming(3.99,{duration:620,easing:Easing.linear}),-1,false);
  return ()=>cancelAnimation(t);
 },[t]);
 const flap=useAnimatedStyle(()=>{
  const [u,v,w,h]=cells[[3,4,5,4][Math.floor(t.value)]];
  return {left:-(u+w/2-25)*scale/18,top:-(v+h-45)*scale/18};
 });
 return <View style={{width:50*scale/18,height:50*scale/18,overflow:"hidden"}}>
  <Animated.Image source={sky} resizeMode="stretch" style={[{position:"absolute",width:200*scale/18,height:200*scale/18},pixel,flap]}/>
 </View>;
}

// Each pose uses the same pixel pitch. Contact is the centre of the bottom row.
export function AbyssCreature({kind,scale,frame,attack,dying}:{
 kind:"brute"|"flyer"|"hunter";scale:number;frame:{value:number};attack:boolean;dying:boolean;
}){
 const cells=abyss[kind==="brute"?0:kind==="flyer"?1:2];
 const unit=scale*(kind==="brute"?8.5/47:kind==="flyer"?6.3/53:2.45/23);
 // one window for every pose: were it cut anew for each, a picture could stand in the window of another and lose its side
 const wide=Math.max(...cells.map(c=>c[2])),high=Math.max(...cells.map(c=>c[3]));
 const pose=()=>{
   "worklet";
   const step=Math.floor(frame.value)%4;
   if (dying) return cells[1];
   // Keep the giant's overhead swing out of the walking cycle.
   if (kind==="brute") return cells[attack ? [0,2,3,0][step] : Math.floor(frame.value/2)%2];
   return cells[kind==="flyer" ? [0,1,2,3,2,1][Math.floor(frame.value)%6] : step];
 };
 const bounds=useAnimatedStyle(()=>{
   const collapse=dying?Math.min(1,frame.value/9):0;
   return {opacity:1-collapse*.85,
     transform:[{scaleY:1-.86*collapse},{scaleX:1+.12*collapse}]};
 });
 const offset=useAnimatedStyle(()=>{
   const [x,y,w,h]=pose();
   return {left:((wide-w)/2-x)*unit,top:(high-h-y)*unit};
 });
 return <View style={{width:64*scale/21,height:64*scale/21}}>
   <Animated.View testID={"abyss-"+kind} style={[{position:"absolute",bottom:0,width:wide*unit,height:high*unit,left:scale*32/21-wide*unit/2,overflow:"hidden",transformOrigin:"50% 100%"},bounds]}>
     <Animated.Image source={require("../scripts/art/siege/abyss.png")} resizeMode="stretch" style={[{position:"absolute",width:200*unit,height:200*unit},pixel,offset]}/>
   </Animated.View>
 </View>
}
