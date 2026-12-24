import { mountStats, rideStep, type RideState } from "./CampWorld";

export const CONVOY_MS = 22000;
/** the hall of a save made before the islands had halls of their own */
export const NESTS = [40, 79, 118];
export const HEART = 148;
export const FUSE = 1;
export type Brood = {kind:"raider"|"mask"|"brute"; x:number; hp:number; death?:number; /** when he was last struck */ hitAt?:number; /** his own, for the picture */ id?:number};
/** seconds an archer's arrow is in the air */
export const SHOT_FLIGHT = .3;
/** An incubator opens this long, then the young one drops out. */
export const OPEN_S = .9;
const BIRTH_GAP = 2.4;
/** seconds a struck incubator takes to slump down */
export const SLUMP_S = 1;
const HP = [8,9,11];
/** cells a second of the convoy, and of the bomb cart while the line is held */
const WALK = 6, ROLL = 2.5;
/** the last hall: the convoy halts this far before the Overmind, the cart rolls on until the rider is this far */
export const HALL = 20, FUSE_SPOT = 4;
/** the sea mouth lies this far past the Overmind */
export const SEA = 21;
const SEA_GAP = 1.7, SEA_ALIVE = 5;

export type Layout = {nests:number[]; heart:number};
/** One incubator on islands 1-2, two on 3-4, three on 5. The way in takes about 35, 55 and 75 seconds. */
const LAYOUTS:Layout[] = [
	{nests:[56], heart:104},
	{nests:[48,94], heart:142},
	{nests:[40,76,112], heart:160},
];
const islandNumber=(island:number)=>((Math.floor(island||1)-1)%5+5)%5+1;
export const incubators=(island:number):number[]=>[...LAYOUTS[[0,0,1,1,2][islandNumber(island)-1]].nests];
export const caveLayout=(island:number):Layout=>{
	const nests=incubators(island);
	return {nests, heart:LAYOUTS[nests.length-1].heart};
};

export type Raid = {
	phase:"advance"|"fight"|"hold"|"fuse"|"escape"|"escaped"|"caught";
	x:number; nest:number; hp:number; time:number; spawned:number;
	cooldown:number; enemies:Brood[]; ride:RideState; blast:number;
	/** the volley in the air, or the last one; absent in saves made before arrows took time */
	shot?:{at:number; landed?:boolean};
	/** where the incubators stand and the Overmind; absent in old saves */
	nests?:number[]; heart?:number;
	/** when the incubator was broken, on the fight's clock */
	broke?:number;
	/** how long the fuse has been held */
	lit?:number;
	/** when the sea gives up its next one */
	seaDue?:number;
};
export const nestsOf=(r:Raid)=>r.nests??NESTS;
export const heartOf=(r:Raid)=>r.heart??HEART;
/** hit points an incubator has when the convoy reaches it */
export const hpOf=(r:Raid,nest:number)=>r.nests?HP[nest]??HP[2]:5+nest;
const broodCap=(nest:number)=>3+nest;

export function enterTunnel(island?:number):Raid {
	const layout=island===undefined?undefined:caveLayout(island);
	return {phase:"advance", x:8, nest:0, hp:layout?HP[0]:5, time:0, spawned:0, cooldown:0,
		enemies:[], ride:{held:0,speed:0,stamina:1,tired:false}, blast:(layout?.heart??HEART)+20, ...layout};
}
/** A raid that has not moved yet takes the halls of its island; one already under way keeps the hall it was saved in. */
export function settleRaid(r:Raid,island:number):Raid {
	if(r.nests||r.phase!=="advance"||r.nest||r.x>8||r.time)return r;
	return enterTunnel(island);
}
export function raidValid(r:Raid) {
	const count=(r.nests??NESTS).length;
	return ["advance","fight","hold","fuse","escape","escaped","caught"].includes(r.phase)
		&& (r.nests===undefined || (Array.isArray(r.nests)&&count>=1&&count<=3&&r.nests.every(Number.isFinite)&&Number.isFinite(r.heart)))
		&& Number.isInteger(r.nest) && r.nest>=0 && r.nest<=count
		&& Number.isFinite(r.x) && (r.phase!=="fight"||r.nest<count)
		&& r.x>=0 && r.x<=heartOf(r) && !!r.ride && [r.cooldown,r.hp,r.time,r.spawned,r.blast,r.ride.stamina,r.ride.held,r.ride.speed].every(Number.isFinite)
		&& (r.shot===undefined || Number.isFinite(r.shot?.at))
		&& [r.broke,r.lit].every(v=>v===undefined||Number.isFinite(v))
		&& Array.isArray(r.enemies) && r.enemies.length<=12
		&& r.enemies.every(e=>e&&["raider","mask","brute"].includes(e.kind)&&Number.isFinite(e.x)&&Number.isFinite(e.hp)&&e.hp>=0&&(e.hp>0||Number.isFinite(e.death)));
}

/** Nothing gets past this cell: the incubator fight is loose, the last line is where the knights stand. */
export const lineOf=(r:Raid)=>r.x+(r.phase==="fight"?6:11);

/** How far the core of the incubator being fought is open, 0..1. */
export function incubatorOpen(r:Raid):number {
	if(r.phase!=="fight"||!r.hp)return 0;
	const clamp=(v:number)=>Math.max(0,Math.min(1,v));
	const due=OPEN_S+r.spawned*BIRTH_GAP;
	const opening=r.spawned<broodCap(r.nest)?clamp((r.time-due+OPEN_S)/OPEN_S):0;
	const closing=r.spawned?clamp(1-(r.time-(due-BIRTH_GAP))/.6):0;
	return Math.max(opening,closing);
}

