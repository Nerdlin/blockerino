// The brush of every effect in the Siege: small pictures drawn the way a pixel artist draws them, as raw pixels. Everything
// has a direction and a sharp end: fire is tongues, smoke is strokes that curl and break, dust is a torn wedge flying off the
// ground, a blow is a ragged star. Never a round puff: stamped side by side they look like cauliflower. Nothing is ever half
// transparent either; it thins out, falls to crumbs and is gone.
// Sizes are asked for in pixels of the grid; what winds or trembles does so by sixths of a cell (PIX), so a finer grid
// shows the same stroke with a finer edge.
// Pure: no canvas and no clock, so the shapes are tested, and scripts/bake-fire.mjs makes files of the same art.

import { PIX, px } from "./grid";

export type Ink = readonly [number, number, number];
/** A strip of frames, `w` x `h` each, side by side. */
export type Strip = { w: number; h: number; frames: number; data: Uint8ClampedArray };

export const seeded = (seed: number) => {
	let s = (seed * 7919 + 13) % 2147483647 || 1;
	return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
const ink = (hex: number): Ink => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** From the hottest to the coldest. The last two are the smoke the fire turns into. */
export const RAMPS = {
	fire: [0xfffbe0, 0xffe88a, 0xffbe3c, 0xfb8420, 0xe04c16, 0xa82a18, 0x6a1a1c, 0x3a141c, 0x1f0d16].map(ink),
	/** the fire of a portal: violet where the other is red */
	rift: [0xfff6e0, 0xffd890, 0xff9a4a, 0xf0567a, 0xb93cc4, 0x7a2aa4, 0x4a1c70, 0x2c1448, 0x190c2c].map(ink),
	/** the light of the horse of fire */
	gold: [0xffffff, 0xfff6c8, 0xffe27a, 0xf8bc3a, 0xd28a24, 0x94581e].map(ink),
};
/** Three tones of matter, lit first; white ones take their colour from the sprite's tint. */
export const MATTER = {
	pale: [0xffffff, 0xd6d6d6, 0xa6a6a6].map(ink),
	soot: [0x5a4a50, 0x3c3038, 0x261e28].map(ink),
};

const strip = (w: number, h: number, frames: number): Strip => ({ w, h, frames, data: new Uint8ClampedArray(w * frames * h * 4) });
function put(s: Strip, frame: number, x: number, y: number, c: Ink) {
	if (x < 0 || y < 0 || x >= s.w || y >= s.h) return;
	const i = (y * s.w * s.frames + frame * s.w + x) * 4;
	s.data[i] = c[0]; s.data[i + 1] = c[1]; s.data[i + 2] = c[2]; s.data[i + 3] = 255;
}
const solid = (s: Strip, frame: number, x: number, y: number) => x >= 0 && y >= 0 && x < s.w && y < s.h && s.data[(y * s.w * s.frames + frame * s.w + x) * 4 + 3] > 0;

/** A pixel with nobody beside it, or a hole of one pixel, is a slip of the hand. */
function tidy(s: Strip, frame: number) {
	const drop: number[] = [];
	for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
		if (!solid(s, frame, x, y)) continue;
		let near = 0;
		for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (solid(s, frame, x + dx, y + dy)) near++;
		if (!near) drop.push((y * s.w * s.frames + frame * s.w + x) * 4 + 3);
	}
	for (const i of drop) s.data[i] = 0;
}

/**
 * A tongue of fire that flies to the right and drags its body behind it: a sharp tip, a white heart, a red skin. It shoots
 * out, is drawn thin and tears into strokes.
 */
