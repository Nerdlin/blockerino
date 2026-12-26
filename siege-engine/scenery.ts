import type { Texture } from "pixi.js";
import { textureOf } from "./baker";
import { PIX, px, SIEGE_CONFIG } from "./config";
import { biomeIndex, biomeOf, hueTowards, rgb } from "./sim";

// Pictures the renderer draws for itself: mountains and grass (the forest comes from scripts/forest-art.py). Everything is seeded, so the land never changes.

const seeded = (seed: number) => () => {
	seed = (seed * 1664525 + 1013904223) >>> 0;
	return seed / 4294967296;
};
/** One row of far land in pixels: it goes round and round behind the island. */
export const MOUNTAIN_SIZE = [px(1024), px(128)] as const;
const [WIDE, HIGH] = MOUNTAIN_SIZE;
/** The same in sixths of a cell, the measure all the shapes below are told in; `STEP` is one pixel of the grid in it. */
const W = WIDE / PIX, ROW = HIGH / PIX, STEP = 1 / PIX;
const sheet = (w: number, h: number) => {
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	return [canvas, canvas.getContext("2d")!] as const;
};
/** Noise along a line that joins up at both ends of the strip. */
function ridge(random: () => number, octaves: [number, number][]) {
	const waves = octaves.map(([count, size]) => ({ size, points: Array.from({ length: count }, random) }));
	return (x: number) => waves.reduce((sum, { size, points }) => {
		const at = (((x / W) * points.length) % points.length + points.length) % points.length, i = Math.floor(at), f = at - i;
		return sum + (points[i] + (points[(i + 1) % points.length] - points[i]) * f) * size;
	}, 0);
}

