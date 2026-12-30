import type {BuildingId,StyleId} from "./Camp";
import { BUILDING_ROWS, FORT_CELL, TOWER_ROWS, WALL_FOOT, WALL_ROWS, WALL_WIDE } from "./BuildingArt";
import {FOLK, FOLK_LOOKS, FOLK_POSES, FOLK_ROLES, SQUAD_ART} from "./CampFolk";
import type {PeopleSheet} from "./CampPeople";
import {BANNER_ROWS,GRID,GRID_CELL} from "./GridArt";

// Dimensions in world cells, measured on opaque pixels from the contact line.
// The rider's art is 62 rows high: at 31 every two of its pixels are one of the grid.
export const H = 31 / 6;
export const SIZE = {
 rider:H, mount:.88*H, foot:.59*H, dog:.3*H, stand:.74*H, target:.8*H,
 banner:(level:number)=>BANNER_ROWS[level]?BANNER_ROWS[level]!/GRID_CELL:H*(1.2+.032*level),
 house:(level:number)=>H*(1.6+.09*level),
 wall:(level:number)=>WALL_ROWS[level]/FORT_CELL,
 tower:(level:number)=>TOWER_ROWS[level]/FORT_CELL,
 beacon:GRID["prop-beacon"]!.h/GRID_CELL,
};
// Where the archer stands on a tower, in rows of its picture: always inside, behind the rail, the boards or the battlements, whose
// picture is drawn once more before him (camp/TowerMan.tsx). The hermit's engine stands so high that its bow clears them.
const FLOOR=[0,37,32,56,64,57,55], ENGINE=[0,37,32,61,71,57,57];
const FLOORS:Record<string,readonly [man:number,engine:number]>={bone2:[24,23],jade3:[28,27],jade4:[37,36],jade6:[59,59]};
export function towerFloor(level:number,look:string){return 24-(FLOORS[look+level]?.[0]??FLOOR[level])/FORT_CELL}
export function engineFloor(level:number,look:string){return 24-(FLOORS[look+level]?.[1]??ENGINE[level])/FORT_CELL}
/** Is there a roof over the platform? Then the engine leaves no room for its man. */
export const towerRoofed=(level:number,look:string)=>level===2||level>=5||(look==="jade"&&level>=3);
/** How far from the middle of the tower the opening is that he looks out of, cells. */
export const towerMiddle=(level:number,look:string)=>level===2||(look==="jade"&&(level===3||level===4))?-.6:0;
/** How far in from its outer foot a wall of this level reaches, in cells. */
export const wallDepth=(level:number)=>level?(WALL_FOOT+WALL_WIDE[level])/FORT_CELL:0;
/** Archer `i` of a wall stands on the ground behind it and shoots over the top: cells in from the outer foot. The pikeman is before him. */
export const bowmanAt=(level:number,i:number)=>wallDepth(level)+2.8+rankAt(i,7,2.35);
/**
 * Where man `i` of a crowd stands, cells from its first one: `wide` of them side by side, `step` apart, and every next row in the gaps
 * between those of the rows before it. However many they are, they keep to the same stretch of ground.
 */
export const rankAt=(i:number,wide=8,step=2)=>(i%wide+[0,.5,.25,.75][Math.floor(i/wide)%4])*step;
/** The pikeman holds the wall from close behind it, his spear through the gateway. */
export const pikemanAt=(level:number)=>wallDepth(level)+.9;
export const mirrorScene = typeof CSS!=="undefined" && CSS.supports("-webkit-box-reflect","below");

// Opaque standing height, excluding transparent rows. Keep one scale through
// the entire gait so a raised foot or weapon never resizes the actor.
const STANDING=86;
// A sheet of the grid is drawn as it is, a pixel to a pixel: a man there is three cells and a hat.
export const GRID_PPC=GRID_CELL, GRID_MAN=3*GRID_CELL;
export const isGridPpc=(ppc?:number)=>ppc===GRID_PPC||ppc===GRID_PPC*2;
const everybody:PeopleSheet[]=[...FOLK_LOOKS.flatMap(look=>[...FOLK_ROLES.map(role=>FOLK[look][role]),...Object.values(FOLK_POSES[look])]),...Object.values(SQUAD_ART)];
const heights=new Map<PeopleSheet,number>(everybody.map(sheet=>[sheet,isGridPpc(sheet.ppc)?3*sheet.ppc!:STANDING] as const));
export function folkHeight(sheet:PeopleSheet){return heights.get(sheet);}

// All layers of one rider share a registration point and pixel pitch.
// They are restored natively by scripts/rider_grid.py: the king on the chestnut is H from hoof to crown; on a lower back he
// sits lower, and nobody changes size.
export function riderPpc(base:string){
 const name=base.replace(/^hero_graze_/,"hero_").replace(/_(run|idle)$/,"");
 if(name==="hero_legend_silver")return 66/H;
 if(name==="hero_legend_void")return 67/H;
 if(name.startsWith("hero_legend_"))return 73/H;
 return 62/H;
}

/** How many rows of its picture a building stands high. */
/** Pixels to a cell in the picture of a building: the towers and the walls are drawn for the grid, the hearths and the old banners are not. */
export const buildingCell=(id:BuildingId)=>id==="tower"||id==="wall"?FORT_CELL:6;
export function buildingRows(id:BuildingId,look:StyleId,level:number){return level?BUILDING_ROWS[id][look][level-1]:0}
