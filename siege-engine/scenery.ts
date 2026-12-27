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
	/** what a shape says of its own light, 1 lit, 2 middle, 3 shade, 4 the second colour, 5 a joint, 6 the second colour in shade, 7 in the light, 8 its joints; 0 where the land lights itself */
	const paint = new Uint8Array(WIDE * HIGH);
	const put = (x: number, up: number, value = 1) => {
		const row = Math.floor(up * PIX + 1e-6);
		if (row >= 0 && row < HIGH) mask[(HIGH - 1 - row) * WIDE + (((Math.round(x * PIX) % WIDE) + WIDE) % WIDE)] = value;
	};
	/** the same, and says which tone it has */
	const dab = (x: number, up: number, tone: number) => {
		put(x, up);
		const row = Math.floor(up * PIX + 1e-6);
		if (row >= 0 && row < HIGH) paint[(HIGH - 1 - row) * WIDE + (((Math.round(x * PIX) % WIDE) + WIDE) % WIDE)] = tone;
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
	/** a leafless tree: a trunk and a few boughs going up and out */
	const snag = (at: number, up: number, h: number) => {
		for (let y = -3; y < h; y += STEP) { put(at, up + y); if (y < h * 0.45) put(at + STEP, up + y); if (y < h * 0.2) put(at - STEP, up + y); }
		for (let b = 0; b < 4; b++) {
			const side = b % 2 ? 1 : -1, root = h * between(0.35, 0.85), reach = between(3, 7);
			for (let k = STEP; k <= reach; k += STEP) { put(at + side * k, up + root + k * 0.8); if (k < 3) put(at + side * k, up + root + k * 0.8 - STEP); }
		}
	};
	/** the hills lie low here, so what stands behind them is seen over the camp */
	const valley = (x: number) => 1 - 0.62 * Math.max(0, 1 - (away(x, 842) / 120) ** 2) ** 1.4 - 0.4 * Math.max(0, 1 - (away(x, 300) / 90) ** 2) ** 1.4;
	/**
	 * A boulder with round shoulders, lit from the upper left in broad quiet patches. `up` is the height of its middle; `flat` presses
	 * its foot straight, `dark` moves its whole light a tone down.
	 */
	const boulder = (at: number, up: number, rx: number, ry: number, { lean = 0, kind = 0, soft = 1, joint = false, grey = false }: { lean?: number; /** 4: all in the second colour */ kind?: number; soft?: number; /** a thin dark line where it lies against the next */ joint?: boolean; /** its three tones are those of the second colour: stone on a green hill */ grey?: boolean } = {}) => {
		const wave = [random() * 6.28, random() * 6.28, random() * 6.28], patch = [random() * 6.28, random() * 6.28], c = Math.cos(lean), s = Math.sin(lean), far = Math.hypot(rx, ry) * 1.15;
		run(-far, far, (dy) => run(-far, far, (dx) => {
			const x = (dx * c + dy * s) / rx, y = (dy * c - dx * s) / ry, a = Math.atan2(y, x);
			const edge = 1 + soft * (0.05 * Math.sin(a * 3 + wave[0]) + 0.035 * Math.sin(a * 5 + wave[1]) + 0.02 * Math.sin(a * 11 + wave[2]));
			const d = (Math.abs(x) ** 2.7 + Math.abs(y) ** 2.7) ** (1 / 2.7);
			if (d > edge || up + dy < 0) return;
			const light = 0.95 * y - 0.6 * x + 0.16 * Math.sin(x * 4.1 + y * 1.7 + patch[0]) + 0.12 * Math.sin(y * 6.3 - x * 2.2 + patch[1]);
			put(at + dx, up + dy);
			const row = Math.floor((up + dy) * PIX + 1e-6);
			if (row < HIGH) {
				const tone = kind === 4 && soft < 1 ? (light < -0.25 || d > edge - 1.2 / ry ? 6 : 4) : kind || (joint && d > edge - 1.05 / Math.min(rx, ry) / PIX * 1.3 && 0.5 * y - x < 0.75 ? 5 : light > 0.62 ? 1 : light < -0.6 || d > edge - 1.3 / rx && light < 0.1 ? 3 : 2);
				paint[(HIGH - 1 - row) * WIDE + (((Math.round((at + dx) * PIX) % WIDE) + WIDE) % WIDE)] = grey ? [0, 7, 4, 6, 4, 8, 6][tone] : tone;
			}
		}));
	};
	/** a slim stack of a few flat slabs with round edges, each a little out of place, the widest near its foot and one broad one high up */
	const slabs = (at: number, half: number, high: number) => {
		const count = Math.max(4, Math.min(6, Math.round(high / 11))), each = high / count;
		for (let i = 0, x = at; i < count; i++) {
			const k = i / (count - 1), wide = half * (1.2 - 0.6 * k + (i === count - 2 ? 0.3 : 0)) * between(0.88, 1.1);
			boulder(x, i * each + each * 0.5, wide, each * 0.6, { kind: 4, lean: between(-0.07, 0.07), soft: 0.6 });
			x = at + between(-0.22, 0.22) * half;
		}
	};
	/** Large soft planes for the face of a landmark: which of the three near tones a place has; `side` is how far east of its middle, -1..1. */
	const planes = (at: number, wide: number, high: number, count: number) => {
		const seeds = Array.from({ length: count }, () => ({ x: at + between(-wide, wide), up: between(-0.05, 1.05) * high, tone: random(), long: between(0.6, 1.4), lean: between(-0.8, 0.8) }));
		const bend = [ridge(random, [[46, 12], [131, 5]]), ridge(random, [[53, 12], [149, 5]])];
		return (x: number, up: number, side: number) => {
			const u0 = x + bend[0](up * 1.1 + x * 0.4) - 8.5, v0 = up + bend[1](x * 1.1 + up * 0.3) - 8.5;
			let best = 1e9, tone = 0.5;
			for (const p of seeds) {
				const ex = u0 - p.x, ey = v0 - p.up, u = ex * Math.cos(p.lean) + ey * Math.sin(p.lean), v = ey * Math.cos(p.lean) - ex * Math.sin(p.lean), d = (u / p.long) ** 2 + (v * p.long) ** 2;
				if (d < best) { best = d; tone = p.tone; }
			}
			// the light comes from the west
			tone -= side * 0.3;
			return tone > 0.72 ? 1 : tone < 0.32 ? 3 : 2;
		};
	};
	/** `of`: how far a shape goes to one side at each tenth of its height */
	const profile = (of: readonly number[], k: number) => { const v = Math.max(0, Math.min(of.length - 1.001, k * (of.length - 1))), i = Math.floor(v); return of[i] + (of[i + 1] - of[i]) * (v - i); };
	/** one mountain standing alone: broad below, cut away under its western brow, and broken into teeth along the top */
	const crag = (at: number, high: number) => {
		const face = planes(at, 62, high, 26), west = ridge(random, [[80, 6], [190, 3]]), east = ridge(random, [[74, 6], [170, 3]]);
		run(0, high, (up) => {
			const k = up / high, brow = k < 0.66 ? profile([64, 50, 41, 36, 35, 39, 46, 54], k / 0.66) : profile([20, 17, 14, 13], (k - 0.66) / 0.34), back = profile([68, 57, 48, 42, 37, 33, 30, 27, 25, 23, 21], k);
			const x0 = -brow + west(up) - 4.5, x1 = back - east(up) + 4.5;
			run(x0, x1, (dx) => {
				// the teeth: three of them, none as high as the next, with narrow clefts between
				if ((dx < -4 && k > 0.87) || (k > 0.79 && Math.abs(dx + 4 - k * 3) < 1.6) || (k > 0.86 && Math.abs(dx - 9 + k * 2) < 1.2) || (dx > 8 && k > 0.94 + 0.02 * Math.sin(dx))) return;
				// deep shade in the hollow under the brow
				dab(at + dx, up, k > 0.28 && k < 0.56 && dx < x0 + 5 + 12 * Math.sin(((k - 0.28) / 0.28) * Math.PI) ? 3 : face(at + dx, up, (dx - (x0 + x1) / 2) / 60));
			});
		});
		// a block that has slid half off the brow
		boulder(at - 36, high * 0.71, 10, 5, { lean: -0.2 });
	};
	/** a sword as tall as a mountain, driven into the land by somebody long gone: leaning, notched, one arm of the guard broken short */
	const blade = (at: number, high: number, lean: number) => {
		const worn = ridge(random, [[90, 3], [230, 2]]);
		run(0, high, (up) => {
			const k = up / high, x = at + lean * up, bite = worn(up) - 2.2;
			if (k < 0.64) {
				// the blade: a pale edge, a dark groove down the middle, the far half in shade
				const half = 8.6 - k * 1.4, notch = (Math.floor(up / 3) * 7) % 11 === 3 ? 2.6 : 0;
				run(-half + Math.max(0, bite) * 0.5, half - Math.max(0, -bite) * 0.5 - notch, (dx) => dab(x + dx, up, Math.abs(dx) < 1.3 && k < 0.58 ? 3 : dx < -half * 0.45 ? 1 : dx > half * 0.5 ? 3 : 2));
			} else if (k < 0.71) {
				const droop = Math.abs(k - 0.675) * 60;
				run(-25 + droop, 15 - droop * 0.6 - Math.max(0, bite), (dx) => dab(x + dx, up - Math.abs(dx) * 0.05, k > 0.688 ? 1 : k < 0.655 ? 3 : 2));
			} else if (k < 0.92) run(-4, 4, (dx) => dab(x + dx, up, Math.floor((up + dx * 0.8) / 4) % 2 ? 3 : dx < 0 ? 1 : 2));
			else { const r = 7.4, y = (k - 0.96) * high, w = Math.sqrt(Math.max(0, r * r - y * y * 1.6)); run(-w, w, (dx) => dab(x + dx, up, dx + y * -0.8 < -1.5 ? 1 : dx - y > 4 ? 3 : 2)); }
		});
	};
	/** a steep mountain that rises in steps, broad at its foot, up to a thin needle: every step juts out a little, its edges broken */
	const spire = (at: number, half: number, high: number) => {
		const ragged = ridge(random, [[110, 5], [270, 3]]), fine = ridge(random, [[520, 2.4]]), fold = ridge(random, [[50, 14], [130, 6]]);
		/** one step, `from` its foot, `wide` to each side of `middle` */
		const step = (middle: number, from: number, tall: number, west: number, east: number) => run(0, tall, (y) => {
			const batter = (tall - y) * 0.3, rough = (v: number) => (ragged(v) - 4) * 0.55 + fine(v) - 1.2;
			run(-west - batter + rough(from + y * 1.5), east + batter - rough(from * 2 + y * 1.5), (dx) => {
				const fall = (fold(from * 1.2 + y) - 10) * Math.min(1, (west + east) / 44);
				// the ledge catches the light on the west and throws a shade on the east
				dab(middle + dx, from + y, y > tall - 1.4 ? (dx < fall ? 1 : 2) : dx > fall + west * 0.18 ? 3 : dx < fall - west * 0.45 ? 1 : 2);
			});
		});
		for (let up = 0, tier = between(9, 14); up < high; tier = between(6, 14) * (1.15 - 0.6 * (up / high))) {
			// a tier is as wide as the mountain is at its middle: a ledge above, a short sheer face below it
			const k = (up + tier / 2) / high, wide = k > 0.9 ? 1.8 : half * (1 - k / 0.93) ** 1.35 + 2.6, tall = Math.min(tier, high - up);
			step(at, up, tall, wide * between(0.82, 1.2), wide * between(0.82, 1.2));
			// a lesser tooth stands up from a ledge now and then
			if (k > 0.2 && k < 0.66 && random() < 0.55) {
				const side = random() < 0.5 ? -1 : 1, x = at + side * wide * between(0.66, 0.86), teeth = between(9, 17);
				for (let y = 0, w = between(3, 4.6); y < teeth; y += 4, w *= 0.74) step(x, up + tall - 2 + y, Math.min(4, teeth - y), w, w);
			}
			up += tier;
		}
	};
	/** a length of a high old bridge, broken off at both ends: round arches on slim piers, `from`..`to`, its road at `high` */
	const arcade = (from: number, to: number, high: number, bay: number) => {
		const worn = ridge(random, [[120, 4], [260, 3]]), bays = Math.round((to - from) / bay), pier = 6.5;
		run(from - 13, to + 13, (x) => {
			const out = Math.max(from - pier - x, x - to - pier, 0), k = (((x - from) % bay) + bay) % bay, near = Math.min(k, bay - k), open = bay / 2 - pier;
			// the road breaks off in the air, and a parapet stone is missing here and there
			const top = high + (Math.floor((x - from) / 7) % 5 === 2 ? -2.5 : 0) - out * 0.35, foot = out > 0 ? high - 9 + out * 0.7 + worn(x) * 0.5 : near <= pier ? 0 : high - 9 - open + Math.sqrt(Math.max(0, open * open - (bay / 2 - near) ** 2));
			run(foot, top, (up) => dab(x, up, up > high - 6.5 && up < high - 4.5 ? 3 : up > high - 4.5 ? (up > top - 1.2 ? 1 : 2) : near <= pier && k < bay / 2 && k > pier * 0.35 ? 3 : 2));
		});
		// the piers stand on broader feet, with a ledge where the arch springs
		for (let i = 0; i <= bays; i++) {
			const x = from + i * bay;
			run(-pier - 1.5, pier + 1.5, (dx) => { run(high - 11 - bay / 2 + pier, high - 9 - bay / 2 + pier, (up) => dab(x + dx, up, dx < 0 ? 1 : 3)); });
			run(-pier - 3, pier + 3, (dx) => run(0, 26 - worn(x + dx) * 0.8, (up) => dab(x + dx, up, dx > pier * 0.3 ? 3 : 2)));
		}
	};
	/** a stone set on end by hands: one block, its corners worn, `lean` out of the plumb; `up` off the ground */
	const block = (at: number, half: number, high: number, { lean = 0, up = 0 }: { lean?: number; up?: number } = {}) => {
		const west = ridge(random, [[90, 3], [210, 2]]), east = ridge(random, [[100, 3], [230, 2]]), brow = ridge(random, [[120, 5]]), fold = ridge(random, [[60, 6]]);
		run(0, high, (y) => {
			const k = y / high, round = Math.max(0, 3 - (high - y)) + (up ? Math.max(0, 2.5 - y) : 0), wide = half * (1.06 - 0.16 * k);
			run(-wide + west(up + y) - 2.5 + round, wide - east(up + y) + 2.5 - round, (dx) => {
				if (y > high - brow(at + dx) * 0.6) return;
				dab(at + lean * y + dx, up + y, dx > wide * 0.35 + fold(y) - 3 ? 3 : dx < -wide * 0.62 || y > high - 3.5 ? 1 : 2);
			});
		});
	};
	/** heaps of round boulders with light tops: as high as a man on a horse, and between two of them the land behind is seen */
	const heaps = (count: number, foot: (x: number) => number, grey = false) => {
		const roll = ridge(random, [[7, 1], [19, 0.6]]);
		for (const x of spread(count)) {
			const size = (0.72 + 0.36 * roll(x)) * (grey ? 0.8 : 1), wide = between(24, 38) * size;
			for (const [row, across] of [[2, 2], [1, 3], [0, 5]] as const) for (let k = 0; k < across; k++) {
				const u = (k / (across - 1)) * 2 - 1, r = between(8, 12.5) * size, at = x + u * wide * (1 - row * 0.32) + between(-3, 3);
				boulder(at, foot(at) + 2 + row * 9.5 * size, r * between(1.15, 1.5), r, { joint: true, lean: between(-0.2, 0.2), grey });
			}
		}
	};
	/** round bushes in the second colour */
	const bushes = (count: number, up: number, size = 1, kind = 4) => {
		for (const x of spread(count)) for (let k = 0; k < 4; k++) boulder(x + k * between(4, 7) * size, up + (k % 3) * 2 * size, between(5, 8) * size, between(4, 6.5) * size, { kind, soft: 2.8 });
	};
	return { mask, paint, put, dab, run, column, between, land, away, spread, tallest, boulder, slabs, crag, blade, spire, arcade, block, heaps, bushes, snag, valley };
}
type Carver = ReturnType<typeof carve>;

