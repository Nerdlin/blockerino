import { campNow, setTimeout, clearTimeout } from "@/constants/CampTime";
import { SIZE } from "@/constants/SceneScale";
import {CoastArt,CoastalSites,guideIds} from "./Coast";
import {sageHome,trained,blessing,type Guide} from "@/constants/CampFront";
import { IslandArt, Detail } from "./IslandArt";
import Animated, { withRepeat, Easing, useAnimatedStyle, cancelAnimation, useSharedValue, withTiming } from "react-native-reanimated";
import { Standing } from "./FrontArt";
import { GRID, GRID_CELL } from "@/constants/GridArt";
import { GRID_FOLK } from "@/constants/GridFolk";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag, useSiegeEngineOn } from "@/siege-engine/tag";
import React from "react";
import { Image, View } from "react-native";
import { PIXELATED } from "./camp/parts";
import { GridThing } from "./camp/GridArt";
import Svg, { Path } from "react-native-svg";
import { chestCoins, CHEST_GEMS, islandOf, HERMIT_X, SHRINE_X, PIER_X, type Front } from "@/constants/CampFront";
import { CORE_X } from "@/constants/CampWorld";
import { BOARD_MS, deckDrop, DOCK_MS, GUIDE_HOME, SITE, VOYAGE_MS, landingX, voyageX } from "@/constants/CampLayout";
import { WATER_TOP } from "@/constants/CampArt";
import { SAIL_MS, Ship } from "./camp/Ship";
import { deckSpot, HandArt, type Hand } from "./camp/Shipyard";
import { Spot } from "./camp/Spot";
import type { Season } from "@/siege-engine/scenery";
import type { PeopleSheet } from "@/constants/CampPeople";

/** the rows of the little gem: from, width, colour */
const GEM_ROWS = [[1, 2, "#D8FFFF"], [0, 4, "#7FE3E6"], [0, 4, "#4DB6C4"], [1, 2, "#2C7F96"]] as const;
export function Sage({ scale, guide="watch", breathes = false }: { scale: number; riding?: boolean; guide?:Guide; breathes?: boolean }) {
	const hsheet = GRID_FOLK["hermit-" + guide]!;
	const w = hsheet.w / (hsheet.ppc ?? GRID_CELL) * scale * 5 / SIZE.foot;
	if (breathes) return <View style={{ position: "absolute", left: scale * 1.5 - w / 2, top: 0 }}><Standing name={"hermit-" + guide} height={scale * 5} /></View>;
	return <CoastArt id={guideIds.indexOf(guide)} x={scale*1.5} y={scale*5} h={scale*5}/>;
}