type Rock = (typeof SIEGE_CONFIG.biomes.list)[number]["rock"];
/** One row of far land as a mask of pixels: 1 where there is rock (or wood, or wall). Everything wraps round at the ends. */
function carve(random: () => number) {
	const mask = new Uint8Array(WIDE * HIGH);
	const put = (x: number, up: number, value = 1) => {
		const row = Math.floor(up * PIX + 1e-6);
		if (row >= 0 && row < HIGH) mask[(HIGH - 1 - row) * WIDE + (((Math.round(x * PIX) % WIDE) + WIDE) % WIDE)] = value;
	};
	/** every pixel from `a` to `b`, both ends in, in sixths */
	const run = (a: number, b: number, at: (v: number) => void) => { for (let k = 0, n = Math.floor((b - a) * PIX + 1e-6); k <= n; k++) at(a + k * STEP); };
	const column = (x: number, height: number) => { for (let up = 0; up < height; up += STEP) put(x, up); };
	const between = (lo: number, hi: number) => lo + random() * (hi - lo);
	/** the highest of the shapes at every column */
	const land = (height: (x: number) => number) => { for (let x = 0; x < WIDE; x++) column(x * STEP, height(x * STEP)); };
	const away = (x: number, at: number) => Math.abs(((((x - at + W / 2) % W) + W) % W) - W / 2);
	/** places spread evenly along the strip, each a little out of step */
	const spread = (count: number) => Array.from({ length: count }, (_, i) => ((i + random() * 0.8) * W) / count);
	const tallest = <T,>(things: T[], of: (thing: T, x: number) => number) => (x: number) => things.reduce((most, t) => Math.max(most, of(t, x)), 0);
	const ellipse = (at: number, up: number, rx: number, ry: number, value: number, half = false) => {
		run(half ? 0 : -ry, ry, (dy) => run(-rx, rx, (dx) => { if ((dx / rx) ** 2 + (dy / ry) ** 2 <= 1) put(at + dx, up + dy, value); }));
	};
	/** a leafless tree: a trunk and a few boughs going up and out */
	const snag = (at: number, up: number, h: number) => {
		for (let y = -3; y < h; y += STEP) { put(at, up + y); if (y < h * 0.45) put(at + STEP, up + y); if (y < h * 0.2) put(at - STEP, up + y); }
		for (let b = 0; b < 4; b++) {
			const side = b % 2 ? 1 : -1, root = h * between(0.35, 0.85), reach = between(3, 7);
			for (let k = STEP; k <= reach; k += STEP) { put(at + side * k, up + root + k * 0.8); if (k < 3) put(at + side * k, up + root + k * 0.8 - STEP); }
		}
	};
	/** a fir: a point on stepped skirts */
	const fir = (at: number, up: number, h: number) => {
		for (let y = -4; y < h; y += STEP) {
			const half = y < 0 ? 1 : Math.floor((((h - y) / h) * h * 0.26 + ((h - y) % 4) * 0.5) * PIX) / PIX;
			run(-half, half, (dx) => put(at + dx, up + y));
		}
	};
	/** the hills lie low here, so what stands behind them is seen over the camp */
	const valley = (x: number) => 1 - 0.62 * Math.max(0, 1 - (away(x, 842) / 120) ** 2) ** 1.4 - 0.4 * Math.max(0, 1 - (away(x, 300) / 90) ** 2) ** 1.4;
	/** a blunt lintel the weather has left on two uneven legs; the opening is squarer at the top than a bridge made by hand */
	const arch = (at: number, wide: number, high: number, facet: (x: number) => number) => {
		const inner = wide * 0.6, open = high - 34;
		run(-wide, wide, (dx) => {
			// worn smooth, a little lower on the side the weather comes from
			const crown = high - ((Math.abs(dx) / wide) ** 3.2 * 26 + facet(at + dx) * 0.28 + Math.max(0, Math.min(5, dx * 0.3)));
			const hole = Math.abs(dx - 4) < inner ? open * (1 - (Math.abs(dx - 4) / inner) ** 4 * 0.4) + facet(at - dx) * 0.4 - 4 : 0;
			for (let up = 0; up < ROW; up += STEP) if (up < crown) put(at + dx, up, up >= 16 && up < hole ? 0 : 1);
			for (let up = crown; up < high + 8; up += STEP) put(at + dx, up, 0);
		});
	};
	/** a crag: sheer on one side (`way`), falling away in broken steps on the other */
	const cliff = (at: number, half: number, high: number, facet: (x: number) => number, way = 1) => {
		run(-Math.ceil(half * 0.6), half * 2.6, (dx) => {
			const down = dx < 0 ? (-dx / (half * 0.6)) ** 1.6 * 0.85 : (dx / (half * 2.6)) ** 0.8;
			// a step every so often, and a chip out of the crown
			const height = high * (1 - down) - facet(at + dx) * 0.8 - (dx > half * 0.35 && dx < half * 0.7 ? 5 : 0);
			column(at + dx * way, height);
		});
	};
	/** slabs lying one on another, each a little out of place, narrower towards the top: what the rain leaves of a mountain */
	const stack = (at: number, half: number, high: number) => {
		let up = 0, x = at, wide = half;
		while (up < high) {
			const thick = Math.min(high - up + 2, Math.round(between(6, 15))), out = wide * between(0.82, 1.12), round = Math.min(4, thick * 0.4);
			for (let y = 0; y < thick; y += STEP) {
				const cut = y < round ? round - y : y > thick - 1 - round ? y - (thick - 1 - round) : 0;
				run(cut - out, out - cut * 1.3, (dx) => put(x + dx, up + y));
			}
			up += thick - 1;
			x += between(-0.16, 0.16) * wide;
			wide = Math.max(4, half * (1 - 0.55 * (up / high) ** 1.4));
		}
	};
	/** a sword as tall as a mountain, driven into the land by somebody long gone and leaning since */
	const blade = (at: number, high: number, lean: number) => {
		for (let up = 0; up < high; up += STEP) {
			const x = at + lean * up, k = up / high, half = k < 0.66 ? 4.2 : k < 0.72 ? 17 - Math.abs(k - 0.69) * 90 : k < 0.93 ? 2.2 : 4.4 - Math.abs(k - 0.965) * 60;
			// the edge is notched, and one arm of the guard has broken off
			const bite = k < 0.66 && (Math.floor(up) * 7) % 23 < 3 ? 2 : 0, short = k >= 0.66 && k < 0.72 ? 8 : 0;
			run(-half, half - bite - short, (dx) => put(x + dx, up));
		}
	};
	return { mask, put, run, stack, blade, column, between, land, away, spread, tallest, ellipse, snag, fir, valley, arch, cliff };
}
type Carver = ReturnType<typeof carve>;

