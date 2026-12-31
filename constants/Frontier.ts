import { SITE } from "./CampLayout";
import { BUILDING_COSTS } from "./Camp";
import { hidesCamp } from "./Camps";
import { campGone, GUARDS } from "./Edge";
import { dropRune } from "./Runes";
import { hireable, hurtSquad, spentSquad, type Front, type Assault, type Attacker } from "./CampFront";
import { BANNER_X, borders, WORLD_PROPS, type Flank, type WorldProp } from "./CampWorld";

export const plots = [
	{x:175, type:"farm"}, {x:148, type:"tower"}, {x:119, type:"wall"},
	{x:432, type:"farm"}, {x:452, type:"tower"}, {x:476, type:"wall"},
	// Append only. Plot indices are persisted in the clearing and building masks.
	{x:SITE.westWatch, type:"tower"}, {x:SITE.coastFarm, type:"farm"}, {x:SITE.farWestWall, type:"wall"}, {x:SITE.coastWatch, type:"tower"},
	{x:SITE.eastWatch, type:"tower"}, {x:SITE.brookFarm, type:"farm"}, {x:SITE.farEastWall, type:"wall"}, {x:SITE.mineWatch, type:"tower"},
] as const;
export const PLOT_MASK = (1 << plots.length) - 1;
export const FARM_BITS = plots.flatMap((p,i) => p.type === "farm" ? [1 << i] : []);
export const FARM_MASK = FARM_BITS.reduce((mask, bit) => mask | bit, 0);
/** Where the tree of a plot grows: on the far side of the place itself, so it falls clear of it and leaves its stump beside it. */
export const treeOf = (index: number) => plots[index].x + (plots[index].x < SITE.keep ? -4 : 4);
/** the axe and the hammer: how long a plot takes once the builder is there */
export const CUT_MS = 3500, BUILD_MS = 5200;
/** `fallen` are the outer walls that stood and were lost: their rubble lies on the mound until somebody pays for a new one */
export type Clearing = {cleared: number; built: number; fallen?: number; /** farms with a stone house: their farmers sleep there */ manor?: number; /** what the builder is paid for (Builder.ts): ms of work that are left, and while somebody is at it the hour it will be done */ job?: {index:number; left?:number; due?:number; pace?:number}; /** trees of the edge that are gone (Wildwood.WOOD), and the one the builder is on his way to (Axe.ts) */ felled?: number[]; axe?: Marked & {due?:number; pace?:number}; /** the trees marked after that one, in the order they were paid for; there are some only while `axe` or `job` is there */ queue?: Marked[]};
/** A tree with a cross on it. */
export type Marked = {tree:number; x:number; left?:number};
/** So many trees can wait for the axe at once. */
export const MARKS_MOST = 6;
export const marksOf = (land?:Clearing): Marked[] => [...(land?.axe ? [land.axe] : []), ...(land?.queue ?? [])];
/** The builder has his hands free: the first of the marked trees is next. */
const nextTree = (land:Clearing): Clearing => {
	const {queue=[],...rest}=land;
	if(rest.axe || rest.job || !queue.length) return queue.length ? land : rest;
	return {...rest,axe:queue[0],...(queue.length>1?{queue:queue.slice(1)}:{})};
};
/** What the work on the plot still wants, ms. */
export const leftOf = (land:Clearing) => land.job?.left ?? (land.cleared & (1<<(land.job?.index??0)) ? BUILD_MS : CUT_MS);
/** All plot walls of each side */
export const RING = {west:4 | (1<<8),east:32 | (1<<12)} as const;
/** An outer wall is lost: its place is free again, and everything falls back to the next wall. */
export function fallWall(front:Front, side:Flank):Front {
	const land=front.land, index=outerPlot(land?.built ?? 0,side), bit=1<<index;
	if(!land || !(land.built & bit)) return front;
	return dropRune({...front,...(front.works?{works:front.works.filter(it=>it.id!=="p"+index)}:{}),land:{...land,built:land.built & ~bit,fallen:(land.fallen??0)|bit}},("p"+index) as "p2"|"p5"|"p8"|"p12");
}
/** Is `x` behind the outermost whole wall of its side? */
export const sheltered=(x:number,{west,east}:{west:number;east:number})=>x>west&&x<east;
/** An outer farm: the wheel in the brook, then the stone house beside it. */
export const FARM_COST = { wheel: 3, manor: 6 } as const;
/**
 * Coins for what plot `i` needs next: the axe, then the building. A new wall or tower starts low, at the price every other one of its
 * kind has, and is raised from there (Works.ts); a wall that lies in ruins gets back the height it had, `wall`, for a coin more a level.
 */