export default function CampExpedition({ walls, season = "summer", dark = false, front, scale, quiet = false, heroX, landing = false, hands = [], folk }: { /** the outermost whole walls: the war horns hang behind them */ walls?: { west: number; east: number }; season?: Season; /** it is night: a light burns where somebody is at home */ dark?: boolean; /** the ship is coming in, or has just put the rider ashore */ landing?: boolean; /** who is on deck */ hands?: Hand[]; folk: { archer: PeopleSheet; builder: PeopleSheet }; quiet?: boolean; front: Front; scale: number; /** where the rider is, so the coins of a chest can fly to him */ heroX?: { value: number } }) {
	const sailing = useSharedValue(0), engine = useSiegeEngineOn();
	React.useEffect(() => {
		if (!front.sailing) sailing.value = 0;
		else {
			const age = Math.max(0, campNow() - front.sailing);
			sailing.value = quiet ? .4 : Math.min(1, age / VOYAGE_MS);
			if (!quiet) sailing.value = withTiming(1, { duration: Math.max(0, VOYAGE_MS - age), easing: Easing.linear });
		}
		return () => cancelAnimation(sailing);
	}, [front.sailing, sailing, quiet]);
	// 0..1 while she comes in from the sea; a ship that will not sail again then goes down at her berth
	const arrival = useSharedValue(1), sinking = useSharedValue(0);
	const [docked, setDocked] = React.useState(!landing);
	React.useEffect(() => {
		if (!landing || !front.landed) { arrival.value = 1; sinking.value = 0; setDocked(true); return; }
		const age = Math.max(0, campNow() - front.landed);
		arrival.value = quiet ? 1 : Math.min(1, age / DOCK_MS);
		if (!quiet) arrival.value = withTiming(1, { duration: Math.max(0, DOCK_MS - age), easing: Easing.linear });
		setDocked(quiet || age >= DOCK_MS);
		const dock = setTimeout(() => setDocked(true), Math.max(0, DOCK_MS - age));
		const down = setTimeout(() => { if (!front.boat) sinking.value = withTiming(1, { duration: quiet ? 0 : 3200, easing: Easing.in(Easing.quad) }); }, Math.max(0, DOCK_MS + 2600 - age));
		return () => { clearTimeout(dock); clearTimeout(down); cancelAnimation(arrival); };
	}, [landing, front.landed, front.boat, quiet, arrival, sinking]);
	const tide=useSharedValue(0);
  React.useEffect(()=>{
    tide.value=0;
    if(!quiet) tide.value=withRepeat(withTiming(1,{duration:3800,easing:Easing.linear}),-1,false);
    return ()=>cancelAnimation(tide);
  },[quiet,tide]);
  // Bow to the west on open water: once the crew is aboard she casts off and runs out of the picture. CampScene moves the
  // rider with the same voyageX.
  const boat=useAnimatedStyle(()=>({transform:[
    {translateX:scale*(voyageX(sailing.value*VOYAGE_MS)-voyageX(0)+landingX(arrival.value*DOCK_MS)-landingX(DOCK_MS))},
    // she rides the swell by whole pixels, and goes down on an even keel
    {translateY:Math.round(GRID_CELL*((sailing.value>.4?.24:.14)*Math.sin(tide.value*6.283)+9*sinking.value))*scale/GRID_CELL}
  ],opacity:1-Math.max(0,sinking.value-.7)/.3}));
  // the sail falls as soon as the course is laid; the water stands up under her bow once the lines are off
  const under=!!front.sailing;
  const [moving,setMoving]=React.useState(false);
  React.useEffect(()=>{
    if(!front.sailing){setMoving(false);return;}
    const age=campNow()-front.sailing;
    if(age<SAIL_MS)emitFx({t:"sailFalls",x:PIER_X+islandOf(front).inset});
    const off=setTimeout(()=>setMoving(true),Math.max(0,BOARD_MS-age));
    return ()=>clearTimeout(off);
  },[front.sailing]);
const guide=islandOf(front).sage;
 const settled = trained(front,guide), home = sageHome(front);
 // he comes to the door of his hut to meet whoever rides by; later he stands at his work in the village
	return <>
		<CoastalSites front={front} scale={scale} season={season} quiet={quiet} walls={walls}/>
  {[SITE.forestChest, SITE.gemChest, SITE.firstChest].map((x, i) => (i < 2 || (front.island??1) === 1) && <Treasure key={(front.island??1)+":"+x} x={x} index={i} open={!!((front.chests??0)&(1<<i))} hoard={hoard(front.island, i)} scale={scale} quiet={quiet} heroX={heroX}/>)}
    <View testID="gem-keeper" {...siegeTag({ siege: "units", siegeLike: "build", siegeGlow: "yes" })} style={{ position: "absolute", left: ((front.boat ? SITE.keeper + islandOf(front).inset : SITE.gems) - 1.5) * scale, top: (24-SIZE.foot) * scale }}>
			<Keeper kept={front.vault ?? 0} scale={scale} quiet={quiet} />
			{/* a small gem over his chest says that he keeps something of yours */}
			{!!front.vault && <View testID="gem-kept" style={{ position: "absolute", left: .5 * scale, top: -.9 * scale }}>
				{GEM_ROWS.map(([from, wide, fill], row) => <View key={row} style={{ position: "absolute", left: from * scale / GRID_CELL, top: row * scale / GRID_CELL, width: wide * scale / GRID_CELL, height: scale / GRID_CELL + .5, backgroundColor: fill }}/>)}
			</View>}
		</View>
		<HermitHut guide={guide} home={home} dark={dark} season={season} scale={scale} />
		{!front.sailing && (home || settled) && <View testID="forest-sage" {...siegeTag({ siegeGlow: "yes" })} style={{ position: "absolute", left: (settled ? GUIDE_HOME[guide] : HERMIT_X + 1.6) * scale, top: (24-SIZE.foot) * scale }}>
			<Sage guide={guide} scale={scale * SIZE.foot/5} breathes={!quiet} />
		</View>}
		{/* set down on the way: he waits there for a coin */}
		{!front.sailing && front.resting && <RestingSage key={front.resting.x} {...front.resting} from={heroX?.value} scale={scale} quiet={quiet} />}
		<View testID="forest-statue" {...siegeTag({ siegeGlow: "yes" })} style={{position:"absolute",opacity:blessing(front,islandOf(front).shrine)?1:.89}}>
      {/* the archer blesses the archers, the farmer the farmers: every one has the stone of his own trade */}
      <GridThing name={"statue-"+islandOf(front).shrine} x={SHRINE_X} scale={scale}/>
    </View>
    {/* the runes cut in its stone burn for as long as its blessing holds */}
    {blessing(front,islandOf(front).shrine) && <Spot name="runes" testID="statue-runes" x={SHRINE_X} floor={24-8.6+52/6} ms={quiet?0:260} scale={scale} tag={siegeTag({siegeLight:"rune",siegeGlow:"yes"})}/>}
    {(front.boat || !!front.sailing || landing) && <Animated.View testID="island-boat" style={[{ position: "absolute", left: (PIER_X + islandOf(front).inset - 12) * scale, top: 14.4 * scale, width: 24 * scale, height: 13 * scale }, boat]}>
			<Ship x={12} floor={13} water={WATER_TOP - 14.4} set={under || !docked} under={under ? moving : !docked} quiet={quiet} scale={scale} />
      {/* the crew stands along her deck between the bow and the mast, behind her near side; the rider is drawn by the scene */}
      {(!!front.sailing || !docked) && <View testID="boarding" {...siegeTag({ siege: "units" })} style={{ position: "absolute", left: 12 * scale, top: -14.4 * scale }}>
        {hands.map((hand, i) => <View key={i} style={{ position: "absolute", left: (deckSpot(i, hands.length) - 2) * scale, top: (engine ? deckDrop(deckSpot(i, hands.length), true) : 0) * scale }}><HandArt hand={hand} scale={scale} flip folk={folk} /></View>)}
      </View>}
		</Animated.View>}
	</>;
}