/**
 * Where the one great landmark of an island stands on the far strip: behind the camp, between the hall and the smithy, so that neither
 * the hall of any level nor the banner and the tower hide it from whoever stands at the door.
 */
const LANDMARK = 470;
// the five lands: the far mountains with the landmark, then the nearer hills. Everything round the landmark is low and quiet.
const SHAPES: ((c: Carver, random: () => number) => void)[][] = [
	[ // green shore: long soft hills with round trees on them, and a great sword nobody remembers
		(c, random) => {
			const domes = c.spread(8).map((x) => ({ x, h: c.between(26, 50), r: c.between(110, 190) })), rough = ridge(random, [[17, 6], [61, 2]]);
			const top = c.tallest(domes, (d, x) => d.h * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, c.away(x, d.x) / d.r))));
			c.land((x) => 14 + top(x) + rough(x));
			c.blade(LANDMARK - 8, 126, 0.12);
			// the ground has risen round it since
			c.boulder(LANDMARK, 16, 34, 26, { kind: 0 });
		},
		(c, random) => {
			const domes = c.spread(12).map((x) => ({ x, h: c.between(18, 42), r: c.between(60, 110) }));
			const crest = c.tallest(domes, (d, x) => d.h * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, c.away(x, d.x) / d.r)))), top = (x: number) => crest(x) * c.valley(x);
			c.land((x) => 12 + top(x));
			// the wood stands in groups, with bare grass between them; the crowns behind are the darker ones
			const grown = ridge(random, [[13, 1], [37, 0.5]]);
			for (const back of [true, false]) for (let x = 0; x < W; x += back ? 6 : 9) if (grown(x) > (back ? 0.62 : 0.78)) {
				const r = c.between(4.5, 8.5);
				c.boulder(x + c.between(-3, 3), 10 + top(x) + r * (back ? 1.2 : 0.4), r, r * c.between(0.85, 1.05), { kind: back ? 3 : 0, soft: 2 });
			}
			c.heaps(4, (x) => 6 + top(x) * 0.7, true);
		},
	],
	[ // quarry hills: one great leaning crag, slim stacks of slabs round it, and heaps of blue boulders in front
		(c, random) => {
			const low = ridge(random, [[9, 9], [31, 5]]);
			c.crag(LANDMARK, 116);
			for (const [at, half, high] of [[92, 18, 58], [146, 13, 38], [262, 17, 62], [306, 12, 36], [374, 14, 46], [572, 13, 42], [640, 18, 60], [742, 20, 66], [790, 13, 38], [900, 17, 54], [1000, 15, 46]] as const) c.slabs(at, half, high);
			// the foot of it all is one low swell of the same stone as the slabs
			for (let x = 0; x < W; x += 9) c.boulder(x, low(x) * 0.7, c.between(9, 16), 9 + low(x) * 0.9, { kind: 6, soft: 0.8 });
		},
		(c) => {
			c.land(() => 9);
			c.bushes(12, 14);
			c.heaps(12, () => 9);
			for (const x of c.spread(16)) c.boulder(x, 9, c.between(5, 9), c.between(4, 6), { joint: true });
			c.bushes(6, 9);
		},
	],
	[ // pine ridge: a few steep mountains in steps, far apart, each with a needle on its top; round bushes at their feet
		(c, random) => {
			const low = ridge(random, [[7, 12], [23, 5]]);
			c.spire(LANDMARK, 90, 124);
			c.spire(LANDMARK - 190, 66, 88);
			c.spire(LANDMARK + 208, 76, 102);
			c.spire(20, 62, 78);
			c.spire(880, 70, 90);
			c.land((x) => 8 + low(x));
			for (let x = 0; x < W; x += 11) c.boulder(x, low(x) * 0.8, c.between(10, 17), 10 + low(x) * 0.8, { kind: 4, soft: 1.6 });
		},
		(c) => {
			c.land(() => 9);
			c.bushes(16, 13, 1.15);
			c.heaps(8, () => 9);
			c.bushes(9, 9);
		},
	],
	[ // iron thicket: what is left of a high old bridge, two lengths of it with a gap between, stacks and boulders low before it
		(c, random) => {
			const low = ridge(random, [[11, 9], [37, 5]]);
			c.arcade(LANDMARK - 214, LANDMARK - 76, 92, 46);
			c.arcade(LANDMARK - 6, LANDMARK + 178, 92, 46);
			c.arcade(906, 998, 78, 46);
			for (const [at, half, high] of [[30, 14, 40], [120, 16, 48], [LANDMARK - 40, 14, 44], [LANDMARK + 226, 17, 52], [LANDMARK + 270, 12, 32], [846, 14, 42]] as const) c.slabs(at, half, high);
			for (let x = 0; x < W; x += 10) c.boulder(x, low(x) * 0.8, c.between(10, 17), 11 + low(x), { kind: 6, soft: 1.4 });
		},
		(c, random) => {
			c.land(() => 9);
			c.bushes(9, 12);
			c.heaps(10, () => 9);
			for (let x = 40; x < W; x += 90 + Math.floor(random() * 90)) c.snag(x, 14, Math.floor(c.between(16, 26)));
			c.bushes(4, 9);
		},
	],
	[ // last crown: stones set on end long ago, one of them leaning, and a gate of two with a slab across
		(c, random) => {
			const low = ridge(random, [[9, 9], [29, 5]]);
			c.block(LANDMARK - 24, 11, 84);
			c.block(LANDMARK + 25, 12.5, 82);
			c.block(LANDMARK + 2, 47, 17, { up: 80, lean: 0.04 });
			c.block(LANDMARK - 176, 13, 88);
			c.block(LANDMARK - 134, 10, 58);
			c.block(LANDMARK + 128, 11, 86, { lean: 0.26 });
			c.block(LANDMARK + 238, 14, 64);
			c.block(60, 12, 72);
			c.block(108, 9, 44, { lean: -0.16 });
			c.block(868, 13, 80);
			c.block(930, 10, 52);
			for (let x = 0; x < W; x += 12) c.boulder(x, low(x) * 0.7, c.between(12, 20), 9 + low(x) * 0.8, { kind: 4, soft: 1.2 });
		},
		(c) => {
			c.land(() => 9);
			c.bushes(8, 11);
			c.heaps(8, () => 9);
			for (const x of c.spread(12)) c.boulder(x, 9, c.between(5, 9), c.between(4, 6), { joint: true });
			c.bushes(6, 9);
		},
	],
];