// the five lands: the far mountains, then the nearer hills
const SHAPES: ((c: Carver, random: () => number) => void)[][] = [
	[ // green shore: old grey cliffs and an arch over broad hills, and lower ones with the crowns of a wood along them
		(c, random) => {
			// old worn mountains with stacks of slabs along them, and one great sword nobody remembers
			const domes = c.spread(7).map((x) => ({ x, h: c.between(34, 62), r: c.between(90, 160) })), rough = ridge(random, [[31, 9], [90, 5], [230, 2]]);
			const top = c.tallest(domes, (d, x) => d.h * (1 - Math.min(1, c.away(x, d.x) / d.r) ** 2) ** 1.3);
			c.land((x) => 12 + top(x) + rough(x));
			for (const [at, half, high] of [[70, 17, 84], [104, 11, 62], [214, 24, 96], [252, 13, 70], [372, 15, 74], [452, 27, 104], [494, 15, 80], [612, 12, 66], [700, 22, 92], [738, 12, 68], [902, 25, 100], [946, 13, 72]] as const) c.stack(at, half, high);
			c.blade(330, 112, 0.14);
			c.blade(820, 96, -0.1);
		},
		(c, random) => {
			const domes = c.spread(13).map((x) => ({ x, h: c.between(22, 46), r: c.between(45, 80) }));
			const crest = c.tallest(domes, (d, x) => d.h * (1 - Math.min(1, c.away(x, d.x) / d.r) ** 2)), top = (x: number) => crest(x) * c.valley(x);
			c.land((x) => 12 + top(x));
			for (const x of c.spread(11)) c.stack(x, c.between(5, 13), 14 + top(x) + c.between(3, 16));
			for (let x = 0; x < W; x += 3 + Math.floor(random() * 4)) { const r = Math.floor(c.between(2, 5)); c.ellipse(x, 10 + top(x), r, r, 1); }
		},
	],
	[ // quarry hills: flat-topped mountains cut into benches, and two arches the weather has left
		(c, random) => {
			const mesas = c.spread(6).map((x) => ({ x, h: c.between(42, 90), flat: c.between(16, 48), slope: c.between(1.1, 2.4) }));
			const mass = c.tallest(mesas, (m, x) => Math.min(m.h, m.h - (c.away(x, m.x) - m.flat) * m.slope));
			// the land is low round the arches, so they stand against the sky
			const top = (x: number) => Math.min(mass(x), 34 + Math.max(0, Math.min(c.away(x, 262), c.away(x, 748)) - 58) * 1.6);
			const rough = ridge(random, [[57, 4], [170, 2]]);
			// benches: flat shelves with a short steep face between them
			const facet = ridge(random, [[140, 9], [61, 7]]);
			c.land((x) => { const h = top(x), bench = Math.floor(h / 13); return 12 + bench * 13 + Math.min(1, (h / 13 - bench) * 2.6) * 13 + rough(x) * 0.6; });
			for (const [at, half, high] of [[236, 20, 88], [262, 13, 104], [290, 9, 60], [730, 15, 96], [760, 22, 74], [560, 11, 82]] as const) c.stack(at, half, high);
		},
		(c, random) => {
			const mesas = c.spread(9).map((x) => ({ x, h: c.between(18, 46), flat: c.between(18, 46), slope: c.between(0.9, 1.8) }));
			const crest = c.tallest(mesas, (m, x) => Math.min(m.h, m.h - (c.away(x, m.x) - m.flat) * m.slope)), top = (x: number) => crest(x) * c.valley(x);
			c.land((x) => 12 + Math.floor(top(x) / 7) * 7);
			// boulders lying on the benches
			for (const x of c.spread(34)) { const r = Math.floor(c.between(2, 7)); c.ellipse(x, 11 + Math.floor(top(x) / 7) * 7, r + Math.floor(random() * 3), r, 1); }
		},
	],
	[ // pine ridge: sharp high peaks, and a ridge bristling with firs
		(c, random) => {
			const tent = (h: number) => (x: number) => ({ x, h, left: c.between(0.9, 1.7), right: c.between(0.9, 1.7) });
			// great peaks, and shoulders between them
			const peaks = [...c.spread(7).map((x) => tent(c.between(62, 108))(x)), ...c.spread(13).map((x) => tent(c.between(36, 66))(x))];
			const top = c.tallest(peaks, (t, x) => t.h - c.away(x, t.x) * ((((x - t.x + W) % W) < W / 2) ? t.right : t.left));
			const rough = ridge(random, [[37, 11], [101, 8], [211, 4]]);
			c.land((x) => 10 + top(x) + rough(x));
		},
		(c, random) => {
			const roll = ridge(random, [[9, 30], [27, 8]]), swell = (x: number) => roll(x) * c.valley(x);
			c.land((x) => 8 + swell(x));
			for (let x = 0; x < W; x += 4 + Math.floor(random() * 6)) c.fir(x, 7 + swell(x), Math.floor(c.between(9, random() < 0.15 ? 30 : 19)));
		},
	],
	[ // iron thicket: jagged crags, and a ridge of dead wood
		(c, random) => {
			const crags = c.spread(19).map((x, i) => ({ x, h: i % 3 === 0 ? c.between(68, 104) : c.between(28, 66), left: c.between(1.4, 4), right: c.between(1.4, 4) }));
			const top = c.tallest(crags, (t, x) => t.h - c.away(x, t.x) * ((((x - t.x + W) % W) < W / 2) ? t.right : t.left));
			const teeth = ridge(random, [[93, 11], [257, 7]]);
			c.land((x) => 12 + Math.max(top(x), 14) + teeth(x) - 6);
			// the tallest are cloven: a narrow cleft splits the summit in two uneven teeth
			for (const t of crags.filter((_, i) => i % 3 === 0)) for (let k = 0; k < 22; k += STEP) {
				const up = top(t.x) + 8 - k;
				c.run(-(22 - k) / 7, (22 - k) / 9, (dx) => c.put(t.x + 3 + dx + k * 0.12, up, 0));
			}
		},
		(c, random) => {
			const jag = ridge(random, [[19, 20], [67, 10], [181, 5]]), teeth = (x: number) => jag(x) * c.valley(x);
			c.land((x) => 8 + teeth(x));
			for (let x = 3; x < W; x += 9 + Math.floor(random() * 16)) c.snag(x, 6 + teeth(x), Math.floor(c.between(11, 27)));
		},
	],
	[ // last crown: needles of rock and the broken towers of an old kingdom
		(c, random) => {
			const rough = ridge(random, [[23, 14], [80, 6]]);
			c.land((x) => 14 + rough(x));
			for (const x of c.spread(9)) {
				const h = c.between(48, 100), half = c.between(5, 10);
				c.run(-half * 2, half * 2, (dx) => c.column(x + dx, h * Math.max(0, 1 - Math.abs(dx) / (half * 2)) ** 1.9 + 16));
			}
			/** a tower with a broken crown, a collar and dark windows */
			const tower = (at: number, half: number, h: number) => {
				const broken = Array.from({ length: half * 2 + 1 }, () => Math.floor(random() * 4) * 3);
				c.run(-half, half, (dx) => c.column(at + dx, h - broken[Math.floor(dx + half)] - (dx > 0 ? dx : 0)));
				c.run(-half - 2, half + 2, (dx) => c.run(h - 20, h - 17, (up) => c.put(at + dx, up)));
				for (let up = h - 32; up > 30; up -= 17) c.run(0, 5.5, (y) => c.run(-2, -1, (dx) => c.put(at + dx, up + y, 0)));
			};
			tower(150, 8, 108);
			tower(214, 6, 80);
			tower(520, 10, 98);
			tower(668, 5, 112);
			tower(890, 9, 88);
			// what is left of a bridge between two of them
			c.run(156, 213, (x) => c.run(56, 63, (up) => { if (x < 186 || x > 197 || up > 61 + (Math.floor(x) % 3)) c.put(x, up); }));
			c.run(156, 209, (x) => c.put(x, 64));
		},
		(c, random) => {
			const heap = ridge(random, [[17, 18], [71, 6]]), rough = (x: number) => heap(x) * c.valley(x);
			c.land((x) => 10 + rough(x));
			// broken walls with their teeth
			for (const x of c.spread(7)) {
				const long = Math.floor(c.between(18, 46)), h = c.between(26, 40);
				for (let dx = 0; dx < long; dx += STEP) c.column(x + dx, h - (dx % 6 < 3 ? 0 : 3) - (dx > long * 0.6 ? (dx - long * 0.6) * 0.9 : 0));
				for (let dx = 5; dx < long * 0.6; dx += 9) c.run(h - 13, h - 9, (up) => { c.put(x + dx, up, 0); if (up < h - 10) c.put(x + dx + STEP, up, 0); });
			}
			for (const x of c.spread(5)) {
				const h = c.between(44, 60);
				const broken = Array.from({ length: 9 }, () => Math.floor(random() * 3) * 3);
				c.run(-4, 4, (dx) => c.column(x + 60 + dx, h - broken[Math.floor(dx + 4)]));
				c.run(h - 15, h - 10, (up) => { c.put(x + 60, up, 0); c.put(x + 60 + STEP, up, 0); });
			}
			for (let x = 9; x < W; x += 24 + Math.floor(random() * 40)) c.snag(x, 8 + rough(x), Math.floor(c.between(14, 26)));
		},
	],
];

