// Makes pixel art chunkier without changing the image size: every k x k block becomes one flat colour (the average of its
// opaque pixels; a block that is mostly empty stays empty), so the pixels on screen are k times bigger and the detail softer.
function chunky(rgba, w, h, k = 2) {
	const out = Buffer.alloc(rgba.length);
	for (let by = 0; by < h; by += k) for (let bx = 0; bx < w; bx += k) {
		let r = 0, g = 0, b = 0, n = 0, total = 0;
		for (let y = by; y < Math.min(h, by + k); y++) for (let x = bx; x < Math.min(w, bx + k); x++) { total++; const o = (y * w + x) * 4; if (rgba[o + 3] > 127) { r += rgba[o]; g += rgba[o + 1]; b += rgba[o + 2]; n++; } }
		if (n * 2 < total || !n) continue;
		for (let y = by; y < Math.min(h, by + k); y++) for (let x = bx; x < Math.min(w, bx + k); x++) { const o = (y * w + x) * 4; out[o] = Math.round(r / n); out[o + 1] = Math.round(g / n); out[o + 2] = Math.round(b / n); out[o + 3] = 255; }
	}
	return out;
}
module.exports = { chunky };
