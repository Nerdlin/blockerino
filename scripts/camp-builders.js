// Procedural pixel art of the camp's wall and tower for every level and look (used by scripts/bake-camp-sprites.js).
// Everything is drawn in pixels, S = 6 pixels to a scene cell, with light from the top right: grain on timber, masonry with
// joints, shingles, pointed logs, torches. A look changes the palette and a few features (spikes, icicles), not the idea.
const S = 6;
const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const lum = (c, k) => c.map((v) => Math.max(0, Math.min(255, v * k)));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const PAL = {
	classic: { wood: hex("#8A5A33"), woodDark: hex("#4E301B"), rope: hex("#C2A878"), stone: hex("#848C9E"), mortar: hex("#3A4050"), roof: hex("#9A3F2D"), roofDark: hex("#5E241A"), flame: [hex("#FFF4BE"), hex("#FFB946"), hex("#E8590C")], gold: hex("#E3B341"), banner: hex("#2F5FC9"), door: hex("#4A2E1A") },
	ember: { wood: hex("#3B2A24"), woodDark: hex("#14100E"), rope: hex("#8A5A3B"), stone: hex("#2F2D38"), mortar: hex("#0E0D12"), roof: hex("#8A2410"), roofDark: hex("#3A0D06"), flame: [hex("#FFF1C2"), hex("#FF7A1A"), hex("#D6240A")], gold: hex("#FF8A1F"), banner: hex("#C2260D"), door: hex("#140C0A"), spike: true },
	jade: { wood: hex("#6F9A4E"), woodDark: hex("#35552A"), rope: hex("#E8D9A0"), stone: hex("#5E9C86"), mortar: hex("#24473B"), roof: hex("#D6A93A"), roofDark: hex("#8A6A1C"), flame: [hex("#F4FFD8"), hex("#9BE564"), hex("#3FA83A")], gold: hex("#F5D251"), banner: hex("#2F9E6B"), door: hex("#1F3A2F") },
	bone: { wood: hex("#D8CFB8"), woodDark: hex("#8F8466"), rope: hex("#6B6551"), stone: hex("#B9B3A0"), mortar: hex("#5C5746"), roof: hex("#EDE6D0"), roofDark: hex("#A69D80"), flame: [hex("#F0FFF4"), hex("#7CF5B0"), hex("#1FAF74")], gold: hex("#E8E0C0"), banner: hex("#3B7A5A"), door: hex("#2A261C"), spike: true },
	royal: { wood: hex("#C9A24A"), woodDark: hex("#7A5C1E"), rope: hex("#F4E6B0"), stone: hex("#E4E6EF"), mortar: hex("#9AA0B8"), roof: hex("#2F4BB8"), roofDark: hex("#16256B"), flame: [hex("#FFFBD9"), hex("#FFD35A"), hex("#E39A1E")], gold: hex("#FFD84D"), banner: hex("#2F4BB8"), door: hex("#1B2150") },
	crystal: { wood: hex("#5E4A9A"), woodDark: hex("#2A1F55"), rope: hex("#C9B8F5"), stone: hex("#8E6BD1"), mortar: hex("#3A2670"), roof: hex("#6FE0E6"), roofDark: hex("#2C8A92"), flame: [hex("#E8FFFF"), hex("#6FF0FF"), hex("#9B5CFF")], gold: hex("#9CF4FF"), banner: hex("#B05CFF"), door: hex("#1F1440"), icicle: true },
};

function canvas(w, h) { return { w, h, d: Buffer.alloc(w * h * 4) }; }
function put(cv, x, y, c, a = 255) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= cv.w || y >= cv.h) return; const o = (y * cv.w + x) * 4; cv.d[o] = c[0]; cv.d[o + 1] = c[1]; cv.d[o + 2] = c[2]; cv.d[o + 3] = a; }
const solid = (cv, x, y) => x >= 0 && y >= 0 && x < cv.w && y < cv.h && cv.d[(y * cv.w + x) * 4 + 3] > 0;
function fill(cv, x, y, w, h, fn) { for (let py = Math.round(y); py < Math.round(y + h); py++) for (let px = Math.round(x); px < Math.round(x + w); px++) put(cv, px, py, fn(px, py, px - x, py - y)); }

