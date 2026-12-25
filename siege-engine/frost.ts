/** Winter on a building: its greens and reds go quiet, and snow lies on every edge with open sky above it. */
export function frost(d: Uint8ClampedArray, w: number, h: number, depth: number) {
	const solid = (x: number, y: number) => x >= 0 && x < w && y >= 0 && y < h && d[(y * w + x) * 4 + 3] > 128;
	const caps: [number, number, number][] = [], calm = 0.13 * depth;
	const top = Array.from({ length: w }, (_, x) => { let y = 0; while (y < h && !solid(x, y)) y++; return y; });
	for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
		if (!solid(x, y)) continue;
		const i = (y * w + x) * 4;
		// lit windows keep their fire
		if (!(d[i] > 205 && d[i + 1] > 120 && d[i + 2] < d[i + 1] * 0.72)) {
			const grey = d[i] * 0.3 + d[i + 1] * 0.55 + d[i + 2] * 0.15, by = d[i + 1] > d[i] && d[i + 1] > d[i + 2] ? calm * 1.9 : calm;
			for (let c = 0; c < 3; c++) d[i + c] += (grey * [0.97, 1, 1.07][c] - d[i + c]) * by;
		}
		// the first row of a picture may be a cut, not a roof; a ledge under an eave this close stays dry
		if (y === 0 || solid(x, y - 1) || solid(x, y - 2) || solid(x, y - 3) || solid(x, y - 4)) continue;
		// snow slides off what is steep, and off a pole
		const wide = (solid(x - 1, y) || solid(x - 1, y - 1) || solid(x - 1, y + 1) ? 1 : 0) + (solid(x + 1, y) || solid(x + 1, y - 1) || solid(x + 1, y + 1) ? 1 : 0);
		const fall = y === top[x] ? Math.abs((top[x - 2] ?? y) - (top[x + 2] ?? y)) : 0;
		const wave = Math.sin(x * 1.7) + Math.sin(x * 0.61 + y);
		caps.push([x, y, Math.max(1, Math.min(depth, wide < 2 || fall > 7 ? 1 : depth - (wave < -0.6 ? 1 : 0)))]);
	}
	for (const [x, y, deep] of caps) for (let k = 0; k < deep && solid(x, y + k); k++) {
		const i = ((y + k) * w + x) * 4, tone = k === deep - 1 && deep > 1 ? [176, 197, 222] : [241, 247, 255];
		for (let c = 0; c < 3; c++) d[i + c] = tone[c];
	}
}
