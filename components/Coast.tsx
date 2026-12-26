import { campNow, setInterval, clearInterval } from "@/constants/CampTime";
import { GRID_PPC, riderPpc, SIZE } from "@/constants/SceneScale";
import React,{useEffect,useState} from "react";
import {View,Image,Pressable,Text} from "react-native";
import {useAtom} from "jotai";
import {WORLD_W} from "@/constants/CampWorld";
import {DOG_X as DOG,SITE,TRADE_X} from "@/constants/CampLayout";
import {bakeNeeds,bake,canBake,payTrade,wantsTrade,setDown,withRider,brought,frontAtom,gateDestination,advanceExpedition,passenger,trained,portalX,islandOf,type Guide,type Front} from "@/constants/CampFront";
import {useLanguage} from "@/constants/Localization";
import {IslandArt} from "./IslandArt";
import {useSharedValue} from "react-native-reanimated";
import type {Season} from "@/siege-engine/scenery";
import {PEOPLE} from "@/constants/CampPeople";
import {frontier} from "@/constants/Frontier";
import {SheetView} from "./camp/parts";
import {Spot} from "./camp/Spot";
import {BakeHouse} from "./camp/Bakery";
import {HUD_TONES,HudHint,HudLink,PixelFrame} from "./camp/PixelHud";
import {siegeTag} from "@/siege-engine/tag";
import {emitFx} from "@/siege-engine/fx";
import {GRID,GRID_CELL} from "@/constants/GridArt";
import {GridArt} from "./camp/GridArt";
import {GRID_FOLK} from "@/constants/GridFolk";

// (u, v, width, height); the height ends on the last painted row, so a picture stands on the ground and not above it
// the beacon, the gate, the dog, the boar; 0 to 3 are the hermits, who have sheets of their own (scripts/grid_folk.py)
const art:Record<number,readonly [number,number,number,number]>={4:[8,47,37,81],5:[49,70,53,58],6:[8,96,102,72],7:[152,95,47,33]};
const COAST={src:require("../scripts/art/siege/coast.png"),w:200,h:200},DOGS={src:require("../assets/camp/dog.png"),w:944,h:168};
const pos={position:"absolute"} as const;
export const guideIds:Guide[]=["watch","baker","groom","guard"];
export function CoastArt({id,h,x=0,y=0,flip=false}:{id:number;h:number;x?:number;y?:number;flip?:boolean}){
 const man=GRID_FOLK["hermit-"+guideIds[id]];
 if(man){
  // a hermit is asked for at the height of a man, and his picture is that high already
  const p=h/SIZE.foot/GRID_PPC;
  return <View style={{...pos,top:y-man.h*p,left:x-man.w*p/2,width:man.w*p,height:man.h*p,overflow:"hidden",transform:[{scaleX:flip?-1:1}]}}>
   <Image source={man.src} resizeMode="stretch" style={[{...pos,left:0,top:0,width:man.w*man.frames*p,height:man.h*p},{imageRendering:"pixelated"} as object]}/>
  </View>;
 }
 const drawn=id===6?"dog":id===7?"prop-boar":undefined;
 if(drawn&&GRID[drawn]){
  const {w,h:rows}=GRID[drawn]!,k=h/(id===6?SIZE.dog:3.2)/GRID_CELL;
  return <View style={{...pos,left:x-w*k/2,top:y-rows*k}}><GridArt name={drawn} k={k} flip={flip}/></View>;
 }
 const [u,v,w,height]=art[id],k=h/height,from=id===6?DOGS:COAST;
 return <View {...siegeTag(id===4?{siege:"back",siegeLight:"beacon"}:{})} style={{...pos,top:y-h,left:x-w*k/2,width:w*k,height:h,overflow:"hidden",transform:[{scaleX:flip?-1:1}]}}>
  <Image source={from.src} resizeMode="stretch"
   style={[{...pos,left:-u*k,top:-v*k,width:from.w*k,height:from.h*k},{imageRendering:"pixelated"} as object]}/>
 </View>;
}
/** The stable, and in it whoever would be led out next. */
function StableHouse({front:f,scale:s,season}:{front:Front;scale:number;season:Season}){
 const still=useSharedValue(0);
 const list=stabled(f),waits=list[(list.indexOf(f.steed??"chestnut")+1)%list.length];
 const beast=list.length>1?PEOPLE["hero_mount_"+waits]:undefined;
 // the size he has under the saddle
 const ppc=riderPpc("hero_mount_"+waits);
 return <>
  <Spot name="stable" testID="camp-stable" x={SITE.stable} season={season} scale={s} tag={siegeTag({siege:"build",siegeLight:"torch"})}/>
  {beast&&<View testID={"stable-"+waits} {...siegeTag({siege:"units"})} style={{...pos,left:(SITE.stable-beast.w/ppc/2)*s,top:(24-beast.h/ppc)*s}}><SheetView full sheet={{...beast,ppc}} scale={s} frame={still}/></View>}
 </>;
}
export function CoastalSites({front:f,scale:s,season="summer",quiet=false,walls=frontier(1,f.land?.built)}:{front:Front;scale:number;season?:Season;quiet?:boolean;/** the outermost whole walls */walls?:{west:number;east:number}}){
 // on the shore behind the berth
 const beacon=SITE.beacon+islandOf(f).inset;
 return <>
 {f.beacon?<CoastArt id={4} x={beacon*s} y={24*s} h={s*SIZE.beacon(f.beacon)}/>:<IslandArt wild id={9} x={beacon} scale={s} h={2}/>} 
  {[0,1].map(i=>((f.gates??0)&(1<<i))!==0&&<CoastArt key={i} id={5} x={portalX(f,i?"east":"west")*s} y={24*s} h={s*8}/>)}
  {!f.dog&&<View {...siegeTag({siegeGlow:"yes"})} style={{...pos,left:0,top:0}}><CoastArt id={6} x={DOG*s} y={24*s} h={SIZE.dog*s}/><IslandArt wild id={5} x={DOG-1.5} scale={s} h={4}/></View>}
  {trained(f,"baker")&&<BakeHouse loaves={f.loaves?.length??0} season={season} scale={s}/>}
  {trained(f,"groom")&&<StableHouse front={f} season={season} scale={s}/>}
  {/* the war horn of the hermit: one on its post behind either wall, lifted at the side it was last blown from */}
  {trained(f,"guard")&&(["west","east"] as const).map(side=><Spot key={side} name="warhorn" testID={"war-horn-"+side} flip={side==="west"} frame={f.horn===side&&!quiet?1:0} season={season} x={hornAt(walls,side)} scale={s} tag={siegeTag({siege:"units",siegeGlow:"yes"})}/>)}
 </>;
}

