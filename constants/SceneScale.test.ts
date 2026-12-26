import {HERO_ITEMS,saddleOffset} from "./CampHero";
import {STYLE_IDS,BUILDING_IDS} from "./Camp";
import {PEOPLE} from "./CampPeople";
import { FOLK, FOLK_LOOKS, FOLK_ROLES } from "./CampFolk";
import { H, SIZE, buildingRows, folkHeight, riderPpc, towerFloor } from "./SceneScale";
import { FORT_CELL } from "./BuildingArt";
import { WALL_DECK, siegeProjectile } from "./CampWorld";
import { BANNER_ROWS } from "./GridArt";

it("keeps the silhouettes proportional to the mounted rider",()=>{
 const inside=(h:number,lo:number,hi:number)=>{
  expect(h).toBeGreaterThanOrEqual(H*lo-1e-6);
  expect(h).toBeLessThanOrEqual(H*hi+1e-6);
 };
 inside(SIZE.foot,.55,.62);
 inside(SIZE.dog,.3,.3);
 inside(SIZE.mount,.85,.90);
 inside(SIZE.target,.65,.80);
 inside(SIZE.stand,.65,.80);
 for(let tier=1;tier<=6;tier++){
  // as high as a rider and a little more, and never over the tower beside it
  expect(SIZE.banner(tier)).toBeGreaterThan(H*1.2);expect(SIZE.banner(tier)).toBeLessThanOrEqual(SIZE.tower(tier));
  inside(SIZE.tower(tier),1.2,2.5);
  inside(SIZE.wall(tier),1.15,2.2);
  if(tier>1){expect(SIZE.tower(tier)).toBeGreaterThan(SIZE.tower(tier-1));expect(SIZE.wall(tier)).toBeGreaterThan(SIZE.wall(tier-1));}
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
   if(x>=0&&x<=9)expect(height-.75).toBeGreaterThan(WALL_DECK[tier]/FORT_CELL);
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
  for(const frame of silhouettes("grid/"+look+"-"+role,sheet.h)){
   expect(frame.height*px/H).toBeGreaterThanOrEqual(.55);
   // the scythe stands over the hat of a farmer
   expect(frame.height*px/H).toBeLessThanOrEqual(role==="farmer"?.69:.62);
   // in the middle of a stride he is a pixel off the road, no more
   expect(frame.gap).toBeLessThanOrEqual(1);
  }
 }
});
it.each(["silver","fire","frost","void","toxic","sun"])("keeps the %s legend at rider height",look=>{
 const base="hero_legend_"+look;
 const frames=silhouettes("people-"+base,PEOPLE[base].h);
 // whole pixels: he is less than one off
 expect(Math.abs(Math.max(...frames.map(f=>f.height))-H*riderPpc(base))).toBeLessThan(1);
});

it.each(STYLE_IDS)("stands every %s building on its last row and knows how high it is",look=>{
 for(const id of BUILDING_IDS)for(let level=1;level<=6;level++){
  if(id==="flag"&&BANNER_ROWS[level])continue; // drawn one to one: its picture is as high as it stands
  const {data,width,height}=read(id+"-"+look+"-"+level);
  const painted=Array.from({length:height},(_,i)=>{
   for(let x=0;x<width;x++)if(data[((height-1-i)*width+x)*4+3])return true;
   return false;
  });
  expect([id,level,buildingRows(id,look,level)]).toEqual([id,level,[...painted,false].indexOf(false)]);
 }
});

// Every item attaches to the outfit independently. Check all pairings on
// every frame, including the saddle offsets used by the card and the rider.
it("keeps each custom rider layer in contact with every outfit during the gait",()=>{
 const SIDE=PEOPLE.hero_mount_chestnut.h;
 const mask=(name:string)=>{
  const {width,height,data}=read("people-"+name);
  expect([width,height]).toEqual([SIDE*8,SIDE]);
  const frames=Array.from({length:8},()=>new Set<number>());
  for(let y=0;y<SIDE;y++)for(let x=0;x<SIDE*8;x++){
   if(data[(y*width+x)*4+3]>48)frames[Math.floor(x/SIDE)].add(y*100+x%SIDE);
  }
  return frames;
 };
 const clothes=HERO_ITEMS.outfit.map(item=>mask("hero_outfit_"+item));
 // the fist round a weapon belongs to the body, whichever it is: it is what joins the hilt to the sleeve
 const fists=HERO_ITEMS.body.map(item=>mask("hero_body_"+item));
 for(const slot of ["mount","cape","body","weapon"] as const){
  for(const item of HERO_ITEMS[slot]){
   const base="hero_"+slot+"_"+item;
   const layer=mask(base);
   const shift=slot==="mount"?saddleOffset(base)*100:0;
   for(const outfit of clothes)outfit.forEach((pixels,i)=>{
    const held=slot==="weapon"?[...fists[0][i]].filter(p=>fists.every(fist=>fist[i].has(p))):[];
    const attached=[...pixels,...held].some(p=>[0,1,-1,100,-100].some(d=>layer[i].has(p+shift+d)));
    expect(attached).toBe(true);
   });
  }
 }
});
