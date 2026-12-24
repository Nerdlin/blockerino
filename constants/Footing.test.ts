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
	expect(share).toBeGreaterThan(0.7);
});

const standing = fs.readdirSync(CAMP).filter(name => /^(keep|mill|forge|range)-[1-6]\.png$|^(sign|tent)-[a-z]+\.png$/.test(name));
it.each(standing)("%s has no empty rows under it", name => {
	expect(foot(path.join(CAMP, name)).gap).toBeLessThanOrEqual(2);
});
