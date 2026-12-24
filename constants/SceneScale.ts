import type {BuildingId,StyleId} from "./Camp";
import { BUILDING_ROWS, TOWER_ROWS, WALL_ROWS } from "./BuildingArt";
import {FOLK, FOLK_LOOKS, FOLK_ROLES} from "./CampFolk";
import type {PeopleSheet} from "./CampPeople";

// Dimensions in world cells, measured on opaque pixels from the contact line.
export const H = 66 / 11 * .90;
export const SIZE = {
 rider:H, mount:.88*H, foot:.59*H, dog:.3*H, stand:.74*H, target:.8*H,
 banner:(level:number)=>H*(1.2+.032*level),
 house:(level:number)=>H*(1.6+.09*level),
 wall:(level:number)=>WALL_ROWS[level]/6,
 tower:(level:number)=>TOWER_ROWS[level]/6,
 beacon:(level:number)=>H*(2.3+.1*level),
};
// Where the archers stand on a tower, in rows of its picture: the deck, the roof of the hut (its ledge under a gable), the
// battlements, the gallery under the roof.
const FLOOR=[0,28,44,46,53,43,45];
export function towerFloor(level:number,look:string){return 24-(look==="bone"&&level===2?22:FLOOR[level])/6}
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
