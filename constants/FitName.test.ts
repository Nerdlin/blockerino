import { fitFontSize, emWidth } from "./FitName";

// the look cards of a 360 px phone: three buildings' looks in a row, two hero items in a row, less border and padding
const NARROW = { "camp.style.": Math.floor((360 - 48 - 44) / 3) - 12, "camp.hero.item.": Math.floor((360 - 48 - 24 - 8) / 2) - 8 };

describe("names in the look cards", () => {
	const fs = require("fs") as typeof import("fs");
	const path = require("path") as typeof import("path");
	const text = fs.readFileSync(path.join(__dirname, "i18n", "challenges.ts"), "utf8");

	it.each(Object.entries(NARROW))("fit on one line, readable: %s", (prefix, width) => {
		const names = [...text.matchAll(new RegExp(`"${prefix.replace(/\./g, "\\.")}[\\w.]+": "([^"]+)"`, "g"))].map((m) => m[1]);
		expect(names.length).toBeGreaterThan(10);
		for (const name of names) {
			const size = fitFontSize(name, width, 10);
			expect([name, size >= 8]).toEqual([name, true]);
			expect(name.length * emWidth(name) * size).toBeLessThanOrEqual(width);
		}
	});

	it("keeps the full size for a short name and shrinks a long one", () => {
		expect(fitFontSize("Нефрит", 77, 11.5)).toBe(11.5);
		expect(fitFontSize("Королевский", 77, 11.5)).toBe(10.5);
	});
});