const wood = (p, base) => (x, y, lx, ly) => { let f = 1 + (hash(x, 0, 7) - 0.5) * 0.2 + (hash(x >> 2, y >> 3, 2) - 0.5) * 0.14 + (x % 4 === 0 ? -0.1 : 0); if (ly < 2) f += 0.14; return lum(base || p.wood, f); };
const masonry = (p, bw = 14, bh = 8) => (x, y) => {
	const row = Math.floor(y / bh), off = (row % 2) * (bw / 2), col = Math.floor((x + off) / bw);
	let c = lum(p.stone, 0.86 + hash(col, row, 4) * 0.28);
	if (y % bh === 0 || (x + off) % bw === 0) c = mix(c, p.mortar, 0.65);
	else if (y % bh === 1) c = mix(c, [255, 255, 255], 0.1);
	return c;
};
function outline(cv) {
	const keep = [];
	for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) if (solid(cv, x, y) && !(solid(cv, x - 1, y) && solid(cv, x + 1, y) && solid(cv, x, y - 1) && solid(cv, x, y + 1))) keep.push([x, y]);
	for (const [x, y] of keep) { const o = (y * cv.w + x) * 4; cv.d[o] *= 0.5; cv.d[o + 1] *= 0.5; cv.d[o + 2] *= 0.55; }
}
function shade(cv) { // a little darker towards the bottom-left, away from the light
	for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) { const o = (y * cv.w + x) * 4; if (!cv.d[o + 3]) continue; const k = 0.8 + 0.2 * (x / cv.w) + 0.08 * (1 - y / cv.h) - 0.1 * (y / cv.h); cv.d[o] = Math.min(255, cv.d[o] * k); cv.d[o + 1] = Math.min(255, cv.d[o + 1] * k); cv.d[o + 2] = Math.min(255, cv.d[o + 2] * k); }
}
function flame(cv, p, cx, by, h, w = 8) {
	for (let y = 0; y < h; y++) { const t = y / h, half = (w / 2) * Math.pow(1 - t, 0.8) * Math.min(1, 0.5 + t * 4); for (let x = Math.ceil(cx - half); x <= cx + half; x++) { const u = Math.abs(x - cx) / Math.max(1, half); put(cv, x, by - y, u < 0.4 && t < 0.6 ? p.flame[0] : t < 0.8 && u < 0.75 ? p.flame[1] : p.flame[2]); } }
}
function torch(cv, p, x, y, size = 1) { fill(cv, x - 1, y, 3, 10, wood(p, p.woodDark)); fill(cv, x - 3, y - 1, 7, 3, () => lum(p.mortar, 1.2)); flame(cv, p, x, y - 1, 11 * size, 8 * size); }
function pennant(cv, p, x, y, w, h, color) { fill(cv, x, y, 2, h + 6, wood(p, p.woodDark)); for (let i = 0; i < w; i++) { const hh = Math.round(h * (1 - i / (w * 1.3))); fill(cv, x + 2 + i, y + 1 + Math.round(Math.sin(i / 3) * 1.2), 1, hh, () => lum(color, 0.85 + hash(i, 1, 2) * 0.25)); } }
function pointedLog(cv, p, x, baseY, w, h, tipStyle) {
	for (let py = 0; py < h; py++) {
		const fromTop = py; let half = w / 2;
		if (fromTop < 11) half = (w / 2) * (0.15 + 0.85 * (fromTop / 11));
		if (tipStyle === "spike" && fromTop < 11) half = (w / 2) * (fromTop / 11) * 0.9;
		for (let px = Math.round(x + w / 2 - half); px < Math.round(x + w / 2 + half); px++) put(cv, px, baseY - h + py, wood(p)(px, baseY - h + py, px - x, py));
	}
	fill(cv, x + 1, baseY - h + 11, 1, h - 11, () => lum(p.woodDark, 1.1));
	fill(cv, x + w - 2, baseY - h + 11, 2, h - 11, (px, py) => lum(p.woodDark, 0.9 + hash(px, py, 3) * 0.2));
}
function rope(cv, p, x, y, w) { for (let i = 0; i < w; i++) { put(cv, x + i, y, i % 3 === 0 ? lum(p.rope, 0.7) : p.rope); put(cv, x + i, y + 1, i % 3 === 1 ? lum(p.rope, 0.7) : p.rope); } }
function crenels(cv, p, x, y, w, h) { for (let px = x; px < x + w; px += 22) fill(cv, px, y - h, 12, h + 1, masonry(p)); }
function shingles(cv, p, x0, x1, topY, hgt, apexX) { // a pitched roof, drawn row by row
	for (let i = 0; i < hgt; i++) { const t = i / hgt, half = (x1 - x0) / 2 * (0.1 + 0.9 * t); const cx = apexX; for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) { const row = Math.floor(i / 5), col = Math.floor((x + (row % 2) * 5) / 10); let c = lum(p.roof, 0.82 + hash(col, row, 6) * 0.3); if (i % 5 === 0) c = lum(p.roofDark, 1.1); if (x > cx) c = lum(c, 1.1); put(cv, x, topY + i, c); } }
}

