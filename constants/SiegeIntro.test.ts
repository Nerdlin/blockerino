jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import AsyncStorage from "@react-native-async-storage/async-storage";
import { markSiegeIntroSeen, wasSiegeIntroSeen } from "./SiegeIntro";

describe("the Siege introduction", () => {
	beforeEach(() => AsyncStorage.clear());

	it("is new until it has been seen, then never again", async () => {
		expect(await wasSiegeIntroSeen()).toBe(false);
		await markSiegeIntroSeen();
		expect(await wasSiegeIntroSeen()).toBe(true);
	});
});
