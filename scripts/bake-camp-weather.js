// Seamless, deterministically seeded pixel layers for the siege camera.
const { PNG } = require("pngjs");
const fs = require("node:fs");
let seed = 817;
const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
function tile(name, w, h, draw) {
	const png = new PNG({width:w, height:h});
	const pixel = (x,y,color,alpha=255) => {
		const i = ((y + h) % h * w + (x + w) % w) * 4;
		png.data.writeUInt32BE(color * 256 + alpha, i);
	};
	draw(pixel);
	// the game no longer shows the daylight; it is still drawn, or the chance numbers of what follows would change
	if (name !== "daylight") fs.writeFileSync("assets/camp/" + name + ".png", PNG.sync.write(png));
}
tile("daylight",512,144,pixel => {
	for (let y=0;y<144;y++) {
		const t=Math.floor(y/6)/24;
		const color=(99+Math.floor(153*t))*65536+(161+Math.floor(57*t))*256+224-Math.floor(60*t);
		for (let x=0;x<512;x++) pixel(x,y,color);
	}
	for (let n=0;n<9;n++) {
		const cx=Math.floor(rand()*512), cy=16+Math.floor(rand()*73);
		const top = new Map();
		for (let i=0;i<8;i++) {
			const dx=Math.floor((rand()-.5)*68), r=4+Math.floor(rand()*14);
			for(let x=-r*2;x<=r*2;x++) {
				const rise=Math.floor(Math.sqrt(r*r-x*x/4)*.8);
				top.set(cx+dx+x, Math.max(top.get(cx+dx+x) || 0, rise));
			}
		}
		for (const [x,rise] of top) {
			for(let y=-rise;y<=2;y++) pixel(x,cy+y,y<-rise+2?0xfff5dd:y<-3?0xe3e8ee:0xc7d3e4);
		}
	}
	for(let x=0;x<512;x++) {
		const ridge=Math.floor(88+13*Math.cos(x*Math.PI/64)+11*Math.sin(x*Math.PI/32)+3*rand());
		for(let y=ridge;y<144;y++) pixel(x,y,0x939eb5);
	}
});
for(const snow of [true,false]) tile(snow?"snowfall":"rainfall",384,144,pixel=>{
	for(let i=0;i<(snow?58:81);i++){
		const x=Math.floor(rand()*384),y=Math.floor(rand()*144);
		const alpha=90+Math.floor(rand()*155);
		if(snow){
			pixel(x,y,0xffffff,alpha);
			if(i%3===0) for(const [dx,dy] of [[1,0],[0,1],[1,1]]) pixel(x+dx,y+dy,0xeafaff,alpha);
		} else for(let j=0;j<6;j++) pixel(x-Math.floor(j/4),y+j,0xbad9f3,Math.floor(alpha*(j+1)/7));
	}
});
