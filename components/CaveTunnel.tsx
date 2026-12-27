import { campNow, setInterval, clearInterval } from "@/constants/CampTime";
import React, {useEffect,useRef,useState} from "react";
import {ActionButton} from "./camp/ActionButton";
import {HudStamina,HudStrip,PixelFrame} from "./camp/PixelHud";
import {Image,View,Text,Pressable,Platform} from "react-native";
import Animated,{useAnimatedStyle,useSharedValue,withDelay,withTiming} from "react-native-reanimated";
import {useAtom} from "jotai";
import {onFlush} from "@/constants/CampStay";
import {frontAtom,ISLANDS,islandNumber,lostFront} from "@/constants/CampFront";
import {FUSE,HALL,FUSE_SPOT,SHOT_FLIGHT,volleyReady,raidStep,settleRaid,lineOf,nestsOf,heartOf,incubatorOpen,SEA,type Brood} from "@/constants/CaveRaid";
import {CaveHall,PlainHall,PlainWater,FallingStones,cavePlates} from "./camp/CaveArt";
import {emitFx} from "@/siege-engine/fx";
import {onGlass} from "@/siege-engine/phone/shell";
import {buttonsSetting} from "@/constants/SiegeButtons";
import {Caption,CleanContext,ReinMark,Reins} from "./camp/Reins";
import {heroSheets,type HeroWear} from "@/constants/CampHero";
import {useLanguage} from "@/constants/Localization";
import {FOLK} from "@/constants/CampFolk";
import {folkLookFor,useFolkLook} from "@/constants/CampFolkStore";
import {Guard,Perch,Arrow,Rider,SheetView} from "./CampLife";
import {inBox} from "./camp/parts";
import {GRID,GRID_CELL} from "@/constants/GridArt";
import {ACT,DEATH,FoeArt} from "./camp/greed";
import {FrontArt} from "./FrontArt";
import {SiegeStage} from "@/siege-engine/SiegeStage";
import {siegeTag,useSiegeEngineOn} from "@/siege-engine/tag";
import {MONSTER_SIZE,WORLD_W} from "@/constants/CampWorld";
import {strideOf} from "@/constants/Stride";

/** the fire of the torch he holds */
const TORCH=GRID["flame-cave"]!;
const abs={position:"absolute"} as const;
/** No keys to name: a phone, the page inside the app, or a browser worked with a finger. */
const pixel=Platform.OS==="web"?{imageRendering:"pixelated"} as any:{};
function Torch({x,s,time,quiet}:{x:number;s:number;time:number;quiet:boolean}){
 const frame=quiet?0:Math.floor(time*10)%8;
 const px=s/12,u=s/GRID_CELL;
 const engine=useSiegeEngineOn();
 return <View pointerEvents="none" {...siegeTag({siege:"held"})} style={{...abs,left:Math.round(x*s),top:Math.round(19.35*s)}}>
  {!engine&&<Image source={require("../assets/camp/torch-light.png")} style={[abs,{left:-8*s,top:-8.5*s,width:16*s,height:16*s,opacity:quiet?1:.88+.12*Math.sin(time*9)}]}/>}
  <Image source={require("../assets/camp/torch-grip.png")} style={[abs,pixel,{left:-4.5*px,width:9*px,height:15*px}]}/>
  <View {...siegeTag({siegeLight:"cave"})} style={{...abs,left:-14*u,top:-31*u,width:TORCH.w*u,height:32*u,overflow:"hidden"}}>
   <Image source={TORCH.src} resizeMode="stretch"
    style={[abs,pixel,{left:-frame*TORCH.w*u,width:TORCH.w*TORCH.frames*u,height:TORCH.h*u}]}/>
  </View>
 </View>;
}

