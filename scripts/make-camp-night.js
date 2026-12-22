// Draws the night backdrop of the Siege camp (assets/images/camp-night.png): sky, moon, mountain, forest, the bank with its
// cobbled earth and the water that mirrors it. 384 x 204 = the 64 x 34 scene grid at six pixels a cell. Run: node scripts/make-camp-night.js
const fs = require("fs");
const zlib = require("zlib");
const W = 384, H = 204, GROUND = 144, WATER = 162, S = 6;
const px = new Uint8Array(W * H * 3);
let seed = 1234567;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; };
const get = (x, y) => { x = Math.max(0, Math.min(W - 1, x)); y = Math.max(0, Math.min(H - 1, y)); const i = (y * W + x) * 3; return [px[i], px[i + 1], px[i + 2]]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263 + 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const smooth = (t) => t * t * (3 - 2 * t);
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); const u = smooth(xf), v = smooth(yf); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm = (x, y) => vnoise(x, y) * 0.5 + vnoise(x * 2, y * 2) * 0.25 + vnoise(x * 4, y * 4) * 0.125 + vnoise(x * 8, y * 8) * 0.0625;
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const dith = (x, y) => (BAYER[y & 3][x & 3] / 16 - 0.5);
const quant = (c, x, y, step = 6) => c.map((v) => clamp(Math.round((v + dith(x, y) * step) / step) * step, 0, 255));

