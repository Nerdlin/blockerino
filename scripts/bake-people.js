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

// ---- the hero: a rider on a horse, side view facing right, eight frames of a walk ------------------------------------------------
// The hero is drawn in five layers (mount, cape, body, outfit, weapon) that are stacked on the screen, so every item of a slot
// works with every item of the others. The layers above the mount get an outline only where nothing is drawn below them.
const HFW = 40, HFH = 40, TOP = HFH - 30; // the frame is taller than the mount, so a hat or a spear has room
const MOUNTS = {
	chestnut: { kind: "horse", coat: "#8B5A33", belly: "#6B4423", mane: "#2A1A10" },
	bone: { kind: "horse", fx: "bone", coat: "#D8D3BF", belly: "#A8A28C", mane: "#22D3EE" },
	unicorn: { kind: "horse", fx: "unicorn", coat: "#F8EAF4", belly: "#E3C4DC", mane: "#F472B6" },
	fire: { kind: "horse", fx: "fire", coat: "#C2410C", belly: "#7C2D12", mane: "#FB923C" },
	wolf: { kind: "wolf", coat: "#7B8794", belly: "#C5CBD3", mane: "#4B5563" },
	crocodile: { kind: "croc", coat: "#3F7D3A", belly: "#B7C77A", mane: "#2B5A2A" },
};
const CAPES = {
	red: { cloak: "#B8343A", dark: "#7C2024" },
	blue: { cloak: "#2F5FC9", dark: "#1E3F8F" },
	violet: { cloak: "#7C3AED", dark: "#4C1D95" },
	green: { cloak: "#2F9E5B", dark: "#1D6B3C" },
	starry: { cloak: "#262B6B", dark: "#12153D", fx: "stars" },
	flame: { cloak: "#F97316", dark: "#B91C1C", fx: "fire" },
};
const BODIES = {
	human: { skin: "#E8B88A" },
	skeleton: { skin: "#E8E4D4", fx: "skull" },
	orc: { skin: "#6FA34A", fx: "orc" },
	robot: { skin: "#9CA3AF", fx: "robot" },
	demon: { skin: "#C53030", fx: "demon" },
};
const OUTFITS = {
	king: { tunic: "#2F4F8F", dark: "#1E3560", metal: "#E3B341" },
	knight: { tunic: "#9AA5B5", dark: "#6B7685", metal: "#D7DEE8" },
	ranger: { tunic: "#3F7A4A", dark: "#2B5433", metal: "#C9A15B" },
	wizard: { tunic: "#5B3FA0", dark: "#3B2672", metal: "#FDE047" },
	pirate: { tunic: "#8B1E2D", dark: "#5C1220", metal: "#E3B341" },
	ninja: { tunic: "#1F2937", dark: "#111827", metal: "#EF4444" },
};
const WEAPONS = ["sword", "spear", "bow", "hammer", "staff", "flame"];
const hoof = [30, 24, 28];
const bobOf = (phase) => Math.round(0.8 * Math.sin(2 * phase));
const FLAME = ["#FDE047", "#FB923C", "#EF4444"].map(hex);
const RAINBOW = ["#F472B6", "#FBBF24", "#34D399", "#60A5FA", "#A78BFA"].map(hex);