export function gout(long: number, tall: number, frames: number, seed: number, ramp: readonly Ink[] = RAMPS.fire): Strip {
	const s = strip(long + px(4), tall + px(6), frames), random = seeded(seed), mid = (s.h - 1) / 2;
	const licks = Array.from({ length: 5 }, (_, i) => ({ y: (i / 4 - 0.5) * tall * 0.62, long: 0.55 + random() * 0.45, wide: 0.5 + random() * 0.5, at: random() * 6 }));
	const torn = Array.from({ length: s.h }, () => random());
	for (let f = 0; f < frames; f++) {
		const t = (f + 0.5) / frames, tail = clamp01((t - 0.3) / 0.7) * 0.92, tip = 0.4 + 0.6 * Math.min(1, t * 2.4);
		for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
			const u = x / long;
			let deep = -1;
			for (const l of licks) {
				const reach = tip * l.long + (l === licks[2] ? tip * (1 - l.long) : 0);
				if (u > reach || u < tail * (0.5 + 0.5 * l.long)) continue;
				const k = (u - tail * 0.6) / Math.max(0.05, reach - tail * 0.6), body = Math.max(0, Math.sin(Math.min(1, 0.22 + 0.78 * k) * Math.PI)) ** 0.8;
				const half = tall * 0.36 * l.wide * body * (1 - 0.72 * t), side = Math.abs(y - mid - l.y * (1 - 0.55 * u) - Math.sin(u * 7 + l.at + t * 9) * 1.1 * PIX) / Math.max(0.45, half);
				if (side < 1 && half > 0.4) deep = Math.max(deep, 1 - side);
			}
			if (deep < 0 || (t > 0.62 && (torn[y] + x / PIX * 0.137) % 1 < (t - 0.62) * 1.5)) continue;
			const heat = 0.32 + 0.72 * deep + 0.22 * u - 0.95 * t ** 1.3;
			put(s, f, x + 1, y, ramp[Math.round((1 - clamp01(heat)) * (ramp.length - 2))]);
		}
		tidy(s, f);
	}
	return s;
}

/** A stroke of smoke, as a pen would draw it: it winds upwards, thick at first, then thin, broken, and gone. */
export function wisp(high: number, frames: number, seed: number, tones: readonly Ink[] = MATTER.pale): Strip {
	const random = seeded(seed), wide = Math.max(5, Math.round(high * 0.62)), s = strip(wide, high, frames), at = random() * 6, turn = 0.7 + random() * 0.6;
	for (let f = 0; f < frames; f++) {
		const t = (f + 0.5) / frames, head = high * (0.3 + 0.7 * Math.min(1, t * 1.6)), foot = high * clamp01((t - 0.28) / 0.72) * 0.95;
		for (let up = Math.floor(foot); up < head; up++) {
			const k = (up - foot) / Math.max(1, head - foot), sway = Math.sin(up / PIX * 0.36 * turn + at + t * 2.2) * wide * 0.27 * (0.4 + up / high);
			// the pen presses hardest in the middle of a stroke
			const press = Math.max(0, Math.sin(k * Math.PI)) * high * 0.11 * (1 - 0.6 * t) + 0.5 * PIX;
			if (t > 0.5 && (up * 5 + f * 3) % 7 < (t - 0.5) * 9) continue;
			const x0 = wide / 2 + sway;
			for (let x = Math.round(x0 - press); x <= Math.round(x0 + press - 0.6); x++) put(s, f, x, high - 1 - up, tones[x < x0 - press * 0.3 ? 0 : x > x0 + press * 0.45 ? 2 : 1]);
		}
		tidy(s, f);
	}
	return s;
}

