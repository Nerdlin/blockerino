import { SIZE } from "@/constants/SceneScale";
import React,{useEffect,useState} from "react";
import {View,Image,Pressable,Text} from "react-native";
import {useAtom} from "jotai";
import {WORLD_W} from "@/constants/CampWorld";
import {DOG_X as DOG,SITE} from "@/constants/CampLayout";
import {frontAtom,gateDestination,advanceExpedition,passenger,trained,portalX,islandOf,type Guide,type Front} from "@/constants/CampFront";
import {useLanguage} from "@/constants/Localization";
import {IslandArt} from "./IslandArt";
import {siegeTag} from "@/siege-engine/tag";

// (u, v, width, height); the height ends on the last painted row, so a picture stands on the ground and not above it
const art=[ [2,64,41,70],[58,62,44,72],[107,64,40,70],[153,60,43,74],
 [8,47,37,81],[49,70,53,58],[105,101,45,27],[152,95,47,33] ];
const pos={position:"absolute"} as const;
export const guideIds:Guide[]=["watch","baker","groom","guard"];
export function CoastArt({id,h,x=0,y=0,flip=false}:{id:number;h:number;x?:number;y?:number;flip?:boolean}){
 const [u,v,w,height]=art[id],k=h/height;
 return <View {...siegeTag(id===4?{siege:"back",siegeLight:"beacon"}:{})} style={{...pos,top:y-h,left:x-w*k/2,width:w*k,height:h,overflow:"hidden",transform:[{scaleX:flip?-1:1}]}}>
  <Image source={id<4?require("../scripts/art/siege/keepers.png"):require("../scripts/art/siege/coast.png")}
   style={[{...pos,left:-u*k,top:-v*k,width:200*k,height:200*k},{imageRendering:"pixelated"} as object]}/>
 </View>;
}
function TradeSign({x,scale,stable=false}:{x:number;scale:number;stable?:boolean}){
 const h=SIZE.stand*scale;
 const w=h*18/28;
 return <Image source={stable?require("../assets/camp/sign-stable.png"):require("../assets/camp/sign-bake.png")}
  style={[{...pos,left:Math.round(x*scale-w/2),top:Math.round(24*scale-h),width:w,height:h},{imageRendering:"pixelated"} as object]}/>;
}
export function CoastalSites({front:f,scale:s}:{front:Front;scale:number}){
 // on the shore behind the berth
 const beacon=SITE.beacon+islandOf(f).inset;
 return <>
 {f.beacon?<CoastArt id={4} x={beacon*s} y={24*s} h={s*SIZE.beacon(f.beacon)}/>:<IslandArt wild id={9} x={beacon} scale={s} h={2}/>} 
  {[0,1].map(i=>((f.gates??0)&(1<<i))!==0&&<CoastArt key={i} id={5} x={portalX(f,i?"east":"west")*s} y={24*s} h={s*8}/>)}
  {!f.dog&&<View {...siegeTag({siegeGlow:"yes"})} style={{...pos,left:0,top:0}}><CoastArt id={6} x={DOG*s} y={24*s} h={SIZE.dog*s}/><IslandArt wild id={5} x={DOG-1.5} scale={s} h={4}/></View>}
  {trained(f,"baker")&&<TradeSign x={SITE.bakery} scale={s}/>}
  {trained(f,"groom")&&<TradeSign stable x={SITE.stable} scale={s}/>}
 </>;
}

