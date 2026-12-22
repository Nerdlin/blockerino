import React, {useEffect,useRef,useState} from "react";
import {Image,View,Text,Pressable,Platform} from "react-native";
import {useSharedValue} from "react-native-reanimated";
import {useAtom} from "jotai";
import {frontAtom,freshFront} from "@/constants/CampFront";
import {FUSE,NESTS,HEART,raidStep,type Brood} from "@/constants/CaveRaid";
import {heroSheets,type HeroWear} from "@/constants/CampHero";
import {useLanguage} from "@/constants/Localization";
import {FOLK} from "@/constants/CampFolk";
import {folkLookFor,useFolkLook} from "@/constants/CampFolkStore";
import {Guard,Perch,Arrow,Rider,SheetView,GREED,IvoryMask} from "./CampLife";
import {AbyssCreature} from "./IslandArt";
import {FrontArt} from "./FrontArt";
import {SiegeStage} from "@/siege-engine/SiegeStage";
import {siegeTag,useSiegeEngineOn} from "@/siege-engine/tag";
import {WORLD_W} from "@/constants/CampWorld";

const abs={position:"absolute"} as const;
const pixel=Platform.OS==="web"?{imageRendering:"pixelated"} as any:{};
function Torch({x,s,time,quiet}:{x:number;s:number;time:number;quiet:boolean}){
 const frame=quiet?0:Math.floor(time*10)%8;
 const px=s/12;
 const engine=useSiegeEngineOn();
 return <View pointerEvents="none" {...siegeTag({siege:"held"})} style={{...abs,left:Math.round(x*s),top:Math.round(19.35*s)}}>
  {!engine&&<Image source={require("../assets/camp/torch-light.png")} style={[abs,{left:-8*s,top:-8.5*s,width:16*s,height:16*s,opacity:quiet?1:.88+.12*Math.sin(time*9)}]}/>}
  <Image source={require("../assets/camp/torch-grip.png")} style={[abs,pixel,{left:-4*px,width:8*px,height:14*px}]}/>
  <View {...siegeTag({siegeLight:"cave"})} style={{...abs,left:-21*px,top:-47*px,width:42*px,height:48*px,overflow:"hidden"}}>
   <Image source={require("../assets/camp/flame-classic-1.png")} resizeMode="stretch"
    style={[abs,pixel,{left:-frame*42*px,width:336*px,height:54*px}]}/>
  </View>
 </View>;
}

function Defender({e,time,line,scale,quiet}:{e:Brood;time:number;line:number;scale:number;quiet:boolean}){
 const frame=useSharedValue(0);
 const stage=e.death!==undefined?"die":e.x<=line+.1?"attack":"walk";
 useEffect(()=>{
   frame.value=quiet?0:e.death!==undefined?Math.min(11,Math.floor((time-e.death)*14)):Math.floor(time*11)%8;
 },[time,frame,quiet,e.death]);
 const size=64/21*scale;
 return <View style={{...abs,left:e.x*scale-size/2,top:24*scale-size,width:size,height:size,transform:[{scaleX:-1}]}}>
  {e.kind==="brute"?<AbyssCreature kind="brute" scale={scale} frame={frame} attack={stage==="attack"} dying={!e.hp}/>:
   <SheetView full sheet={GREED[stage]} scale={scale} frame={frame}/>}
  {e.kind==="mask"&&<IvoryMask stage={stage} frame={frame} unit={scale/21}/>}
 </View>;
}

type Props={zoom?:number;scale:number;width:number;rows:number;quiet:boolean;hero:HeroWear;earned:number;
 finish:()=>Promise<boolean>; defeat?:()=>Promise<void>; sound?:(id:"caveBlast"|"bowLoose")=>void};