const channels = (n: number) => [n >> 16, (n >> 8) & 255, n & 255];
/** What a season does to the rock of an island: the colour its lit, middle and shaded faces go to, and how far on the far mountains and on the hills. */
const TURN: Partial<Record<Season, { to: readonly [number, number, number, number]; /** by island */ far: readonly number[]; near: readonly number[] }>> = {
	spring: { to: [0x9cc46a, 0x74a65c, 0x4f8156, 0xb4d67c], far: [0.12, 0.02, 0.05, 0, 0], near: [0.4, 0.06, 0.05, 0.05, 0.03] },
	autumn: { to: [0xd09a50, 0xa8743e, 0x74503c, 0xe0b25e], far: [0.22, 0.03, 0.03, 0.05, 0.03], near: [0.78, 0.1, 0.1, 0.12, 0.08] },
	winter: { to: [0xe9f1f9, 0xb7c8db, 0x7d92ae, 0xffffff], far: [0.6, 0.5, 0.55, 0.42, 0.3], near: [0.86, 0.78, 0.78, 0.62, 0.42] },
};
/** The four colours of a row of far land in a season: lit, middle, shade, second. */
export function rockTones(island: number, season: Season, near: boolean): number[][] {
	const n = biomeIndex(island), rock: Rock = biomeOf(n).rock, turn = TURN[season];
	const own = near ? [...rock.near, rock.nearSecond] : [...rock.far, rock.farSecond];
	const by = turn ? (near ? turn.near : turn.far)[n - 1] : 0;
	return own.map((c, i) => {
		const a = channels(c);
		// the grey stones on the green hills know no season but the snow
		if (!turn || !by || (n === 1 && near && i === 3 && season !== "winter")) return a;
		// snow makes things lighter, leaves only change their colour
		const b = season === "winter" ? channels(turn.to[i]) : hueTowards(rgb(c), turn.to[i], 1).map((v) => v * 255);
		return a.map((v, k) => Math.round(v + (b[k] - v) * by));
	});
}
/**
 * The far land of an island as raw pixels, two rows: the far one with its landmark and the nearer hills. Flat shapes in three near tones;
 * the second colour of the island is its bushes, its slabs or its snow.
 */