// ---- wall ------------------------------------------------------------------------------------------------------
function wall(style, level) {
	const p = PAL[style], W = 24 * S, H = 20 * S, cv = canvas(W, H), base = H;
	if (true) {
		const n = level === 1 ? 6 : level === 2 ? 9 : 11, lw = Math.floor((W - 6) / n) ;
		for (let i = 0; i < n; i++) { const h = (level === 1 ? 44 : level === 2 ? 62 : 68 + (level - 3) * 4) + Math.round(hash(i, level, 5) * 12); pointedLog(cv, p, 3 + i * lw, base, lw - 1, h, p.spike ? "spike" : "pointed"); }
		rope(cv, p, 3, base - (level === 1 ? 14 : 20), n * lw - 1); if (level >= 3) { fill(cv, 3, base - 12, n * lw - 1, 12, masonry(p, 12, 6)); fill(cv, 3, base - 48, n * lw - 1, 5, wood(p, p.woodDark)); if (level >= 5) { pennant(cv, p, 3 + Math.floor(n * lw / 2), base - 120, 16, 12, p.banner); } torch(cv, p, 8, base - 82); torch(cv, p, 3 + n * lw - 8, base - 82); } if (level >= 2) { rope(cv, p, 3, base - 38, n * lw - 1); fill(cv, 3, base - 12, n * lw - 1, 5, wood(p, p.woodDark)); torch(cv, p, 8, base - 78); torch(cv, p, 3 + n * lw - 8, base - 78); }
	} else {
		const h = 54 + (level >= 5 ? 0 : 0), top = base - h;
		fill(cv, 4, top, W - 8, h, masonry(p));
		fill(cv, 4, top, W - 8, 3, () => lum(p.stone, 1.25));
		fill(cv, 4, base - 7, W - 8, 7, (x, y) => lum(masonry(p, 18, 7)(x, y), 0.75));
		crenels(cv, p, 4, top, W - 8, 12);
		if (p.spike) for (let x = 6; x < W - 8; x += 22) { for (let i = 0; i < 14; i++) put(cv, x + 5 - Math.round(i / 3), top - 12 - 14 + i, lum(p.stone, 1.3)), put(cv, x + 5 + Math.round(i / 3), top - 12 - 14 + i, p.stone); }
		if (p.icicle) for (let x = 8; x < W - 12; x += 11) { const ih = 8 + Math.round(hash(x, 1, 3) * 12); for (let i = 0; i < ih; i++) fill(cv, x + Math.round(i * 0.1), top + 4 + i, Math.max(1, 3 - Math.floor(i / 5)), 1, () => lum(p.stone, 1.25)); }
		// the gate: an arch of planks with iron straps
		const gx = Math.round(W / 2) - 17, gw = 34, gh = 40, gy = base - gh;
		for (let y = 0; y < gh; y++) { const arch = y < 14 ? Math.sqrt(Math.max(0, 17 * 17 - (14 - y) * (14 - y) * 1.4)) : 17; fill(cv, W / 2 - arch, gy + y, arch * 2, 1, (px, py) => (px % 5 === 0 ? lum(p.door, 0.7) : lum(p.door, 0.9 + hash(px, py, 4) * 0.3))); }
		fill(cv, gx + 2, gy + 14, gw - 4, 3, () => lum(p.mortar, 1.5)); fill(cv, gx + 2, gy + 30, gw - 4, 3, () => lum(p.mortar, 1.5));
		if (level >= 4) { torch(cv, p, 14, top + 12); torch(cv, p, W - 14, top + 12); }
		if (level >= 5) { fill(cv, W / 2 - 26, top - 24, 52, 24 + 2, masonry(p)); crenels(cv, p, W / 2 - 26, top - 24, 52, 10); pennant(cv, p, W / 2 - 1, top - 60, 18, 14, p.banner); fill(cv, W / 2 - 4, top - 18, 8, 12, () => lum(p.mortar, 0.7)); }
		if (level >= 6) { fill(cv, 4, top + 3, W - 8, 2, () => p.gold); for (let x = 12; x < W - 10; x += 16) fill(cv, x, top + 12, 3, 3, () => p.gold); for (let k = 0; k < 4; k++) put(cv, gx + 6 + k * 7, gy + 16, p.gold), put(cv, gx + 6 + k * 7, gy + 31, p.gold); }
	}
	shade(cv); outline(cv);
	return { cv, x0: 1, y0: 4, w: 24, h: 20 };
}

