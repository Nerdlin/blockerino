import { ACT, DEATH, foePicture } from "./greed";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const shown = (kind: Parameters<typeof foePicture>[0], act: Parameters<typeof foePicture>[1], n: number, to: number = ACT) => Array.from({ length: to }, (_, t) => foePicture(kind, act, n, t));

it("a mask that is knocked off leaves him in the picture he was in", () => {
	for (const act of ["walk", "attack"] as const) expect(shown("mask", act, 8)).toEqual(shown("raider", act, 8));
});
it("falls once and lies on the last picture to the end, however many there are", () => {
	expect(shown("raider", "die", 8, DEATH)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 7, 7, 7, 7]);
	expect(shown("hunter", "die", 3, DEATH).slice(6)).toEqual([2, 2, 2, 2, 2, 2]);
	expect(shown("flyer", "die", 4, DEATH).slice(6)).toEqual([3, 3, 3, 3, 3, 3]);
});
it("leaps in the third eighth and strikes in the fourth", () => {
	expect(shown("raider", "attack", 8)[4]).toBe(4);
	expect(shown("hunter", "attack", 4)).toEqual([0, 0, 1, 2, 2, 3, 3, 3]);
	expect(Math.max(...shown("brute", "attack", 4))).toBe(3);
});