const channels = (n: number) => [n >> 16, (n >> 8) & 255, n & 255];
/** What a season does to the rock of an island: the colour its lit, middle and shaded faces go to, and how far on the far mountains and on the hills. */
const TURN: Partial<Record<Season, { to: readonly [number, number, number, number]; /** by island */ far: readonly number[]; near: readonly number[] }>> = {
	spring: { to: [0x9cc46a, 0x74a65c, 0x4f8156, 0xb4d67c], far: [0.12, 0.05, 0.05, 0, 0], near: [0.4, 0.16, 0.12, 0.05, 0] },
	autumn: { to: [0xd09a50, 0xa8743e, 0x74503c, 0xe0b25e], far: [0.22, 0.15, 0.12, 0.1, 0.05], near: [0.78, 0.4, 0.34, 0.3, 0.16] },
	winter: { to: [0xe9f1f9, 0xb7c8db, 0x7d92ae, 0xffffff], far: [0.6, 0.5, 0.55, 0.42, 0.3], near: [0.86, 0.78, 0.78, 0.62, 0.42] },
};
/** The four colours of a row of far land in a season: lit, middle, shade, second. */
export function rockTones(island: number, season: Season, near: boolean): number[][] {
	const n = biomeIndex(island), rock: Rock = biomeOf(n).rock, turn = TURN[season];
	const own = near ? [...rock.near, rock.nearSecond] : [...rock.far, rock.farSecond];
	const by = turn ? (near ? turn.near : turn.far)[n - 1] : 0;
	return own.map((c, i) => {
		const a = channels(c);
		if (!turn || !by) return a;
		// snow makes things lighter, leaves only change their colour
		const b = season === "winter" ? channels(turn.to[i]) : hueTowards(rgb(c), turn.to[i], 1).map((v) => v * 255);
		return a.map((v, k) => Math.round(v + (b[k] - v) * by));
	});
}
/**
 * The mountains of an island as raw pixels, two rows: the far ones and the nearer hills. A face turned to the left
 * catches the light; the second colour of the island is its snow, its strata, its rust or its lit stone.
 */
