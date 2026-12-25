import { Platform } from "react-native";
import { fitted } from "./SegmentedControl";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

describe("a long word in a narrow tab", () => {
	const os = Platform.OS;
	afterEach(() => { Platform.OS = os; });

	it("gets smaller on the web, where the text does not fit itself", () => {
		Platform.OS = "web";
		expect(fitted("Backgammon", 11, 71)!.fontSize).toBeCloseTo(7.75, 1);
		expect(fitted("Backgammon", 11, 20)!.fontSize).toBeCloseTo(7.7, 5);
	});

	it("is left alone when it fits, has two words, is not measured yet or is on a phone", () => {
		Platform.OS = "web";
		expect(fitted("Pieces", 11, 71)).toBeNull();
		expect(fitted("Sea Battle", 11, 71)).toBeNull();
		expect(fitted("Backgammon", 11, 0)).toBeNull();
		Platform.OS = "android";
		expect(fitted("Backgammon", 11, 71)).toBeNull();
	});
});