// ---- tower -----------------------------------------------------------------------------------------------------
const PERCH = [12, 12, 9, 6, 6, 6, 6];
function tower(style, level) {
	const p = PAL[style], W = 17 * S, H = 24 * S, cv = canvas(W, H), base = H, cx = 6 * S;
	const platY = PERCH[level] * S; // the floor the archers stand on, in pixels from the top
	if (true) {
		const hw = level === 1 ? 36 : level === 2 ? 44 : 52, left = cx - hw / 2 + 6;
		// posts, braces and a ladder
		for (const px of [left, left + hw - 6]) fill(cv, px, platY, 6, base - platY, wood(p, p.wood));
		const braces = level === 1 ? 3 : 5;
		for (let i = 0; i < braces; i++) { const y0 = platY + 8 + i * ((base - platY - 12) / braces); for (let t = 0; t < hw - 8; t++) fill(cv, left + 5 + t, y0 + Math.round(t * (i % 2 ? -0.45 : 0.45)) + (i % 2 ? 14 : 0), 1, 4, () => lum(p.woodDark, 1.2)); }
		for (let y = platY + 6; y < base - 3; y += 9) fill(cv, left + hw / 2 - 2, y, 4, 3, () => lum(p.wood, 0.8));
		// platform, railing, roof
		fill(cv, left - 6, platY, hw + 12, 6, wood(p)); fill(cv, left - 6, platY + 5, hw + 12, 2, () => lum(p.woodDark, 1.1));
		fill(cv, left - 4, platY - 14, 3, 14, wood(p, p.woodDark)); fill(cv, left + hw + 1, platY - 14, 3, 14, wood(p, p.woodDark)); fill(cv, left - 4, platY - 14, hw + 8, 3, wood(p, p.woodDark));
		if (level >= 2) { fill(cv, left - 4, platY - 8, hw + 8, 2, wood(p, p.woodDark)); }
		const roofTop = platY - 14 - 34; shingles(cv, p, left - 12, left + hw + 12, roofTop, 30, left + hw / 2 + 1);
		fill(cv, left - 4, platY - 14 - 4, 3, 4, wood(p, p.woodDark)); fill(cv, left + hw + 1, platY - 18, 3, 4, wood(p, p.woodDark));
		for (const px of [left - 3, left + hw + 2]) fill(cv, px, platY - 48, 2, 36, wood(p, p.woodDark));
		if (level >= 2) torch(cv, p, left + hw + 12, platY - 20, 0.8);
		if (level >= 3) { fill(cv, left + 6, platY + 6, hw - 12, base - platY - 6 - 8, (x, y) => (x % 6 === 0 ? lum(p.woodDark, 1.1) : wood(p)(x, y, 0, 8))); fill(cv, left + hw / 2 - 5, base - 26, 10, 18, () => lum(p.door, 0.8)); fill(cv, left - 2, base - 8, hw + 4, 8, masonry(p, 12, 6)); }
		if (level >= 5) pennant(cv, p, left + hw / 2, roofTop - 34, 18, 13, p.banner);
	} else {
		const bw = 60, left = cx - bw / 2, top = platY;
		fill(cv, left, top, bw, base - top, masonry(p));
		fill(cv, left, base - 8, bw, 8, (x, y) => lum(masonry(p, 20, 8)(x, y), 0.75));
		fill(cv, left - 4, top - 6, bw + 8, 8, (x, y) => (y % 8 === 0 ? lum(p.mortar, 1.3) : lum(p.stone, 1.1 + hash(x >> 3, 3, 1) * 0.2)));
		for (let x = left - 4; x < left + bw + 4; x += 16) fill(cv, x, top - 16, 9, 11, masonry(p));
		fill(cv, left + 22, top + 20, 16, 26, () => lum(p.mortar, 0.45)); fill(cv, left + 24, top + 24, 12, 18, () => p.flame[1]); fill(cv, left + 27, top + 28, 6, 10, () => p.flame[0]);
		fill(cv, left + 10, top + 60, 6, 16, () => lum(p.mortar, 0.5)); fill(cv, left + bw - 16, top + 70, 6, 16, () => lum(p.mortar, 0.5));
		// a timber hoarding on the face and a pole with a banner
		fill(cv, left - 6, top - 4, 6, 18, wood(p, p.woodDark)); fill(cv, left + bw, top - 4, 6, 18, wood(p, p.woodDark));
		pennant(cv, p, left + bw / 2 - 1, top - 66, 20, 16, p.banner);
		if (p.spike) for (let x = left; x < left + bw; x += 14) for (let i = 0; i < 18; i++) put(cv, x + 5 + Math.round(i / 4) * (i % 2 ? 1 : -1) * 0, top - 16 - 18 + i, lum(p.stone, 1.35));
		if (p.icicle) for (let x = left + 4; x < left + bw - 4; x += 9) { const ih = 6 + Math.round(hash(x, 2, 3) * 12); for (let i = 0; i < ih; i++) fill(cv, x, top + 2 + i, Math.max(1, 3 - Math.floor(i / 5)), 1, () => lum(p.stone, 1.3)); }
		if (level >= 4) { torch(cv, p, left - 12, top + 10); torch(cv, p, left + bw + 12, top + 10); }
		if (level >= 5) { const sx = left + bw + 6; fill(cv, sx, top + 24, 26, base - top - 24, masonry(p)); for (let x = sx; x < sx + 26; x += 13) fill(cv, x, top + 14, 8, 11, masonry(p)); fill(cv, sx + 9, top + 44, 8, 14, () => p.flame[1]); }
		if (level >= 6) { fill(cv, left - 4, top - 6, bw + 8, 2, () => p.gold); fill(cv, left, top + 4, bw, 2, () => p.gold); for (let x = left + 6; x < left + bw - 6; x += 12) fill(cv, x, top - 12, 4, 4, () => p.gold); }
	}
	shade(cv); outline(cv);
	return { cv, x0: 44, y0: 0, w: 17, h: 24 };
}

