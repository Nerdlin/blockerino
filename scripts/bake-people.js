// Bakes the camp's walkers into pixel-art sprite sheets (assets/camp/people-<name>.png) at the density of the backdrop
// (one pixel here = one pixel of camp-night.png) and writes constants/CampPeople.ts. The looks come from constants/CampLife.ts;
// dump them to JSON first, then: node scripts/bake-people.js looks.json
const fs = require("fs");
const zlib = require("zlib");
const looks = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const lum = (c, k) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
const FW = 16, FH = 22, FRAMES = 8;

function crc32(buf) { let c, crc = 0xffffffff; for (const v of buf) { c = (crc ^ v) & 255; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const cr = Buffer.alloc(4); cr.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, cr]); };
const { chunky } = require("./chunky");
function png(w, h, rgba, soft = 2) { if (soft > 1) rgba = chunky(rgba, w, h, soft); const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); } const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]); }

// a frame is a grid of colours (or null)
const grid = (w, h) => Array.from({ length: h }, () => Array(w).fill(null));
const px = (g, x, y, c) => { x = Math.round(x); y = Math.round(y); if (y >= 0 && y < g.length && x >= 0 && x < g[0].length) g[y][x] = c; };
const rect = (g, x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(g, x + i, y + j, c); };
function line(g, x0, y0, x1, y1, c, thick = 1) { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) * 2)); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; px(g, x, y, c); if (thick > 1) px(g, x + 1, y, c); } }
function outline(g) {
	const h = g.length, w = g[0].length, add = [];
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!g[y][x]) { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = g[y + dy] && g[y + dy][x + dx]; if (n) { add.push([x, y, lum(n, 0.28)]); break; } } }
	for (const [x, y, c] of add) g[y][x] = c;
}

function walker(look, k) {
	const g = grid(FW, FH), phase = (k / FRAMES) * Math.PI * 2, s = Math.sin(phase);
	const C = (h) => hex(h), skin = C(look.skin), cloak = C(look.cloak), cloakD = C(look.cloakDark), legs = C(look.legs), legsD = C(look.legsDark), boots = C(look.boots), trim = C(look.trim), hair = C(look.hair), headC = C(look.headColor);
	const swing = 0.52 * s, dy = Math.round(7 * (1 - Math.cos(swing))); // the body sinks a little on a full stride
	const cx = 8, hipY = 13 + dy;
	// back arm and leg
	const arm = (side, col, hand) => { const a = (side > 0 ? 1 : -1) * 0.5 * s * -1, sx = cx + (side > 0 ? 1 : -1), sy = 8 + dy, ex = sx + Math.sin(a) * 5, ey = sy + Math.cos(a) * 5; line(g, sx, sy, ex, ey, col); px(g, ex, ey + 0.4, hand); return [ex, ey]; };
	const leg = (hx, ang, col) => { const ex = hx + Math.sin(ang) * 7, ey = hipY + Math.cos(ang) * 7; line(g, hx, hipY, ex, ey, col, 2); px(g, ex, ey, boots); px(g, ex + 1, ey, boots); px(g, ex + 1, ey - 1, boots); };
	const [bx, by] = arm(-1, cloakD, skin);
	if (look.tool === "spear") rect(g, bx - 1, by - 1, 3, 4, trim); // the shield on the far arm
	leg(7, -swing, legsD);
	// cloak tail, torso, belt
	rect(g, cx - 3, 9 + dy, 1, 5, cloakD);
	rect(g, cx - 2, 7 + dy, 5, 7, cloak); rect(g, cx - 2, 7 + dy, 1, 7, cloakD); rect(g, cx + 2, 7 + dy, 1, 6, lum(cloak, 1.2));
	rect(g, cx - 2, 11 + dy, 5, 1, trim);
	if (look.tool === "spear") rect(g, cx, 7 + dy, 1, 7, trim);
	// head
	rect(g, cx - 1, 3 + dy, 4, 4, skin);
	if (look.head === "hair") { rect(g, cx - 1, 2 + dy, 4, 1, hair); rect(g, cx - 1, 3 + dy, 1, 3, hair); }
	if (look.head === "hood") { rect(g, cx - 2, 2 + dy, 5, 1, headC); rect(g, cx - 2, 3 + dy, 2, 4, headC); rect(g, cx - 1, 1 + dy, 3, 1, headC); }
	if (look.head === "hat") { rect(g, cx - 3, 3 + dy, 8, 1, headC); rect(g, cx - 1, 1 + dy, 4, 2, headC); }
	if (look.head === "helm") { rect(g, cx - 1, 2 + dy, 4, 5, headC); rect(g, cx + 1, 4 + dy, 2, 1, boots); px(g, cx, 0 + dy, trim); px(g, cx, 1 + dy, trim); rect(g, cx - 1, 2 + dy, 4, 1, lum(headC, 1.15)); }
	else px(g, cx + 2, 4 + dy, [24, 22, 28]);
	// front leg and arm
	leg(9, swing, legs);
	const [fx, fy] = arm(1, cloak, skin);
	if (look.tool === "staff") line(g, fx + 1, fy - 9, fx + 1, fy + 7, [107, 74, 42]);
	if (look.tool === "spear") { line(g, fx + 1, 1, fx + 1, fy + 8, [139, 90, 43]); px(g, fx + 1, 0, [226, 232, 240]); px(g, fx + 1, 1, [226, 232, 240]); }
	if (look.tool === "lantern") { rect(g, fx, fy + 1, 2, 2, [255, 209, 102]); px(g, fx, fy, [59, 42, 30]); px(g, fx + 1, fy, [59, 42, 30]); }
	if (look.tool === "bow") { line(g, fx + 2, fy - 3, fx + 3, fy, [139, 90, 43]); line(g, fx + 3, fy, fx + 2, fy + 3, [139, 90, 43]); line(g, fx + 2, fy - 3, fx + 2, fy + 3, [217, 210, 184]); }
	outline(g);
	return g;
}