/** Earth thrown up to the right by a hoof, a stone or a falling wall: a torn wedge that leaves the ground, flies apart and rains down. */
export function scuff(long: number, high: number, frames: number, seed: number, tones: readonly Ink[] = MATTER.pale): Strip {
	const s = strip(long + px(4), high + px(3), frames), random = seeded(seed), foot = s.h - 1, count = Math.max(4, Math.round(long / PIX / 3.2));
	const jets = Array.from({ length: count }, (_, i) => ({ x: i / count, up: (0.35 + 0.65 * random()) * (0.45 + 0.55 * Math.sin(((i + 0.8) / count) * Math.PI)), lean: 0.3 + random() * 0.9, w: (random() < 0.4 ? 2 : 1) * PIX }));
	for (let f = 0; f < frames; f++) {
		const t = (f + 0.5) / frames, rise = Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62), gone = clamp01((t - 0.35) / 0.65);
		for (const [i, j] of jets.entries()) {
			const top = j.up * high * rise, from = top * gone;
			for (let y = Math.floor(from); y < top; y++) {
				// it frays from the ground up
				if (gone > 0.2 && (y * 3 + i * 5 + f) % 6 < gone * 5) continue;
				const x = (0.1 + 0.62 * j.x) * long * (0.55 + 0.45 * t) + (y / Math.max(1, high)) * j.lean * long * 0.36 * (0.5 + t);
				const thick = Math.max(1, Math.round((j.w + 1.6 * PIX * (1 - y / Math.max(1, top))) * (1 - gone * 0.7)));
				for (let k = 0; k < thick; k++) put(s, f, Math.round(x) + k, foot - y, tones[y > top - 2 ? 0 : k === thick - 1 && thick > 1 ? 2 : 1]);
			}
		}
	}
	return s;
}

/**
 * A tongue of flame standing on the middle of its foot. The heart is bright and low, the rim is red, the top leans with the
 * wind (`lean`, pixels to the right at the tip) and tears off in rags; over it a few strokes of black smoke. It loops.
 */
export function flame(w: number, h: number, frames: number, seed: number, { ramp = RAMPS.fire as readonly Ink[], lean = 0, soot = true, tongues = 1 } = {}): Strip {
	const top = soot ? Math.round(h * 0.45) : 0, s = strip(w + Math.abs(lean) * 2 + px(4), h + top, frames), random = seeded(seed), foot = s.h - 1, mid = (s.w - 1) / 2;
	const parts = Array.from({ length: tongues }, (_, i) => ({
		x: tongues === 1 ? 0 : ((i + 0.5) / tongues - 0.5) * w * 0.8, h: h * (tongues === 1 ? 1 : 0.62 + random() * 0.38), w: (w / (tongues === 1 ? 1 : tongues * 0.62)) / 2, at: random(), sway: 0.8 + random() * 0.5,
	}));
	const rags = Array.from({ length: 2 + tongues }, () => ({ at: random(), x: (random() - 0.5) * w * 0.5, size: random() }));
	for (let f = 0; f < frames; f++) {
		const t = f / frames;
		const bend = (up: number, own: number, sway: number) => lean * up ** 1.4 + Math.sin((own + t - up * 0.9) * Math.PI * 2) * sway * up * Math.max(PIX, w * 0.13);
		if (soot) for (const [i, r] of rags.entries()) {
			// a stroke of smoke: born at the tip, thinner as it goes
			const k = (r.at + t) % 1, y = foot - h * 0.72 - k * (top + h * 0.2), long = Math.max(1, Math.round((1 - k) * (2 * PIX + r.size * h * 0.16)));
			for (let n = 0; n < long; n++) {
				const up = (foot - y + n) / h, x = Math.round(mid + r.x * (1 - k * 0.4) + bend(up, r.at, 1.4));
				put(s, f, x, Math.round(y) - n, i % 2 ? MATTER.soot[2] : MATTER.soot[1]);
				if (k < 0.45 && n % 2 === 0) put(s, f, x + 1, Math.round(y) - n, MATTER.soot[2]);
			}
		}
		for (const p of parts) {
			// it leaps and falls back
			const high = p.h * (0.8 + 0.2 * Math.sin((p.at + t) * Math.PI * 2) + 0.08 * Math.sin((p.at * 3 + t * 2) * Math.PI * 2));
			for (let y = 0; y < high; y++) {
				const up = y / high;
				// full just over the foot, drawn out to a point
				const half = p.w * (up < 0.22 ? 0.72 + 1.27 * up : (1 - (up - 0.22) / 0.78) ** 1.15) * (1 + 0.3 * Math.sin((p.at + t * 2 - up * 1.7) * Math.PI * 2) * Math.min(1, up * 3));
				if (half < 0.35) continue;
				const x0 = mid + p.x + bend(up, p.at, p.sway);
				for (let x = Math.ceil(x0 - half); x <= x0 + half; x++) {
					const side = Math.abs(x - x0) / Math.max(0.5, half), cold = side ** 1.6 * 0.62 + up * 0.62;
					put(s, f, x, foot - y, ramp[cold < 0.24 ? 1 : cold < 0.46 ? 2 : cold < 0.74 ? 3 : cold < 1 ? 4 : 5]);
				}
			}
			// a smaller tongue climbs one side, then the other
			const climb = (p.at * 5 + t * 2) % 1, side = Math.floor(p.at * 5 + t * 2) % 2 ? 1 : -1, small = p.w * 0.42, from = high * climb * 0.62;
			if (p.w > 2.4 * PIX) for (let y = 0; y < high * 0.36; y++) {
				const up = (from + y) / high, half = small * (1 - y / (high * 0.36)), x0 = mid + p.x + bend(up, p.at, p.sway) + side * (p.w * (1 - up * 0.75) + y * 0.16);
				for (let x = Math.ceil(x0 - half); x <= x0 + half; x++) if (!solid(s, f, x, foot - Math.round(from + y))) put(s, f, x, foot - Math.round(from + y), ramp[climb < 0.35 ? 3 : 4]);
			}
			// a rag torn off the tip
			const k = (p.at + t * 2) % 1;
			if (k < 0.6) {
				const y = foot - Math.round(high + k * h * 0.22), x = Math.round(mid + p.x + bend(1 + k * 0.3, p.at, p.sway)), c = ramp[k < 0.25 ? 3 : 4];
				put(s, f, x, y, c); put(s, f, x, y - 1, c);
				if (w > px(7) && k < 0.35) { put(s, f, x + 1, y, c); put(s, f, x + 1, y + 1, c); }
			}
		}
	}
	return s;
}

