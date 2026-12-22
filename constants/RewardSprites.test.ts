import { crystals, flames } from "./RewardSprites";

it("keeps the flame and glint inside the same pixel grid at every step", () => {
	expect(flames).toHaveLength(8);
	expect(new Set(flames.map(frame => JSON.stringify(frame))).size).toBe(8);
	expect(crystals).toHaveLength(24);
	for (const frame of [...flames, ...crystals]) {
		expect(frame).toHaveLength(18);
		expect(frame.every(row => row.length === 18)).toBe(true);
		expect(frame.flat().every(pixel => pixel === null || /^#[0-9a-f]{6}$/i.test(pixel))).toBe(true);
	}
});
