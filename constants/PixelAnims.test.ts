import * as anims from "./PixelAnims";

it("keeps every frame 16 x 16 with a delay of its own, resting before it moves", () => {
	const all = Object.values(anims);
	expect(all.length).toBe(7);
	for (const { frames, timing } of all) {
		expect(timing).toHaveLength(frames.length);
		expect(frames.length).toBeGreaterThan(1);
		expect(timing[0]).toBeGreaterThanOrEqual(1500);
		for (const frame of frames) {
			expect(frame).toHaveLength(16);
			expect(frame.every((row) => row.length === 16)).toBe(true);
			expect(frame.flat().every((ink) => ink === null || /^#[0-9a-f]{6}$/i.test(ink))).toBe(true);
		}
	}
});
