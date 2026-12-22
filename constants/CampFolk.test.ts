jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

import { FOLK, FOLK_LOOKS, FOLK_ROLES, FOLK_UNLOCK } from "./CampFolk";
import { folkLookFor, folkUnlocked, isFolkLook } from "./CampFolkStore";

describe("the looks of the folk", () => {
	it("has a sheet for every look and role", () => {
		for (const look of FOLK_LOOKS) for (const role of FOLK_ROLES) expect(FOLK[look][role].frames).toBeGreaterThan(0);
	});

	it("opens the looks one by one as stones are earned, the classic look from the start", () => {
		expect(FOLK_UNLOCK.classic).toBe(0);
		const needs = FOLK_LOOKS.map((look) => FOLK_UNLOCK[look]);
		expect([...needs].sort((a, b) => a - b)).toEqual(needs);
		expect(folkUnlocked("forest", 0)).toBe(false);
		expect(folkUnlocked("forest", FOLK_UNLOCK.forest)).toBe(true);
	});

	it("wears the classic look when the chosen one is unknown or not open yet", () => {
		expect(folkLookFor("royal", 0)).toBe("classic");
		expect(folkLookFor("royal", FOLK_UNLOCK.royal)).toBe("royal");
		expect(folkLookFor("nonsense", 9999)).toBe("classic");
		expect(isFolkLook("frost")).toBe(true);
		expect(isFolkLook(3)).toBe(false);
	});
});
