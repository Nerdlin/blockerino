import type {BuildingId,StyleId} from "./Camp";
import { BUILDING_ROWS, TOWER_ROWS, WALL_FOOT, WALL_ROWS, WALL_WIDE } from "./BuildingArt";
import {FOLK, FOLK_LOOKS, FOLK_ROLES} from "./CampFolk";
import type {PeopleSheet} from "./CampPeople";

// Dimensions in world cells, measured on opaque pixels from the contact line.
// The rider's art is 62 rows high: at 31 every two of its pixels are one of the grid.
export const H = 31 / 6;
export const SIZE = {
 rider:H, mount:.88*H, foot:.59*H, dog:.3*H, stand:.74*H, target:.8*H,
 banner:(level:number)=>H*(1.2+.032*level),
 house:(level:number)=>H*(1.6+.09*level),
 wall:(level:number)=>WALL_ROWS[level]/6,
 tower:(level:number)=>TOWER_ROWS[level]/6,
 beacon:(level:number)=>H*(2.3+.1*level),
};
// Where the archer stands on a tower, in rows of its picture: always inside, behind the rail, the boards or the battlements, whose
// picture is drawn once more before him (camp/TowerMan.tsx). The hermit's engine stands so high that its bow clears them.
const FLOOR=[0,28,24,42,48,43,41], ENGINE=[0,28,24,46,53,43,43];
const FLOORS:Record<string,readonly [man:number,engine:number]>={bone2:[18,17],jade3:[21,20],jade4:[28,27],jade6:[44,44]};
export function towerFloor(level:number,look:string){return 24-(FLOORS[look+level]?.[0]??FLOOR[level])/6}
export function engineFloor(level:number,look:string){return 24-(FLOORS[look+level]?.[1]??ENGINE[level])/6}
/** Is there a roof over the platform? Then the engine leaves no room for its man. */
export const towerRoofed=(level:number,look:string)=>level===2||level>=5||(look==="jade"&&level>=3);
/** How far from the middle of the tower the opening is that he looks out of, cells. */
export const towerMiddle=(level:number,look:string)=>level===2||(look==="jade"&&(level===3||level===4))?-.6:0;
/** How far in from its outer foot a wall of this level reaches, in cells. */
export const wallDepth=(level:number)=>level?(WALL_FOOT+WALL_WIDE[level])/6:0;
/** Archer `i` of a wall stands on the ground behind it and shoots over the top: cells in from the outer foot. The pikeman is before him. */
export const bowmanAt=(level:number,i:number)=>wallDepth(level)+2.8+i*2;
/** The pikeman holds the wall from close behind it, his spear through the gateway. */
export const pikemanAt=(level:number)=>wallDepth(level)+.9;
export const mirrorScene = typeof CSS!=="undefined" && CSS.supports("-webkit-box-reflect","below");

// Opaque standing height, excluding transparent rows. Keep one scale through
// the entire gait so a raised foot or weapon never resizes the actor.
const STANDING=86;
const heights=new Map<PeopleSheet,number>(FOLK_LOOKS.flatMap(look=>FOLK_ROLES.map(role=>[FOLK[look][role],STANDING] as const)));
export function folkHeight(sheet:PeopleSheet){return heights.get(sheet);}

// All layers of one rider share a registration point and pixel pitch.
export function riderPpc(base:string){
 if(base==="hero_legend_silver")return 66/H;
 if(base==="hero_legend_void")return 67/H;
 if(base.startsWith("hero_legend_"))return 73/H;
 // the king on the chestnut from hoof to crown; on a lower back he sits lower, and nobody changes size
 return 62/H;
}

/** How many rows of its picture a building stands high. */
export function buildingRows(id:BuildingId,look:StyleId,level:number){return level?BUILDING_ROWS[id][look][level-1]:0}
