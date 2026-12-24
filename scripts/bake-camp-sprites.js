// OLD ART: do not run, it writes over the pictures now made by scripts/fort_sheets.py.
// Bakes the camp buildings into detailed sprites (assets/camp/<building>-<look>-<level>.png) and writes constants/CampSprites.ts.
// The shapes come from constants/CampArt.ts (buildingRects); dump them to JSON first, then: node scripts/bake-camp-sprites.js rects.json
// Then run scripts/ground-feet.py and scripts/camp-start.py: they put the feet on the ground and draw level 0 and the first two hearths.
// Each grid cell becomes 6 x 6 pixels with bevels, grain, brick joints and an outline, so the buildings match the backdrop.
const fs = require("fs");
const zlib = require("zlib");
const S = 6;
const builders = require("./camp-builders");
const rects = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const lum = (c, k) => c.map((v) => Math.max(0, Math.min(255, v * k)));
const lift = (c, k) => c.map((v) => Math.max(0, Math.min(255, v + (255 - v) * k)));
const kind = (c) => { const [r, g, b] = c; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (r > 200 && g > 90 && b < 120 && mx - mn > 100) return "fire"; if (r > g && g > b && r - b > 40 && mx < 215) return "wood"; if (mx - mn < 26) return "stone"; return "plain"; };

function crc32(buf) { let c, crc = 0xffffffff; for (const v of buf) { c = (crc ^ v) & 255; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const cr = Buffer.alloc(4); cr.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, cr]); };
const { chunky } = require("./chunky");
function png(w, h, rgba) { rgba = chunky(rgba, w, h, 2); const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); } const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]); }

fs.mkdirSync("assets/camp", { recursive: true });