type ActionProps={/** the coin in its slot over the thing at `x`, held like every other payment; null while something else is for sale */offer:(label:string,x:number,pay:()=>void)=>React.ReactNode;heroX:{value:number};busy:{current:boolean};hire:()=>Promise<boolean>;jump:(x:number)=>void;west:number;east:number;owned:string[];farm:boolean};
export function CoastActions({offer,heroX,busy,hire,jump,west,east,owned,farm}:ActionProps){
 const [f,set]=useAtom(frontAtom);
 const [x,move]=useState(0);
 const bar=React.useRef(0);
 const [map,show]=useState(false);
 const {language,t}=useLanguage();
 const ru=language==="ru";
 useEffect(()=>{
  const id=setInterval(()=>move(Math.round(heroX.value)),100);
  return ()=>clearInterval(id);
 },[heroX]);
 const inset=islandOf(f).inset;
 const side=x<WORLD_W/2?"west":"east";
 const bit=side==="west"?1:2;
 const near=(at:number)=>Math.abs(x-at)<6;
 const gate=near(portalX(f,side))&&!f.hp[side];
 useEffect(()=>{if(!gate)show(false);},[gate]);
 if(f.bomb||f.chase||f.sailing||f.assault||f.forging)return null;
 const act=async(update:(a:Front)=>Front,free:boolean)=>{
  if(busy.current||Math.abs(heroX.value-x)>2)return;
  busy.current=true;
  try{if(free||await hire())set(update);}finally{busy.current=false;}
 };
 // one coin at a time: the first of these within reach is the one for sale
 const sale=(at:number,label:string,update:(a:Front)=>Front)=>{offers.push([label,at,update]);return null;};
 const offers:[string,number,(a:Front)=>Front][]=[];
 const button=(label:string,update:(a:Front)=>Front)=><Pressable accessibilityRole="button" onPress={()=>void act(update,true)} style={{padding:10,backgroundColor:"#151628ed",borderRadius:6,borderWidth:1,borderColor:"#d09a55"}}>
  <Text style={{color:"#ffe1a1",fontSize:12}}>{label}</Text>
 </Pressable>;
 const mounts=Array.from(new Set(["chestnut",...(f.mounts??[]),...owned.filter(k=>k.startsWith("mount:")).map(k=>k.slice(6))]));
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
    style={{width:"100%",height:46,justifyContent:"center",backgroundColor:"#112c42ef",borderRadius:8,borderColor:"#65f5e2",borderWidth:1}}>
    <Text pointerEvents="none" style={{textAlign:"center",color:"#afffe8"}}>{ru?"Запад   ·   Нажмите на шкалу острова   ·   Восток":"West   ·   Tap the island scale   ·   East"}</Text>
   </Pressable>:<Pressable accessibilityRole="button" onPress={()=>show(true)} style={{padding:11,backgroundColor:"#143347",borderRadius:6}}><Text style={{color:"#86ffe8"}}>{ru?"Перенестись":"Teleport"}</Text></Pressable>
   :sale(portalX(f,side),ru?"Построить телепорт":"Build portal",a=>({...a,gates:(a.gates??0)|bit})))}
  {near(SITE.beacon+inset)&&(f.beacon??0)<3&&sale(SITE.beacon+inset,(ru?"Маяк · ":"Beacon · ")+(ru?["дерево","камень","железо"]:["wood","stone","iron"])[f.beacon??0],a=>({...a,beacon:(a.beacon??0)+1}))}
  {near(DOG)&&!f.dog&&sale(DOG,ru?"Освободить собаку":"Rescue dog",a=>({...a,dog:true}))}
  {near(SITE.bakery)&&trained(f,"baker")&&(f.recruits?.length??0)<3&&!f.bread&&sale(SITE.bakery,ru?"Испечь хлеб":"Bake bread",a=>({...a,bread:Date.now()}))}
  {near(SITE.stable)&&farm&&passenger(f)==="groom"&&button(ru?"Открыть конюшню":"Open stable",a=>advanceExpedition(a,"tower"))}
  {near(SITE.stable)&&trained(f,"groom")&&mounts.length>1&&sale(SITE.stable,t("camp.hero.item.mount."+next),a=>({...a,steed:next,mounted:true}))}
  {near(side==="west"?west:east)&&trained(f,"guard")&&f.squads?.some(s=>s.side!==side)&&sale(side==="west"?west:east,ru?"Рог созыва":"Rally horn",a=>({...a,horn:side}))}
 </View>;
 const [first]=offers;
 return <>{rows}{first&&offer(first[0],first[1],()=>void act(first[2],false))}</>;
}
