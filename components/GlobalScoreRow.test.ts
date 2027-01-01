import { createTimeAgoString } from "./GlobalScoreRow";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/Supabase", () => ({ supabase: {} }));

const NOW = Date.UTC(2027, 0, 1);
const ago = (seconds: number) => createTimeAgoString(NOW - seconds * 1000, (key, vars) => `${key} ${vars?.count ?? ""}`.trim());

describe("the age of a record", () => {
	beforeEach(() => { jest.spyOn(Date, "now").mockReturnValue(NOW); });
	afterEach(() => { jest.restoreAllMocks(); });

	it("is named by the biggest whole unit that fits", () => {
		expect([0, 1, 59, 60, 3599, 3600, 86399, 86400, 30 * 86400 - 1, 30 * 86400, 364 * 86400, 365 * 86400].map(ago)).toEqual([
			"hs.timeNow", "hs.secondsAgo 1", "hs.secondsAgo 59", "hs.minutesAgo 1", "hs.minutesAgo 59", "hs.hoursAgo 1", "hs.hoursAgo 23",
			"hs.daysAgo 1", "hs.daysAgo 29", "hs.monthsAgo 1", "hs.monthsAgo 12", "hs.yearsAgo 1",
		]);
	});

	it("is now when the clock of the phone is behind", () => {
		expect(ago(-500)).toBe("hs.timeNow");
	});
});
