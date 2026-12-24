import fs from "fs";
import path from "path";
import { BUILDING_IDS, STYLE_IDS } from "./Camp";

// Nothing hangs in the air: every picture that stands in the camp reaches the ground with its lowest painted row, and it
// stands on it with its whole foot, not with the bottom of a painted mound (the first camp once lay on an oval of grass).

const { PNG } = require("pngjs");
const CAMP = "assets/camp";

type Foot = { gap: number; share: number };
/** `gap`: empty rows under the picture; `share`: how much of its foot (the lowest 9 pixels) is really on the last rows. */
function foot(file: string, from = 0, to?: number): Foot {
	const { data, width, height } = PNG.sync.read(fs.readFileSync(file));
	const lowest: number[] = [];
	let bottom = -1;
	for (let x = from; x < (to ?? width); x++) {
		let y = height - 1;
		while (y >= 0 && data[(y * width + x) * 4 + 3] < 128) y--;
		lowest.push(y);
		bottom = Math.max(bottom, y);
	}
	const near = lowest.filter(y => bottom - y < 9);
	return { gap: height - 1 - bottom, share: near.filter(y => bottom - y <= 2).length / near.length };
}

const levels = [0, 1, 2, 3, 4, 5, 6];
const buildings = BUILDING_IDS.flatMap(id => STYLE_IDS.flatMap(look => levels.map(level => `${id}-${look}-${level}.png`)))
	.filter(name => fs.existsSync(path.join(CAMP, name)));

it("knows every building at every level", () => {
	expect(buildings.length).toBe(BUILDING_IDS.length * STYLE_IDS.length * levels.length);
});

it.each(["camp-start.png", ...buildings])("%s stands on the ground", name => {
	const { gap, share } = foot(path.join(CAMP, name));
	expect(gap).toBeLessThanOrEqual(1);
	// a ring of stones is round and a wooden tower stands on four legs, the hind ones a little higher
	expect(share).toBeGreaterThan(/^fire-|^tower-\w+-[12]/.test(name) ? 0.55 : 0.7);
});

it.each([1, 2, 3, 4, 5, 6].map(n => `keep-${n}.png`))("%s stands on its whole foot", name => {
	const { gap, share } = foot(path.join(CAMP, name));
	expect(gap).toBe(0);
	expect(share).toBeGreaterThan(0.95);
});

// The district houses were painted a little from above: their walls stopped short of the sacks in front of them, and the
// fence showed under the house (scripts/ground-feet.py lays a plinth there). No column of a wall may end over the last row.
const houses = ["mill-1", "mill-2", "mill-3", "forge-1", "forge-2", "forge-3", "range-1", "range-2", "range-3", "../kingdom/shed"];
it.each(houses)("%s has no wall hanging over the ground", name => {
	const { data, width, height } = PNG.sync.read(fs.readFileSync(path.join(CAMP, name + ".png")));
	const hanging: number[] = [];
	for (let x = 0; x < width; x++) {
		let low = height - 1;
		while (low >= 0 && data[(low * width + x) * 4 + 3] < 128) low--;
		const wall = low >= 7 && Array.from({ length: 8 }, (_, i) => data[((low - i) * width + x) * 4 + 3]).every(a => a >= 128);
		if (wall && low < height - 1 && height - 1 - low <= 7) hanging.push(x);
	}
	expect(hanging).toEqual([]);
});

const standing = fs.readdirSync(CAMP).filter(name => /^(keep|mill|forge|range)-[1-6]\.png$|^(sign|tent)-[a-z]+\.png$/.test(name));
it.each(standing)("%s has no empty rows under it", name => {
	expect(foot(path.join(CAMP, name)).gap).toBeLessThanOrEqual(2);
});