/** Breath in cold air: a curl that opens, breaks into dots and is gone. White, for the tint. */
export function curl(frames = 8): Strip {
	const s = strip(17, 12, frames), white = MATTER.pale[0], grey = MATTER.pale[1];
	const SHAPES: readonly (readonly string[])[] = [
		["##"], [".##", "##."], ["..##.", ".#..#", "##.#."], ["...##..", ".##..#.", "#...##.", ".#.....", "..###.."], ["..###..#", ".#...#..", "#....#..", "#..##..#", ".#...##."], ["..##...#.", ".#...#...", "#.....#..", "...#...#.", ".#..##..."], ["#...##...", "......#..", ".#......#", "...#..#.."], ["..#....#.", ".........", ".#...#..."],
	];
	for (let f = 0; f < frames; f++) {
		const shape = SHAPES[Math.min(SHAPES.length - 1, Math.floor((f / frames) * SHAPES.length))];
		shape.forEach((row, y) => [...row].forEach((c, x) => { if (c === "#") put(s, f, x + Math.round(f * 0.8), y + 7 - Math.round(shape.length / 2), f > 5 ? grey : white); }));
	}
	return s;
}

/** A gust as it is drawn in old books: a line that runs forward and rolls itself up at the end, then lets go from the tail. */
export function gust(long: number, frames: number, seed: number): Strip {
	const random = seeded(seed), roll = px(3 + Math.floor(random() * 2)), turns = px(26), s = strip(long + roll * 2 + 2, roll * 2 + px(6), frames), y0 = s.h - 2;
	const path: [number, number][] = [];
	for (let x = 0; x < long; x++) path.push([x, y0 - Math.round(1.4 * PIX * Math.sin((x / long) * Math.PI))]);
	for (let a = 0; a < turns; a++) {
		const turn = Math.PI / 2 - (a / turns) * Math.PI * 1.75, r = roll * (1 - a / turns * 0.43);
		path.push([Math.round(long + Math.cos(turn) * r), Math.round(y0 - roll + Math.sin(turn) * r)]);
	}
	for (let f = 0; f < frames; f++) {
		const t = (f + 1) / frames, head = Math.min(path.length, Math.round(path.length * Math.min(1, t * 1.9))), tail = Math.round(path.length * clamp01((t - 0.42) / 0.58));
		for (let i = tail; i < head; i++) {
			// broken while it runs out
			if (t > 0.6 && (i * 7 + f) % 5 === 0) continue;
			put(s, f, path[i][0], path[i][1], MATTER.pale[i > head - px(5) || i < tail + px(3) ? 1 : 0]);
		}
	}
	return s;
}

