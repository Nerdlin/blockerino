import { SIZE } from "@/constants/SceneScale";
import {CoastArt,CoastalSites,guideIds} from "./Coast";
import {passenger,trained,blessing,type Guide} from "@/constants/CampFront";
import { IslandArt, Detail } from "./IslandArt";
import Animated, { withRepeat, Easing, useAnimatedStyle, cancelAnimation, useSharedValue, withTiming } from "react-native-reanimated";
import { FrontArt } from "./FrontArt";
import { siegeTag } from "@/siege-engine/tag";
import React from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { islandOf, HERMIT_X, SHRINE_X, PIER_X, type Front } from "@/constants/CampFront";
import { CORE_X } from "@/constants/CampWorld";

export function Sage({ scale, guide="watch" }: { scale: number; riding?: boolean; guide?:Guide }) {
	return <CoastArt id={guideIds.indexOf(guide)} x={scale*1.5} y={scale*5} h={scale*5}/>;
}

export default function CampExpedition({ front, scale, quiet = false }: { quiet?: boolean; front: Front; scale: number }) {
	const sailing = useSharedValue(0);
	React.useEffect(() => {
		if (!front.sailing) sailing.value = 0;
		else {
			const age = Math.max(0, Date.now() - front.sailing);
			sailing.value = quiet ? .4 : Math.min(1, age / 5500);
			if (!quiet) sailing.value = withTiming(1, { duration: Math.max(0, 5500 - age), easing: Easing.linear });
		}
		return () => cancelAnimation(sailing);
	}, [front.sailing, sailing, quiet]);
	const tide=useSharedValue(0);
  React.useEffect(()=>{
    tide.value=0;
    if(!quiet) tide.value=withRepeat(withTiming(1,{duration:3800,easing:Easing.linear}),-1,false);
    return ()=>cancelAnimation(tide);
  },[quiet,tide]);
  const boat=useAnimatedStyle(()=>({transform:[
    {translateX:-scale*38*Math.max(0,(sailing.value-.4)/.6)},
    {translateY:scale*.14*Math.sin(tide.value*6.283)}
  ]}));
  const sail=useAnimatedStyle(()=>({transform:[{skewX:(Math.sin(tide.value*12.566)*1.1)+"deg"}]}));
  const embarking = useAnimatedStyle(() => ({ transform: [
		{ translateX: scale * 16 * Math.max(0, 1 - sailing.value / .4) },
		{ translateY: -scale * 1.5 * Math.abs(Math.sin(Math.min(1, sailing.value / .4) * Math.PI)) },
	] }));
	
	const guide=islandOf(front).sage;
 const sage = trained(front,guide) ? CORE_X + 43 : HERMIT_X;
	return <>
		<CoastalSites front={front} scale={scale}/>
  {[138, 526].map((x, i) => <Treasure key={x} x={x} index={i} open={!!((front.chests??0)&(1<<i))} scale={scale} quiet={quiet}/>)}
    <View testID="gem-keeper" style={{ position: "absolute", left: (CORE_X + 15) * scale, top: (24-SIZE.foot) * scale }}>
			<FrontArt name="sage" height={scale * SIZE.foot} flip/>
			<Svg width={scale} height={scale} viewBox="0 0 8 8" style={{ position: "absolute", left: 2 * scale, top: -1.4 * scale }}>
				<Path fill={front.vault ? "#93FFFF" : "#3CB8BA"} d="M0 3l2-3h4l2 3-4 5z"/>
			</Svg>
		</View>
		{!front.sailing && front.hermit !== "riding" && <View testID="forest-sage" style={{ position: "absolute", left: sage * scale, top: (24-SIZE.foot) * scale }}>
			<Sage guide={guide} scale={scale * SIZE.foot/5} />
		</View>}
		<View testID="forest-statue" style={{position:"absolute",opacity:blessing(front,islandOf(front).shrine)?1:.89}}>
      <Detail id={0} x={SHRINE_X} h={8.6} scale={scale}/>
      {blessing(front,islandOf(front).shrine) && <View {...siegeTag({ siegeLight: "gem" })} style={{position:"absolute",left:0,top:0}}><Detail id={6} x={SHRINE_X} floor={14.9} h={1.2} scale={scale}/></View>}
    </View>
    <Animated.View testID="island-boat" style={[{ position: "absolute", left: (PIER_X + islandOf(front).inset - 12) * scale, top: 14 * scale }, boat]}>
			{!front.wreck&&<Animated.View style={[{position:"absolute",width:24*scale,height:14.6*scale,transformOrigin:"50% 100%"},sail]}>
        <IslandArt id={0} x={12} h={15.6} floor={13} scale={scale}/>
      </Animated.View>}
      {front.wreck&&<View style={{position:"absolute",top:10*scale,height:4*scale,width:24*scale,overflow:"hidden"}}><IslandArt id={0} x={12} h={19} floor={4} scale={scale}/></View>}
      {!!front.sailing && <Animated.View testID="boarding" style={[{ position: "absolute", left: .4*scale, top: 6.8 * scale, flexDirection: "row" }, embarking]}>
				{Array.from({length: 1 + Number(!!front.hermit) + (front.squads?.length ?? 0)}, (_, i) => <FrontArt key={i} name={!i ? "banker" : i === 1 && front.hermit ? "sage" : front.squads?.[i - 1 - Number(!!front.hermit)].knight ? "knight" : "spear"} height={scale * SIZE.foot} />)}
			</Animated.View>}
		</Animated.View>
	</>;
}

