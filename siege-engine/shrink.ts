// Brings art down to the grid the way it would be redrawn by hand. An average of the pixels under a cell of the grid is mud:
// a colour nobody has used. Here the colours under it are parted in two groups, and the cell takes the larger one whole, so
// an outline stays an outline and a fold stays a fold.

/** RGBA in, `w` x `h` RGBA out; `solid` is the share of a cell that has to be painted for the cell to be there at all. */
export function shrink(from: Uint8ClampedArray, fw: number, fh: number, w: number, h: number, solid = 0.4): Uint8ClampedArray {
	const out = new Uint8ClampedArray(w * h * 4), rx = fw / w, ry = fh / h;
	const wide = Math.ceil(rx) + 1, high = Math.ceil(ry) + 1, tile = new Float32Array(wide * high * 3), side = new Uint8Array(wide * high);
	for (let y = 0; y < h; y++) {
		const y0 = Math.floor(y * ry + 1e-6), y1 = Math.max(y0 + 1, Math.min(fh, Math.round((y + 1) * ry)));
		for (let x = 0; x < w; x++) {
			const x0 = Math.floor(x * rx + 1e-6), x1 = Math.max(x0 + 1, Math.min(fw, Math.round((x + 1) * rx)));
			let n = 0, all = 0, low = 0, top = 0, lowest = 1e9, highest = -1;
			for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) {
				all++;
				const i = (v * fw + u) * 4;
				if (from[i + 3] < 128) continue;
				const r = from[i], g = from[i + 1], b = from[i + 2], light = r * 0.3 + g * 0.55 + b * 0.15;
				tile[n * 3] = r; tile[n * 3 + 1] = g; tile[n * 3 + 2] = b;
				if (light < lowest) { lowest = light; low = n; }
				if (light > highest) { highest = light; top = n; }
				n++;
			}
			if (!n || n / all < solid) continue;
			// the darkest and the brightest are the first two middles; two rounds settle it on so few pixels
			let ar = tile[low * 3], ag = tile[low * 3 + 1], ab = tile[low * 3 + 2], br = tile[top * 3], bg = tile[top * 3 + 1], bb = tile[top * 3 + 2], a = 0;
			for (let round = 0; round < 2; round++) {
				let sr = 0, sg = 0, sb = 0, tr = 0, tg = 0, tb = 0;
				a = 0;
				for (let k = 0; k < n; k++) {
					const r = tile[k * 3], g = tile[k * 3 + 1], b = tile[k * 3 + 2];
					const da = (r - ar) ** 2 + (g - ag) ** 2 + (b - ab) ** 2, db = (r - br) ** 2 + (g - bg) ** 2 + (b - bb) ** 2;
					side[k] = da <= db ? 1 : 0;
					if (side[k]) { sr += r; sg += g; sb += b; a++; } else { tr += r; tg += g; tb += b; }
				}
				if (a) { ar = sr / a; ag = sg / a; ab = sb / a; }
				if (n - a) { br = tr / (n - a); bg = tg / (n - a); bb = tb / (n - a); }
			}
			const i = (y * w + x) * 4, first = a > n - a;
			out[i] = first ? ar : br; out[i + 1] = first ? ag : bg; out[i + 2] = first ? ab : bb; out[i + 3] = 255;
		}
	}
	return out;
}
