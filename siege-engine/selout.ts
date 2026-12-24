// Selective outlining. The art came with a black line around every figure, which makes it look like a sticker on the scene.
// Here the line takes the colour of the thing it goes round, only darker. The PNG files stay as they are.

export type SelOut = {
	/** 0 leaves the black line, 1 replaces it completely */ strength: number;
	/** how much darker than its neighbours the new line is, 0..1 */ darken: number;
	/** a pixel counts as part of the line when its brightest channel is below this, 0..1 */ threshold: number;
	/** how many pixels deep a thick line may be */ width: number;
	/** how far to look for a colour */ reach: number;
	/** a black part with no colour in reach (the rod on a spire) borrows it along the line, this many steps */ spread: number;
	/** a dark pixel this close to a glowing one (an eye, a mask) is left alone; 0 switches it off */ eyes: number;
	/** how bright a pixel has to be to be an eye, 0..1 */ eyeLight: number;
};

/** Changes `d` (RGBA, w x h) in place. Returns the number of pixels it changed. */
export function selOut(d: Uint8ClampedArray, w: number, h: number, o: SelOut): number {
	if (o.strength <= 0) return 0;
	const limit = o.threshold * 255, bright = o.eyeLight * 255;
	const solid = (i: number) => d[i * 4 + 3] >= 128;
	const top = (i: number) => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
	// 0: not a line, otherwise how deep the pixel lies in it. The border of the sheet is not an edge: tiles join there.
	const depth = new Uint8Array(w * h);
	let ring: number[] = [];
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		const i = y * w + x;
		if (!solid(i) || top(i) >= limit) continue;
		if ((x > 0 && !solid(i - 1)) || (x < w - 1 && !solid(i + 1)) || (y > 0 && !solid(i - w)) || (y < h - 1 && !solid(i + w))) {
			depth[i] = 1;
			ring.push(i);
		}
	}
	const line = [...ring];
	for (let deep = 2; deep <= o.width; deep++) {
		const next: number[] = [];
		for (const i of ring) {
			const x = i % w;
			for (const n of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
				if (n < 0 || n >= w * h || depth[n] || !solid(n) || top(n) >= limit) continue;
				depth[n] = deep;
				next.push(n);
			}
		}
		for (const i of next) line.push(i);
		ring = next;
	}
	// the colour each pixel of the line borrows, before it is darkened
	const found = new Map<number, [number, number, number]>();
	const bare = new Set<number>();
	for (const i of line) {
		const x = i % w, y = (i - x) / w;
		let r = 0, g = 0, b = 0, sum = 0, eye = false;
		for (let dy = -o.reach; dy <= o.reach && !eye; dy++) for (let dx = -o.reach; dx <= o.reach; dx++) {
			const px = x + dx, py = y + dy;
			if (px < 0 || py < 0 || px >= w || py >= h) continue;
			const n = py * w + px;
			if (!solid(n)) continue;
			const light = top(n);
			if (o.eyes && light >= bright && Math.abs(dx) <= o.eyes && Math.abs(dy) <= o.eyes) { eye = true; break; }
			if (light < limit) continue;
			const weight = 1 / (dx * dx + dy * dy) ** 2;
			r += d[n * 4] * weight; g += d[n * 4 + 1] * weight; b += d[n * 4 + 2] * weight; sum += weight;
		}
		// a black thing in the middle of black things (a raven, a hole) stays black
		if (eye) continue;
		if (sum) found.set(i, [r / sum, g / sum, b / sum]);
		else bare.add(i);
	}
	let front = [...found.keys()];
	for (let step = 0; step < o.spread && front.length && bare.size; step++) {
		const next: number[] = [];
		for (const i of front) {
			const x = i % w;
			for (const n of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (bare.delete(n)) {
				found.set(n, found.get(i)!);
				next.push(n);
			}
		}
		front = next;
	}
	for (const [i, color] of found) for (let c = 0; c < 3; c++) {
		const at = i * 4 + c;
		d[at] += (color[c] * (1 - o.darken) - d[at]) * o.strength;
	}
	return found.size;
}