export function mountainPixels(island: number, season: Season = "summer"): Uint8ClampedArray {
	const n = biomeIndex(island);
	const pixels = new Uint8ClampedArray(WIDE * HIGH * 2 * 4);
	for (let row = 0; row < 2; row++) {
		const random = seeded(41 + row * 56 + n * 977);
		const c = carve(random);
		SHAPES[n - 1][row](c, random);
		const { mask, paint } = c, [lit, middle, shade, second] = rockTones(n, season, row === 1), darker = (tone: number[], by: number) => tone.map((v) => Math.round(v * by));
		const by = [middle, lit, middle, shade, second, darker(shade, 0.74), darker(second, 0.86), darker(second, 1.12).map((v) => Math.min(255, v)), darker(second, 0.62)];
		for (let col = 0; col < WIDE; col++) for (let line = 0, down = 0; line < HIGH; line++) {
			const at = line * WIDE + col;
			if (!mask[at]) { down = 0; continue; }
			// bare land is paler along its crest and nowhere else; the last rows are drawn again and again below the strip: one tone
			const own = paint[at], crest = n === 1 ? 4 + 3 * Math.sin(col * STEP * 0.05) : 2;
			const colour = (HIGH - 1 - line) * STEP < 4 ? middle : own || down >= crest ? by[own] : lit;
			pixels.set([colour[0], colour[1], colour[2], 255], (at + row * HIGH * WIDE) * 4);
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
/** the heads of the meadow: cornflower, poppy, daisy, buttercup, all muted; by autumn they have gone to seed */
const HEADS = ["#6f86c4", "#b85a48", "#e4e0d0", "#d8bc58"], SEEDS = ["#b9a06a", "#a8854e", "#cdbd92", "#9c7a44"];
/** how many kinds of tuft are plain grass; the flowering ones follow them */
export const GRASS_KINDS = 8;
/** Tufts of the foreground: [kind][bend]. Tall kinds come first, the flowering ones last. */
export function grass(season: Season): Texture[][] {
	const random = seeded(311);
	const tones = GRASS[season] ?? GRASS.summer;
	const plain = Array.from({ length: GRASS_KINDS }, (_, kind) => {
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
	const flowering = HEADS.map((_, kind) => {
		const stems = Array.from({ length: 3 + Math.floor(random() * 2) }, (__, n) => ({ x: 3 + n * 3 + random() * 2, h: 5 + random() * 4, lean: (random() - 0.5) * 3, wide: random() < 0.6 ? 2 : 1 }));
		return GRASS_BENDS.map((bend) => {
			const [canvas, ctx] = sheet(px(18), px(14));
			for (const b of stems) {
				const high = Math.round(b.h * PIX), at = (up: number) => Math.round((b.x + b.lean * up * up) * PIX + bend * up ** 1.6 * (b.h / 8));
				ctx.fillStyle = tones[1];
				for (let y = 0; y < high; y++) ctx.fillRect(at(y / high), canvas.height - 1 - y, 1, 1);
				ctx.fillStyle = (season === "autumn" ? SEEDS : HEADS)[kind];
				ctx.fillRect(at(1), canvas.height - 1 - high, season === "autumn" ? 1 : b.wide, b.wide);
			}
			return textureOf(canvas);
		});
	});
	return [...plain, ...flowering];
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
