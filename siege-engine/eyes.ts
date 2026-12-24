// An eye of a raider is a few pixels of the art and one pixel of the grid. Averaged with the black mask round it, it went
// out on some frames of the animation. So the eyes are found once in the art and put back after the picture is reduced.

export type Eye = { /** the middle, in pixels of the art */ x: number; y: number; w: number; h: number; color: [number, number, number] };

const MIN = 3, MAX = 40;

/** Small hot spots with darkness all round: eyes. A glint on a sack has the light sack round it and is not one. */
export function findEyes(d: Uint8ClampedArray, w: number, h: number): Eye[] {
	const hot = (i: number) => d[i * 4 + 3] > 200 && d[i * 4] > 200 && d[i * 4] - d[i * 4 + 2] > 120;
	const seen = new Uint8Array(w * h);
	const eyes: Eye[] = [];
	for (let start = 0; start < w * h; start++) {
		if (seen[start] || !hot(start)) continue;
		const spot = [start];
		seen[start] = 1;
		let x0 = w, x1 = 0, y0 = h, y1 = 0, r = 0, g = 0, b = 0, rim = 0, dark = 0;
		for (let n = 0; n < spot.length; n++) {
			const i = spot[n], x = i % w, y = (i - x) / w;
			x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
			r += d[i * 4]; g += d[i * 4 + 1]; b += d[i * 4 + 2];
			for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
				const px = x + dx, py = y + dy, at = py * w + px;
				if ((!dx && !dy) || px < 0 || py < 0 || px >= w || py >= h) continue;
				if (hot(at)) {
					if (!seen[at]) { seen[at] = 1; spot.push(at); }
					continue;
				}
				rim++;
				if (d[at * 4 + 3] < 128 || Math.max(d[at * 4], d[at * 4 + 1], d[at * 4 + 2]) < 110) dark++;
			}
		}
		if (spot.length < MIN || spot.length > MAX || dark < rim * 0.6) continue;
		eyes.push({ x: (x0 + x1 + 1) / 2, y: (y0 + y1 + 1) / 2, w: x1 - x0 + 1, h: y1 - y0 + 1, color: [r / spot.length, g / spot.length, b / spot.length] });
	}
	return eyes;
}

/** Lights the eyes of the part `c` of the art in its reduced copy `d` (w x h). `keep` 0 changes nothing, 1 gives the eye its full colour. */
export function lightEyes(d: Uint8ClampedArray, w: number, h: number, eyes: Eye[], c: { x: number; y: number; w: number; h: number }, keep: number) {
	const kx = w / c.w, ky = h / c.h;
	for (const eye of eyes) {
		if (eye.x < c.x || eye.y < c.y || eye.x >= c.x + c.w || eye.y >= c.y + c.h) continue;
		const wide = Math.max(1, Math.round(eye.w * kx)), high = Math.max(1, Math.round(eye.h * ky * 0.8));
		const left = Math.round((eye.x - c.x) * kx - wide / 2), top = Math.round((eye.y - c.y) * ky - high / 2);
		for (let y = top; y < top + high; y++) for (let x = left; x < left + wide; x++) {
			const i = (y * w + x) * 4;
			if (x < 0 || y < 0 || x >= w || y >= h || d[i + 3] < 128) continue;
			for (let ch = 0; ch < 3; ch++) d[i + ch] += (eye.color[ch] - d[i + ch]) * keep;
		}
	}
}