// ---- flag: a tall pole with a checkered banner --------------------------------------------------------------------------
const FLAG_COL = { classic: ["#3E8E41", "#E6E9DC", "#101410"], ember: ["#C2260D","#2B2A33","#0A0505"], jade: ["#2F9E6B","#F5E9B0","#0B1A12"], bone: ["#7D1F2A","#EDE6D0","#1A0A0C"], royal: ["#2F4BB8","#F4E6B0","#0A1030"], crystal: ["#B05CFF","#9CF4FF","#160B30"] };
function flag(style, level) {
	const p = PAL[style], [ca, cb, em] = FLAG_COL[style].map(hex), W = 10 * S, H = 19 * S, cv = canvas(W, H), px = 3 * S;
	const poleTop = 4 + (level >= 4 ? 0 : 8), bw = (level >= 3 ? 8 : 6) * 3 + 4, bh = (level >= 5 ? 20 : level >= 3 ? 17 : 13) * 3 + 14;
	fill(cv, px, poleTop, 4, H - poleTop, wood(p, p.woodDark));
	fill(cv, px - 5, poleTop, 20 + bw * 0 + 14, 3, wood(p, p.woodDark)); // the crossbar
	const bx = px + 1, by = poleTop + 3, cell = 7;
	for (let y = 0; y < bh; y++) {
		const tail = y > bh - 12 ? Math.round((y - (bh - 12)) * 0.55) : 0, half = bw - tail * 2;
		for (let x = 0; x < bw; x++) {
			if (x < tail || x > bw - tail) continue;
			const chk = (Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0;
			let c = chk ? ca : cb; c = lum(c, 0.9 + hash(x, y, 9) * 0.2 - (y > bh * 0.7 ? 0.08 : 0));
			put(cv, bx + 4 + x, by + y + Math.round(Math.sin(x / 5) * 1), c);
		}
	}
	// an emblem: a dark crest on the banner
	for (let y = 4; y < Math.min(bh - 14, 16); y++) for (let x = 6; x < Math.min(bw - 4, 22); x++) { const d = Math.hypot(x - 14, y - 10); if (d < 6 + Math.sin(y) * 1.5 && d > 1.5 * (y % 3)) put(cv, bx + 4 + x, by + y, hex("#101410")); }
	if (level >= 6) fill(cv, px - 4, poleTop - 3, 12, 4, () => p.gold);
	shade(cv); outline(cv);
	return { cv, x0: 54, y0: 5, w: 10, h: 19 };
}

// ---- tents: canvas over a ridge pole, a seam up each face, a dark doorway, ropes -----------------------------------------
function tent(wCells, hCells, tone, door) {
	const W = wCells * S, H = hCells * S, cv = canvas(W, H), cx = W / 2, apex = 6;
	const base = hex(tone[0]), light = hex(tone[1]);
	for (let y = apex; y < H; y++) {
		const t = (y - apex) / (H - apex), half = (W / 2 - 8) * (0.06 + 0.94 * Math.pow(t, 0.9));
		for (let x = Math.ceil(cx - half); x <= Math.floor(cx + half); x++) {
			const u = (x - cx) / half;
			let c = mix(u < 0 ? lum(base, 0.8) : light, base, 0.45 + (hash(x >> 2, y >> 2, 4) - 0.5) * 0.5);
			if (Math.abs(u) > 0.9) c = lum(c, 0.6);
			if (Math.abs(Math.abs(u) - 0.5) < 0.03) c = lum(c, 0.7);
			if (y > H - 4) c = lum(c, 0.7);
			put(cv, x, y, c);
		}
	}
	if (door) for (let y = apex + Math.round((H - apex) * 0.45); y < H; y++) { const t = (y - apex - (H - apex) * 0.45) / ((H - apex) * 0.55), half = 3 + 11 * t; fill(cv, cx - half + 2, y, half * 2 - 2, 1, () => hex("#1B1620")); }
	fill(cv, cx, 0, 2, apex + 2, wood(PAL.classic, PAL.classic.woodDark));
	for (const dir of [-1, 1]) for (let k = 0; k < 22; k++) put(cv, cx + dir * (W / 2 - 8 + k * 0.5), H - 22 + k, hex("#4A3A2A"));
	outline(cv);
	return cv;
}

// ---- the back wall: a low, dim stone wall running the whole width behind the camp, with a few pillars and a mossy top ---------
function backwall() {
	const W = 64 * S, H = 5 * S, cv = canvas(W, H), p = PAL.classic;
	for (let x = 0; x < W; x++) {
		const top = 10 + Math.round(4 * Math.sin(x / 41) + 3 * hash(x >> 4, 1, 2)) + (x % 96 < 14 ? -8 : 0);
		for (let y = top; y < H; y++) {
			const row = Math.floor(y / 7), off = (row % 2) * 7, col = Math.floor((x + off) / 14);
			let c = lum(p.stone, 0.5 + hash(col, row, 4) * 0.2);
			if (y % 7 === 0 || (x + off) % 14 === 0) c = lum(c, 0.7);
			if (y < top + 2) c = lum(mix(c, [70, 96, 52], 0.5), 1.1);
			if (y > H - 6) c = lum(c, 0.8);
			put(cv, x, y, mix(c, [58, 44, 70], 0.28));
		}
	}
	return cv;
}

module.exports = { wall, tower, flag, tent, backwall, PAL, hash, hex, lum };
