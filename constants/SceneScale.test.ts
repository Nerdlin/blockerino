import {HERO_ITEMS,saddleOffset} from "./CampHero";
import {STYLE_IDS,BUILDING_IDS} from "./Camp";
import { FOLK, FOLK_LOOKS, FOLK_ROLES } from "./CampFolk";
import { H, SIZE, buildingCrop, folkHeight, riderPpc, wallStretch, towerFloor } from "./SceneScale";
import { WALL_DECK, siegeProjectile } from "./CampWorld";

it("keeps the silhouettes proportional to the mounted rider",()=>{
 const inside=(h:number,lo:number,hi:number)=>{
  expect(h).toBeGreaterThanOrEqual(H*lo-1e-6);
  expect(h).toBeLessThanOrEqual(H*hi+1e-6);
 };
 inside(SIZE.foot,.55,.62);
 inside(SIZE.dog,.25,.25);
 inside(SIZE.mount,.85,.90);
 inside(SIZE.target,.65,.80);
 inside(SIZE.stand,.65,.80);
 for(let tier=1;tier<=6;tier++){
  inside(SIZE.banner(tier),1.2,1.4);
  inside(SIZE.tower(tier),1.8,2.1);
  inside(SIZE.wall(tier),1.3,1.6);
  inside(SIZE.castle(tier-1),2.4,2.8);
  if(tier<=3){
   inside(SIZE.house(tier),1.6,1.9);
   inside(SIZE.beacon(tier),2.3,2.6);
  }
  for(const look of ["classic","ember","jade","royal","crystal","bone"]){
   expect(towerFloor(tier,look)).toBeGreaterThan(24-SIZE.tower(tier));
   expect(towerFloor(tier,look)).toBeLessThan(24);
  }
 }
});

it("clears every resized rampart",()=>{
 for(let tier=1;tier<=6;tier++){
  for(let t=0;t<1;t+=.01){
   const {x,height}=siegeProjectile(t);
   if(x>=0&&x<=9)expect(height-.75).toBeGreaterThan(WALL_DECK[tier]*wallStretch(tier)/6);
  }
 }
});

// Read the real frame data instead of the Jest image stub.
function read(file:string){
 return require("pngjs").PNG.sync.read(require("fs").readFileSync("assets/camp/"+file+".png"));
}
function silhouettes(file:string, side:number){
 const {data,width,height}=read(file);
 expect(height).toBe(side);
 expect(width).toBe(side*8);
 return Array.from({length:8},(_,i)=>{
  let top=side,bottom=-1;
  for(let y=0;y<side;y++) for(let x=0;x<side;x++){
   if(data[(width*y+i*side+x)*4+3]<=48)continue;
   top=Math.min(y,top);bottom=y;
  }
  return {height:bottom-top+1,gap:side-1-bottom};
 });
}
it.each(FOLK_LOOKS)("keeps visible %s villagers within the foot scale across all poses",look=>{
 for(const role of FOLK_ROLES){
  const sheet=FOLK[look][role];
  const px=SIZE.foot/folkHeight(sheet)!;
  for(const frame of silhouettes("folk/"+look+"-"+role,sheet.h)){
   expect(frame.height*px/H).toBeGreaterThanOrEqual(.55);
   expect(frame.height*px/H).toBeLessThanOrEqual(.62);
   expect(frame.gap*px).toBeLessThan(.06);
  }
 }
});
it.each(["silver","fire","frost","void","toxic","sun"])("keeps the %s legend at rider height",look=>{
 const base="hero_legend_"+look;
 const frames=silhouettes("people-"+base,76);
 expect(Math.max(...frames.map(f=>f.height))/riderPpc(base)).toBeCloseTo(H);
});

it.each(STYLE_IDS)("anchors all %s structures on the last painted row and excludes atlas bleed",look=>{
 const wall=read("ramparts");
 for(const id of BUILDING_IDS)for(let level=1;level<=6;level++){
  const atlas=id==="wall";
  const art=atlas?wall:read(id+"-"+look+"-"+level);
  const w=atlas?96:art.width,h=atlas?108:art.height;
  const left=atlas?(level-1)*w:0,top=atlas?STYLE_IDS.indexOf(look)*h:0;
  const painted=Array.from({length:h},(_,i)=>{
   const start=((top+h-1-i)*art.width+left)*4;
   for(let x=0;x<w;x++)if(art.data[start+x*4+3])return true;
   return false;
  });
  const gap=painted.indexOf(true);
  expect(gap).toBeGreaterThanOrEqual(0);
  const rows=[...painted,false].indexOf(false,gap)-gap;
  expect(buildingCrop(id,look,level)).toEqual({rows,gap});
 }
});

// Every item attaches to the outfit independently. Check all pairings on
// every frame, including the saddle offsets used by the card and the rider.
it("keeps each custom rider layer in contact with every outfit during the gait",()=>{
 const mask=(name:string)=>{
  const {width,height,data}=read("people-"+name);
  expect([width,height]).toEqual([640,80]);
  const frames=Array.from({length:8},()=>new Set<number>());
  for(let y=0;y<80;y++)for(let x=0;x<640;x++){
   if(data[(y*width+x)*4+3]>48)frames[Math.floor(x/80)].add(y*100+x%80);
  }
  return frames;
 };
 const clothes=HERO_ITEMS.outfit.map(item=>mask("hero_outfit_"+item));
 for(const slot of ["mount","cape","body","weapon"] as const){
  for(const item of HERO_ITEMS[slot]){
   const base="hero_"+slot+"_"+item;
   const layer=mask(base);
   const shift=slot==="mount"?saddleOffset(base)*100:0;
   for(const outfit of clothes)outfit.forEach((pixels,i)=>{
    const attached=[...pixels].some(p=>[0,1,-1,100,-100].some(d=>layer[i].has(p+shift+d)));
    expect(attached).toBe(true);
   });
  }
 }
});
