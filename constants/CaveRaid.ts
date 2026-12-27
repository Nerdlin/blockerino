import { HERO_GALLOP_AFTER, HERO_TIRED, mountStats, rideStep, type RideState } from "./CampWorld";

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
const HP = [14,18,22];
/** cells a second of the convoy, and of the bomb cart while the line is held; both go only while the rider leads them */
const WALK = 7, ROLL = 3.4;
/** Seconds between two volleys the rider orders. */
export const VOLLEY_S = 1.1;
/** What a volley does to an incubator that is open, and to a shut one. */
const CORE_HIT = 3, SHELL_HIT = 1;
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
	shot?:{at:number; landed?:boolean; /** ordered by the rider: at the core, or at whoever is out */ volley?:boolean; /** what it does to the incubator */ harm?:number};
	/** when he last ordered one, and whether they are on the way now */
	ordered?:number; going?:boolean;
	/** where the incubators stand and the Overmind; absent in old saves */
	nests?:number[]; heart?:number;
	/** what is left of the strength of its incubators */
	weak?:number;
	/** when the incubator was broken, on the fight's clock */
	broke?:number;
	/** how long the fuse has been held */
	lit?:number;
	/** when the sea gives up its next one */
	seaDue?:number;
	/** cells a second of the fire that comes after him, settled at the moment the fuse has burnt down */
	pace?:number;
};
export const nestsOf=(r:Raid)=>r.nests??NESTS;
export const heartOf=(r:Raid)=>r.heart??HEART;
/** hit points an incubator has when the convoy reaches it */
export const hpOf=(r:Raid,nest:number)=>Math.round((r.nests?HP[nest]??HP[2]:5+nest)*(r.weak??1));
const broodCap=(nest:number)=>3+nest;

/** `weak`: the monolith of the fourth island has taken so much out of it (Isles.ts, caveStrength). */
export function enterTunnel(island?:number, weak=1):Raid {
	const layout=island===undefined?undefined:caveLayout(island);
	return {phase:"advance", x:8, nest:0, hp:Math.round((layout?HP[0]:5)*weak), ...(weak<1?{weak}:{}), time:0, spawned:0, cooldown:0,
		enemies:[], ride:{held:0,speed:0,stamina:1,tired:false}, blast:(layout?.heart??HEART)+BEHIND, ...layout};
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
		&& [r.weak,r.broke,r.lit,r.ordered,r.pace].every(v=>v===undefined||Number.isFinite(v))
		&& Array.isArray(r.enemies) && r.enemies.length<=12
		&& r.enemies.every(e=>e&&["raider","mask","brute"].includes(e.kind)&&Number.isFinite(e.x)&&Number.isFinite(e.hp)&&e.hp>=0&&(e.hp>0||Number.isFinite(e.death)));
}

/** Nothing gets past this cell: the incubator fight is loose, the last line is where the knights stand. */
export const lineOf=(r:Raid)=>r.x+(r.phase==="fight"?6:11);

/** How far the core of the incubator being fought is open, 0..1. */
export function incubatorOpen(r:Raid):number {
	if(r.phase!=="fight"||!r.hp)return 0;
	const clamp=(v:number)=>Math.max(0,Math.min(1,v));
	// it goes on gasping when the last of the brood is out
	const beat=r.time-OPEN_S, n=Math.floor(beat/BIRTH_GAP), into=beat-n*BIRTH_GAP;
	return Math.max(clamp((into-BIRTH_GAP+OPEN_S)/OPEN_S-1e-9), beat>=0?clamp(1-into/.6):0);
}

