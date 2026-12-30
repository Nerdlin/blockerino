import { foeInReach, raidGate } from "./CampFoes";
import { freshHunt, huntStep, SEE_CELLS, STRIKE_REACH } from "./HeroHit";
import { portalX, freshFront } from "./CampFront";
import { borders, keepFor, KEEP_X, TOWER_X } from "./CampWorld";
import { SITE } from "./CampLayout";

it("offers the sword only while a blow would land, and does not flicker at the edge of the reach", () => {
	expect(foeInReach([], 100, true)).toBe(false);
	expect(foeInReach([null, 140], 100, false)).toBe(false);
	expect(foeInReach([null, 100 + STRIKE_REACH], 100, false)).toBe(true);
	expect(foeInReach([100 - STRIKE_REACH - 1], 100, false)).toBe(false);
	expect(foeInReach([100 - STRIKE_REACH - 1], 100, true)).toBe(true);
	expect(foeInReach([100 - STRIKE_REACH - 2], 100, true)).toBe(false);
});

it.each(["east", "west"] as const)("lets a raider past the towers to the doors of the hall once the %s wall is broken", flank => {
	expect(keepFor({ wall: 1 }).w).toBeGreaterThan(0);
	const wall = borders(2)[flank], portal = portalX(freshFront, flank), out = flank === "east" ? 1 : -1, home = KEEP_X + out * 9;
	expect(raidGate(flank, wall, false, SITE.keep)).toBe(wall);
	// the bounds of the hunt as components/camp/raiders.tsx draws them
	const gate = raidGate(flank, wall, true, SITE.keep), inward = gate > portal ? 1 : -1;
	const bounds = [portal - inward * SEE_CELLS, gate + inward * 30];
	// the tower of the castle stands between the eastern wall and the hall
	if (flank === "east") expect((TOWER_X - home) * (wall - TOWER_X)).toBeGreaterThan(0);
	let hunt = { ...freshHunt(wall + out * 5, -out), mode: "home" as const };
	for (let i = 0; i < 1500 && (hunt.mode as string) !== "idle"; i++) hunt = huntStep(hunt, 50, { seen: false, rider: 0, ready: true, hunter: false, big: true, home, lo: Math.min(...bounds), hi: Math.max(...bounds) }).hunt as typeof hunt;
	expect(Math.abs(hunt.x - home)).toBeLessThan(.1);
});
