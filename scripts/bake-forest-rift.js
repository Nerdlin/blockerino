// Blockerino forest rift. The rock silhouette is fixed. Only the light, dust
// and aperture advance. Row 0 opens, row 1 is a seamless active cycle.
const { PNG } = require("pngjs");
const fs = require("node:fs");
// Told in units of the old drawing, 80 to its width; painted by the pixel, eight of them to a cell (siege-engine/grid.ts).
const S = 96 / 80, W = 96, H = 86, FRAMES = 12;
const atlas = new PNG({ width: W * FRAMES, height: H * 2 });
const tau = Math.PI * 2;
const clamp = v => Math.max(0, Math.min(1, v));
function paint(index, row) {
	const phase = index / FRAMES * tau;
	const power = row ? 1 : index / (FRAMES - 1);
	function dot(x, y, c, alpha = 1) {
		x = Math.round(x); y = Math.round(y);
		if (x < 0 || x >= W || y < 0 || y >= H) return;
		const offset = ((y + H * row) * atlas.width + W * index + x) * 4;
		const a = clamp(alpha), back = atlas.data[offset + 3] / 255 * (1 - a), out = a + back;
		if (!out) return;
		for (let i = 0; i < 3; i++) atlas.data[offset + i] = Math.round((((c >> (16 - i * 8)) & 255) * a + atlas.data[offset + i] * back) / out);
		atlas.data[offset + 3] = Math.round(out * 255);
	}
	const spot = (x, y, c, alpha) => dot(x * S, y * S, c, alpha);
	function poly(c, ...told) {
		const points = told.map(([x, y]) => [x * S, y * S]);
		for (let y = 0; y < H; y++) {
			const hits = [];
			for (let j = 0; j < points.length; j++) {
				const [x1,y1] = points[j], [x2,y2] = points[(j+1)%points.length];
				if ((y1 > y) !== (y2 > y)) hits.push(x1 + (y-y1) * (x2-x1)/(y2-y1));
			}
			hits.sort((a,b) => a-b);
			for (let i = 0; i < hits.length; i+=2)
				for (let x = Math.ceil(hits[i]); x < hits[i+1]; x++) dot(x, y, c);
		}
	}
	const ink = 0x100f1d, rock = 0x252136, edge = 0x504055;
	// A pair of cracked basalt teeth, broken on the far side.
	poly(ink,[4,72],[6,60],[12,53],[11,42],[16,35],[18,23],[28,13],[34,12],[40,7],[54,8],[49,15],[60,25],[62,40],[66,36],[66,54],[76,68],[76,72]);
	poly(rock,[10,62],[16,42],[21,39],[20,27],[31,16],[43,10],[49,10],[37,20],[28,42],[22,56]);
	poly(edge,[18,36],[19,24],[29,15],[34,15],[42,9],[51,9],[37,14],[24,27]);
	poly(0x362e47,[10,57],[13,43],[18,37],[16,50]);
	poly(0x1a192b,[23,37],[24,27],[35,18],[28,34],[29,46],[19,55]);
	poly(rock,[50,20],[59,26],[61,44],[65,40],[63,55],[53,61],[57,39]);
	poly(edge,[53,21],[59,26],[61,41],[57,29]);
	poly(0x3d2a49,[57,47],[65,39],[61,53],[56,56]);
	poly(0x30203e,[25,61],[25,40],[33,23],[43,15],[50,22],[57,40],[55,64]);
	// A dim fissure grows into an irregular luminous lens, never a moving stone frame.
	for (let row_=0;row_<H-1;row_++) for (let col=0;col<W;col++) {
		const x = col / S, y = row_ / S;
		const dy = (y-44)/24;
		const dx = (x-41 + dy*1.7 + Math.sin(y*.23 + phase)*power*.82)/(3 + power*11);
		const d = Math.sqrt(dx*dx + dy*dy);
		const a = Math.atan2(dy,dx);
		if (d < 1.08) dot(col,row_,0x280e36);
		if (d < 1) {
			const wave = Math.sin(a*2 - phase + d*10 + .5*Math.sin(phase+a));
			const arc = Math.sin(a*3 + phase*2 - d*7);
			const value = d*.48 + wave*.19 + arc*.1 + .22;
			const color = value > .82 ? 0xff66de : value > .64 ? 0xf012ae : value > .48 ? 0xaf0aa1 : value > .33 ? 0x751079 : 0x390d56;
			dot(col,row_,color,.29 + power*.71);
			if (d < .25) dot(col,row_,0x240d48,.8);
			if (d > .92) dot(col,row_,0xff37bd,power * (.66 + .29*Math.sin(phase+3*a)));
		}
		if (d < 2.4) dot(col,row_,0xf516ae,Math.exp(-Math.abs(d-1)*3.4)*.33*power);
	}
	for (let i=0;i<9;i++) {
		const t = (index / FRAMES + i*.277)%1;
		const x = 41 + (i%2 ? -1:1)*(15 + i%3*4 + 4*Math.sin(phase+i));
		const y = 62 - t*55;
		const light = Math.sin(t*Math.PI)*power;
		spot(x,y,0xff52d8,light); dot(x*S,y*S+1,0xd70999,light); dot(x*S+1,y*S,0xf72fb5,light*.6);
	}
	for (const [x,y,w,h] of [[4,71,18,12],[13,71,20,17],[51,71,14,16],[60,71,16,10],[27,72,10,6],[47,72,9,7]]) {
		poly(ink,[x,y],[x+2,y-h*.67],[x+w*.6,y-h],[x+w-2,y-h*.8],[x+w,y]);
		poly(rock,[x+2,y-2],[x+3,y-h*.58],[x+w*.55,y-h+1],[x+w-2,y-h*.53],[x+w-3,y-2]);
		poly(edge,[x+3,y-h*.58],[x+w*.55,y-h+1],[x+w-2,y-h*.53],[x+w*.56,y-h*.66]);
		const xx = x < 40 ? x+w-3 : x+2;
		for (let j=0;j<h*.45;j+=1/S) spot(xx, y-h*.6+j,0xdf36ae,power*.6);
	}
}
for (let i=0;i<FRAMES;i++) { paint(i,0);paint(i,1); }
fs.writeFileSync("assets/camp/forest-rift.png", PNG.sync.write(atlas));