/** The first blink of an explosion: a ragged star, white, then hollow. */
export function flash(r: number, frames: number, seed: number, ramp: readonly Ink[] = RAMPS.fire): Strip {
	const size = r * 2 + 3, s = strip(size, size, frames), random = seeded(seed), mid = r + 1, rays = 9 + Math.floor(random() * 4);
	const long = Array.from({ length: rays }, () => 0.55 + random() * 0.45);
	for (let f = 0; f < frames; f++) {
		const t = f / Math.max(1, frames - 1);
		for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
			const dx = x - mid, dy = y - mid, turn = ((Math.atan2(dy, dx) / Math.PI / 2 + 1) % 1) * rays, i = Math.floor(turn), side = Math.abs(turn - i - 0.5) * 2;
			const reach = r * long[i] * (1 - side ** 0.7 * 0.55) * (0.6 + 0.4 * Math.min(1, t * 2)), d = Math.hypot(dx, dy);
			if (d > reach || d < r * Math.max(0, t - 0.45) * 1.5) continue;
			put(s, f, x, y, ramp[d < reach * (0.62 - t * 0.5) ? 0 : d < reach * (0.86 - t * 0.4) ? 1 : d < reach * (1 - t * 0.25) ? 2 : 3]);
		}
		tidy(s, f);
	}
	return s;
}

/** A glint: a dot, a star of four rays, a dot. White, for the tint. */
export function glint(size: number, frames = 6): Strip {
	const s = strip(size * 2 + 1, size * 2 + 1, frames);
	for (let f = 0; f < frames; f++) {
		const long = Math.round(size * Math.sin(((f + 0.5) / frames) * Math.PI));
		put(s, f, size, size, MATTER.pale[0]);
		for (let k = 1; k <= long; k++) for (const [dx, dy] of [[k, 0], [-k, 0], [0, k], [0, -k]]) put(s, f, size + dx, size + dy, MATTER.pale[k === long && long > 1 ? 2 : 0]);
	}
	return s;
}

/** A splinter, a clod, a leaf turning over: four frames of a tumbling thing. White, for the tint. */
export function tumble(kind: "leaf" | "chip" | "clod"): Strip {
	const SHAPES = {
		leaf: [["##..", ".##+", "..+."], ["..#.", ".##.", "+#.."], [".##.", "+##+"], [".#..", ".##.", "..#.", "..+."]],
		chip: [["###+"], ["#...", ".#..", "..#.", "...+"], ["#", "#", "#", "+"], ["...#", "..#.", ".#..", "+..."]],
		clod: [[".##.", "##++", "#++-", ".+-."], [".##.", "#+++", "++--", ".--."], [".##", "#++", "+--"], ["..#.", ".##+", "#++-", ".+-."]],
	}[kind];
	const s = strip(4, 4, 4);
	SHAPES.forEach((shape, f) => shape.forEach((row, y) => [...row].forEach((c, x) => { if (c !== ".") put(s, f, x, y, MATTER.pale[c === "#" ? 0 : c === "+" ? 1 : 2]); })));
	return s;
}

/** A small bird going away: wings up, level, down and level again. White, for the tint. */
export function bird(): Strip {
	const SHAPES = [["#...#", ".#.#.", "..#+.", "....."], [".....", "##.##", "..#+.", "....."], [".....", "..#..", ".##+.", "#...#"]];
	const s = strip(5, 4, 4);
	[0, 1, 2, 1].forEach((k, f) => SHAPES[k].forEach((row, y) => [...row].forEach((c, x) => { if (c !== ".") put(s, f, x, y, MATTER.pale[c === "#" ? 0 : 1]); })));
	return s;
}

