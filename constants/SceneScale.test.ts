import {HERO_ITEMS,saddleOffset} from "./CampHero";
import {STYLE_IDS,BUILDING_IDS} from "./Camp";
import { GRID_FOLK } from "./GridFolk";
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
 inside(SIZE.beacon,1.9,2.1);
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
 const count=width/side;expect(Number.isInteger(count)).toBe(true);
 return Array.from({length:count},(_,i)=>{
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
 // a live gait lifts the antlers, the flames and the whole toad by up to three rows; a wrong scale would be twice as far off
 expect(Math.abs(Math.max(...frames.map(f=>f.height))-H*riderPpc(base))).toBeLessThan(look==="silver"?1:3.5);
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

it.each(FOLK_LOOKS)("keeps %s hammer and scythe swings on the ground without sideways jumps", look => {
	for (const action of ["hammer", "reap"]) {
		const { width, height, data } = read("grid/" + look + "-" + action);
		expect([width, height]).toEqual([512, 64]);
		const centers = Array.from({ length: 8 }, (_, frame) => {
			let sum = 0, count = 0, bottom = -1;
			for (let y = 0; y < height; y++) for (let x = 0; x < height; x++) {
				if (data[4 * (y * width + frame * height + x) + 3] <= 127) continue;
				sum += x;
				count++;
				bottom = y;
			}
			expect(bottom).toBe(height - 1);
			return sum / count;
		});
		centers.forEach((x, i) => expect(Math.abs(x - centers[(i + 1) % centers.length])).toBeLessThan(4));
	}
});

it.each(["merchant", "knight", "squire", "spear"])("keeps %s on the same four-cell frame across poses", role => {
	const actions = role === "merchant" ? [role] : [role + "-walk", role + "-run", role === "knight" ? "knight-attack" : role];
	for (const key of ["rest-" + role, ...actions]) {
		const sheet = GRID_FOLK[key]!;
		const ppc = 16;
		expect(sheet).toMatchObject({ w: 4 * ppc, h: 4 * ppc, frames: 8, ppc });
		const file = (sheet.src as unknown as { testUri: string }).testUri.split("assets/camp/").pop()!;
		if (key.endsWith("-run")) expect(file).toBe("grid/" + key + ".png");
		for (const pose of silhouettes(file.replace(/\.png$/, ""), sheet.h)) {
			expect(pose.gap).toBeLessThanOrEqual(key.endsWith("-run") ? 6 : 2);
		}
	}
});

it("keeps the dark fleck off the merchant's boot in every idle frame", () => {
	const { width, data } = read("native-rest-merchant");
	for (let i = 0; i < 8; i++) {
		const at = (60 * width + 64 * i + 21) * 4;
		expect(data[at + 3]).toBe(0);
		expect(data[at + 7]).toBe(255);
	}
});

it("does not hold the same Toxic gallop pose on both sides of the loop", () => {
	const { w, h, frames } = PEOPLE.hero_legend_toxic_run;
	const { data, width, height } = read("people-hero_legend_toxic_run");
	expect([width, height]).toEqual([w * frames, h]);
	const same = Array.from({ length: h }, (_, y) => {
		const offset = y * width * 4;
		const last = offset + (frames - 1) * w * 4;
		return data.subarray(offset, offset + w * 4).equals(data.subarray(last, last + w * 4));
	});
	expect(same.every(Boolean)).toBe(false);
});