function mountLayer(m, k) {
	const g = grid(HFW, HFH), phase = (k / FRAMES) * Math.PI * 2, C = hex;
	const coat = C(m.coat), belly = C(m.belly), maneC = C(m.mane), by = TOP + 12 + bobOf(phase);
	const maneAt = (i) => m.fx === "fire" ? FLAME[(i + k) % 3] : m.fx === "unicorn" ? RAINBOW[(i + (k >> 1)) % 5] : m.fx === "bone" ? (i + k) % 2 ? C("#67E8F9") : maneC : maneC;
	const hoofC = m.fx === "fire" ? FLAME[1] : hoof;
	const leg = (hx, off, col, bend = 4) => { const a = 0.55 * Math.sin(phase + off), kx = hx + Math.sin(a) * bend, ky = by + 9 + Math.cos(a) * 3; line(g, hx, by + 8, kx, ky, col, 2); const ex = kx + Math.sin(a * 0.4 - 0.2) * 3, ey = HFH - 2 + (a > 0.3 ? -1 : 0); line(g, kx, ky, ex, ey, col, 2); px(g, ex, ey + 1, hoofC); px(g, ex + 1, ey + 1, hoofC); };
	if (m.kind === "croc") {
		const dark = C(m.mane);
		leg(10, Math.PI, dark, 5); leg(26, 0, dark, 5);
		for (let y = 2; y < 8; y++) for (let x = 8; x < 31; x++) { const e = Math.hypot((x - 19) / 12.5, (y - 4.5) / 3.3); if (e < 1) px(g, x, by + y, y > 5.5 ? belly : coat); }
		for (let x = 9; x < 30; x += 2) px(g, x, by + 1, dark); // the ridges on the back
		for (let i = 0; i < 9; i++) { const tx = 8 - i, ty = by + 4 + Math.sin(phase + i * 0.55) * 1.3 + i * 0.2; rect(g, tx, ty, 1, Math.max(1, 3 - Math.floor(i / 3)), i % 2 ? coat : dark); }
		rect(g, 30, by + 3, 10, 2, coat); rect(g, 31, by + 2, 3, 1, coat); px(g, 32, by + 1, [250, 204, 21]); px(g, 33, by + 1, [20, 60, 20]);
		const open = Math.sin(phase * 2) > 0;
		rect(g, 31, by + (open ? 7 : 6), 8, 1, belly);
		if (open) { rect(g, 32, by + 5, 7, 2, [150, 30, 40]); for (let x = 32; x < 39; x += 2) { px(g, x, by + 5, [250, 250, 245]); px(g, x + 1, by + 6, [250, 250, 245]); } }
		leg(11, 0.6 + Math.PI, coat, 5); leg(25, 0.6, coat, 5);
		rect(g, 13, by, 8, 2, lum(coat, 0.5));
		return g;
	}
	leg(11, Math.PI, belly); leg(25, 0, belly);
	const wolf = m.kind === "wolf";
	for (let y = 0; y < 9; y++) for (let x = 7; x < 29; x++) { const edge = Math.hypot((x - 18) / 11.5, (y - 4) / 5); if (edge < 1) px(g, x, by + y, y > 6 ? belly : coat); }
	if (m.fx === "bone") for (let x = 11; x < 26; x += 3) for (let y = 2; y < 7; y++) px(g, x, by + y, lum(coat, 0.5)); // the ribs
	for (let i = 0; i < 9; i++) { const nx = 26 + i * 0.7, ny = by + 2 - i; rect(g, nx, ny, 4, 2, coat); px(g, nx - 1, ny, maneAt(i)); px(g, nx, ny - 1, maneAt(i + 1)); }
	if (wolf) {
		rect(g, 31, by - 8, 5, 4, coat); rect(g, 35, by - 6, 4, 2, coat); px(g, 38, by - 6, [20, 16, 24]); px(g, 34, by - 7, [250, 204, 21]);
		px(g, 32, by - 9, coat); px(g, 32, by - 10, coat); px(g, 33, by - 9, belly); px(g, 35, by - 9, coat); px(g, 35, by - 10, coat);
		for (let i = 0; i < 8; i++) rect(g, 7 - i * 0.8, by + 1 - i * 0.6 + Math.sin(phase + i) * 0.6, 3, 3, i > 5 ? belly : coat);
	} else {
		rect(g, 31, by - 8, 7, 4, coat); rect(g, 36, by - 7, 3, 4, coat); px(g, 37, by - 6, [30, 24, 28]);
		px(g, 33, by - 7, m.fx === "bone" ? C("#67E8F9") : m.fx === "fire" ? FLAME[0] : [20, 16, 24]);
		px(g, 32, by - 10, maneAt(0)); px(g, 33, by - 10, maneAt(1));
		if (m.fx === "unicorn") { px(g, 37, by - 9, C("#FDE047")); px(g, 38, by - 10, C("#FDE047")); px(g, 38, by - 11, C("#FACC15")); px(g, 39, by - 12, C("#FDE047")); }
		for (let i = 0; i < 9; i++) { const tx = 7 - i * 0.8, ty = by + 1 + i * 0.9 + Math.sin(phase + i * 0.7) * 1.2; px(g, tx, ty, maneAt(i + 2)); px(g, tx, ty + 1, maneAt(i + 3)); if (m.fx === "fire" && i % 3 === 0) px(g, tx - 1, ty - 1 - (k % 3), FLAME[0]); }
	}
	leg(10, 0.6 + Math.PI, coat); leg(26, 0.6, coat);
	rect(g, 13, by - 1, 8, 2, lum(coat, 0.55)); // the saddle blanket
	return g;
}
function capeLayer(c, k) {
	const g = grid(HFW, HFH), phase = (k / FRAMES) * Math.PI * 2, cloak = hex(c.cloak), dark = hex(c.dark), by = TOP + 12 + bobOf(phase);
	rect(g, 13, by - 8, 3, 9, dark);
	for (let i = 0; i < 6; i++) { const col = c.fx === "fire" ? FLAME[(i + k) % 3] : i % 2 ? cloak : dark; rect(g, 11 - i, by - 6 + i + Math.round(Math.sin(phase + i) * 1), 3, 2, col); }
	rect(g, 12, by - 7, 2, 7, c.fx === "fire" ? FLAME[1] : cloak);
	if (c.fx === "stars") for (const [x, y, o] of [[12, by - 5, 0], [9, by - 2, 3], [7, by, 5], [13, by - 1, 6]]) if ((k + o) % 4 < 2) px(g, x, y, [255, 246, 190]);
	if (c.fx === "fire") for (let i = 0; i < 3; i++) px(g, 12 - i * 2, by - 8 - ((k + i) % 3), FLAME[(k + i) % 3]);
	return g;
}
function bodyLayer(b, k) {
	const g = grid(HFW, HFH), phase = (k / FRAMES) * Math.PI * 2, by = TOP + 12 + bobOf(phase), skin = hex(b.skin), eye = [24, 22, 28];
	const big = b.fx && b.fx !== "human"; // the odd ones have a larger head, so they read at a glance
	if (big) rect(g, 14, by - 14, 6, 6, skin); else rect(g, 15, by - 13, 4, 5, skin);
	px(g, 27, by - 6, skin); px(g, 26, by - 6, skin); // the hand on the reins
	if (!big) { px(g, 18, by - 11, eye); return g; }
	if (b.fx === "skull") {
		rect(g, 15, by - 12, 2, 2, [10, 10, 14]); rect(g, 18, by - 12, 1, 2, [10, 10, 14]); px(g, 15, by - 12, hex("#22D3EE")); px(g, 18, by - 12, hex("#22D3EE"));
		for (const x of [14, 16, 18]) px(g, x, by - 9, [70, 64, 56]); rect(g, 14, by - 10, 6, 1, hex("#BDB8A4"));
		for (let i = 0; i < 4; i++) px(g, 14 + i * 1.3, by - 16 - ((k + i) % 3), hex(i % 2 ? "#67E8F9" : "#22D3EE")); // ghostly flames over the skull
		px(g, 28, by - 6, skin); px(g, 28, by - 5, skin);
	}
	if (b.fx === "orc") {
		rect(g, 14, by - 12, 6, 1, hex("#3F6B2A")); px(g, 16, by - 11, eye); px(g, 18, by - 11, eye);
		px(g, 14, by - 9, [250, 250, 240]); px(g, 14, by - 10, [250, 250, 240]); px(g, 19, by - 9, [250, 250, 240]); px(g, 19, by - 10, [250, 250, 240]);
		rect(g, 15, by - 13, 4, 1, hex("#B91C1C")); // the war paint
	}
	if (b.fx === "robot") {
		rect(g, 14, by - 12, 6, 2, hex("#EF4444")); rect(g, 14, by - 9, 6, 1, hex("#6B7280")); px(g, 13, by - 11, hex("#6B7280")); px(g, 20, by - 11, hex("#6B7280"));
		rect(g, 16, by - 17, 1, 3, hex("#6B7280")); px(g, 16, by - 18, k % 4 < 2 ? hex("#FACC15") : hex("#EF4444")); px(g, 28, by - 6, hex("#6B7280"));
	}
	if (b.fx === "demon") {
		px(g, 17, by - 11, hex("#FDE047")); px(g, 18, by - 11, hex("#FDE047")); rect(g, 15, by - 9, 4, 1, hex("#7F1D1D"));
		for (const [x, dir] of [[14, -1], [19, 1]]) { px(g, x, by - 15, hex("#451A03")); px(g, x + dir, by - 16, hex("#451A03")); px(g, x + dir * 2, by - 18, hex("#FDE047")); px(g, x + dir, by - 17, hex("#451A03")); }
		const flap = Math.round(Math.sin(phase) * 2); // the wings flap behind
		for (let i = 0; i < 9; i++) { const wx = 12 - i * 0.9, wy = by - 9 - i * 0.7 - flap * (i / 5); rect(g, wx, wy, 2, 3 + (i % 3 === 0 ? 2 : 0), hex(i % 2 ? "#7F1D1D" : "#991B1B")); }
	}
	return g;
}
function outfitLayer(name, o, k) {
	const g = grid(HFW, HFH), phase = (k / FRAMES) * Math.PI * 2, by = TOP + 12 + bobOf(phase);
	const tunic = hex(o.tunic), dark = hex(o.dark), metal = hex(o.metal);
	rect(g, 15, by - 8, 5, 9, tunic); rect(g, 15, by - 8, 1, 9, dark); rect(g, 15, by - 2, 5, 1, metal);
	if (name === "king") { rect(g, 15, by - 15, 5, 2, metal); px(g, 15, by - 16, metal); px(g, 17, by - 16, metal); px(g, 19, by - 16, metal); }
	else if (name === "knight") { rect(g, 14, by - 15, 6, 4, metal); rect(g, 14, by - 15, 1, 4, dark); rect(g, 17, by - 12, 3, 1, [20, 20, 28]); rect(g, 16, by - 17, 2, 2, hex("#C0392B")); }
	else if (name === "ranger") { rect(g, 13, by - 14, 8, 1, hex("#2B5433")); rect(g, 15, by - 16, 4, 2, hex("#3F7A4A")); px(g, 19, by - 17, hex("#E8D26A")); px(g, 20, by - 18, hex("#E8D26A")); }
	else if (name === "wizard") { rect(g, 13, by - 14, 8, 1, tunic); rect(g, 14, by - 16, 5, 2, tunic); rect(g, 15, by - 18, 3, 2, tunic); rect(g, 16, by - 20, 2, 2, dark); px(g, 17, by - 21, tunic); px(g, 16, by - 15, metal); if (k % 4 < 2) px(g, 17, by - 4, metal); px(g, 18, by - 6, metal); }
	else if (name === "pirate") { rect(g, 13, by - 15, 8, 2, [30, 28, 34]); rect(g, 14, by - 16, 6, 1, [30, 28, 34]); px(g, 16, by - 15, [240, 240, 235]); px(g, 17, by - 14, [240, 240, 235]); for (const y of [-7, -5, -3]) px(g, 17, by + y, metal); rect(g, 16, by - 12, 1, 1, [20, 18, 22]); }
	else { rect(g, 15, by - 14, 4, 6, tunic); rect(g, 16, by - 12, 3, 1, hex("#F5E0C0")); px(g, 17, by - 12, [24, 22, 28]); rect(g, 15, by - 14, 4, 1, hex("#EF4444")); px(g, 14, by - 14, hex("#EF4444")); px(g, 13, by - 13 + (k % 2), hex("#EF4444")); }
	rect(g, 15, by - 1, 7, 3, dark);
	rect(g, 20, by - 6, 7, 2, tunic);
	return g;
}
function weaponLayer(name, k) {
	const g = grid(HFW, HFH), phase = (k / FRAMES) * Math.PI * 2, by = TOP + 12 + bobOf(phase);
	const steel = hex("#DCE3EE"), steelD = hex("#8E9AAD"), wood = hex("#7A5230"), gold = hex("#E3B341");
	if (name === "sword") { line(g, 28, by - 6, 28, by - 17, steel); line(g, 29, by - 6, 29, by - 16, steelD); rect(g, 26, by - 6, 5, 1, gold); rect(g, 28, by - 5, 2, 2, wood); }
	else if (name === "spear") { line(g, 24, by - 2, 36, by - 15, wood); line(g, 25, by - 2, 37, by - 15, wood); rect(g, 36, by - 18, 3, 4, steel); px(g, 38, by - 19, steel); px(g, 37, by - 17, steelD); }
	else if (name === "bow") { for (let i = 0; i <= 10; i++) { const a = (i / 10 - 0.5) * 2.6; px(g, 27 + Math.cos(a) * 3, by - 7 + Math.sin(a) * 7, wood); px(g, 28 + Math.cos(a) * 3, by - 7 + Math.sin(a) * 7, wood); } line(g, 27, by - 14, 27, by, steelD); px(g, 29, by - 7, steel); px(g, 30, by - 7, steel); px(g, 31, by - 8, gold); }
	else if (name === "hammer") { line(g, 27, by - 5, 30, by - 15, wood); line(g, 28, by - 5, 31, by - 15, wood); rect(g, 27, by - 20, 8, 5, steelD); rect(g, 27, by - 20, 8, 1, steel); rect(g, 27, by - 17, 8, 1, gold); }
	else if (name === "staff") { rect(g, 28, by - 18, 2, 14, wood); rect(g, 27, by - 22, 4, 4, hex(k % 4 < 2 ? "#67E8F9" : "#22D3EE")); px(g, 28, by - 21, [255, 255, 255]); px(g, 26 + (k % 3) * 3, by - 23 - (k % 2), hex("#A5F3FC")); }
	else { line(g, 28, by - 6, 28, by - 17, FLAME[0]); line(g, 29, by - 6, 29, by - 16, FLAME[1]); rect(g, 26, by - 6, 5, 1, gold); rect(g, 28, by - 5, 2, 2, wood); for (let i = 0; i < 4; i++) px(g, 27 + ((k + i * 2) % 4), by - 18 - ((k + i) % 3), FLAME[(k + i) % 3]); }
	return g;
}
// The art is drawn at 40 pixels, then doubled with Scale2x (rounds the stairs), lit from above (a light edge on top, a dark one
// underneath) and, for fur and scales, speckled; the outline is drawn last, at the finer size. So a hero has twice the pixels of a walker.
const eq = (a, b) => a === b || (a && b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]);
function up2(g) {
	const h = g.length, w = g[0].length, o = grid(w * 2, h * 2), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : g[y][x]);
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		const P = at(x, y), A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1);
		let p1 = P, p2 = P, p3 = P, p4 = P;
		if (eq(C, A) && !eq(C, D) && !eq(A, B)) p1 = A;
		if (eq(A, B) && !eq(A, C) && !eq(B, D)) p2 = B;
		if (eq(D, C) && !eq(D, B) && !eq(C, A)) p3 = C;
		if (eq(B, D) && !eq(B, A) && !eq(D, C)) p4 = D;
		o[2 * y][2 * x] = p1; o[2 * y][2 * x + 1] = p2; o[2 * y + 1][2 * x] = p3; o[2 * y + 1][2 * x + 1] = p4;
	}
	return o;
}
const noise = (x, y, seed) => (((x * 73856093) ^ (y * 19349663) ^ (seed * 83492791)) >>> 0) % 100 / 100;
function shade(g, tex, seed) {
	const h = g.length, w = g[0].length, o = grid(w, h), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : g[y][x]);
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		let c = g[y][x]; if (!c) continue;
		if (!at(x, y - 1)) c = lum(c, 1.3); else if (!at(x, y + 1)) c = lum(c, 0.7); else if (!at(x - 1, y)) c = lum(c, 1.12); else if (!at(x + 1, y)) c = lum(c, 0.88);
		if (tex) c = lum(c, 0.93 + 0.14 * noise(x, y, seed));
		o[y][x] = c;
	}
	return o;
}
const fin = (g, tex = false, seed = 1) => shade(up2(g), tex, seed);
// a layer's outline goes only where the layers beneath it (in their first item) are transparent too
function outlineOver(g, under) {
	const h = g.length, w = g[0].length, add = [];
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		if (g[y][x] || under[y][x]) continue;
		for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = g[y + dy] && g[y + dy][x + dx]; if (n) { add.push([x, y, lum(n, 0.28)]); break; } }
	}
	for (const [x, y, c] of add) g[y][x] = c;
}
const stack = (...gs) => { const out = grid(gs[0][0].length, gs[0].length); for (const g of gs) g.forEach((row, y) => row.forEach((c, x) => { if (c) out[y][x] = c; })); return out; };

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
const HERO_PPC = 12; // pixels of the sheet to a cell of the scene (a walker has 6)
const heroSheet = (name, make) => { fs.writeFileSync(`assets/camp/people-${name}.png`, sheet(Array.from({ length: FRAMES }, (_, k) => make(k)), HFW * 2, HFH * 2, 1)); entries.push([name, FRAMES, HFW * 2, HFH * 2, HERO_PPC]); };
const bM = (k) => fin(mountLayer(MOUNTS.chestnut, k), true, 1), bC = (k) => fin(capeLayer(CAPES.red, k)), bB = (k) => fin(bodyLayer(BODIES.human, k)), bO = (k) => fin(outfitLayer("king", OUTFITS.king, k));
const empty2 = () => grid(HFW * 2, HFH * 2);
for (const [n, m] of Object.entries(MOUNTS)) heroSheet(`hero_mount_${n}`, (k) => { const g = fin(mountLayer(m, k), true, n.length); outlineOver(g, empty2()); return g; });
for (const [n, c] of Object.entries(CAPES)) heroSheet(`hero_cape_${n}`, (k) => { const g = fin(capeLayer(c, k)); outlineOver(g, bM(k)); return g; });
for (const [n, o] of Object.entries(BODIES)) heroSheet(`hero_body_${n}`, (k) => { const g = fin(bodyLayer(o, k)); outlineOver(g, stack(bM(k), bC(k))); return g; });
for (const [n, o] of Object.entries(OUTFITS)) heroSheet(`hero_outfit_${n}`, (k) => { const g = fin(outfitLayer(n, o, k)); outlineOver(g, stack(bM(k), bC(k), bB(k))); return g; });
for (const n of WEAPONS) heroSheet(`hero_weapon_${n}`, (k) => { const g = fin(weaponLayer(n, k)); outlineOver(g, stack(bM(k), bC(k), bB(k), bO(k))); return g; });
// the legends: whole heroes drawn by SpriteCook (assets/source), a row of 8 frames, 92 x 92
for (const name of ["silver", "fire", "frost", "toxic", "void", "sun"]) { fs.copyFileSync(`assets/source/hero-${name}-ride-raw.png`, `assets/camp/people-hero_legend_${name}.png`); entries.push([`hero_legend_${name}`, 8, 92, 92, 12]); }
// the archer of the tower: SpriteCook, cropped to the figure, mirrored to face left (assets/source/archer-crop.png, 8 frames of 52 x 79)
fs.copyFileSync("assets/source/archer-crop.png", "assets/camp/people-archer.png");
for (const e of entries) if (e[0] === "archer") { e[2] = 52; e[3] = 79; e[4] = 20; }
fs.writeFileSync("assets/camp/people-monster.png", sheet([0, 1, 2, 3].map(monster), 14, 14)); entries.push(["monster", 4, 14, 14]);
fs.writeFileSync("constants/CampPeople.ts", `// Generated by scripts/bake-people.js: the walkers of the camp as pixel-art sprite sheets, one row of frames each.
import type { ImageSourcePropType } from "react-native";

export type PeopleSheet = { src: ImageSourcePropType; frames: number; w: number; h: number; /** Pixels of the sheet to a cell of the scene; 6 when not given. */ ppc?: number };

export const PEOPLE: Record<string, PeopleSheet> = {
${entries.map(([n, f, w, h, ppc]) => `\t${n}: { src: require("../assets/camp/people-${n}.png"), frames: ${f}, w: ${w}, h: ${h}${ppc ? `, ppc: ${ppc}` : ""} },`).join("\n")}
};
`);
console.log(entries.length, "sheets");