// sky
const STOPS = [[0, hex("#070920")], [0.3, hex("#101240")], [0.62, hex("#251D5C")], [0.85, hex("#4A3480")], [1, hex("#6A4590")]];
const sky = (t) => { for (let i = 1; i < STOPS.length; i++) if (t <= STOPS[i][0]) return mix(STOPS[i - 1][1], STOPS[i][1], (t - STOPS[i - 1][0]) / (STOPS[i][0] - STOPS[i - 1][0])); return STOPS[STOPS.length - 1][1]; };
const MOON = [296, 42];
for (let y = 0; y < GROUND; y++) for (let x = 0; x < W; x++) {
	let c = sky(y / GROUND);
	const d = Math.hypot(x - MOON[0], (y - MOON[1]) * 1.05);
	const h = Math.pow(clamp(1 - d / 130), 1.8);
	c = mix(c, hex("#D6709C"), h * 0.7);
	set(x, y, quant(c, x, y));
}
// stars
for (let i = 0; i < 70; i++) { const x = Math.floor(rnd() * W), y = Math.floor(rnd() * 95); if (Math.hypot(x - MOON[0], y - MOON[1]) < 34) continue; const b = rnd(); set(x, y, b > 0.7 ? [255, 255, 255] : [150, 165, 230]); if (b > 0.93) { set(x + 1, y, [120, 135, 210]); set(x, y + 1, [120, 135, 210]); } }
// clouds
for (let y = 10; y < 90; y++) for (let x = 0; x < W; x++) {
	const n = fbm(x / 34 + 3, y / 11 + 7);
	const band = 1 - Math.abs(y - 50) / 45;
	if (n * 0.9 + band * 0.25 > 0.78) { const up = fbm(x / 34 + 3, (y - 2) / 11 + 7) * 0.9 + band * 0.25 > 0.78; set(x, y, up ? hex("#171B52") : hex("#2B3376")); }
}
// moon
for (let y = -16; y <= 16; y++) for (let x = -16; x <= 16; x++) {
	const d = Math.hypot(x, y); if (d > 13.5) continue;
	const n = fbm((x + 40) / 3, (y + 40) / 3);
	let c = n > 0.62 ? hex("#E3C9B4") : n < 0.38 ? hex("#F4DCC4") : hex("#F8E4CE");
	if (x - y * 0.4 < -6) c = mix(c, hex("#B98F9A"), 0.4);
	if (d > 12) c = hex("#FFF1DC");
	set(MOON[0] + x, MOON[1] + y, c);
}
// mountains: hazy far peaks, two shoulders and the main massif. Each is a ridge with spurs and gullies running down from the
// summit, a lit face on the moon's side and a shaded one away from it, rock strata, a pale rim along the crest and haze at the foot.
// A mountain is a smooth silhouette (a steep peak that flares into foothills) cut by a handful of long, slightly curving
// ridges into broad planes: each plane is lit a little differently (the moon is on the right), with rock grain and strata
// inside it, a dark line down each ridge and a bright one beside it, haze at the foot and a switchback path.
function massif(cx, topY, halfW, haze, seedOff, path) {
	const cone = (x) => Math.max(0, 1 - Math.abs(x - cx) / halfW);
	const top = (x) => { const k = cone(x); return topY + (GROUND - topY) * (1 - Math.pow(k, 1.45)) - 6 * vnoise(x / 9 + seedOff, 3) * Math.sqrt(k) - 2 * vnoise(x / 3 + seedOff, 8) * k; };
	const N = 7;
	const TONES = ["#12143C", "#1B1F55", "#272C6E", "#363C8A", "#4A52A4", "#646CBE", "#8790D8"].map(hex);
	for (let x = Math.max(0, Math.floor(cx - halfW)); x < Math.min(W, Math.ceil(cx + halfW)); x++) {
		const t0 = top(x);
		for (let y = Math.floor(t0); y < GROUND; y++) {
			const depth = y - t0;
			const u = (x - cx) / Math.max(12, (y - topY) * 0.9 + 14) + Math.sin(y * 0.045 + seedOff) * 0.07 + (vnoise(y / 14 + seedOff, 5) - 0.5) * 0.12;
			const g = (u + 1) * (N / 2), idx = Math.floor(g), fr = g - idx;
			let lit = 0.32 + (u > 0 ? 0.16 : -0.02) + (hash(idx, seedOff, 9) - 0.5) * 0.3;
			lit += (fr - 0.5) * 0.14; // each plane brightens towards its right edge
			if (fr < 0.05) lit -= 0.2; else if (fr > 0.06 && fr < 0.12) lit += 0.12;
			lit += (fbm(x / 3, y / 2.4) - 0.5) * 0.22;
			if (Math.sin(y * 0.55 + vnoise(x / 16, y / 7) * 6) > 0.9) lit -= 0.07; // strata
			lit -= clamp(depth / 100) * 0.14;
			if (depth < 2.5) lit += 0.3 * (1 - depth / 2.5);
			let c = TONES[Math.max(0, Math.min(6, Math.round(lit * 6.2)))];
			c = mix(c, hex("#3F3078"), clamp((y - 104) / 40) * 0.5);
			c = mix(c, sky(y / GROUND), haze);
			set(x, y, c);
		}
	}
	if (path) { // the switchbacks of a mountain path, a pale thread
		let px = cx + 2;
		for (let y = Math.floor(topY + 20); y < GROUND - 6; y++) { const sw = (y - topY) * 0.34, off = Math.sin((y - topY) * 0.17) * sw; const x = Math.round(cx + off); if (Math.abs(off) < sw) { set(x, y, hex("#8E96E0")); set(x + 1, y, hex("#5C64B4")); } }
	}
}
massif(62, 70, 72, 0.5, 31);
massif(335, 84, 60, 0.5, 47);
massif(150, 54, 74, 0.2, 13);
massif(266, 62, 66, 0.2, 71);
massif(206, 22, 118, 0, 5, true);
// a dusk storm: a warm band low on the horizon and heavy clouds, dark on top and paler underneath, over the sky and the peaks
for (let y = 0; y < GROUND; y++) for (let x = 0; x < W; x++) { const g = clamp((y - 70) / (GROUND - 70)); if (g > 0) set(x, y, mix(get(x, y), hex("#B9765F"), g * g * 0.5 * (0.7 + 0.3 * vnoise(x / 40, 2)))); }
function cloud(cx, cy, rx, ry, seedOff, alpha, dark) {
	for (let y = Math.floor(cy - ry - 6); y <= cy + ry + 6; y++) for (let x = Math.floor(cx - rx - 6); x <= cx + rx + 6; x++) {
		const dx = (x - cx) / rx, dy = (y - cy) / ry;
		const lobes = 0.78 + 0.34 * vnoise(x / 9 + seedOff, y / 7) + 0.18 * Math.sin(x / 6 + seedOff) * (dy < 0 ? 1 : 0.3);
		const d = Math.hypot(dx, dy * (dy > 0 ? 1.4 : 1));
		if (d > lobes) continue;
		const up = -dy; // 1 at the top of the cloud
		let lit = 0.35 + (dark ? 0 : 0.12) + (1 - up) * 0.22 + (vnoise(x / 4 + seedOff, y / 4) - 0.5) * 0.3;
		if (dy > 0.25) lit += 0.12; // the paler belly
		const c = mix(hex("#1F1A30"), hex("#8A6A74"), clamp(lit));
		set(x, y, mix(get(x, y), c, alpha));
	}
}
cloud(60, 26, 110, 22, 1, 0.92, true); cloud(230, 14, 150, 24, 2, 0.94, true); cloud(350, 34, 90, 26, 3, 0.9, true); cloud(150, 52, 80, 14, 4, 0.8, true);
cloud(300, 70, 70, 14, 5, 0.55, false); cloud(40, 84, 60, 12, 6, 0.5, false); cloud(210, 92, 100, 12, 7, 0.4, false);
// far hills
for (let x = 0; x < W; x++) { const top = GROUND - (26 + 12 * vnoise(x / 22, 5) + 5 * vnoise(x / 6, 1)); for (let y = Math.floor(top); y < GROUND; y++) set(x, y, quant(mix(hex("#121538"), hex("#1E1B4A"), fbm(x / 9, y / 7)), x, y, 4)); }
// back tree line, silhouettes
for (let x = 0; x < W; x++) { const top = GROUND - (22 + 18 * vnoise(x / 8, 11) + 7 * vnoise(x / 3, 2)); for (let y = Math.floor(top); y < GROUND; y++) set(x, y, hex(fbm(x / 3, y / 3) > 0.62 ? "#131840" : "#0D1030")); }
// big trees: a thick trunk and branches go on the backdrop; the crown is a few separate plates of leaves (drawn to their own
// images, assets/camp/canopy-*.png), because the wind moves them (components/CampTrees.tsx)
const GREENS = ["#0C160F", "#16240F", "#243617", "#38501F", "#4F6A2B", "#6A8638", "#8DA84E"].map(hex);
const plates = [];
function tree(id, tx, canopyY, rx, nPlates, trunkW) {
	for (let y = canopyY; y < GROUND; y++) { const w = trunkW * (1 + 0.35 * clamp((y - (GROUND - 24)) / 24)); for (let x = Math.round(tx - w / 2); x < tx + w / 2; x++) set(x, y, hex(x < tx - w / 6 ? "#1F1510" : x > tx + w / 6 ? "#58402C" : "#3A281C")); }
	for (let b = 0; b < 5; b++) { const dir = b % 2 ? 1 : -1; let bx = tx, by = canopyY + 10 + b * 7; for (let k = 0; k < rx * 0.7; k++) { bx += dir; by -= 0.38; set(bx, by, hex("#33231A")); set(bx, by + 1, hex("#241810")); } }
	for (let p = 0; p < nPlates; p++) {
		const cx = Math.round(tx + (p % 2 ? 1 : -1) * rx * 0.18 * p), cy = canopyY - 4 + p * 13, prx = rx * (1 - 0.12 * p), pry = 13;
		const cw = Math.ceil(prx * 2 + 12), ch = Math.ceil(pry * 2 + 12), ox = cx - Math.floor(cw / 2), oy = cy - Math.floor(ch / 2), data = Buffer.alloc(cw * ch * 4);
		for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
			const dx = x - cw / 2, dy = y - ch / 2, gx = ox + x, gy = oy + y;
			const edge = 1 + (vnoise(gx / 4, gy / 4) - 0.5) * 0.6 + Math.sin(gx * 0.6) * 0.08 + (vnoise(gx / 1.6, gy / 1.6) - 0.5) * 0.14;
			const d = Math.hypot(dx / prx, dy / pry);
			if (d > edge) continue;
			if (d < edge - 0.12 && vnoise(gx / 1.7 + 9, gy / 1.7) > 0.84) continue; // a gap between the leaves
			const up = -dy / pry;
			let lit = 0.42 + up * 0.36 + (vnoise(gx / 1.7, gy / 1.7) - 0.5) * 0.75 + (dx / prx) * 0.14;
			if (d > edge - 0.1 && dy > 0) lit -= 0.4;
			if (hash(gx, gy, 6) > 0.965 && up > -0.2) lit += 0.5; // a lit leaf
			const c = GREENS[Math.max(0, Math.min(6, Math.floor(lit * 6.2)))], o = (y * cw + x) * 4;
			data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
		}
		plates.push({ name: id + "-" + p, x: ox, y: oy, w: cw, h: ch, data });
	}
}
tree("a", 38, 54, 40, 3, 7);
tree("b", 106, 84, 22, 2, 4);
tree("c", 344, 50, 42, 3, 7);
tree("d", 280, 92, 18, 2, 4);
// undergrowth along the bank
for (let x = 0; x < W; x++) { const top = GROUND - (6 + 10 * vnoise(x / 6, 21) + 4 * vnoise(x / 2, 4)); for (let y = Math.floor(top); y < GROUND; y++) set(x, y, hex(vnoise(x / 1.7, y / 1.7) > 0.6 ? "#233D2B" : vnoise(x / 3, y / 3) > 0.5 ? "#172A21" : "#0E1B17")); }
// mist low on the horizon
for (let y = 112; y < GROUND; y++) for (let x = 0; x < W; x++) { const t = clamp((y - 112) / 32) * 0.22 * (0.6 + vnoise(x / 40, y / 8)); set(x, y, mix(get(x, y), hex("#6A4F9A"), t)); }
// two grey canvas tents behind the wall and the tower, like the camps of the old war
function greyTent(cx, apex, halfW) {
	for (let y = apex; y < GROUND; y++) { const t = (y - apex) / (GROUND - apex), half = halfW * (0.1 + 0.9 * t); for (let x = Math.ceil(cx - half); x <= Math.floor(cx + half); x++) { const u = (x - cx) / half; let c = mix(hex(u < 0 ? "#5B5668" : "#7A7488"), hex("#8C8698"), (vnoise(x / 3, y / 4) - 0.5) * 0.6 + 0.3); if (Math.abs(u) > 0.92) c = mix(c, hex("#2A2733"), 0.5); if (Math.abs(u - 0.0) < 0.03) c = mix(c, hex("#35323F"), 0.6); set(x, y, quant(c, x, y, 4)); } }
	for (let k = 0; k < 7; k++) set(cx, apex - k, hex("#3A2E22"));
}
greyTent(78, 92, 44); greyTent(318, 100, 40);
// the tent, drawn here so the water mirrors it: tan canvas, a seam up each face, a dark doorway, ropes and pegs
(function tent() {
	const cx = 190, base = GROUND, apex = 82, halfW = 40;
	for (let y = apex; y < base; y++) {
		const t = (y - apex) / (base - apex), half = halfW * (0.08 + 0.92 * Math.pow(t, 0.92));
		for (let x = Math.ceil(cx - half); x <= Math.floor(cx + half); x++) {
			const u = (x - cx) / half, side = u < 0 ? 0 : 1;
			let c = mix(hex(side ? "#9A8460" : "#6E5E46"), hex(side ? "#B79F72" : "#857256"), 0.5 + (vnoise(x / 3, y / 3) - 0.5) * 0.5);
			c = mix(c, hex("#2A2118"), clamp((y - apex) / (base - apex) - 0.55) * 0.5);
			if (Math.abs(u) > 0.93) c = mix(c, hex("#2E2418"), 0.55);
			if (Math.abs(Math.abs(u) - 0.45) < 0.025) c = mix(c, hex("#3A2E1E"), 0.5);
			set(x, y, quant(c, x, y, 4));
		}
	}
	for (let y = apex + 20; y < base; y++) { const t = (y - (apex + 20)) / (base - apex - 20), half = 3 + 14 * t; for (let x = Math.ceil(cx + 2 - half); x <= Math.floor(cx + 2 + half); x++) set(x, y, mix(hex("#0E0A08"), hex("#2B1D12"), Math.abs(x - cx - 2) / half * 0.5)); }
	for (let y = apex + 20; y < base; y++) { const t = (y - (apex + 20)) / (base - apex - 20), half = 3 + 14 * t; set(Math.round(cx + 2 - half), y, hex("#B8A06E")); set(Math.round(cx + 2 + half), y, hex("#B8A06E")); }
	for (let k = 0; k < 10; k++) { set(cx, apex - k, hex("#4A3524")); set(cx + 1, apex - k, hex("#2E1F14")); }
	for (const dir of [-1, 1]) { for (let k = 0; k < 26; k++) set(cx + dir * (30 + k), apex + 38 + k * 0.9, hex("#5A4630")); for (let k = 0; k < 4; k++) set(cx + dir * 57, GROUND - 4 + k, hex("#3A2A1C")); }
	for (let y = apex - 8; y < apex - 3; y++) for (let x = 0; x < 9 - (y - apex + 8) * 1.2; x++) set(cx + 2 + x, y, hex("#8B2E2E"));
})();
// the bank: cobbled earth under a grass edge
const BRICKS = ["#8A5A36", "#74492C", "#9A6A40", "#5E3A22", "#80502F"].map(hex);
for (let y = GROUND; y < WATER; y++) for (let x = 0; x < W; x++) set(x, y, BRICKS[0]);
let by = GROUND + 1, row = 0;
while (by < WATER) {
	const bh = 7 + Math.floor(rnd() * 3); let bx = -((row * 5) % 11);
	while (bx < W) {
		const bw = 12 + Math.floor(rnd() * 12), col = BRICKS[Math.floor(rnd() * BRICKS.length)];
		for (let y = by; y < Math.min(WATER, by + bh); y++) for (let x = Math.max(0, bx); x < Math.min(W, bx + bw); x++) {
			const edge = y === by + bh - 1 || x === bx + bw - 1;
			const n = vnoise(x / 2, y / 2);
			let c = edge ? hex("#2A1912") : mix(col, hex("#1E120D"), (y - GROUND) / 40 * 0.5 + (n - 0.5) * 0.22);
			if (!edge && y === by) c = mix(c, hex("#8A6044"), 0.35);
			set(x, y, c);
		}
		bx += bw;
	}
	by += bh; row++;
}
for (let x = 0; x < W; x++) { set(x, GROUND, hex(vnoise(x / 2, 1) > 0.5 ? "#4C6B2E" : "#3A5424")); set(x, GROUND + 1, hex("#33481F")); const h = Math.floor(rnd() * 4); for (let k = 1; k <= h; k++) set(x, GROUND - k, hex(k === h ? "#5A7B38" : "#2F4A24")); }
for (let x = 0; x < W; x++) for (let y = WATER - 3; y < WATER; y++) set(x, y, mix(get(x, y), hex("#130C09"), (y - (WATER - 4)) / 4));
// the water: the picture above turned upside down, darker, bluer, rippled; glints on top
const base = Uint8Array.from(px);
for (let y = WATER; y < H; y++) for (let x = 0; x < W; x++) {
	const sy = 2 * WATER - y - 1, dx = Math.round(Math.sin(y * 0.75 + x * 0.01) * 1.6 + (vnoise(x / 30, y / 2) - 0.5) * 3);
	const sx = Math.max(0, Math.min(W - 1, x + dx));
	const i = (Math.max(0, sy) * W + sx) * 3;
	const depth = (y - WATER) / (H - WATER);
	let c = [base[i], base[i + 1], base[i + 2]];
	c = mix(c, hex("#0A1230"), 0.55 + depth * 0.3);
	c = mix(c, hex("#1D2D66"), 0.12 * (1 - depth));
	set(x, y, quant(c, x, y, 3));
}
for (let i = 0; i < 150; i++) {
	const y = WATER + 2 + Math.floor(Math.pow(rnd(), 0.8) * (H - WATER - 3)), x = Math.floor(rnd() * W), len = 2 + Math.floor(rnd() * 6), a = 0.35 + rnd() * 0.45;
	for (let k = 0; k < len; k++) set(x + k, y, mix(get(x + k, y), hex("#C9D2FF"), a));
}
for (let i = 0; i < 22; i++) { const y = WATER + 3 + Math.floor(rnd() * (H - WATER - 5)), x = MOON[0] - 26 + Math.floor(rnd() * 52), len = 2 + Math.floor(rnd() * 5); for (let k = 0; k < len; k++) set(x + k, y, mix(get(x + k, y), hex("#F4E8D0"), 0.7)); }