function Defender({e,time,line,scale,quiet}:{e:Brood;time:number;line:number;scale:number;quiet:boolean}){
 const frame=useSharedValue(0);
 const stage=e.death!==undefined?"die":e.x<=line+.1?"attack":"walk";
 useEffect(()=>{
   frame.value=quiet?0:e.death!==undefined?Math.min(DEATH-1,Math.floor((time-e.death)*14)):Math.floor(time*11)%ACT;
 },[time,frame,quiet,e.death]);
 const size=MONSTER_SIZE*scale;
 // a blow knocks it half a step back for a moment
 const flinch=!quiet&&e.hitAt!==undefined&&time-e.hitAt<.12?.5:0;
 return <View testID="cave-enemy" style={{...abs,left:(e.x+flinch)*scale-size/2,top:24*scale-size,width:size,height:size,transform:[{scaleX:-1}]}}>
  <FoeArt kind={e.kind} act={stage} frame={frame} scale={scale}/>
 </View>;
}

type Props={zoom?:number;scale:number;width:number;rows:number;quiet:boolean;hero:HeroWear;earned:number;
 finish:()=>Promise<boolean>; defeat?:()=>Promise<void>; sound?:(id:"caveBlast"|"bowLoose"|"woodHit")=>void};
export default function CaveTunnel(props:Props){
 const {scale:s,width,rows,quiet,hero,earned,zoom=0}=props;
 const {t}=useLanguage();
 const [front,setFront]=useAtom(frontAtom);
 const [chosen]=useFolkLook();
 const folk=FOLK[folkLookFor(chosen,earned)];
 // a raid that has not moved yet takes the halls of this island
 const [r,render]=useState(()=>settleRaid(front.tunnel!,front.island??1));
 const current=useRef(r);
 const latest=useRef(props);
 latest.current=props;
 const input=useRef<{left:boolean;hold:boolean;right?:boolean;strike?:boolean}>({left:false,hold:false});
 const [plates]=useState(cavePlates);
 const teams=front.squads??[];
 const archers=teams.reduce((n,a)=>n+a.archers,0);
 const knights=teams.filter(a=>a.knight).length;
 const x=useSharedValue(r.x), gallop=useSharedValue(0), step=useSharedValue(0), mounted=useSharedValue(r.ride), wave=useSharedValue(r.blast);
 useEffect(()=>{
  const keys=new Set<string>();
  const release=()=>{keys.clear();input.current={hold:false,left:false};};
  const key=(e:KeyboardEvent)=>{
   if(!["ArrowLeft","KeyA","ArrowRight","KeyD","KeyS","Space"].includes(e.code))return;
   e.preventDefault();
   if(e.type==="keydown")keys.add(e.code);else keys.delete(e.code);
   input.current={hold:keys.has("KeyS")||keys.has("Space"),left:keys.has("KeyA")||keys.has("ArrowLeft"),right:keys.has("KeyD")||keys.has("ArrowRight"),
    strike:input.current.strike||(e.type==="keydown"&&e.code==="Space"&&!e.repeat)};
  };
  if(Platform.OS==="web"){
   window.addEventListener("keydown",key);
   window.addEventListener("keyup",key);
   window.addEventListener("blur",release);
  }
  let last=campNow(),saved=last,ending=0,shook=0,oozed=0;
  const save=()=>{
   const tunnel=current.current;
   setFront(f=>f.tunnel?{...f,tunnel}:f);
  };
  const timer=setInterval(()=>{
   const now=campNow();
   let dt=Math.min(.25,(now-last)/1000);
   last=now;
   if(Platform.OS==="web"&&document.hidden)return;
   const prev=current.current;
   let next=prev;
   while(dt>0){
    const part=Math.min(dt,.05);
    next=raidStep(next,part,input.current,hero.mount,archers,knights,front.island??1);
    dt-=part;
    // one press, one volley
    input.current.strike=false;
   }
   // a twang for every volley; knights alone sound like blades on wood
   if(next.shot&&next.shot.at!==prev.shot?.at)latest.current.sound?.("bowLoose");
   else if(!archers&&knights&&["fight","hold","fuse"].includes(next.phase)&&prev.cooldown<next.cooldown&&next.enemies.length)latest.current.sound?.("woodHit");
   // a core opens with a wet swell
   if(!incubatorOpen(prev)&&incubatorOpen(next)>0)emitFx({t:"caveOpen",x:nestsOf(next)[next.nest]});
   // the sea mouth is heard for as long as the party is near it
   if(["advance","fight","hold","fuse"].includes(next.phase)&&next.x>heartOf(next)-24&&now-oozed>=700){
    oozed=now;
    emitFx({t:"ooze",x:heartOf(next)+SEA});
   }
   // an incubator gives way and comes down
   if(next.broke!==undefined&&prev.broke===undefined){
    emitFx({t:"caveBreak",x:nestsOf(next)[next.nest]});
    latest.current.sound?.("woodHit");
    if(!quiet)emitFx({t:"shake",px:2});
   }
   // the nearer the fire, the harder the ground shakes and the louder it roars
   if(next.phase==="escape"){
    if(now-shook>=500){
     shook=now;
     const gap=next.blast-next.x;
     if(!quiet)emitFx({t:"shake",px:Math.max(1,Math.min(3,4-gap/15))});
     emitFx({t:"rumble",level:.1+.2*Math.max(0,Math.min(1,1-gap/40))});
    }
   }else if(next.phase==="fuse"&&next.lit){
    // it gathers under the dome while the fuse burns
    if(now-shook>=260){shook=now;if(!quiet)emitFx({t:"shake",px:1+Math.round(next.lit)});emitFx({t:"rumble",level:.06+.12*next.lit});emitFx({t:"fuse",x:heartOf(next)-FUSE_SPOT});}
   }else if(prev.phase==="escape"||prev.lit)emitFx({t:"rumble",level:0});
   if(next.phase!==prev.phase&&(next.phase==="escape"||next.phase==="escaped"))latest.current.sound?.("caveBlast");
   current.current=next;
   x.value=next.x;
   wave.value=next.blast;
   mounted.value=next.ride;
   gallop.value=Number(next.ride.speed>7);
   step.value=quiet?0:Math.floor(next.x*2)%8;
   render(next);
   if(now-saved>900||next.phase!==prev.phase){save();saved=now;}
   if(next.phase==="caught"||next.phase==="escaped"){
    if(!ending)ending=now;
    if(now-ending<650)return;
    clearInterval(timer);
    if(next.phase==="caught"){
     setFront(lostFront);
     void latest.current.defeat?.();
    }else{
     setFront(f=>f.tunnel?{...f,tunnel:undefined,detonated:true,escapedAt:now}:f);
     // the heart of the last island is the one the account is rewarded for
     if(islandNumber(front.island)===ISLANDS.length)void latest.current.finish().catch(()=>false);
    }
   }
  },40);
  const stop=onFlush(save);
  return ()=>{
   stop();
   clearInterval(timer);
   emitFx({t:"rumble",level:0});
   save();
   if(Platform.OS==="web"){
    window.removeEventListener("keydown",key);
    window.removeEventListener("keyup",key);
    window.removeEventListener("blur",release);
   }
  };
 },[archers,knights,hero.mount,quiet,setFront,x,gallop,step,mounted,wave]);
 const escape=r.phase==="escape";
 const combat=r.phase==="fight";
 const fuse=r.phase==="fuse";
 const holding=r.phase==="hold"||fuse;
 const ended=r.phase==="caught"||r.phase==="escaped";
 const cells=width/s;
 const nests=nestsOf(r), heart=heartOf(r);
 // at the Overmind the camera looks further ahead, to where they come from
 const back=holding?cells*.22:Math.min(cells*.45,Math.max(cells-20,cells*.32));
 const camera=r.x-back;
 // the way the cart has rolled out in front of him in the last hall, 0..1
 const rolled=Math.max(0,Math.min(1,(r.x-(heart-HALL))/(HALL-FUSE_SPOT)));
 const cart=r.x-9+13*rolled;
 const line=lineOf(r);
 const living=r.enemies.find(e=>e.hp);
 const target=living?.x??(combat&&r.hp?nests[r.nest]:undefined);
 const touch=onGlass();
 const buttons=buttonsSetting.useValue(), clean=!!zoom&&!buttons;
 // out of the cave or caught in it, the last thing he sees is white; the camp comes up out of it
 const veil=useSharedValue(0);
 useEffect(()=>{veil.value=ended?withDelay(zoom&&!quiet?300:0,withTiming(1,{duration:quiet?0:zoom?120:340})):0;},[ended,quiet,veil,zoom]);
 const dusk=useAnimatedStyle(()=>({opacity:veil.value}));
 const marching=r.phase==="advance", leading=marching||r.phase==="hold", ordering=combat||holding, armed=volleyReady(r);
 const label=escape?t(touch?"camp.raid.escape.touch":"camp.raid.escape"):fuse?t(touch?"camp.raid.fuse.touch":"camp.raid.fuse")
  :t(("camp.raid."+(combat?"fight":marching?"advance":"hold")+(touch?".touch":"")) as Parameters<typeof t>[0]);
 const ground=Math.round(rows*.71);
 const world=<>
  <View style={{...abs,top:Math.round(((zoom?ground:rows*.71)-24)*s)+(escape&&!quiet?Math.round(2*Math.sin(r.time*38)):0),left:zoom?0:-Math.round(camera*s)}}>
   <CaveHall r={r} camera={camera} cells={cells} scale={s} quiet={quiet}/>
   {!escape&&!ended&&<View style={{...abs,left:0,top:0}} {...siegeTag({siege:"units"})}>
    <View style={{...abs,left:(cart-2.5)*s,top:19*s}}><FrontArt name="bomb" height={5*s} scale={s}/></View>
    {[0,2].map(i=><View key={i} style={{...abs,left:(cart-6-i+inBox(folk.builder))*s,top:(24-folk.builder.h/(folk.builder.ppc??6))*s}}><SheetView sheet={folk.builder} frame={step} scale={s}/></View>)}
    {Array.from({length:Math.min(4,archers)},(_,i)=><React.Fragment key={i}>
     <Perch left={r.x-5-i*2.5-(i>0?12:0)} row={24} scale={s} delay={i*110} alert={(combat||holding)&&!quiet} sheet={folk.archer}/>
     {target!==undefined&&!quiet&&r.shot&&r.time-r.shot.at<SHOT_FLIGHT&&(r.shot.volley||r.spawned%Math.min(4,archers)===i)&&
      // one arrow a volley; its release is already heard from `sound`
      <Arrow key={r.shot.at} once flight={SHOT_FLIGHT*1000} heard="hit" fromX={r.x-3.5-i*2.5-(i>0?12:0)} target={target} row={22} scale={s} delay={0} dir={1}/>}
    </React.Fragment>)}
    {teams.map((team,i)=><Guard key={i} x={r.x+4.8*(1+rolled)-i*2} knight={team.knight} scale={s} walking={!!r.going} attack={!!living&&living.x<=line+.1} quiet={quiet}/>)}
    {r.enemies.map((e,i)=><Defender key={e.id??i} e={e} time={r.time} scale={s} quiet={quiet} line={line}/>)}
   </View>}
   <Rider sprite={heroSheets(hero)} scale={s} quiet={quiet} x={x} gallop={gallop} fighting={false}/>
   <Torch x={r.x+(escape?-1:1)} s={s} time={r.time} quiet={quiet}/>
   {escape&&!quiet&&<FallingStones r={r} camera={camera} cells={cells} vault={24-ground} scale={s}/>}
  </View>
 </>;
 return <CleanContext.Provider value={clean}><View testID="cave-tunnel" style={{width,height:rows*s,backgroundColor:"#080418",overflow:"hidden"}}>
  {!zoom&&<><PlainHall camera={camera} ground={rows*.71} scale={s} width={width}/><PlainWater top={rows*.71+2.5} rows={rows} scale={s} width={width} time={quiet?0:r.time}/></>}
  {zoom?<SiegeStage width={width} height={rows*s} zoom={zoom} scale={s} world={{
   ground,water:ground+2.5,cave:{plates},width:cells*GRID_CELL,height:rows*GRID_CELL,day:{stage:"walk",blood:false,dark:true,cave:true},season:"winter",weather:"clear",
   bounds:[-200,WORLD_W+200],village:[0,WORLD_W],pier:-999,hero:x,offset:cells/2-back,still:quiet,running:true,sound:true,ride:mounted,legs:strideOf(heroSheets(hero)[0]),wave:escape||ended?wave:undefined,blinded:ended,
  }}>{world}</SiegeStage>:world}
  {ended?<Animated.View testID="cave-veil" style={[{...abs,inset:0,backgroundColor:"#FFFFFF"},dusk]}/>:<>
  {clean&&<><Reins width={width}/><ReinMark width={width} height={rows*s} pixel={s/GRID_CELL}/></>}
  {escape&&!clean&&<HudStamina ride={mounted}/>}
  {(escape||fuse)&&<ActionButton key={"act-"+r.phase} by={escape?-1:"pull"} mute testID="cave-action" icon={escape?"horse":"flame"} tone="fight" big={width>600} label={label}
    onPressIn={()=>{input.current[escape?"left":"hold"]=true;}} onPressOut={()=>{input.current={left:false,hold:false};}}
    title={t(escape?"camp.act.flee":"camp.act.light")+(escape?"  "+Math.ceil(r.x):"")} detail={touch?label:undefined} keys={touch?undefined:escape?"A":"S"}>
    {fuse&&<HudStrip color="#ffaa45" fill={{width:Math.min(100,(r.lit??0)/FUSE*100)+"%"}}/>}
   </ActionButton>}
  {clean&&<Caption key={"say-"+r.phase} text={clean&&touch?t(("camp.raid."+(escape?"escape":fuse?"fuse":combat?"fight":marching?"advance":"hold")+".rein") as Parameters<typeof t>[0]):label} big={width>600} stay={escape||fuse}/>}
  {!clean&&!escape&&!fuse&&<PixelFrame testID="cave-task" pointerEvents="none" style={{...abs,top:12,alignSelf:"center",maxWidth:"86%",paddingHorizontal:12,paddingVertical:7}}>
    <Text style={{color:"#ffe1a5",fontFamily:"Silkscreen",fontSize:10,textAlign:"center"}}>{label}{combat&&nests.length>1?"  "+(r.nest+1)+"/"+nests.length:""}</Text>
   </PixelFrame>}
  {ordering&&<ActionButton by="tap" mute testID="cave-volley" icon="swords" tone={armed?"fight":"short"} active={!armed} big={width>600} label={t("camp.act.volley")} title={t("camp.act.volley")} keys={touch?undefined:t("camp.act.space")}
    place={fuse?{bottom:5,right:"3%"}:leading?{bottom:5,right:"12%"}:undefined} onPress={()=>{input.current.strike=true;}}/>}
  {leading&&<ActionButton key={"on-"+r.phase} by={1} mute testID="cave-forward" icon="horse" tone="find" big={width>600} label={t("camp.act.forward")} title={t("camp.act.forward")} keys={touch?undefined:"D"}
    place={ordering?{bottom:5,left:"12%"}:undefined} onPressIn={()=>{input.current.right=true;}} onPressOut={()=>{input.current.right=false;}}/>}
  </>}
 </View></CleanContext.Provider>;
}
