import { mountStats, rideStep, type RideState } from "./CampWorld";

export const CONVOY_MS = 22000;
export const NESTS = [40, 79, 118];
export const HEART = 148;
export const FUSE = 1;
export type Brood = {kind:"raider"|"mask"|"brute"; x:number; hp:number; death?:number};
export type Raid = {
  phase:"advance"|"fight"|"fuse"|"escape"|"escaped"|"caught";
  x:number; nest:number; hp:number; time:number; spawned:number;
  cooldown:number; enemies:Brood[]; ride:RideState; blast:number;
};
export function enterTunnel():Raid {
  return {phase:"advance", x:8, nest:0, hp:5, time:0, spawned:0, cooldown:0,
    enemies:[], ride:{held:0,speed:0,stamina:1,tired:false}, blast:HEART+20};
}
export function raidValid(r:Raid) {
  return ["advance","fight","fuse","escape","escaped","caught"].includes(r.phase)
    && Number.isInteger(r.nest) && r.nest>=0 && r.nest<=NESTS.length
    && Number.isFinite(r.x) && (r.phase!=="fight"||r.nest<NESTS.length)
    && r.x>=0 && r.x<=HEART && r.ride && [r.cooldown,r.hp,r.time,r.spawned,r.blast,r.ride.stamina,r.ride.held,r.ride.speed].every(Number.isFinite)
    && Array.isArray(r.enemies) && r.enemies.length<=12
    && r.enemies.every(e=>e&&["raider","mask","brute"].includes(e.kind)&&Number.isFinite(e.x)&&Number.isFinite(e.hp)&&e.hp>=0&&(e.hp>0||Number.isFinite(e.death)));
}

export function raidStep(prev:Raid, dt:number, input:{hold:boolean;left:boolean}, mount:string, archers:number, knights:number):Raid {
  if(prev.phase==="escaped"||prev.phase==="caught") return prev;
  const r={...prev,time:prev.time+dt};
  switch(r.phase){
    case "advance": {
      const stop=r.nest<NESTS.length?NESTS[r.nest]-14:HEART-4;
      r.x=Math.min(stop,r.x+dt*6);
      if(r.x>=stop){
        r.phase=r.nest===NESTS.length?"fuse":"fight";
        r.time=0;
      }
      break;
    }
    case "fight": {
      const nest=NESTS[r.nest];
      const line=r.x+6;
      r.enemies=r.enemies.filter(e=>e.death===undefined||r.time-e.death<.8).map(e=>
        e.hp?{...e,x:Math.max(line,e.x-dt*(e.kind==="brute"?2:4))}:e);
      if(r.hp>0 && r.time>=r.spawned*1.65 && r.spawned<3+r.nest){
        const kind=r.nest===2&&r.spawned===1?"brute":(r.spawned+r.nest)%2?"mask":"raider";
        r.enemies.push({kind,x:nest,hp:kind==="brute"?6:kind==="mask"?3:2});
        r.spawned++;
      }
      r.cooldown-=dt;
      if(r.cooldown<=0){
        const target=r.enemies.find(e=>e.hp>0);
        if(target && target.x<=line+.1){
          target.hp=Math.max(0,target.hp-Math.max(1,knights));
          if(!target.hp)target.death=r.time;
        }
        if(archers>0){
          const aim=r.enemies.find(e=>e.hp>0);
          if(aim){
            aim.hp=Math.max(0,aim.hp-(archers>4?2:1));
            if(!aim.hp)aim.death=r.time;
          }else r.hp=Math.max(0,r.hp-1);
        }else if(!target)r.hp=Math.max(0,r.hp-1);
        r.cooldown=.62;
      }
      if(!r.hp && !r.enemies.length){
        r.nest++;
        r.phase="advance";
        r.time=r.spawned=r.cooldown=0;
        r.hp=5+r.nest;
      }
      break;
    }
    case "fuse":
      if(!input.hold) r.time=0;
      else if(r.time>=FUSE){r.phase="escape";r.time=0;}
      break;
    case "escape": {
      r.ride=rideStep(r.ride,input.left,dt,true,mountStats(mount));
      if(input.left)r.x=Math.max(0,r.x-r.ride.speed*dt);
      r.blast=HEART+20-8.2*r.time;
      if(r.x>=r.blast)r.phase="caught";
      else if(!r.x)r.phase="escaped";
      break;
    }
  }
  return r;
}