/** ms of the lid going up over the gems and down again */
const SHOW_MS = 1100;
/** The keeper of the gems. He opens his chest when something goes into it or is taken out. */
function Keeper({ kept, scale, quiet }: { kept: number; scale: number; quiet: boolean }) {
	const before = React.useRef(kept), [shown, setShown] = React.useState(0);
	React.useEffect(() => {
		if (before.current === kept) return;
		before.current = kept;
		if (quiet) return;
		setShown(n => n + 1);
		const shut = setTimeout(() => setShown(0), SHOW_MS + 60);
		return () => clearTimeout(shut);
	}, [kept, quiet]);
	const ksheet = GRID_FOLK["hermit-gems"]!;
	const w = ksheet.w / (ksheet.ppc ?? GRID_CELL);
	return <View style={{ position: "absolute", left: (1.5 - w / 2) * scale, top: 0 }}>
		{/* he goes on breathing out of sight while the chest is shown: mounted anew, he would be missing for a frame */}
		<View style={{ opacity: shown ? 0 : 1 }}><Standing name="hermit-gems" height={SIZE.foot * scale} quiet={quiet} flip /></View>
		{!!shown && <View key={"show" + shown} style={{ position: "absolute", left: 0, top: 0 }}><Standing name="hermit-gems-show" height={SIZE.foot * scale} once={SHOW_MS} flip /></View>}
	</View>;
}