export function mountainPixels(island: number, season: Season = "summer"): Uint8ClampedArray {
	const n = biomeIndex(island);
	const pixels = new Uint8ClampedArray(WIDE * HIGH * 2 * 4);
	for (let row = 0; row < 2; row++) {
		const random = seeded(41 + row * 56 + n * 977);
		const c = carve(random);
		SHAPES[n - 1][row](c, random);
		const { mask } = c;
		const [...tones] = rockTones(n, season, row === 1), second = tones.pop()!;
		// whole pixels here; what is measured on the land is told in sixths again
		const solid = (x: number, y: number) => y >= 0 && mask[y * WIDE + ((x + WIDE) % WIDE)] === 1;
		const tops = Array.from({ length: WIDE }, (_, x) => { let y = 0; while (y < HIGH - 1 && !solid(x, y)) y++; return (HIGH - y) * STEP; }), reach = px(7);
		// the lie of the land, without the bushes and stones on it: the light goes by this, or the faces comb into stripes
		const lie = tops.map((_, x) => { let sum = 0; for (let k = -reach; k <= reach; k++) sum += tops[(x + k + WIDE) % WIDE]; return sum / (reach * 2 + 1); });
		const top = (x: number) => lie[((x % WIDE) + WIDE) % WIDE];
		const facet = ridge(random, [[128, 7], [57, 9]]);
		// the rock is broken into blocks: each has a lit shoulder, a shaded foot, and here and there a crack between two of them
		const across = row ? 88 : 64, down_ = row ? 13 : 9, bw = W / across, bh = ROW / down_;
		const blocks = Array.from({ length: across * (down_ + 2) }, () => ({ x: random(), y: random(), own: random(), crack: random() }));
		const block = (cx: number, cy: number) => blocks[(cy + 1) * across + (((cx % across) + across) % across)];
		for (let col = 0; col < WIDE; col++) for (let line = 0, down = 0; line < HIGH; line++) {
			if (!solid(col, line)) { down = 0; continue; }
			const x = col * STEP, y = line * STEP, up = (HIGH - 1 - line) * STEP;
			// which way this side of the land is turned
			const slope = top(col + px(6)) - top(col - px(6));
			const cut = facet(x + down * 0.9) - 8 + Math.max(-14, Math.min(14, slope)) * 0.8;
			const cx = Math.floor(x / bw), cy = Math.floor(y / bh);
			let first = 1e9, second_ = 1e9, own = block(cx, cy), dx = 0, dy = 0;
			for (let j = Math.max(-1, cy - 1); j <= Math.min(down_, cy + 1); j++) for (let i = cx - 1; i <= cx + 1; i++) {
				const k = block(i, j), ex = x - (i + 0.15 + 0.7 * k.x) * bw, ey = (y - (j + 0.15 + 0.7 * k.y) * bh) * 1.25, d = Math.hypot(ex, ey);
				if (d < first) { second_ = first; first = d; own = k; dx = ex; dy = ey; } else if (d < second_) second_ = d;
			}
			const lit = -0.62 * dx - 0.78 * dy, shoulder = lit > bw * 0.2, foot = lit < -bw * 0.3;
			let tone = shoulder ? 0 : foot ? 2 : 1;
			if (cut < -2.5 + own.own * 4) tone = Math.min(2, tone + 1);
			else if (cut > 5 && tone === 1 && own.own > 0.45) tone = 0;
			if (second_ - first < 1.15 && own.crack > 0.45) tone = 2;
			// the edge of a wall or a stack against the sky
			if (!solid(col - 1, line)) tone = 0;
			else if (!solid(col + 1, line) || !solid(col + 2, line)) tone = 2;
			// the last rows are drawn again and again below the strip: one flat tone, or they comb into stripes
			if (up < 4) tone = 1;
			let colour = tones[tone];
			const h = tops[col];
			if (up < 4) colour = tones[1];
			else if (n === 1 && down < 2 && tone < 2) colour = second;
			// benches: bands of another stone, and a lit lip on every shelf
			else if (n === 2 && (down < 2 || (up + Math.floor(facet(x) * 0.3)) % 19 < 4)) colour = down < 2 ? tones[0] : second;
			// snow on the heights, ragged below
			else if (n === 3 && !row && h > 56 && down < (h - 52) * 0.55 + facet(x * 3) * 1.1 - 6) colour = tone === 2 ? channels(0xa4bcdc) : second;
			else if (n === 3 && row && down < 2 && tone === 0) colour = second;
			// rust runs down the crags in streaks
			else if (n === 4 && !row && season !== "winter" && tone < 2 && down < 26 && facet(x * 2.1 + up * 0.35) + facet(x * 0.9 - up * 0.6) > 20) colour = second;
			// the last light on the western faces
			else if (n === 5 && tone === 0 && down < 14 + facet(x * 2) && !solid(col - px(2), line)) colour = second;
			pixels.set([colour[0], colour[1], colour[2], 255], ((line + row * HIGH) * WIDE + col) * 4);
			down += STEP;
		}
	}
	return pixels;
}

