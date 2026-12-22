// Run last after the base camp, people, folk and rampart generators.
const fs = require("node:fs");
const { PNG } = require("pngjs");
const read = file => PNG.sync.read(fs.readFileSync(file + ".png"));
const save = (file, img) => (!process.argv.includes("--rider-only") || /^people-hero_(body|outfit|weapon)_/.test(file)) && fs.writeFileSync("assets/camp/" + file + ".png", PNG.sync.write(img));
const blank = (width, height = width) => new PNG({ width, height });
const [riders, parts, folk, fort, cave] = ["riders","parts","folk","fort","cave"].map(k => read("scripts/art/siege/" + k));
function cut(src, l, t, r, b) {
	const opaque = (x,y) => src.data[(x+y*src.width)*4+3] > 90;
	let x0=r, x1=l, y0=b, y1=t;
	for(let y=t;y<b;y++) for(let x=l;x<r;x++) if(opaque(x,y)){
		x0=Math.min(x0,x); x1=Math.max(x1,x); y0=Math.min(y0,y); y1=Math.max(y1,y);
	}
	const out=blank(x1-x0+1,y1-y0+1);
	PNG.bitblt(src,out,x0,y0,out.width,out.height,0,0);
	return out;
}
function paint(dst,src,cx,base,w,h,pose) {
	w=Math.round(w); h=Math.round(h);
	for(let y=0;y<h;y++) for(let x=0;x<w;x++){
		const i=4*(Math.floor(x*src.width/w)+src.width*Math.floor(y*src.height/h));
		if(src.data[i+3]<85) continue;
		const [dx,dy]=pose ? pose(x/w,y/h) : [0,0];
		const u=Math.round(cx-w/2+x+dx), v=Math.round(base-h+y+dy);
		if(u>=0 && u<dst.width && v>=0 && v<dst.height) dst.data.writeUInt32BE(src.data.readUInt32BE(i),4*(v*dst.width+u));
	}
}
const halls = read("scripts/art/siege/halls");
const districts = read("scripts/art/siege/districts");
[[18,39,114,115],[126,28,256,114],[259,12,383,114],[5,119,123,251],[128,125,256,251],[257,180,384,382]].forEach((box,i)=>{
	save("keep-"+(i+1),cut(halls,...box));
});
["mill","forge","range"].forEach((id,j)=>{
	for(let i=0;i<3;i++){
		const x=i*128,y=j*128;
		save(id+"-"+(i+1),cut(districts,x+5,y+5,x+125,y+118));
	}
});
save("cave-heart",cut(cave,97,99,287,288));
function animate(name,src,size,frames,cx,base,w,h,legs,run=false) {
	const sheet=blank(size*frames,size);
	for(let f=0;f<frames;f++){
		const cell=blank(size), angle=f*2*Math.PI/frames;
		const bounce=Math.round((run?4:2)*Math.sin(angle)**2);
		paint(cell,src,cx,base,w,h,(x,y)=>{
			if(!legs) return [0,-bounce];
			const joint=Math.max(0,(y-.74)/.26);
			const step=angle+Math.PI*(x<.5?0:1);
			return [joint*Math.sin(step)*(run?7:3),-bounce*(1-joint)-joint*Math.max(0,Math.cos(step))*(run?5:3)];
		});
		// Bridge the grip and sleeve, with the same vertical phase as the saddle.
		if(name.startsWith("people-hero_weapon_")) {
			// A bent gauntlet with a leather grip. The handle passes through the fist.
      const ink=[0x191425ff,0x42405dff,0xa1adc1ff,0x754229ff,0xd8954cff];
      ["000........","02100..000.","01221003440",".0111223430","..00111330.","....00000.."].forEach((line,y)=>{
        [...line].forEach((p,x)=>{
          if(p!==".") cell.data.writeUInt32BE(ink[+p],4*(39+x+size*(31+y-bounce)));
        });
      });
		}
		PNG.bitblt(cell,sheet,0,0,size,size,size*f,0);
	}
	save(name,sheet);
}
["fire","frost","toxic","void","sun"].forEach((id,i)=>{
	const x=i%3*128,y=Math.floor(i/3)*128, src=cut(riders,x,y,x+128,y+128);
	const k=Math.min(70/src.width,71/src.height);
	for(const run of [false,true]) animate("people-hero_legend_"+id+(run?"_run":""),src,76,run?10:8,38,76,k*src.width,k*src.height,true,run);
});
const mounts=[[0,0,96,87],[97,0,194,87],[195,0,292,87],[0,87,99,121],[293,0,384,87],[253,87,384,121]];
const slots=["chestnut bone unicorn wolf fire crocodile","human skeleton orc robot demon","king knight ranger wizard pirate ninja","sword spear bow hammer staff flame"];
slots.forEach((row,j)=>row.split(" ").forEach((id,i)=>{
	const ys=[0,121,190,279,384];
	const src=j===0?cut(parts,...mounts[i]):cut(parts,i*64,ys[j],i*64+64,ys[j+1]);
	const [cx,base,w,h]=[
		[40,80,74,i===5?33:i===3?41:52],
		[36,27,i===2||i===4?16:12,14],
		[35,53,21,29],
		[47,40,[7,6,12,13,9,10][i],i===1?34:26]
	][j];
	animate("people-hero_"+["mount","body","outfit","weapon"][j]+"_"+id,src,80,8,cx,base,w,h,j===0);
}));
if(process.argv.includes("--rider-only")) process.exit(0);
const bounds=[0,77,154,231,308,384];
["forest","ember","frost","royal","bone"].forEach((look,j)=>{
	["poor","villager","farmer","builder","archer"].forEach((id,i)=>{
		const src=cut(folk,bounds[i],bounds[j],bounds[i+1],bounds[j+1]);
		const size=[142,74,76,62,60][i], k=.95*size/Math.max(src.width,src.height);
		animate("folk/"+look+"-"+id,src,size,8,size/2,size,k*src.width,k*src.height,true);
	});
});
const atlas=read("assets/camp/ramparts");
["ember","jade","bone","royal","crystal"].forEach((look,j)=>{
	["wall","tower","fire","flag"].forEach((id,i)=>{
		const xs=[0,124,202,315,384];
		const src=cut(fort,xs[i],bounds[j],xs[i+1],bounds[j+1]);
		for(let n=1;n<=6;n++){
			const [w,h]=[[144,120],[102,144],[84,108],[60,114]][i];
			const dst=blank(w,h);
			paint(dst,src,w/2,h,[68+n*10,39+n*6,52+5*n,24+4*n][i],[28+n*12,60+n*12,21+n*1.5,54+n*8][i]);
			save(id+"-"+look+"-"+n,dst);
			if(i===0){
				const span=30+5*n;
				paint(atlas,src,96*(n-1)+span/2,108*(j+2),span,[0,30,39,46,55,63,71][n]-2);
			}
		}
	});
});
save("ramparts",atlas);
