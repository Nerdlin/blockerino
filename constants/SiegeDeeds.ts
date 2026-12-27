import type { AchievementStats } from "./Achievements";
import { campaignStats, cavesDown, type Front } from "./CampFront";
import { isWinter } from "./CampCalendar";
import { moonForNight } from "./Siege";

// What a reign has done for the achievements of the Siege, and through them for the Legends of the hero (Legends.ts). It is
// read off the expedition itself, from one state of it to the next, so it counts the same in every window and without a network.

/** `was` and `now` are two states of one expedition, one right after the other. Null when there is nothing to write down. */
export function deedsBetween(was: Front, now: Front): Partial<AchievementStats> | null {
	const deeds: Partial<AchievementStats> = {};
	// a morning has come and the crown is still there
	if (!now.defeated && (now.days ?? 0) === (was.days ?? 0) + 1) {
		if (isWinter(was.days)) deeds.siegeSnowNights = 1;
		if (moonForNight((was.days ?? 0) + 1) === "blood") deeds.siegeBloodMoons = 1;
	}
	const broken = campaignStats(now).portals - campaignStats(was).portals;
	if (broken > 0) deeds.siegeRifts = broken;
	if (cavesDown(now) > cavesDown(was)) deeds.siegeCaves = cavesDown(now);
	// a save that has just been read is another day or another shore
	if (now.colossus === 0 && was.colossus !== 0 && was.island === now.island && was.days === now.days) deeds.siegeColossus = 1;
	return Object.keys(deeds).length ? deeds : null;
}