export function plotCost(land:Clearing, i:number, wall=1) {
	if(!(land.cleared & (1<<i))) return 1;
	const {type}=plots[i];
	return type==="wall" ? BUILDING_COSTS.wall[0]+((land.fallen??0)&(1<<i) ? Math.max(1,wall)-1 : 0) : type==="tower" ? BUILDING_COSTS.tower[0] : farmGrows(land,i) ? FARM_COST.manor : FARM_COST.wheel;
}
export const emptyLand: Clearing = {cleared:0,built:0};
/** A tree of the front row gives way to the tree on a plot, and further once the plot is cleared. */
export function overlapsPlot(prop:WorldProp,cleared:number) {
 const tree=prop.motion==="wind" && prop.h>9;
 // the two that hide the camp of the vagrants fall to the axe and to nothing else (Edge.ts)
 if(!tree || GUARDS.includes(prop.tree ?? -1) || hidesCamp(prop.tree ?? -1))return false;
 const center=prop.x+prop.w/2;
 return plots.some(({x,type},i)=>{
  const radius=type==="wall"?12:type==="farm"?8:5;
  const clearance=(cleared & (1<<i)) ? radius+Math.max(8,prop.w/2) : 7;
  return Math.abs(x-center)<clearance;
 });
}
export function plotAt(x:number) {
	"worklet";
	return plots.findIndex(p=>Math.abs(x-p.x)<3.5);
}
/** A farm with its water wheel can be given a stone house, once. */
export const farmGrows = (land:Clearing, i:number) => plots[i]?.type==="farm" && !!(land.built & (1<<i)) && !((land.manor??0) & (1<<i));
/** Paid for: it is marked out, and waits for a builder. The trees that are marked wait until it is done. */
export function orderPlot(front:Front, i:number):Front {
	const land=front.land ?? emptyLand;
	if (!plots[i] || land.job || ((land.built & (1<<i)) && !farmGrows(land,i)) || front.bomb || front.sailing || front.assault) return front;
	const {axe,queue,...rest}=land, marks=[...(axe?[{tree:axe.tree,x:axe.x,...(axe.left!==undefined?{left:axe.left}:{})}]:[]),...(queue??[])];
	return {...front,land:{...rest,job:{index:i,left:land.cleared & (1<<i)?BUILD_MS:CUT_MS},...(marks.length?{queue:marks}:{})}};
}
export function settlePlot(front:Front, now:number): Front {
	const land=front.land;
	if(land?.axe?.due !== undefined && land.axe.due<=now) {
		const {axe,...rest}=land;
		return {...front,land:nextTree({...rest,felled:[...(land.felled??[]),axe.tree]})};
	}
	if(land?.job?.due === undefined || land.job.due>now) return front;
	const bit=1<<land.job.index;
	const regrowth=[...(front.regrowth??[0,0,0,0,0,0])];
 regrowth[land.job.index]=land.job.due;
 const built=land.built|(land.cleared & bit), fallen=(land.fallen??0) & ~built;
 const manor=(land.manor??0)|(farmGrows(land,land.job.index)?bit:0);
 // whatever goes up on bare ground is of the first level; a wall out of its ruins is as high as it was
 const raised=(built & ~land.built & ~(land.fallen??0)) && plots[land.job.index].type!=="farm" ? {heights:{...front.heights,["p"+land.job.index]:1}} : {};
 // the trees a new outer wall has closed in go down with it, and so do those round a plot that is cleared: nobody has to go there any more
 const road=frontier(0,built|fallen), gone=(tree:number)=>WORLD_PROPS.some(prop=>prop.tree===tree&&overlapsPlot(prop,land.cleared|bit));
 const queue=land.queue?.filter(({tree,x})=>(x<=road.west-5||x>=road.east+5)&&!gone(tree));
 return {...front,...raised,regrowth,land:nextTree({cleared:land.cleared|bit,built,...(land.felled?{felled:land.felled}:{}),...(fallen?{fallen}:{}),...(manor?{manor}:{}),...(queue?.length?{queue}:{})})};
}
/** `level`: of the inner walls, one number for both or each side by itself. */
export const outerPlot = (built:number, side:Flank) => side==="west" ? (built & (1<<8) ? 8 : 2) : (built & (1<<12) ? 12 : 5);
export function frontier(level:number|{west:number;east:number}, built=0) {
	const inner=borders(level);
	return {west:built&RING.west?plots[outerPlot(built,"west")].x-4:inner.west,east:built&RING.east?plots[outerPlot(built,"east")].x+4:inner.east};
}
export function squadPosition(order:Assault, now:number) {
	"worklet";
	const elapsed=now-order.start;
	const p=Math.max(0,Math.min(1,elapsed/24000,(54000-elapsed)/24000));
	const from=order.origin ?? BANNER_X;
	const phase = elapsed >= 24000 && elapsed < 30000 ? (elapsed - 24000) % 2000 : 0;
 const lunge = order.charge ? Math.max(0, 1 - Math.abs(phase - 250) / 250) * (order.side === "east" ? 5 : -5) : 0;
 return lunge+from+((order.target ?? (order.side==="east"?686:-16))+(order.side==="east"?-7:7)-from)*p;
}
export function clash(front: Front, side:Flank, x:number, kind:Attacker, now:number) {
	const order=front.assault;
	const team=order?.squad;
	if (!team || !order || order.side!==side || kind==="flyer") return;
	const dx=(x-squadPosition(order,now))*(side==="east"?1:-1);
	if(dx < -17 || dx > (team.archers?18:4)) return;
	if(dx>4) return {weapon:"arrow",damage:1} as const;
	return {weapon:"blade",damage:team.knight?3:1} as const;
}
/** Beyond the outer wall, where the vagrants had their fire, stands a house: whoever looks for work comes there. */
export const houseStands = (land?: Clearing) => campGone(land) && !!((land!.built | (land!.fallen ?? 0)) & RING.east);
/** Is there somebody in the house today who would come out for a coin? */
export const houseHires = (front: Front) => houseStands(front.land) && hireable(front);
export function takeBlow(front:Front, side:Flank, now:number):Front {
	const order=front.assault;
	const team=order?.squad;
	if(!order || !team || order.side!==side || now-(order.lastHit??0)<800) return front;
	const wounded=hurtSquad(team);
	return {...front,squads:front.squads?.map(t=>t===team?wounded:t),
		assault:spentSquad(team)?undefined:{...order,squad:wounded,lastHit:now}};
}