export default function CaveTunnel(props:Props){
 const {scale:s,width,rows,quiet,hero,earned,zoom=0}=props;
 const {t}=useLanguage();
 const [front,setFront]=useAtom(frontAtom);
 const [chosen]=useFolkLook();
 const folk=FOLK[folkLookFor(chosen,earned)];
 const [r,render]=useState(front.tunnel!);
 const current=useRef(r);
 const latest=useRef(props);
 latest.current=props;
 const input=useRef({left:false,hold:false});
 const teams=front.squads??[];
 const archers=teams.reduce((n,a)=>n+a.archers,0);
 const knights=teams.filter(a=>a.knight).length;
 const x=useSharedValue(r.x), gallop=useSharedValue(0), step=useSharedValue(0);
 useEffect(()=>{
  const keys=new Set<string>();
  const release=()=>{keys.clear();input.current={hold:false,left:false};};
  const key=(e:KeyboardEvent)=>{
   if(!["ArrowLeft","KeyA","KeyS","Space"].includes(e.code))return;
   e.preventDefault();
   if(e.type==="keydown")keys.add(e.code);else keys.delete(e.code);
   input.current={hold:keys.has("KeyS")||keys.has("Space"),left:keys.has("KeyA")||keys.has("ArrowLeft")};
  };
  if(Platform.OS==="web"){
   window.addEventListener("keydown",key);
   window.addEventListener("keyup",key);
   window.addEventListener("blur",release);
  }
  let last=Date.now(),saved=last,ending=0;
  const save=()=>{
   const tunnel=current.current;
   setFront(f=>f.tunnel?{...f,tunnel}:f);
  };
  const timer=setInterval(()=>{
   const now=Date.now();
   let dt=Math.min(.25,(now-last)/1000);
   last=now;
   if(Platform.OS==="web"&&document.hidden)return;
   const prev=current.current;
   let next=prev;
   while(dt>0){
    const part=Math.min(dt,.05);
    next=raidStep(next,part,input.current,hero.mount,archers,knights);
    dt-=part;
   }
   if(prev.cooldown<next.cooldown)latest.current.sound?.("bowLoose");
   if(next.phase!==prev.phase&&(next.phase==="escape"||next.phase==="escaped"))latest.current.sound?.("caveBlast");
   current.current=next;
   x.value=next.x;
   gallop.value=Number(next.ride.speed>7);
   step.value=quiet?0:Math.floor(next.x*2)%8;
   render(next);
   if(now-saved>900||next.phase!==prev.phase){save();saved=now;}
   if(next.phase==="caught"||next.phase==="escaped"){
    if(!ending)ending=now;
    if(now-ending<650)return;
    clearInterval(timer);
    if(next.phase==="caught"){
     setFront({...freshFront,defeated:true});
     void latest.current.defeat?.();
    }else{
     setFront(f=>f.tunnel?{...f,tunnel:undefined,detonated:true,escapedAt:now}:f);
     void latest.current.finish().catch(()=>false);
    }
   }
  },40);
  return ()=>{
   clearInterval(timer);
   save();
   if(Platform.OS==="web"){
    window.removeEventListener("keydown",key);
    window.removeEventListener("keyup",key);
    window.removeEventListener("blur",release);
   }
  };
 },[archers,knights,hero.mount,quiet,setFront,x,gallop,step]);
 const escape=r.phase==="escape";
 const combat=r.phase==="fight";
 const fuse=r.phase==="fuse";
 const ended=r.phase==="caught"||r.phase==="escaped";
 const cells=width/s;
 const camera=r.x-Math.min(cells*.45,Math.max(cells-20,cells*.32));
 const tile=Math.max(rows*.71*384/155,46);
 const cart=r.x-9+Math.max(0,r.x-(HEART-17));
 const target=r.enemies.find(e=>e.hp)?.x??NESTS[r.nest];
 const pulse=quiet?1:1+.035*Math.sin(r.time*6);
 const label=escape?t("camp.raid.escape"):fuse?t("camp.raid.fuse"):combat?t("camp.raid.fight"):t("camp.raid.advance");
 const ground=Math.round(rows*.71);
 const world=<>
  <View style={{...abs,top:Math.round(((zoom?ground:rows*.71)-24)*s)+(escape&&!quiet?Math.round(2*Math.sin(r.time*38)):0),left:zoom?0:-Math.round(camera*s)}}>
   {Array.from({length:Math.ceil(cells/tile)+2},(_,i)=>Math.floor(camera/tile)+i).map(i=>
    <Image key={i} source={require("../scripts/art/siege/tunnel.png")} resizeMode="stretch" {...siegeTag({siege:"back"})} style={[abs,pixel,{left:Math.floor(i*tile*s),top:(24-155/384*tile)*s,width:Math.ceil(tile*s)+1,height:tile*s*216/384,transform:[{scaleX:i%2?-1:1}]}]}/>)}
   {NESTS.map((n,i)=>i>=r.nest&&Math.abs(n-r.x)<cells+10&&<View key={n} {...siegeTag({siegeLight:"rift"})} style={{...abs,left:(n-7)*s,top:(24-14*.79)*s,opacity:i===r.nest&&!r.hp?0:1}}>
    <Image source={require("../scripts/art/siege/nest.png")} style={[pixel,{width:14*s,height:14*s,transformOrigin:"50% 84%",transform:[{scaleY:pulse}]}]}/>
    {combat&&r.nest===i&&<View style={{...abs,left:4*s,width:s*6*r.hp/(5+i),height:3,backgroundColor:"#ff558d"}}/>}
   </View>)}
   <Image {...siegeTag({siegeLight:"rift"})} source={require("../assets/camp/cave-heart.png")} style={[abs,pixel,{left:(HEART-8)*s,top:8*s,width:16*s,height:16*s,transformOrigin:"50% 100%",transform:[{scaleY:pulse}]}]}/>
   {!escape&&!ended&&<View style={{...abs,left:0,top:0}} {...siegeTag({siege:"units"})}>
    <View style={{...abs,left:(cart-2.5)*s,top:19*s}}><FrontArt name="bomb" height={5*s}/></View>
    {[0,2].map(i=><View key={i} style={{...abs,left:(cart-6-i)*s,top:(24-62/12)*s}}><SheetView sheet={folk.builder} frame={step} scale={s}/></View>)}
    {Array.from({length:Math.min(4,archers)},(_,i)=><React.Fragment key={i}>
     <Perch left={r.x-5-i*2.5-(i>0?12:0)} row={24} scale={s} delay={i*110} alert={combat&&!quiet} sheet={folk.archer}/>
     {combat&&target&& !quiet&&<Arrow fromX={r.x-3.5-i*2.5-(i>0?12:0)} target={target} row={22} scale={s} delay={i*110} dir={1}/>}
    </React.Fragment>)}
    {teams.map((team,i)=><Guard key={i} x={r.x+4.8-i*2+(cart-r.x+9)*.32} knight={team.knight} scale={s} walking={!combat&&!fuse} attack={combat&&target<=r.x+7} quiet={quiet}/>)}
    {r.enemies.map((e,i)=><Defender key={r.spawned-r.enemies.length+i} e={e} time={r.time} scale={s} quiet={quiet} line={r.x+6}/>)}
   </View>}
   <Rider sprite={heroSheets(hero)} scale={s} quiet={quiet} x={x} gallop={gallop} fighting={false}/>
   <Torch x={r.x+(escape?-1:1)} s={s} time={r.time} quiet={quiet}/>
   {escape&&<>
    <View {...siegeTag({siege:"front"})} style={{...abs,top:(24-rows*.72)*s,left:(r.blast+rows*.17)*s,height:rows*.72*s,width,backgroundColor:"#fc8d2e"}}/>
    {[0,1,2,3,4].map(i=>{
     const size=rows*(.43+(quiet?0:.026*Math.sin(r.time*10+i)))*s;
     return <Image key={i} {...siegeTag({siege:"front",siegeLight:"blast"})} source={require("../scripts/art/siege/blast.png")} style={[pixel,abs,{
      left:(r.blast-2+Math.cos(i*4)*1.6)*s,top:(24-i*rows*.15)*s-size*.73,width:size,height:size,
      transform:[{scaleY:i%2?-1:1}]}]}/>;
    })}
   </>}
  </View>
  {escape&&!quiet&&Array.from({length:16},(_,i)=><Image key={i} {...siegeTag({siege:"front"})} source={require("../assets/camp/vault-chip.png")} style={[abs,pixel,{
   left:(zoom?camera*s:0)+width*(i*.618%1),top:((r.time*(.65+i*.035)+i*.37)%1)*rows*s*.71,
   width:s*(.45+i%3*.16),height:s*(.35+i%3*.125),transform:[{scaleX:i%2?-1:1}]
  }]}/>)}
 </>;
 return <View testID="cave-tunnel" style={{width,height:rows*s,backgroundColor:"#080418",overflow:"hidden"}}>
  {zoom?<SiegeStage width={width} height={rows*s} zoom={zoom} scale={s} world={{
   ground,water:null,width:cells*6,height:rows*6,day:{stage:"walk",blood:false,dark:true,cave:true},season:"winter",weather:"clear",
   bounds:[-200,WORLD_W+200],village:[0,WORLD_W],pier:-999,hero:x,offset:cells/2-Math.min(cells*.45,Math.max(cells-20,cells*.32)),still:quiet,running:true,
  }}>{world}</SiegeStage>:world}
  {ended?<View style={{...abs,inset:0,backgroundColor:r.phase==="caught"?"#651122cc":quiet?"#fc872850":"#ffdfa8"}}/>:
   <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={!escape&&!fuse}
    onPressIn={()=>{input.current[escape?"left":"hold"]=true;}}
    onPressOut={()=>{input.current={left:false,hold:false};}}
    style={{...abs,bottom:5,alignSelf:"center",minHeight:44,justifyContent:"center",paddingHorizontal:16,borderRadius:8,borderWidth:1,borderColor:escape?"#ff7050":"#ce9e67",backgroundColor:"#120e22ee"}}>
    <Text style={{color:"#ffe1a5",fontWeight:"bold"}}>{label}{combat?"  "+(r.nest+1)+"/3":escape?"  "+Math.ceil(r.x):""}</Text>
    {fuse&&<View style={{height:3,width:Math.min(100,r.time/FUSE*100)+"%" as any,backgroundColor:"#ffaa45"}}/>}
   </Pressable>}
 </View>;
}
