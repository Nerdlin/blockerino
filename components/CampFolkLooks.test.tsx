import fs from "fs";
import path from "path";
const { PNG } = require("pngjs");
import { FOLK, FOLK_LOOKS, FOLK_ROLES } from "@/constants/CampFolk";
import { FOLK_TALL, FOLK_WINDOW, folkScale } from "./CampFolkLooks";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

/** The box of what is painted in the first frame of a sheet. */
function painted(look: string, role: string, w: number, h: number) {
	const png = PNG.sync.read(fs.readFileSync(path.join(__dirname, "..", "assets", "camp", "grid", `${look}-${role}.png`)));
	let left = w, right = 0, top = h;
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (png.data[(y * png.width + x) * 4 + 3]) {
		left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y);
	}
	return { left, right, top };
}

it("shows every figure from head to foot, with room over the head, in whole pixels", () => {
	let tallest = 0;
	for (const look of FOLK_LOOKS) for (const role of FOLK_ROLES) {
		const sheet = FOLK[look][role], k = folkScale(sheet), box = painted(look, role, sheet.w, sheet.h);
		const rows = sheet.h - box.top, x = (FOLK_WINDOW.width - sheet.w * k) / 2;
		tallest = Math.max(tallest, rows);
		expect(Number.isInteger(k) && Number.isInteger(x)).toBe(true);
		expect([look, role, rows * k + 4 <= FOLK_WINDOW.height]).toEqual([look, role, true]);
		expect([look, role, x + box.left * k >= 0 && x + box.right * k <= FOLK_WINDOW.width]).toEqual([look, role, true]);
	}
	expect(tallest).toBe(FOLK_TALL);
});

it("five figures stand in one row on a narrow phone", () => {
	// 360 wide, less the paddings of the page, the plate and the card
	expect(FOLK_ROLES.length * FOLK_WINDOW.width).toBeLessThanOrEqual(360 - 80);
});
