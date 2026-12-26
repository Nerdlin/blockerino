import React from "react";
import { Image, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { GRID, GRID_CELL } from "@/constants/GridArt";
import { GridArt, GridThing } from "./camp/GridArt";
import { wilds, outpost } from "@/constants/IslandAtlas";


/** what has been drawn one to one since (scripts/grid_art.py), by its number in the old sheet */
const DRAWN: Record<number, string> = { 1: "prop-caravan", 8: "prop-heap" }, DRAWN_WILD: Record<number, string> = { 5: "prop-stake", 9: "prop-beacon-ruin" }, DRAWN_SKY: Record<number, string> = { 0: "prop-shrine", 7: "prop-chest-shut", 8: "prop-chest-open" };
const pixel = { imageRendering: "pixelated" } as object;
const buildings = require("../scripts/art/siege/outpost.png");
const nature = require("../scripts/art/siege/wilds.png");


// The bottom centre of every cropped cell is the contact point in world units.
export function IslandArt({id, wild, x, h, floor = 24, scale, flip = false}: {
	id: number; wild?: boolean; x: number; h: number; floor?: number; scale: number; flip?: boolean;
}) {
	const drawn = (wild ? DRAWN_WILD : DRAWN)[id];
	if (drawn && GRID[drawn]) return <GridThing name={drawn} x={x} floor={floor} scale={scale} flip={flip} />;
	const [u,v,w,height] = (wild ? wilds : outpost)[id];
	const k = h * scale / height;
	return <View style={{position:"absolute", left: x * scale - w*k/2, top: (floor-h)*scale, width:w*k, height:h*scale, overflow:"hidden", transform:[{scaleX:flip?-1:1}]}}>
		<Image source={wild ? nature : buildings} resizeMode="stretch" style={[{position:"absolute",left:-u*k,top:-v*k,width:320*k,height:320*k},pixel]}/>
	</View>;
}


const sky = require("../scripts/art/siege/skyart.png");
const cells = [[11,0,39,67],[68,2,60,62],[142,9,47,47],[9,76,43,49],[76,88,44,27],[142,93,47,29],[10,148,41,39],[72,145,51,46],[139,140,52,52]];
export function Detail({id,x,floor=24,h,scale,tint}:{id:number;x:number;floor?:number;h:number;scale:number;tint?:string}) {
 const drawn=DRAWN_SKY[id];
 if(drawn&&GRID[drawn]&&!tint)return <GridThing name={drawn} x={x} floor={floor} scale={scale}/>;
 const [u,v,w,b]=cells[id], k=h*scale/b;
 return <View style={{position:"absolute",left:x*scale-w*k/2,top:(floor-h)*scale,width:w*k,height:b*k,overflow:"hidden"}}>
  <Image source={sky} resizeMode="stretch" style={[{position:"absolute",left:-u*k,top:-v*k,width:200*k,height:200*k,tintColor:tint},pixel]}/>
 </View>;
}

export function Swallow({scale,cell}:{scale:number;/** screen pixels to a cell */cell?:number}) {
 return cell&&GRID["prop-swallow"]?<GridArt name="prop-swallow" k={cell/GRID_CELL} ms={170}/>:<OldSwallow scale={scale}/>;
}
function OldSwallow({scale}:{scale:number}) {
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
