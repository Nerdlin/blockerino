type Frame = (string | null)[][];
const blank = (): Frame => Array.from({ length: 18 }, () => Array(18).fill(null));

// Three tongues move out of phase while the foot of the flame stays anchored.
export const flames = Array.from({ length: 8 }, (_, i) => {
	const grid = blank();
	const sway = [0, 1, 2, 1, 0, -1, -2, -1];
	const heat = [0, 1, 1, 2, 1, 0, -1, -1];
	const span = (y: number, x: number, w: number, ink: string) => grid[y].fill(ink, x, x + w);
	const red = "#ed3743", orange = ["#ff6921", "#ff7621", "#ff8322", "#ff9025"][heat[i]+1];
	const yellow = "#ffcf32", white = "#fff6a4";
	for (let y = 1; y <= 16; y++) {
		const r = [0,1,1,2,2,3,3,4,4,5,6,7,7,7,6,5,3][y];
		const center = 9 + Math.round(sway[i] * Math.max(0, 9-y)/8);
		if (y >= 2-heat[i]) span(y, center-r, r*2, red);
		if (y >= 5-heat[i] && y < 16) span(y, center-r+1, r*2-2, orange);
	}
	for (const side of [-1, 1]) {
		const h = 5 + heat[(i + (side < 0 ? 2 : 6)) % 8];
		for (let j = 0; j < h; j++) {
			const x = side < 0 ? 2 + Math.floor(j/3) : 15 - Math.floor(j/3);
			span(12-h+j, side < 0 ? x : x-j, j+1, red);
			if (j > 1) span(12-h+j, side < 0 ? x+1 : x-j, j, orange);
		}
	}
	for (let y = 7-heat[(i+2)%8]; y <= 16; y++) {
		const r = y < 10 ? 1 : [2,3,4,5,5,4,2][y-10];
		span(y, 9-r+(y < 12 ? sway[(i+3)%8] : 0), r*2, yellow);
		if (y >= 12-heat[i]) {
			const core = y < 14 ? 1 : y === 15 ? 3 : 2;
			span(y, 9-core, core*2, white);
		}
	}
	span(6-(i%5), i < 5 ? 13 : 4, 1, yellow);
	return grid;
});

const cut = [
	".....bbbbbbbb.....",
	"....bWWWccWWcb....",
	"...bWccWwwWccwb...",
	"..bWccwWccWwcwwb..",
	".bWccwwccccwwfffb.",
	"bWWWWWWWWWWWWWWWWb",
	".bwwffWccccWffvpb.",
	"..bwffwWccWwfvpb..",
	"...bffffWWffvpb...",
	"....bfvfwwfvpb....",
	".....bfvwwvpb.....",
	"......bfwwpb......",
	".......bwpb.......",
	"........bb........",
];
const facets: Record<string, string> = { b:"#5430aa", p:"#773ee2", v:"#975cfc", f:"#7287ff", w:"#69ceff", c:"#a5faff", W:"#ffffff" };
export const crystals = Array.from({ length: 24 }, (_, i) => {
	const grid = blank();
	const lift = Math.round(Math.sin(i * Math.PI / 12));
	cut.forEach((row,y) => [...row].forEach((key,x) => {
		if (key === ".") return;
		const d = 2*x + y - i*3;
		grid[y+2-lift][x] = key !== "b" && Math.abs(d) <= 2 ? "#ffffff" :
			key !== "b" && d > 2 && d < 6 ? "#c4fbff" : facets[key];
	}));
	for (const [x,y,offset] of [[2,3,0],[15,12,8],[13,2,16]]) {
		const n = (i+offset)%24;
		if (n > 6) continue;
		grid[y][x] = "#ffffff";
		if (n >= 2 && n <= 4) grid[y-1][x] = grid[y+1][x] = grid[y][x-1] = grid[y][x+1] = "#eaffff";
	}
	return grid;
});