/** So long the fire takes to fill the hall from the floor to the vault. */
export const SWELL_S=1.5;
/** How far behind the Overmind it starts. */
const BEHIND=20;
/** With the rein let go he does not stop, the fire is at his tail: he trots, and gets his breath back sooner than on a long road. */
const EASE_BREATH=.75, EASED=5;
/** One step of the flight. Held, he gallops until he is winded, and a winded horse all but walks; eased in time, he goes on for ever. */
export function fleeStep(prev:RideState,held:boolean,dt:number,mount:string):RideState {
	const stats=mountStats(mount);
	// out of a trot he is at a gallop at once
	if(held)return rideStep({...prev,held:Math.max(prev.held,prev.speed>4?HERO_GALLOP_AFTER:0)},true,dt,true,stats);
	// until the rider has taken the reins he stands and stares at the light
	if(prev.speed<.5&&prev.stamina===1)return {...prev,held:0,speed:0};
	const stamina=Math.min(1,prev.stamina+dt*EASE_BREATH/stats.rest), tired=prev.tired&&stamina<.5;
	const target=tired?HERO_TIRED:EASED;
	return {held:0,stamina,tired,speed:prev.speed+Math.max(-14*dt,Math.min(9*dt,target-prev.speed))};
}
/** Seconds from the Overmind to the mouth for a rider who spares his horse, or never does, whichever is quicker. */
export function flightTime(mount:string,way:number):number {
	const run=(spares:boolean)=>{
		let ride:RideState={held:0,stamina:1,tired:false,speed:0},x=way,t=0,eased=false;
		for(;x>0&&t<90;t+=.05){
			eased=spares&&(eased?ride.stamina<.5:ride.stamina<.12);
			ride=fleeStep(ride,!eased,.05,mount);
			x-=ride.speed*.05;
		}
		return t;
	};
	return Math.min(run(true),run(false));
}
/** How much longer than he needs the fire gives him: a good deal in the first cave, next to nothing in the last. */
const MERCY=[1.28,1.22,1.14,1.11,1.08];
/** The fire does not wait for anybody: from the first spark to the mouth it goes at one pace, whatever he does. */
export const firePace=(island:number,mount:string,way:number)=>(way+BEHIND+FUSE_SPOT)/Math.max(1,flightTime(mount,way)*MERCY[islandNumber(island)-1]-SWELL_S*.4);
const caveFireSpeed=(pace:number,age:number)=>pace*Math.min(1,.12+age/SWELL_S);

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
		const [aim,next]=r.enemies.filter(e=>e.hp>0);
		if(r.shot.volley){
			if(aim)strike(r,aim,2);
			if(next)strike(r,next,2);
			if(nest)r.hp=Math.max(0,r.hp-(r.shot.harm??SHELL_HIT));
		}else if(aim)strike(r,aim,archers>4?2:1);
	}
	r.cooldown-=dt;
	if(r.cooldown<=0){
		const target=r.enemies.find(e=>e.hp>0);
		if(target && target.x<=line+.1)strike(r,target,Math.max(1,knights));
		if(archers>0&&target&&(!r.shot||r.shot.landed))r.shot={at:r.time};
		r.cooldown=.62;
	}
}
/** May he order a volley now? */
export const volleyReady=(r:Raid)=>(r.phase==="fight"&&r.hp>0||r.phase==="hold"||r.phase==="fuse")&&(r.ordered===undefined||r.time-r.ordered>=VOLLEY_S);
/** The incubators do not fall by themselves: the rider picks the moment when the core is bare. */
function volley(r:Raid,strike?:boolean) {
	if(!strike||!volleyReady(r))return;
	r.ordered=r.time;
	r.shot={at:r.time,volley:true,harm:incubatorOpen(r)>.25?CORE_HIT:SHELL_HIT};
	r.cooldown=Math.max(r.cooldown,.62);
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

export function raidStep(prev:Raid, dt:number, input:{hold:boolean;left:boolean;/** he leads the column on */right?:boolean;/** he orders a volley */strike?:boolean}, mount:string, archers:number, knights:number, island=5):Raid {
	if(prev.phase==="escaped"||prev.phase==="caught") return prev;
	// in the last hall the clock runs on through the fuse, so the dead and the arrows keep their times
	const r={...prev,time:prev.time+dt,going:false};
	const nests=nestsOf(r), heart=heartOf(r);
	switch(r.phase){
		case "advance": {
			const last=r.nest>=nests.length;
			const stop=last?heart-HALL:nests[r.nest]-14;
			if(input.right&&r.x<stop){r.x=Math.min(stop,r.x+dt*WALK);r.going=true;}
			if(r.x>=stop){
				r.phase=last?"hold":"fight";
				r.time=0;
				r.ordered=undefined;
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
			volley(r,input.strike);
			battle(r,dt,archers,knights,r.hp>0);
			if(!r.hp){
				r.broke??=r.time;
				// it slumps before the column moves on
				if(!r.enemies.length && r.time-r.broke>=SLUMP_S){
					r.nest++;
					r.phase="advance";
					r.time=r.spawned=r.cooldown=0;
					r.shot=r.broke=r.ordered=undefined;
					r.hp=r.nest<nests.length?hpOf(r,r.nest):0;
				}
			}
			break;
		}
		case "hold": {
			if(input.right){r.x=Math.max(r.x,Math.min(heart-FUSE_SPOT,r.x+dt*ROLL));r.going=true;}
			sea(r);
			volley(r,input.strike);
			battle(r,dt,archers,knights,false);
			if(r.x>=heart-FUSE_SPOT){r.phase="fuse";r.lit=0;}
			break;
		}
		case "fuse": {
			sea(r);
			volley(r,input.strike);
			battle(r,dt,archers,knights,false);
			r.lit=input.hold?(r.lit??0)+dt:0;
			if(r.lit>=FUSE){r.phase="escape";r.time=0;r.enemies=[];r.shot=undefined;r.pace=firePace(island,mount,r.x);}
			break;
		}
		case "escape": {
			r.ride=fleeStep(r.ride,input.left,dt,mount);
			r.x=Math.max(0,r.x-r.ride.speed*dt);
			r.blast-=caveFireSpeed(r.pace??firePace(island,mount,heart-FUSE_SPOT),r.time)*dt;
			if(r.x>=r.blast)r.phase="caught";
			else if(!r.x)r.phase="escaped";
			break;
		}
	}
	return r;
}