// chunkier pixels (2 x 2) and a slightly muted palette, like a painted sky
for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const o = (y * W + x) * 3, o2 = (y * W + x + 1) * 3, o3 = ((y + 1) * W + x) * 3, o4 = ((y + 1) * W + x + 1) * 3; for (let c = 0; c < 3; c++) { const v = Math.round((px[o + c] + px[o2 + c] + px[o3 + c] + px[o4 + c]) / 4); for (const q of [o, o2, o3, o4]) px[q + c] = v; } }
for (let i = 0; i < px.length; i += 3) { const l = (px[i] + px[i + 1] + px[i + 2]) / 3; for (let c = 0; c < 3; c++) px[i + c] = Math.round(px[i + c] * 0.86 + l * 0.14); }
// PNG
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) { raw[y * (W * 3 + 1)] = 0; Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1); }
const crcT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const cr = Buffer.alloc(4); cr.writeUInt32BE(crc(td)); return Buffer.concat([len, td, cr]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
fs.writeFileSync("assets/images/camp-night.png", Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]));
fs.mkdirSync("assets/camp", { recursive: true });
const { chunky } = require("./chunky");
const pngRgba = (w, h, rgba) => { rgba = chunky(rgba, w, h, 2); const r = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) { r[y * (w * 4 + 1)] = 0; rgba.copy(r, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); } const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ih), chunk("IDAT", zlib.deflateSync(r, { level: 9 })), chunk("IEND", Buffer.alloc(0))]); };
for (const p of plates) fs.writeFileSync("assets/camp/canopy-" + p.name + ".png", pngRgba(p.w, p.h, p.data));
fs.writeFileSync("constants/CampTrees.ts", `// Generated by scripts/make-camp-night.js: the crowns of the big trees, one image per plate of leaves, placed in cells of the
// 64 x 34 scene grid. \`tree\` groups the plates of one tree (they sway together, each a little differently).
import type { ImageSourcePropType } from "react-native";

export type TreePlate = { src: ImageSourcePropType; tree: string; plate: number; x: number; y: number; w: number; h: number };

export const TREE_PLATES: readonly TreePlate[] = [
${plates.map((p) => `\t{ src: require("../assets/camp/canopy-${p.name}.png"), tree: "${p.name[0]}", plate: ${p.name.slice(2)}, x: ${p.x / S}, y: ${p.y / S}, w: ${p.w / S}, h: ${p.h / S} },`).join("\n")}
];
`);
console.log("ok");
