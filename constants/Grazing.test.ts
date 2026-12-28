import { chewDuration, grazingFrame } from "./Grazing";

test("the head lowers once and every audible bite starts on the crop frame", () => {
	expect([0, 150, 300].map(grazingFrame)).toEqual([0, 1, 2]);
	let ms = 450;
	for (let i = 0; i < 12; i++) {
		expect(grazingFrame(ms)).toBe(3);
		expect(grazingFrame(ms + .65 * chewDuration(i))).toBe(6);
		ms += chewDuration(i);
	}
});