/** every mount he has ridden, and the ones he owns */
const stabled=(f:Front,owned:string[]=[])=>Array.from(new Set(["chestnut",...(f.mounts??[]),...owned.filter(k=>k.startsWith("mount:")).map(k=>k.slice(6))]));
/** just inside the wall */
export const hornAt=(walls:{west:number;east:number},side:"west"|"east")=>side==="west"?walls.west+7.2:walls.east-7.2;
type ActionProps={/** the merchant stands by the fire and holds out his hand */trader?:boolean;/** the horn has been blown */horn?:(side:"west"|"east")=>void;/** the coin in its slot over the thing at `x`, held like every other payment; null while something else is for sale */offer:(label:string,x:number,pay:()=>void)=>React.ReactNode;/** a button that costs nothing hangs over the scene */linked?:(on:boolean)=>void;heroX:{value:number};busy:{current:boolean};hire:()=>Promise<boolean>;jump:(x:number)=>void;west:number;east:number;owned:string[];farm:boolean};
export function CoastActions({trader,horn,offer,linked,heroX,busy,hire,jump,west,east,owned,farm}:ActionProps){
 const [f,set]=useAtom(frontAtom);
 const [x,move]=useState(0);
 const bar=React.useRef(0);
 const [map,show]=useState(false);
 const {language,t}=useLanguage();
 const ru=language==="ru";
 /** the horse stands still */
 const [rests,rest]=useState(false);
 useEffect(()=>{
  let was=heroX.value,still=0;
  const id=setInterval(()=>{const at=heroX.value;still=Math.abs(at-was)<.05?still+1:0;was=at;move(Math.round(at));rest(still>=4);},100);
  return ()=>clearInterval(id);
 },[heroX]);
 const inset=islandOf(f).inset;
 const side=x<WORLD_W/2?"west":"east";
 const bit=side==="west"?1:2;
 const near=(at:number)=>Math.abs(x-at)<6;
 const gate=near(portalX(f,side))&&!f.hp[side];
 useEffect(()=>{if(!gate)show(false);},[gate]);
 const away=!!(f.bomb||f.chase||f.sailing||f.assault||f.forging);
 const opens=near(SITE.stable)&&farm&&brought(f)==="groom"&&withRider(f,SITE.stable);
 const links=!away&&(gate&&!!((f.gates??0)&bit)||rests&&!!passenger(f)||opens);
 useEffect(()=>{linked?.(links);return ()=>linked?.(false);},[links,linked]);
 if(away)return null;
 const act=async(update:(a:Front)=>Front,free:boolean)=>{
  if(busy.current||Math.abs(heroX.value-x)>2)return;
  busy.current=true;
  try{if(free||await hire())set(update);}finally{busy.current=false;}
 };
 // one coin at a time: the first of these within reach is the one for sale
 const sale=(at:number,label:string,update:(a:Front)=>Front)=>{offers.push([label,at,update]);return null;};
 const offers:[string,number,(a:Front)=>Front][]=[];
 const button=(label:string,update:(a:Front)=>Front)=><HudLink text={label} icon="horse" onPress={()=>void act(update,true)}/>;
 const mounts=stabled(f,owned);
 const next=mounts[(mounts.indexOf(f.steed??"chestnut")+1)%mounts.length];
 // below the big number of the dawn, above the pay button, side by side so a small window holds them
 const rows=<View pointerEvents="box-none" style={{...pos,top:"38%",alignSelf:"center",alignItems:"center",justifyContent:"center",flexDirection:"row",flexWrap:"wrap",gap:6,width:"86%"}}>
  {gate&&((f.gates??0)&bit?map?
   <Pressable accessibilityRole="button" accessibilityLabel={ru?"Выбрать место":"Choose destination"}
    onLayout={e=>{bar.current=e.nativeEvent.layout.width;}}
    onPress={e=>{
     const rect=(e.currentTarget as unknown as HTMLElement)?.getBoundingClientRect?.();
     const event=e.nativeEvent as typeof e.nativeEvent & {clientX?:number};
     const touch=event.changedTouches?.[0] as {clientX?:number} | undefined;
     const client=event.clientX ?? touch?.clientX;
     const offset=rect && client!=null ? client-rect.left : event.locationX;
     const destination=gateDestination(inset,offset,rect?.width ?? bar.current);
     if(destination==null)return;
     jump(destination);
     show(false);
    }}
    style={{width:"100%",height:46}}>
    <PixelFrame tone="find" pointerEvents="none" style={{height:46,justifyContent:"center"}}><Text style={{textAlign:"center",fontFamily:"Silkscreen",fontSize:11,color:HUD_TONES.find.text}}>{ru?"Запад  ·  Нажмите на шкалу острова  ·  Восток":"West  ·  Tap the island scale  ·  East"}</Text></PixelFrame>
   </Pressable>:<HudLink text={ru?"Перенестись":"Teleport"} icon="gem" onPress={()=>show(true)}/>
   :sale(portalX(f,side),ru?"Построить телепорт":"Build portal",a=>{emitFx({t:"built",x:portalX(a,side)});return {...a,gates:(a.gates??0)|bit};}))}
  {near(SITE.beacon+inset)&&(f.beacon??0)<3&&sale(SITE.beacon+inset,(ru?"Маяк · ":"Beacon · ")+(ru?["дерево","камень","железо"]:["wood","stone","iron"])[f.beacon??0],a=>{emitFx({t:"built",x:SITE.beacon+inset});return {...a,beacon:(a.beacon??0)+1};})}
  {near(DOG)&&!f.dog&&sale(DOG,ru?"Освободить собаку":"Rescue dog",a=>({...a,dog:true}))}
  {near(SITE.bakery)&&canBake(f)&&sale(SITE.bakery,ru?"Испечь хлеб":"Bake bread",a=>bake(a,campNow()))}
  {trader&&near(TRADE_X)&&wantsTrade(f)&&sale(TRADE_X,t("camp.trade"),payTrade)}
  {/* he may be put down anywhere; at the stable the groom has his work */}
  {rests&&!!passenger(f)&&button(t("camp.setDown"),a=>{emitFx({t:"seat",x:heroX.value});return setDown(a,heroX.value+1.6);})}
  {opens&&button(ru?"Открыть конюшню":"Open stable",a=>advanceExpedition(a,"tower"))}
  {near(SITE.stable)&&trained(f,"groom")&&mounts.length>1&&sale(SITE.stable,t("camp.hero.item.mount."+next),a=>({...a,steed:next,mounted:true}))}
  {near(hornAt({west,east},side))&&trained(f,"guard")&&f.squads?.some(s=>(f.horn??s.side)!==side)&&sale(hornAt({west,east},side),ru?"Рог сбора":"Rally horn",a=>{horn?.(side);return {...a,horn:side};})}
 </View>;
 // who would be led out, and what he is good for
 const choice=near(SITE.stable)&&trained(f,"groom")&&mounts.length>1&&<PixelFrame testID="stable-power" tone="find" pointerEvents="none" style={{...pos,top:"20%",alignSelf:"center",maxWidth:"72%",paddingHorizontal:12,paddingVertical:7}}>
  <Text style={{fontFamily:"SilkscreenBold",fontSize:12,textAlign:"center",color:HUD_TONES.find.text}}>{t("camp.hero.item.mount."+next)}</Text>
  <Text style={{fontFamily:"Silkscreen",fontSize:10,lineHeight:14,textAlign:"center",color:"#E4DAF0"}}>{t("camp.hero.power."+next)}</Text>
 </PixelFrame>;
 const [first]=offers;
 const bread=near(SITE.bakery)&&!first?bakeNeeds(f):null;
 return <>{choice}{rows}{bread&&<HudHint text={t(`camp.need.${bread}`)}/>}{first&&offer(first[0],first[1],()=>void act(first[2],false))}</>;
}