/** A broken stone turning over: flat faces, the light always from the upper left. White, for the tint. */
export function stone(r: number, seed: number): Strip {
	const size = r * 2 + 1, s = strip(size, size, 4), random = seeded(seed), sides = 6;
	const corners = Array.from({ length: sides }, (_, i) => ({ turn: ((i + 0.5 * random()) / sides) * Math.PI * 2, far: r * (0.72 + 0.32 * random()) }));
	for (let f = 0; f < 4; f++) {
		const at = corners.map((c) => [r + Math.cos(c.turn + (f * Math.PI) / 2.6) * c.far, r + Math.sin(c.turn + (f * Math.PI) / 2.6) * c.far] as const);
		for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
			// inside every side of it; the face belongs to the side it is nearest to
			let near = 1e9, tone = 1;
			for (let i = 0; i < sides; i++) {
				const [ax, ay] = at[i], [bx, by] = at[(i + 1) % sides], long = Math.hypot(bx - ax, by - ay) || 1;
				const nx = (by - ay) / long, ny = -(bx - ax) / long, inside = -((x - ax) * nx + (y - ay) * ny);
				if (inside < near) { near = inside; const light = -0.6 * nx - 0.8 * ny; tone = inside > r * 0.5 ? 1 : light > 0.25 ? 0 : light < -0.35 ? 2 : 1; }
			}
			if (near >= -0.2) put(s, f, x, y, MATTER.pale[tone]);
		}
		tidy(s, f);
	}
	return s;
}

/** Every strip the engine's effects are drawn with. The name says what it is, then its size in sixths of a cell, then which of its kind. */
export const ART = {
	gout10: () => gout(px(10), px(5), 7, 3), gout18: () => gout(px(18), px(8), 8, 5), gout30: () => gout(px(30), px(12), 9, 7), gout30b: () => gout(px(30), px(12), 9, 19), gout52: () => gout(px(52), px(19), 10, 11), gout52b: () => gout(px(52), px(19), 10, 23),
	soot9: () => wisp(px(9), 9, 2, MATTER.soot), soot16: () => wisp(px(16), 11, 4, MATTER.soot), soot30: () => wisp(px(30), 13, 6, MATTER.soot), soot30b: () => wisp(px(30), 13, 15, MATTER.soot),
	wisp7: () => wisp(px(7), 9, 3), wisp11: () => wisp(px(11), 10, 5), wisp16: () => wisp(px(16), 11, 8),
	scuff7: () => scuff(px(7), px(4), 6, 1), scuff12: () => scuff(px(12), px(6), 7, 3), scuff20: () => scuff(px(20), px(9), 8, 5), scuff34: () => scuff(px(34), px(15), 9, 7),
	curl: () => curl(), gust14: () => gust(px(14), 9, 2), gust24: () => gust(px(24), 11, 5), gust36: () => gust(px(36), 12, 9),
	flash12: () => flash(px(12), 5, 3), flash26: () => flash(px(26), 6, 5), flash60: () => flash(px(60), 7, 8),
	glint2: () => glint(px(2)), glint4: () => glint(px(4), 7),
	stone4: () => stone(px(2), 3), stone6: () => stone(px(3), 7), stone9: () => stone(px(4), 11),
	bird,
	leaf: () => tumble("leaf"), chip: () => tumble("chip"), clod: () => tumble("clod"),
	lick12: () => flame(px(7), px(12), 8, 3, { soot: false }), lick20: () => flame(px(10), px(20), 8, 5, { soot: false }), lick32: () => flame(px(15), px(32), 8, 9, { soot: false }),
	burn16: () => flame(px(16), px(13), 8, 4, { soot: false, tongues: 3 }), burn28: () => flame(px(28), px(20), 8, 6, { soot: false, tongues: 4 }),
} satisfies Record<string, () => Strip>;
export type ArtId = keyof typeof ART;
/** Strips that go round and round; the others are played once over the life of a speck. */
export const LOOPS: ReadonlySet<ArtId> = new Set(["leaf", "chip", "clod", "stone4", "stone6", "stone9", "lick12", "lick20", "lick32", "burn16", "burn28"]);