export function mountains(island = 1, season: Season = "summer"): HTMLCanvasElement {
	const [canvas, ctx] = sheet(WIDE, HIGH * 2);
	const picture = ctx.createImageData(WIDE, HIGH * 2);
	picture.data.set(mountainPixels(island, season));
	ctx.putImageData(picture, 0, 0);
	return canvas;
}

/** A picture of far land that turns from one season into the next without a jump: the old one, and the new one over it. */
export class Turning {
	readonly canvas: HTMLCanvasElement;
	readonly texture: Texture;
	private step = -1;
	constructor(private was: CanvasImageSource | null, private now: CanvasImageSource, w: number, h: number) {
		[this.canvas] = sheet(w, h);
		this.texture = textureOf(this.canvas, true);
		this.at(was ? 0 : 1);
	}
	/** 0 the old picture, 1 the new one; drawn afresh a dozen times on the way. */
	at(share: number) {
		const step = Math.round(share * 12);
		if (step === this.step) return;
		this.step = step;
		const ctx = this.canvas.getContext("2d")!;
		ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
		if (this.was && step < 12) ctx.drawImage(this.was, 0, 0);
		ctx.globalAlpha = step / 12;
		if (step) ctx.drawImage(this.now, 0, 0);
		ctx.globalAlpha = 1;
		this.texture.source.update();
		if (step === 12) this.was = null;
	}
	/** Another season sets in, from whatever is shown. */
	turn(now: CanvasImageSource) {
		const [still, ctx] = sheet(this.canvas.width, this.canvas.height);
		ctx.drawImage(this.canvas, 0, 0);
		this.was = still;
		this.now = now;
		this.step = -1;
		this.at(0);
	}
}