function Treasure({x,index,open,quiet,scale}:{x:number;index:number;open:boolean;quiet:boolean;scale:number}) {
 const wasOpen=React.useRef(open);
 const time=useSharedValue(open?1:0);
 React.useEffect(()=>{
  time.value=open && !wasOpen.current && !quiet ? withTiming(1,{duration:1250,easing:Easing.linear}) : Number(open);
  wasOpen.current=open;
  return ()=>cancelAnimation(time);
 },[open,quiet,time]);
 const closed=useAnimatedStyle(()=>({opacity:time.value<.12?1:0,transform:[{scaleY:1-Math.min(.1,time.value)}]}));
 const opened=useAnimatedStyle(()=>({opacity:time.value>=.12?1:0,transform:[{scaleY:Math.min(1,.48+time.value*2.1)}]}));
 return <View testID={"forest-chest-"+index} style={{position:"absolute",left:(x-2)*scale,top:20*scale,width:4*scale,height:4*scale}}>
   <Animated.View style={[{...anchor},closed]}><Detail id={7} x={2} floor={4} h={2.8} scale={scale}/></Animated.View>
   <Animated.View style={[{...anchor},opened]}><Detail id={8} x={2} floor={4} h={3.1} scale={scale}/></Animated.View>
   {open && !quiet && (index?[2]:[0,1,3,4]).map(i=><Prize key={i} i={i} gem={!!index} time={time} scale={scale}/>)}
 </View>
}
const anchor={position:"absolute" as const,width:"100%" as const,height:"100%" as const,transformOrigin:"50% 100%"};
function Prize({i,time,scale,gem}:{i:number;gem:boolean;time:{value:number};scale:number}){
 const motion=useAnimatedStyle(()=>{
  const t=(time.value-.13-i*.04)/.7;
  return {opacity:t>=0&&t<1?1:0,transform:[{translateX:scale*(i-2)*2*t},{translateY:scale*(1.7*t-(16+i)*t*(1-t))}]};
 });
 return <Animated.View style={[{position:"absolute",top:1.6*scale,left:1.7*scale},motion]}>
   <Svg width={.7*scale} height={.7*scale} viewBox="0 0 7 7">
    <Path fill={gem?"#32EACD":"#FFB22B"} d="M2 0h3v1h1v1h1v3H6v1H5v1H2V6H1V5H0V2h1V1h1z"/>
    <Path fill="#FFF7C2" d="M2 1h2v1H2v2H1V2h1z"/>
   </Svg>
 </Animated.View>
}