// The classic campfire is drawn rather than baked from blocks: crossed logs, a ring of stones from level 4, and tongues of flame.
// frame < 0: the logs and the stone ring; frame 0..FLAME_FRAMES-1: the flame alone, a loop of its dance
const FLAME_FRAMES = 8;
function campfire(level, style = "classic", frame = -1) {
	const pal = builders.PAL[style];
	const x0 = 35, y0 = 6, w = 14, h = 18, W = w * S, H = h * S, out = Buffer.alloc(W * H * 4);
	const put = (x, y, c, a = 255) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const o = (y * W + x) * 4; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = a; };
	const vn = (x, y) => hash(Math.floor(x), Math.floor(y), 11);
	const baseY = H - 14, cx = W / 2;
	if (level >= 4 && frame < 0) for (let k = 0; k < 9; k++) { const a = Math.PI * (k / 8); const sx = cx + Math.cos(a) * 38, sy = H - 5 - Math.sin(a) * 3; for (let y = -4; y <= 3; y++) for (let x = -5; x <= 5; x++) if (x * x / 30 + y * y / 14 < 1) put(sx + x, sy + y, lum([128, 132, 144], 0.7 + (vn(sx + x, sy + y) - 0.4) * 0.4 - (y > 0 ? 0.25 : 0) + (y < -1 ? 0.15 : 0))); }
	const p = (frame / FLAME_FRAMES) * Math.PI * 2;
	if (level >= 1 && frame >= 0) {
		const n = Math.min(4, 1 + Math.floor((level + 1) / 2)), height = 20 + level * 7, width = 14 + level * 2;
		for (let i = 0; i < n; i++) {
			const fcx = cx + (i - (n - 1) / 2) * (width * 0.55), fh = height * (i === (n - 1) / 2 || n === 1 ? 1 : 0.62 + 0.1 * (i % 2)) * (1 + 0.14 * Math.sin(p + i * 2.1)), fw = width * (n === 1 ? 1 : 0.62);
			for (let y = baseY; y > baseY - fh; y--) {
				const t = (baseY - y) / fh, wob = (vn(y / 3, i * 7) - 0.5) * 5 * t + Math.sin(y * 0.3 - p + i) * 3 * t + Math.sin(y * 0.11 + p * 2 + i * 3) * 1.4 * t;
				const half = (fw / 2) * Math.pow(1 - t, 0.75) * Math.min(1, 0.45 + t * 5);
				for (let x = Math.ceil(fcx + wob - half); x <= fcx + wob + half; x++) {
					const u = Math.abs(x - fcx - wob) / Math.max(1, half);
					let c = u < 0.4 && t < 0.62 ? pal.flame[0] : u < 0.72 && t < 0.85 ? pal.flame[1] : t < 0.8 ? pal.flame[2] : lum(pal.flame[2], 0.8);
					if (u > 0.9 || t > 0.93) c = lum(c, 0.85);
					put(x, y, c, 235);
				}
			}
		}
		for (let k = 0; k < Math.min(6, level + 2); k++) { const rise = (frame / FLAME_FRAMES + hash(k, 9, 5)) % 1; put(cx + (hash(k, level, 5) - 0.5) * 36 + Math.sin(rise * 6 + k) * 3, baseY - height * 0.5 - rise * (height * 0.9 + 14), rise < 0.8 ? pal.flame[k % 2] : lum(pal.flame[1], 0.8)); }
	}
	if (frame >= 0) return { out, x0, y0, w, h, W, H };
	// logs over the flame's foot
	for (const dir of [-1, 1]) for (let x = -26; x <= 26; x++) { const yy = baseY + 4 + dir * x * 0.16 + 4; for (let y = 0; y < 9; y++) { const bark = hash(Math.floor(x / 3), y, 8); put(cx + x, yy + y - 4 + (dir > 0 ? 0 : 0), lum(hex("#6B4423"), 0.75 + bark * 0.4 - (y > 5 ? 0.3 : 0) + (y < 2 ? 0.2 : 0))); } }
	for (const dir of [-1, 1]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y < 17) put(cx + dir * 26 + x, baseY + 4 - dir * 26 * 0.16 * -1 + 4 + y, lum(hex("#C89A5A"), 0.9 - Math.hypot(x, y) * 0.05));
	return { out, x0, y0, w, h, W, H };
}
const tents = [];
{ const cv = builders.backwall(); fs.writeFileSync("assets/camp/tent-back.png", png(cv.w, cv.h, cv.d)); tents.push(["back", 0, 19, 64, 5]); }
for (const [name, wc, hc, tone, door, x, y] of [["main", 16, 10, ["#8C7A5A", "#A89270"], true, 24, 14], ["left", 12, 8, ["#6E6A7C", "#868296"], false, 12, 16], ["right", 11, 7, ["#6E6A7C", "#868296"], false, 50, 17]]) {
	const cv = builders.tent(wc, hc, tone, door); fs.writeFileSync(`assets/camp/tent-${name}.png`, png(cv.w, cv.h, cv.d)); tents.push([name, x, y, wc, hc]);
	if (name === "left" || name === "right") { fs.copyFileSync("assets/source/tent-grey.png", `assets/camp/tent-${name}.png`); tents[tents.length - 1] = name === "left" ? [name, 11, 17, 13, 7] : [name, 50, 18, 11, 6]; } // the side tents: SpriteCook-era grey canvas, drawn by ElevenLabs image
	if (name === "main") { fs.copyFileSync("assets/source/tent-ai.png", "assets/camp/tent-main.png"); tents[tents.length - 1] = [name, 24, 14, 15, 10]; } // the big tent is drawn by SpriteCook (96 x 64)
}
fs.writeFileSync("constants/CampTents.ts", `// Generated by scripts/bake-camp-sprites.js: the canvas tents of the camp, in cells of the 64 x 34 scene grid, back to front.
import type { ImageSourcePropType } from "react-native";

export type CampTent = { src: ImageSourcePropType; x: number; y: number; w: number; h: number };

export const CAMP_TENTS: readonly CampTent[] = [
${tents.map(([n, x, y, w, h]) => `\t{ src: require("../assets/camp/tent-${n}.png"), x: ${x}, y: ${y}, w: ${w}, h: ${h} },`).join("\n")}
];
`);
const manifest = [];
const flames = [];
for (const [key, list] of Object.entries(rects)) {
	const [bid, bstyle, blevel] = key.split("-");
	if ((bid === "wall" || bid === "tower" || bid === "flag") && Number(blevel) >= 1) { const r = builders[bid](bstyle, Number(blevel)); fs.writeFileSync(`assets/camp/${key}.png`, png(r.cv.w, r.cv.h, r.cv.d)); manifest.push([key, r.x0, r.y0, r.w, r.h]); continue; }
	if (bid === "fire" && Number(blevel) >= 1) {
		const lv = Number(blevel), f = campfire(lv, bstyle); fs.writeFileSync(`assets/camp/${key}.png`, png(f.W, f.H, f.out)); manifest.push([key, f.x0, f.y0, f.w, f.h]);
		const sheet = Buffer.alloc(f.W * FLAME_FRAMES * f.H * 4);
		for (let k = 0; k < FLAME_FRAMES; k++) { const fr = campfire(lv, bstyle, k); for (let y = 0; y < f.H; y++) fr.out.copy(sheet, (y * f.W * FLAME_FRAMES + k * f.W) * 4, y * f.W * 4, (y + 1) * f.W * 4); }
		fs.writeFileSync(`assets/camp/flame-${bstyle}-${lv}.png`, png(f.W * FLAME_FRAMES, f.H, sheet)); flames.push([bstyle, lv, f.x0, f.y0, f.w, f.h]);
		continue;
	}
	let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
	for (const [x, y, w, h] of list) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h); }
	const W = (x1 - x0) * S, H = (y1 - y0) * S;
	const id = new Int32Array(W * H).fill(-1);
	list.forEach(([x, y, w, h], i) => { for (let py = (y - y0) * S; py < (y - y0 + h) * S; py++) for (let px = (x - x0) * S; px < (x - x0 + w) * S; px++) id[py * W + px] = i; });
	const out = Buffer.alloc(W * H * 4);
	for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
		const i = id[py * W + px]; if (i < 0) continue;
		const [rx, ry, rw, rh, col] = list[i];
		const lx = px - (rx - x0) * S, ly = py - (ry - y0) * S, pw = rw * S, ph = rh * S;
		let c = hex(col); const k = kind(c);
		const n = hash(px >> 1, py >> 1, 3) - 0.5;
		if (k !== "fire") {
			let f = 1 + n * 0.14;
			if (k === "wood") f += (hash(px, 0, 7) - 0.5) * 0.16 + (px % 3 === 0 ? -0.07 : 0);
			if (k === "stone") { const row = Math.floor(py / 9); if (py % 9 === 0) f -= 0.22; else if ((px + (row % 2) * 7) % 14 === 0) f -= 0.2; else if (py % 9 === 1) f += 0.08; }
			c = lum(c, f);
			const top = Math.min(2, Math.ceil(ph / 5)), bot = Math.min(2, Math.ceil(ph / 5));
			if (ly < top) c = lift(c, 0.2); else if (ly >= ph - bot) c = lum(c, 0.7);
			if (lx < 1) c = lift(c, 0.1); else if (lx >= pw - 2) c = lum(c, 0.82);
		} else c = lift(lum(c, 1 + n * 0.2), py % 5 === 0 ? 0.12 : 0);
		const o = (py * W + px) * 4; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255;
	}
	// a dark outline just inside the silhouette (not on the fire)
	const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && id[y * W + x] >= 0;
	for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
		if (!solid(px, py) || (solid(px - 1, py) && solid(px + 1, py) && solid(px, py - 1) && solid(px, py + 1))) continue;
		const o = (py * W + px) * 4; if (kind([out[o], out[o + 1], out[o + 2]]) === "fire") continue;
		out[o] = out[o] * 0.45; out[o + 1] = out[o + 1] * 0.45; out[o + 2] = out[o + 2] * 0.5;
	}
	fs.writeFileSync(`assets/camp/${key}.png`, png(W, H, out));
	manifest.push([key, x0, y0, x1 - x0, y1 - y0]);
}
const lines = manifest.map(([k, x, y, w, h]) => `\t"${k}": { src: require("../assets/camp/${k}.png"), x: ${x}, y: ${y}, w: ${w}, h: ${h} },`);
fs.writeFileSync("constants/CampSprites.ts", `// Generated by scripts/bake-camp-sprites.js from the shapes in constants/CampArt.ts: one detailed sprite per building, look and level.
// x, y, w, h are in cells of the 64 x 34 scene grid.
import type { ImageSourcePropType } from "react-native";
import type { BuildingId, StyleId } from "./Camp";

export type CampSprite = { src: ImageSourcePropType; x: number; y: number; w: number; h: number };

const SPRITES: Record<string, CampSprite> = {
${lines.join("\n")}
};

export function campSprite(id: BuildingId, style: StyleId, level: number): CampSprite {
	return SPRITES[\`\${id}-\${style}-\${Math.max(0, Math.min(6, level))}\`];
}
`);
fs.writeFileSync("constants/CampFlames.ts", `// Generated by scripts/bake-camp-sprites.js: the flame of the campfire as a loop of eight frames per look and level, drawn
// over the logs of the fire sprite (same box, in cells of the 64 x 34 scene grid).
import type { ImageSourcePropType } from "react-native";
import type { StyleId } from "./Camp";

export type FlameSheet = { src: ImageSourcePropType; frames: number; x: number; y: number; w: number; h: number };

const FLAMES: Record<string, FlameSheet> = {
${flames.map(([st, lv, x, y, w, h]) => `\t"${st}-${lv}": { src: require("../assets/camp/flame-${st}-${lv}.png"), frames: ${FLAME_FRAMES}, x: ${x}, y: ${y}, w: ${w}, h: ${h} },`).join("\n")}
};

/** The flame sheet of a fire level, or undefined for the unlit level 0. */
export function campFlame(style: StyleId, level: number): FlameSheet | undefined {
	return FLAMES[\`\${style}-\${Math.max(0, Math.min(6, level))}\`];
}
`);
console.log(manifest.length, "sprites");