/** He climbs down where the rider stopped and walks the few steps to where he will wait. */
function RestingSage({ guide, x, from, scale, quiet }: { guide: Guide; x: number; from?: number; scale: number; quiet: boolean }) {
	const way = from === undefined || quiet || Math.abs(from - x) > 40 ? 0 : from - x;
	const left = useSharedValue(way);
	React.useEffect(() => {
		left.value = withTiming(0, { duration: Math.abs(way) * 125, easing: Easing.linear });
		return () => cancelAnimation(left);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	const walk = useAnimatedStyle(() => ({ transform: [{ translateX: left.value * scale }, { translateY: left.value ? -Math.abs(Math.sin(left.value * 2.6)) * scale / 6 : 0 }] }));
	return <Animated.View testID="resting-sage" {...siegeTag({ siegeGlow: "yes" })} style={[{ position: "absolute", left: (x - 1.5) * scale, top: (24 - SIZE.foot) * scale }, walk]}>
		<Sage guide={guide} scale={scale * SIZE.foot / 5} breathes={!quiet} />
	</Animated.View>;
}

// the hut is one for all of them (scripts/signature_art.py)
/** what stands under the lean-to beside his door and tells his trade: a ballista, an oven, a war horn, a manger */
const TRADE: Record<Guide, number> = { watch: 0, baker: 1, guard: 2, groom: 3 };
/** the hut stands a little to the east of him; the lean-to goes so many pixels under its thatch */
const HUT_AT = HERMIT_X + 2, UNDER = 16;
/** The hut of the hermit of this island. It stands empty once he has gone with the rider: no light in its windows. */
export function HermitHut({ guide, home, dark, season, scale }: { guide: Guide; home: boolean; dark: boolean; season: Season; scale: number }) {
	const lit = home && dark, shed = HUT_AT - (GRID.hut!.w / 2 + GRID.shed!.w / 2 - UNDER) / GRID_CELL;
	return <View testID={"hermit-hut-" + guide} style={{ position: "absolute", left: 0, top: 0 }}>
		<GridThing name="shed" frame={TRADE[guide]} x={shed} scale={scale} tag={siegeTag({ siege: "build", siegeGlow: "yes" })} />
		<GridThing name="hut" frame={Number(season === "winter") + (home ? 0 : 2)} x={HUT_AT} scale={scale} tag={siegeTag({ siege: "build", siegeGlow: "yes", ...(lit ? { siegeLight: "window" as const } : {}) })} />
	</View>;
}

const CHEST_MS = 2600;
/** What leaps out of a chest, true for a gem: exactly what the rider gets (CampScene pays the coins, CampFront counts the gem). */
export function hoard(island: number | undefined, index: number): boolean[] {
 return Array.from({length:chestCoins(island,index)},()=>false).concat(index===1?Array.from({length:CHEST_GEMS},()=>true):[]);
}

function Treasure({x,index,open,quiet,scale,heroX,hoard}:{hoard:boolean[];x:number;index:number;open:boolean;quiet:boolean;scale:number;heroX?:{value:number}}) {
 const wasOpen=React.useRef(open);
 const time=useSharedValue(open?1:0);
 const [opening,setOpening]=React.useState(false);
 React.useEffect(()=>{
  const now=open && !wasOpen.current;
  wasOpen.current=open;
  time.value=now && !quiet ? 0 : Number(open);
  if(!now)return;
  emitFx({t:"chest",x,row:22});
  if(quiet)return;
  setOpening(true);
  time.value=withTiming(1,{duration:CHEST_MS,easing:Easing.linear});
  const done=setTimeout(()=>setOpening(false),CHEST_MS+50);
  return ()=>{clearTimeout(done);cancelAnimation(time);};
 },[open,quiet,time,x]);
 const glint=useSharedValue(0);
 React.useEffect(()=>{
  if(!open && !quiet) glint.value=withRepeat(withTiming(1,{duration:2400,easing:Easing.linear}),-1,false);
  return ()=>cancelAnimation(glint);
 },[open,quiet,glint]);
 const shine=useAnimatedStyle(()=>{
  const k=Math.max(0,1-Math.abs(glint.value-.5)*9);
  return {opacity:k,transform:[{scale:.4+.6*k},{rotate:glint.value*180+"deg"}]};
 });
 // the lid is the top of the shut chest, swinging back on its hinge; then the open chest takes over
 const shut=useAnimatedStyle(()=>({opacity:time.value<.14?1:0,transform:[{scaleY:1-Math.min(.1,time.value*2)}]}));
 const lid=useAnimatedStyle(()=>({transform:[{rotate:-75*Math.min(1,Math.max(0,time.value-.05)/.09)+"deg"}]}));
 const opened=useAnimatedStyle(()=>({opacity:time.value>=.14?1:0}));
 // the heap goes as the things leap out of it
 const emptied=useAnimatedStyle(()=>({opacity:Math.min(1,Math.max(0,time.value-.2)*5)}));
 // so far down the box of four cells the lid ends: eleven rows of a chest of 22
 const seam=4-11/GRID_CELL, px=scale/GRID_CELL;
 return <View testID={"forest-chest-"+index} {...siegeTag({ siegeGlow: "yes" })} style={{position:"absolute",left:(x-2)*scale,top:20*scale,width:4*scale,height:4*scale}}>
   {!open && <Animated.View style={[{...anchor},{position:"absolute"}]}><Detail id={7} x={2} floor={4} h={2.8} scale={scale}/></Animated.View>}
   {open && <>
     <Animated.View style={[{...anchor},shut]}>
       <View style={{position:"absolute",left:0,top:seam*scale,width:4*scale,height:(4-seam)*scale,overflow:"hidden"}}><View style={{position:"absolute",top:-seam*scale}}><Detail id={7} x={2} floor={4} h={2.8} scale={scale}/></View></View>
       <Animated.View style={[{position:"absolute",left:0,top:0,width:4*scale,height:seam*scale,overflow:"hidden",transformOrigin:"15% 100%"},lid]}><Detail id={7} x={2} floor={4} h={2.8} scale={scale}/></Animated.View>
     </Animated.View>
     <Animated.View style={[{...anchor},opened]}>
       <Detail id={8} x={2} floor={4} h={3.1} scale={scale}/>
       <Animated.View testID="chest-empty" style={[{position:"absolute",left:2*scale-12.5*px,top:4*scale-25*px},emptied]}>
         <Svg width={25*px} height={25*px} viewBox="0 0 25 25"><Path fill="#3a2024" d="M15 9h2v1H15zM10 10h8v1H10zM8 11h13v1H8zM5 12h16v1H5zM6 13h13v1H6zM7 14h8v1H7z"/></Svg>
       </Animated.View>
     </Animated.View>
   </>}
   {!open && !quiet && <Animated.View testID="chest-glint" style={[{position:"absolute",left:2.2*scale,top:1.1*scale},shine]}>
     <Svg width={.9*scale} height={.9*scale} viewBox="0 0 9 9"><Path fill="#FFF7C2" d="M4 0h1v3l1 1h3v1H6L5 6v3H4V6L3 5H0V4h3l1-1z"/></Svg>
   </Animated.View>}
   {opening && hoard.map((gem,i)=><Prize key={i} i={i} of={hoard.length} gem={gem} time={time} scale={scale} x={x} heroX={heroX}/>)}
 </View>
}
const anchor={position:"absolute" as const,width:"100%" as const,height:"100%" as const,transformOrigin:"50% 100%"};
/** One coin or stone: up and out on a small arc, a bounce on the grass, then into the rider's hands. */
function Prize({i,of,time,scale,gem,x,heroX}:{i:number;of:number;gem:boolean;time:{value:number};scale:number;x:number;heroX?:{value:number}}){
 const spread=(i/(of-1)-.5)*7+(i%2?.4:-.4);
 const high=2.6+((i*5)%of)*.28;
 const motion=useAnimatedStyle(()=>{
  const ms=time.value*CHEST_MS-260-i*75;
  // cells from the mouth of the chest (2 across, 2 down); the grass is 1.6 below it
  let dx=0,dy=0;
  if(ms<520){const t=ms/520;dx=spread*t;dy=1.6*t*t-high*4*t*(1-t);}
  else if(ms<820){const t=(ms-520)/300;dx=spread*(1+.15*t);dy=1.6-.8*4*t*(1-t);}
  else{
   const t=Math.min(1,(ms-820)/480),e=t*t;
   const to=(heroX?.value??x)-x;
   dx=spread*1.15+(to-spread*1.15)*e;
   dy=1.6-2.8*e-1.5*Math.sin(t*Math.PI);
  }
  return {opacity:ms<0||ms>=1300?0:1,transform:[{translateX:scale*dx},{translateY:scale*dy}]};
 });
 return <Animated.View testID="chest-prize" style={[{position:"absolute",top:1.65*scale,left:1.65*scale},motion]}>
   <Svg width={.7*scale} height={.7*scale} viewBox="0 0 7 7">
    <Path fill={gem?"#32EACD":"#FFB22B"} d={gem?"M0 2l2-2h3l2 2-3.500 5z":"M2 0h3v1h1v1h1v3H6v1H5v1H2V6H1V5H0V2h1V1h1z"}/>
    <Path fill="#FFF7C2" d="M2 1h2v1H2v2H1V2h1z"/>
   </Svg>
 </Animated.View>
}