// the hero's layers are drawn by scripts/hero-parts.py and the legends by scripts/bake-hero-legends.py; only their entries are written here
const MOUNTS = ["chestnut", "bone", "unicorn", "fire", "wolf", "crocodile"], CAPES = ["red", "blue", "violet", "green", "starry", "flame"];
const BODIES = ["human", "skeleton", "orc", "robot", "demon"], OUTFITS = ["king", "knight", "ranger", "wizard", "pirate", "ninja"];
const WEAPONS = ["sword", "spear", "bow", "hammer", "staff", "flame"];

const MON = { p: hex("#4A3A5C"), n: hex("#2A2038"), m: hex("#CFC6D8"), E: hex("#FF3FA4"), d: hex("#1E1628") };
const MROWS = ["...nnnnn....", "..nppppppn..", ".nppmmmmppn.", ".npmEmmEmpn.", ".npmmmmmmpn.", ".nppmmmmppn.", "nppppmmppppn", "nppppppppppn", ".nppppppppn."];
function monster(k) {
	const g = grid(14, 14);
	MROWS.forEach((row, y) => [...row].forEach((ch, x) => { if (MON[ch]) px(g, x + 1, y + 1, MON[ch]); }));
	const lift = [[0, 0], [1, 0], [0, 0], [0, 1]][k];
	for (const [i, x] of [[0, 4], [1, 9]]) { const up = lift[i]; rect(g, x, 10, 2, 2 - up, MON.d); px(g, x + 1, 11 - up, MON.n); }
	outline(g);
	return g;
}

function sheet(frames, fw, fh, soft = 2) {
	const W = fw * frames.length, buf = Buffer.alloc(W * fh * 4);
	frames.forEach((g, f) => g.forEach((row, y) => row.forEach((c, x) => { if (!c) return; const o = (y * W + f * fw + x) * 4; buf[o] = c[0]; buf[o + 1] = c[1]; buf[o + 2] = c[2]; buf[o + 3] = 255; })));
	return png(W, fh, buf, soft);
}
fs.mkdirSync("assets/camp", { recursive: true });
const entries = [];
for (const [name, look] of Object.entries(looks)) { fs.writeFileSync(`assets/camp/people-${name}.png`, sheet(Array.from({ length: FRAMES }, (_, k) => walker(look, k)), FW, FH)); entries.push([name, FRAMES, FW, FH]); }
for (const [slot, items] of [["mount", MOUNTS], ["cape", CAPES], ["body", BODIES], ["outfit", OUTFITS], ["weapon", WEAPONS]]) for (const n of items) entries.push([`hero_${slot}_${n}`, 8, 80, 80, 12]);
for (const name of ["silver", "fire", "frost", "toxic", "void", "sun"]) entries.push([`hero_legend_${name}`, 8, 76, 76, 11]);
// the gallops of the legends; the silver one is the monarch himself
for (const name of ["silver", "fire", "frost", "toxic", "void", "sun"]) entries.push([`hero_legend_${name}_run`, 10, 76, 76, 11]);
// the archer of the tower: SpriteCook, cropped to the figure, mirrored to face left (assets/source/archer-crop.png, 8 frames of 52 x 79)
fs.copyFileSync("assets/source/archer-crop.png", "assets/camp/people-archer.png");
for (const e of entries) if (e[0] === "archer") { e[2] = 52; e[3] = 79; e[4] = 20; }
fs.writeFileSync("assets/camp/people-monster.png", sheet([0, 1, 2, 3].map(monster), 14, 14)); entries.push(["monster", 4, 14, 14]);
fs.writeFileSync("constants/CampPeople.ts", `// Generated by scripts/bake-people.js: the walkers of the camp as pixel-art sprite sheets, one row of frames each.
import type { ImageSourcePropType } from "react-native";

export type PeopleSheet = { src: ImageSourcePropType; frames: number; w: number; h: number; /** Pixels of the sheet to a cell of the scene; 6 when not given. */ ppc?: number };

export const PEOPLE: Record<string, PeopleSheet> = {
${entries.map(([n, f, w, h, ppc]) => `\t${n}: { src: require("${n === "hero_legend_silver_run" ? "../assets/kingdom/monarch-run.png" : `../assets/camp/people-${n}.png`}"), frames: ${f}, w: ${w}, h: ${h}${ppc ? `, ppc: ${ppc}` : ""} },`).join("\n")}
};
`);
console.log(entries.length, "sheets");
