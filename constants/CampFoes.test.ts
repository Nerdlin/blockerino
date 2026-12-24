import { foeInReach } from "./CampFoes";
import { STRIKE_REACH } from "./HeroHit";

it("offers the sword only while a blow would land, and does not flicker at the edge of the reach", () => {
	expect(foeInReach([], 100, true)).toBe(false);
	expect(foeInReach([null, 140], 100, false)).toBe(false);
	expect(foeInReach([null, 100 + STRIKE_REACH], 100, false)).toBe(true);
	expect(foeInReach([100 - STRIKE_REACH - 1], 100, false)).toBe(false);
	expect(foeInReach([100 - STRIKE_REACH - 1], 100, true)).toBe(true);
	expect(foeInReach([100 - STRIKE_REACH - 2], 100, true)).toBe(false);
});
