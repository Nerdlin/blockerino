// Made by scripts/forest-art.py: do not edit by hand.

/** Where each plant stands in the sheet of its season: x, y, width, height. One pixel is one pixel of the canvas, six to a cell. */
export const FOREST_SHEET = [1024, 329] as const;
export const PLANTS = {
	"fir-tall": [63, 1, 48, 128],
	"fir-lean": [597, 1, 50, 112],
	"fir-broad": [1, 135, 66, 104],
	"pine-old": [173, 1, 82, 122],
	"pine-high": [1, 1, 60, 132],
	"oak-gnarled": [69, 135, 104, 104],
	"oak-broad": [649, 1, 96, 112],
	"maple": [113, 1, 58, 124],
	"maple-slim": [891, 1, 48, 108],
	"birch": [257, 1, 52, 120],
	"birch-twin": [747, 1, 66, 112],
	"twin": [401, 1, 92, 116],
	"leaning": [241, 135, 96, 96],
	"snag": [175, 135, 64, 98],
	"willow": [439, 135, 84, 92],
	"blossom": [857, 135, 62, 72],
	"fir-tall-b": [495, 1, 44, 116],
	"fir-broad-b": [525, 135, 60, 92],
	"pine-old-b": [815, 1, 74, 110],
	"oak-gnarled-b": [339, 135, 98, 96],
	"oak-broad-b": [311, 1, 88, 120],
	"maple-b": [541, 1, 54, 114],
	"birch-b": [941, 1, 48, 108],
	"snag-b": [693, 135, 56, 78],
	"sapling-fir": [703, 241, 26, 44],
	"sapling-oak": [455, 241, 34, 50],
	"sapling-birch": [319, 241, 28, 58],
	"bush-box": [757, 241, 34, 20],
	"bush-berry": [815, 241, 28, 18],
	"bush-bloom": [869, 241, 26, 16],
	"juniper": [731, 241, 24, 24],
	"fern": [949, 241, 26, 14],
	"fern-small": [125, 315, 18, 10],
	"grass-tall": [897, 241, 22, 16],
	"grass-low": [145, 315, 18, 10],
	"flowers-blue": [25, 315, 22, 12],
	"flowers-red": [49, 315, 20, 11],
	"boulder": [921, 241, 26, 15],
	"boulder-tall": [793, 241, 20, 19],
	"stones": [186, 315, 22, 8],
	"log": [977, 241, 42, 13],
	"log-birch": [71, 315, 32, 11],
	"stump": [1, 315, 22, 13],
	"mushrooms": [165, 315, 19, 9],
	"mushrooms-pale": [210, 315, 17, 8],
	"reeds": [845, 241, 22, 17],
	"sedge": [105, 315, 18, 11],
	"canopy-1": [349, 241, 104, 58],
	"canopy-2": [491, 241, 104, 50],
	"canopy-3": [213, 241, 104, 62],
	"canopy-4": [597, 241, 104, 46],
	"canopy-far-1": [751, 135, 104, 76],
	"canopy-far-2": [107, 241, 104, 70],
	"canopy-far-3": [587, 135, 104, 82],
	"canopy-far-4": [1, 241, 104, 72],
} as const;
export type Plant = keyof typeof PLANTS;
export const TREES = ["fir-tall", "fir-lean", "fir-broad", "pine-old", "pine-high", "oak-gnarled", "oak-broad", "maple", "maple-slim", "birch", "birch-twin", "twin", "leaning", "snag", "willow", "blossom", "fir-tall-b", "fir-broad-b", "pine-old-b", "oak-gnarled-b", "oak-broad-b", "maple-b", "birch-b", "snag-b"] as const satisfies readonly Plant[];
export const YOUNGS = ["sapling-fir", "sapling-oak", "sapling-birch"] as const satisfies readonly Plant[];
export const BUSHS = ["bush-box", "bush-berry", "bush-bloom", "juniper", "fern", "fern-small", "grass-tall", "grass-low", "flowers-blue", "flowers-red"] as const satisfies readonly Plant[];
export const STONES = ["boulder", "boulder-tall", "stones", "log", "log-birch", "stump", "mushrooms", "mushrooms-pale"] as const satisfies readonly Plant[];
export const REEDS = ["reeds", "sedge"] as const satisfies readonly Plant[];
export const CANOPYS = ["canopy-1", "canopy-2", "canopy-3", "canopy-4", "canopy-far-1", "canopy-far-2", "canopy-far-3", "canopy-far-4"] as const satisfies readonly Plant[];