export type Season = "spring" | "summer" | "autumn" | "winter";
const GRASS: Record<Season, string[]> = {
	spring: ["#2f5a35", "#4b8240", "#79ab4c", "#a9cc62"],
	summer: ["#2c5230", "#4a7a3a", "#7a9c42", "#b5b653"],
	autumn: ["#5a4326", "#8a6430", "#b58a3c", "#d3ac55"],
	winter: ["#5f7488", "#8fa6b8", "#c4d3df", "#eef4f8"],
};
/** the tip of a blade never leans further, pixels */
export const GRASS_LEAN = px(2);
export const GRASS_BENDS = Array.from({ length: GRASS_LEAN * 2 + 1 }, (_, i) => i - GRASS_LEAN);
/** Tufts of the foreground: [kind][bend]. Tall kinds come first. */
export function grass(season: Season): Texture[][] {
	const random = seeded(311);
	const tones = GRASS[season] ?? GRASS.summer;
	return Array.from({ length: 8 }, (_, kind) => {
		const tall = kind < 3 ? 11 : kind < 6 ? 7 : 5;
		const blades = Array.from({ length: 5 + Math.floor(random() * 5) }, () => ({ x: 4 + random() * 10, h: Math.max(2, tall * (0.45 + random() * 0.55)), lean: (random() - 0.5) * 3, tone: Math.floor(random() * 3) }));
		return GRASS_BENDS.map((bend) => {
			const [canvas, ctx] = sheet(px(18), px(14));
			for (const b of [...blades].sort((p, q) => p.tone - q.tone)) for (let y = 0; y < b.h * PIX; y++) {
				const up = y / (b.h * PIX);
				ctx.fillStyle = tones[Math.min(3, b.tone + (up > 0.7 ? 1 : 0))];
				ctx.fillRect(Math.round((b.x + b.lean * up * up) * PIX + bend * up ** 1.6 * (b.h / 8)), canvas.height - 1 - y, 1, 1);
			}
			return textureOf(canvas);
		});
	});
}

/** A soft vertical veil: the air between the near forest and the village. */
export function veil(): Texture {
	const high = px(128), [canvas, ctx] = sheet(4, high);
	for (let y = 0; y < high; y++) {
		ctx.fillStyle = `rgba(255,255,255,${(y / high) ** 1.4})`;
		ctx.fillRect(0, y, 4, 1);
	}
	return textureOf(canvas, true);
}
