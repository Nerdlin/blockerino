import { CROWD_COOLDOWN_MS, CROWD_REACTIONS, crowdEmoji, crowdReady } from "./CrowdReactions";

describe("crowd reactions", () => {
	it("maps only known ids to an emoji", () => {
		expect(crowdEmoji("fire")).toBe("🔥");
		expect(crowdEmoji("<script>")).toBeNull();
		expect(crowdEmoji(undefined)).toBeNull();
		expect(CROWD_REACTIONS.every((r) => crowdEmoji(r.id) === r.emoji)).toBe(true);
	});
	it("limits how often a spectator can send", () => {
		expect(crowdReady(1000, 1000 + CROWD_COOLDOWN_MS - 1)).toBe(false);
		expect(crowdReady(1000, 1000 + CROWD_COOLDOWN_MS)).toBe(true);
	});
});