/** Cells a second of the fire behind him, by how far it is. */
export const caveFireSpeed=(gap:number)=>Math.max(6,Math.min(16,9.7+(gap-22)*.4));

function strike(r:Raid,e:Brood,damage:number) {
	e.hp=Math.max(0,e.hp-damage);
	e.hitAt=r.time;
	if(!e.hp)e.death=r.time;
}

/** The squad against what is out: walking, arrows, blades. `nest` says an incubator stands to be shot at. */
function battle(r:Raid,dt:number,archers:number,knights:number,nest:boolean) {
	const line=lineOf(r);
	r.enemies=r.enemies.filter(e=>e.death===undefined||r.time-e.death<.8).map(e=>
		e.hp?{...e,x:Math.max(line,e.x-dt*(e.kind==="brute"?2:4))}:e);
	// the volley does its harm when it arrives, not when it is loosed
	if(r.shot && !r.shot.landed && r.time-r.shot.at>=SHOT_FLIGHT-1e-6){
		r.shot={...r.shot,landed:true};
		const aim=r.enemies.find(e=>e.hp>0);
		if(aim)strike(r,aim,archers>4?2:1);
		else if(nest) r.hp=Math.max(0,r.hp-1);
	}
	r.cooldown-=dt;
	if(r.cooldown<=0){
		const target=r.enemies.find(e=>e.hp>0);
		if(target && target.x<=line+.1)strike(r,target,Math.max(1,knights));
		if(archers>0){ if(target||nest) r.shot={at:r.time}; }
		else if(!target&&nest)r.hp=Math.max(0,r.hp-1);
		r.cooldown=.62;
	}
}

/** The sea never runs dry and no arrow reaches it: it only goes with the cave. */
function sea(r:Raid) {
	const due=r.seaDue??0;
	if(r.time<due||r.enemies.filter(e=>e.hp>0).length>=SEA_ALIVE||r.enemies.length>=12)return;
	const kind=r.spawned%5===1?"brute":r.spawned%2?"mask":"raider";
	r.enemies=[...r.enemies,{kind,x:heartOf(r)+SEA,hp:kind==="brute"?6:kind==="mask"?3:2,id:r.spawned}];
	r.spawned++;
	r.seaDue=r.time+SEA_GAP;
}

export function raidStep(prev:Raid, dt:number, input:{hold:boolean;left:boolean}, mount:string, archers:number, knights:number):Raid {
	if(prev.phase==="escaped"||prev.phase==="caught") return prev;
	// in the last hall the clock runs on through the fuse, so the dead and the arrows keep their times
	const r={...prev,time:prev.time+dt};
	const nests=nestsOf(r), heart=heartOf(r);
	switch(r.phase){
		case "advance": {
			const last=r.nest>=nests.length;
			const stop=last?heart-HALL:nests[r.nest]-14;
			r.x=Math.max(r.x,Math.min(stop,r.x+dt*WALK));
			if(r.x>=stop){
				r.phase=last?"hold":"fight";
				r.time=0;
				r.seaDue=last?0:undefined;
			}
			break;
		}
		case "fight": {
			const nest=nests[r.nest];
			if(r.hp>0 && r.spawned<broodCap(r.nest) && r.time>=OPEN_S+r.spawned*BIRTH_GAP){
				const kind=r.nest===2&&r.spawned===1?"brute":(r.spawned+r.nest)%2?"mask":"raider";
				r.enemies=[...r.enemies,{kind,x:nest,hp:kind==="brute"?6:kind==="mask"?3:2,id:r.spawned}];
				r.spawned++;
			}
			battle(r,dt,archers,knights,r.hp>0);
			if(!r.hp){
				r.broke??=r.time;
				// it slumps before the column moves on
				if(!r.enemies.length && r.time-r.broke>=SLUMP_S){
					r.nest++;
					r.phase="advance";
					r.time=r.spawned=r.cooldown=0;
					r.shot=r.broke=undefined;
					r.hp=r.nest<nests.length?hpOf(r,r.nest):0;
				}
			}
			break;
		}
		case "hold": {
			r.x=Math.max(r.x,Math.min(heart-FUSE_SPOT,r.x+dt*ROLL));
			sea(r);
			battle(r,dt,archers,knights,false);
			if(r.x>=heart-FUSE_SPOT){r.phase="fuse";r.lit=0;}
			break;
		}
		case "fuse": {
			sea(r);
			battle(r,dt,archers,knights,false);
			r.lit=input.hold?(r.lit??0)+dt:0;
			if(r.lit>=FUSE){r.phase="escape";r.time=0;r.enemies=[];r.shot=undefined;}
			break;
		}
		case "escape": {
			r.ride=rideStep(r.ride,input.left,dt,true,mountStats(mount));
			if(input.left)r.x=Math.max(0,r.x-r.ride.speed*dt);
			// the fire hurries when he is far ahead and eases off at his heels: a held rein gets out, a long rest does not
			r.blast-=caveFireSpeed(r.blast-r.x)*dt;
			if(r.x>=r.blast)r.phase="caught";
			else if(!r.x)r.phase="escaped";
			break;
		}
	}
	return r;
}
