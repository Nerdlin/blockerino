import type {BuildingId,StyleId} from "./Camp";
import {FOLK, FOLK_LOOKS, FOLK_ROLES, type FolkRole} from "./CampFolk";
import type {PeopleSheet} from "./CampPeople";

// Dimensions in world cells, measured on opaque pixels from the contact line.
export const H = 66 / 11 * .90;
export const SIZE = {
 rider:H, mount:.88*H, foot:.59*H, dog:.25*H, stand:.74*H, target:.8*H,
 banner:(level:number)=>H*(1.2+.032*level),
 house:(level:number)=>H*(1.6+.09*level),
 wall:(level:number)=>wallPixels[level]*wallStretch(level)/6,
 tower:(level:number)=>H*(1.8+.05*level),
 beacon:(level:number)=>H*(2.3+.1*level),
};
const wallPixels=[0,39,48,46,75,83,100];
// One factor for the width and the height of a wall, so its bricks keep their shape. The deck still rises with every level.
const wallScale=[1,1,1,.95,.8,.75,.7];
export function wallStretch(level:number){return wallScale[level]??1}
export function towerFloor(level:number,look:string){
 const ledge=look==="classic"?[0,60/72,76/88,.88,.88,.88,.88][level]:look==="royal"?.55:.66;
 return 24-SIZE.tower(level)*ledge;
}
export const mirrorScene = typeof CSS!=="undefined" && CSS.supports("-webkit-box-reflect","below");

// Opaque standing height, excluding transparent rows. Keep one scale through
// the entire gait so a raised foot or weapon never resizes the actor.
const classic:Record<FolkRole,number>={poor:132,villager:67,farmer:71,builder:55,archer:52};
const themed:Record<FolkRole,number>={poor:137,villager:72,farmer:74,builder:61,archer:59};
const royal={...themed,farmer:66,builder:54,archer:54};
const heights=new Map<PeopleSheet,number>();
for(const look of FOLK_LOOKS){
 const rows=look==="classic"?classic:look==="royal"?royal:themed;
 for(const role of FOLK_ROLES) heights.set(FOLK[look][role],rows[role]);
}
export function folkHeight(sheet:PeopleSheet){return heights.get(sheet);}

// All layers of one rider share a registration point and pixel pitch.
export function riderPpc(base:string){
 if(base==="hero_legend_silver")return 66/H;
 if(base==="hero_legend_void")return 67/H;
 if(base.startsWith("hero_legend_"))return 73/H;
 return 69/H;
}

// Visible connected rows measured from the baseline, excluding atlas bleed above the roof.
const connectedRows:Partial<Record<BuildingId,Record<string,number[]>>>={
 tower:{classic:[72,88,100,131,131,136],royal:[67,78,89,100,112,123],crystal:[66,77,88,99,110,121]},
 flag:{classic:[64,72,79,88,96,104],royal:[57,65,72,80,87,95],crystal:[57,64,71,79,86,93]},
 // the stakes of the first palisade are lower than the first walls of the other looks
 wall:{classic:[37,48,46,75,83,100]},
 fire:{classic:[32,40,25,24,28,30],ember:[21,22,24,25,27,28],jade:[21,22,24,25,25,26],bone:[14,15,16,17,18,19],royal:[11,12,13,13,14,15],crystal:[11,12,13,14,15,15]},
};

export function buildingCrop(id:BuildingId,look:StyleId,level:number){
 if(!level)return {rows:0,gap:0};
 const gap=look==="classic"&&level===3&&(id==="flag"||id==="fire")?1:0;
 const fallback={tower:60+12*level,flag:54+8*level,fire:[0,23,24,26,27,29,30][level],wall:wallPixels[level]};
 return {rows:connectedRows[id]?.[look]?.[level-1]??fallback[id],gap};
}
