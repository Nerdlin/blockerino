import fs from "fs";
import { FOE_EYES } from "@/constants/FoeEyes";
import { EYE, eyeIn, foeSheet } from "./eyes";

const { PNG } = require("pngjs");

test("every picture of every raider has one dot, and it lies on him", () => {
	expect(Object.keys(FOE_EYES)).toHaveLength(17);
	for (const [name, { w, at }] of Object.entries(FOE_EYES)) {
		const png = PNG.sync.read(fs.readFileSync(`assets/camp/grid/${name}.png`));
		expect(at).toHaveLength(png.width / w);
		at.forEach(([x, y], frame) => {
			let solid = 0;
			for (let j = 0; j < EYE.h; j++) for (let i = 0; i < EYE.w; i++) if (png.data[((y + j) * png.width + frame * w + x + i) * 4 + 3] > 128) solid++;
			expect([name, frame, solid >= 5]).toEqual([name, frame, true]);
			expect(eyeIn(`/assets/assets/camp/grid/${name}.1a2b.png`, { x: frame * w, y: 0, w, h: png.height })).toEqual([x, y]);
		});
	}
});

test("only a raider has it, and only where his head is in the part that is drawn", () => {
	expect(foeSheet("/assets/assets/camp/grid/greed-walk.1a2b.png")).toBe("greed-walk");
	expect(foeSheet("/assets/?unstable_path=.%2Fassets%2Fcamp%2Fgrid%2Fflyer-carry.png")).toBe("flyer-carry");
	expect(foeSheet("/assets/assets/camp/grid/knight-walk.1a2b.png")).toBeNull();
	expect(eyeIn("/a/grid/greed-walk.png", { x: 0, y: 20, w: 32, h: 12 })).toBeUndefined();
});
