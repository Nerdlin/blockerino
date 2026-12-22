// Original Blockerino ramparts. One row per finish, one column per level.
// The attackers approach from the left. The renderer mirrors the eastern wall.
const { PNG } = require("pngjs");
const fs = require("node:fs");
const palettes = [
	[0x93867d, 0xd7b778, 0x913e37],
	[0x80505a, 0xffb447, 0xd9411d],
	[0x538477, 0xb9ed97, 0x22655c],
	[0xbca785, 0xffeac1, 0x735449],
	[0x636891, 0xfac861, 0x5b3285],
	[0x6093bb, 0xc9ffff, 0x236ec8],
];
const heights = [30, 39, 46, 55, 63, 71];
const width = 96, height = 108;
const atlas = new PNG({width: width * 6, height: height * 6});
function shade(c, f) {
	return [16, 8, 0].reduce((v, k) => (v << 8) | Math.min(255, Math.round(((c >> k) & 255) * f)), 0);
}
function draw(row, col) {
	const [stone, trim, cloth] = palettes[row];
	const ink = 0x201823, wood = row === 0 ? 0x96623c : shade(stone, .88);
	const floor = height - heights[col], span = 35 + col * 5;
	function box(x, y, w, h, c) {
		for (let j = Math.max(y, 0); j < Math.min(y + h, height); j++)
			for (let i = Math.max(x, 0); i < Math.min(x + w, width); i++)
				atlas.data.writeUInt32BE((c * 256 + 255) >>> 0, 4 * ((j + row * height) * atlas.width + i + col * width));
	}
	function block(x, y, w, h, c) {
		box(x, y, w, h, ink);
		box(x + 1, y + 1, w - 2, h - 2, shade(c, .62));
		box(x + 1, y + 1, w - 4, h - 3, c);
		box(x + 1, y + 1, w - 3, 1, shade(c, 1.38));
	}
	// Stepped access, with a shadow below the wooden platform.
	for (let i = 0; i < heights[col] - 3; i += 5) {
		const x = span - 10 + Math.round(i * .54);
		block(x, floor + i + 3, 11, 6, wood);
		box(x + 1, floor + i + 5, 2, 2, trim);
	}
	for (const x of [span - 18, span - 7]) block(x, floor, 6, height - floor, wood);
	for (let i = 0; i < 23; i++) box(span - 26 + i, floor + 26 - i, 4, 4, shade(wood, .65));
	if (col < 2) {
		for (let i = 0; i < 4; i++) {
			const x = i * 7 + 6, y = floor - [3, 0, 2, 1][i];
			block(x, y, 8, height - y, shade(wood, 1.12 - .09 * i));
			for (let j = 0; j < 4; j++) box(x + j, y - j * 2, 8 - j * 2, 2, j === 0 ? ink : trim);
			box(x + 2, y + 3, 1, 14 + 2 * i, shade(wood, 1.38));
		}
		for (const y of [floor + 8, height - 10]) {
			block(4, y, 33, 6, col ? stone : wood);
			for (const x of [7, 18, 29]) box(x, y + 2, 2, 2, trim);
		}
	} else {
		// A battered outer face with staggered joints and a recessed return.
		const edge = 30 + col * 2;
		for (let i = 0; i * 7 < heights[col]; i++) {
			const y = floor + i * 7, left = Math.max(1, 9 - i);
			for (const [a,b,f] of [[left,edge,1],[edge,span - 10,.62]]) {
				for (let x = a; x < b;) {
					const w = Math.min(b - x, x === a && i % 2 ? 8 : 15);
					block(x, y, w + 1, 8, shade(stone, f * (.85 + ((x + i * 3) % 5) * .05)));
					if (w > 9) box(x + 3, y + 3, 3, 1, shade(stone, f * .7));
					x += w;
				}
			}
		}
		block(0, height - 7, edge + 5, 7, shade(stone, .8));
		block(18, floor + 13, 7, 16, shade(stone, .6));
		box(20, floor + 15, 2, 11, ink);
		if (col >= 3) for (const x of [6, 21, 36]) block(x, floor - 9, 10, 12, stone);
		if (col >= 4) {
			for (let i = 0; i < 24; i++) {
				const half = Math.min(7, 23 - i);
				box(28 - half, floor + 7 + i, half * 2 + 1, 1, trim);
				box(29 - half, floor + 7 + i, half * 2 - 1, 1, cloth);
			}
			box(27, floor + 12, 3, 11, trim);
			box(24, floor + 15, 9, 3, trim);
		}
	}
	block(4, floor, span, 6, col < 2 ? wood : stone);
	if (col >= 4) box(5, floor + 2, span - 2, 2, trim);
	if (col >= 5) {
		block(6, floor - 29, 4, 24, wood);
		for (let i = 0; i < 19; i++) box(10 + i, floor - 28 + Math.floor(i / 5), 1, 12 - Math.floor(i / 2), i % 6 ? cloth : trim);
	}
	if (col >= 3) {
		block(span, floor - 17, 4, 19, wood);
		block(span - 2, floor - 18, 8, 6, trim);
		box(span, floor - 20, 4, 4, 0xff9137);
	}
	// Rubble and moss anchor the support to the bank.
	for (const [x,y] of [[0,4],[9,6],[14,3],[span - 7,4],[span + 1,3]]) block(x, height - y, 9, y + 1, shade(stone,.73));
}
palettes.forEach((_, row) => heights.forEach((_, col) => draw(row, col)));
fs.writeFileSync("assets/camp/ramparts.png", PNG.sync.write(atlas));

// One unbroken pair of rails between the two ramparts, six pixels per cell.
const fence = new PNG({ width: 109 * 6, height: 24 });
function plank(x, y, w, h, color) {
	for (let i = x; i < Math.min(fence.width, x + w); i++)
		for (let j = y; j < y + h; j++)
			fence.data.writeUInt32BE(color * 256 + 255, (j * fence.width + i) * 4);
}
for (const y of [9, 17]) {
	plank(0, y, fence.width, 4, 0x302333);
	plank(0, y + 1, fence.width, 2, 0x745043);
}
for (let i = 0; i < fence.width / 8; i++) {
	const x = i * 8, y = [2, 3, 1, 2, 1, 3, 2][i % 7];
	const c = [0x875d44, 0x80594a, 0x704b40, 0x966c50][i % 4];
	plank(x + 2, y, 2, 2, 0x342435);
	plank(x + 1, y + 1, 4, 2, 0x342435);
	plank(x, y + 3, 6, 21 - y, 0x342435);
	plank(x + 1, y + 3, 4, 20 - y, c);
	plank(x + 2, y + 1, 2, 3, shade(c, 1.32));
	plank(x + 1, y + 3, 1, 14, shade(c, 1.27));
	plank(x + 4, y + 4, 1, 19 - y, shade(c, .67));
	for (const nail of [10, 18]) plank(x + 2, nail, 1, 1, 0x362731);
}
fs.writeFileSync("assets/camp/fence.png", PNG.sync.write(fence));
