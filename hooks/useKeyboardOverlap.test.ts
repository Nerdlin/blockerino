import { keyboardOverlap } from "./useKeyboardOverlap";

describe("keyboardOverlap", () => {
	it("is zero without a keyboard and when the view ends above it", () => {
		expect(keyboardOverlap(200, 500, null)).toBe(0);
		expect(keyboardOverlap(200, 300, 600)).toBe(0);
	});
	it("is the covered part of the view", () => {
		expect(keyboardOverlap(200, 600, 545)).toBe(255);
	});
	it("never exceeds the view and follows the scale of an enlarged popup", () => {
		expect(keyboardOverlap(600, 100, 300)).toBe(100);
		expect(keyboardOverlap(200, 600, 600, 2)).toBe(100);
	});
});
