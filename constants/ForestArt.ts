// Made by scripts/forest-art.py: do not edit by hand.

/** Where each plant stands in the sheet of its season: x, y, width, height. One pixel is one pixel of the canvas, PLANT_CELL to a cell. */
export const PLANT_CELL = 8;
export const FOREST_SHEET = [1366, 431] as const;
export const PLANTS = {
	"fir-tall": [83, 1, 64, 171],
	"fir-lean": [789, 1, 67, 149],
	"fir-broad": [1, 179, 88, 139],
	"pine-old": [228, 1, 109, 163],
	"pine-high": [1, 1, 80, 176],
	"oak-gnarled": [91, 179, 139, 139],
	"oak-broad": [858, 1, 128, 149],
	"maple": [149, 1, 77, 165],
	"maple-slim": [1179, 1, 64, 144],
	"birch": [339, 1, 69, 160],
	"birch-twin": [988, 1, 88, 149],
	"twin": [529, 1, 123, 155],
	"leaning": [319, 179, 128, 128],
	"snag": [232, 179, 85, 131],
	"willow": [582, 179, 112, 123],
	"blossom": [1137, 179, 83, 96],
	"fir-tall-b": [654, 1, 59, 155],
	"fir-broad-b": [696, 179, 80, 123],
	"pine-old-b": [1078, 1, 99, 147],
	"oak-gnarled-b": [449, 179, 131, 128],
	"oak-broad-b": [410, 1, 117, 160],
	"maple-b": [715, 1, 72, 152],
	"birch-b": [1245, 1, 64, 144],
	"snag-b": [919, 179, 75, 104],
	"sapling-fir": [792, 320, 35, 59],
	"sapling-oak": [463, 320, 45, 67],
	"sapling-birch": [283, 320, 37, 77],
	"bush-box": [863, 320, 45, 27],
	"bush-berry": [939, 320, 37, 24],
	"bush-bloom": [1009, 320, 35, 21],
	"juniper": [829, 320, 32, 32],
	"fern": [1114, 320, 35, 19],
	"fern-small": [27, 415, 24, 13],
	"grass-tall": [1046, 320, 29, 21],
	"grass-low": [53, 415, 24, 13],
	"flowers-blue": [1240, 320, 29, 16],
	"flowers-red": [1271, 320, 27, 15],
	"boulder": [1077, 320, 35, 20],
	"boulder-tall": [910, 320, 27, 25],
	"stones": [106, 415, 29, 11],
	"log": [1151, 320, 56, 17],
	"log-birch": [1300, 320, 43, 15],
	"stump": [1209, 320, 29, 17],
	"mushrooms": [79, 415, 25, 12],
	"mushrooms-pale": [137, 415, 23, 11],
	"reeds": [978, 320, 29, 23],
	"sedge": [1, 415, 24, 15],
	"canopy-1": [322, 320, 139, 77],
	"canopy-2": [510, 320, 139, 67],
	"canopy-3": [142, 320, 139, 83],
	"canopy-4": [651, 320, 139, 61],
	"canopy-far-1": [996, 179, 139, 101],
	"canopy-far-2": [1, 320, 139, 93],
	"canopy-far-3": [778, 179, 139, 109],
	"canopy-far-4": [1222, 179, 139, 96],
} as const;
export type Plant = keyof typeof PLANTS;
export const TREES = ["fir-tall", "fir-lean", "fir-broad", "pine-old", "pine-high", "oak-gnarled", "oak-broad", "maple", "maple-slim", "birch", "birch-twin", "twin", "leaning", "snag", "willow", "blossom", "fir-tall-b", "fir-broad-b", "pine-old-b", "oak-gnarled-b", "oak-broad-b", "maple-b", "birch-b", "snag-b"] as const satisfies readonly Plant[];
export const YOUNGS = ["sapling-fir", "sapling-oak", "sapling-birch"] as const satisfies readonly Plant[];
export const BUSHS = ["bush-box", "bush-berry", "bush-bloom", "juniper", "fern", "fern-small", "grass-tall", "grass-low", "flowers-blue", "flowers-red"] as const satisfies readonly Plant[];
export const STONES = ["boulder", "boulder-tall", "stones", "log", "log-birch", "stump", "mushrooms", "mushrooms-pale"] as const satisfies readonly Plant[];
export const REEDS = ["reeds", "sedge"] as const satisfies readonly Plant[];
export const CANOPYS = ["canopy-1", "canopy-2", "canopy-3", "canopy-4", "canopy-far-1", "canopy-far-2", "canopy-far-3", "canopy-far-4"] as const satisfies readonly Plant[];
