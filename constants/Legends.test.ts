jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import { ACHIEVEMENT_CHAIN_GROUPS, getDefaultAchievementStats, SIEGE_ACHIEVEMENTS, type AchievementStats } from "./Achievements";
import { getAchievementGlyph } from "./AchievementIcons";
import { achievements } from "./i18n/achievements";
import { freshFront, type Front } from "./CampFront";
import { LEGENDS, legendsOf, legendWorn } from "./Legends";
import { deedsBetween } from "./SiegeDeeds";
import { moonForNight } from "./Siege";
import { isWinter } from "./CampCalendar";

const stats = (over: Partial<AchievementStats> = {}) => ({ ...getDefaultAchievementStats(), ...over });
const open = (over: Partial<AchievementStats>) => legendsOf(stats(over)).filter((it) => it.open).map((it) => it.id);
const on = (over: Partial<Front> = {}): Front => ({ ...freshFront, ...over });

it("gives the Monarch to everybody and every other Legend a deed, an icon and words of its own", () => {
	expect(open({})).toEqual(["silver"]);
	const won = LEGENDS.filter((id) => id !== "silver");
	// the fall of the Colossus is the mark of the campaign itself, and opens nobody
	expect(SIEGE_ACHIEVEMENTS.flatMap((it) => it.legend ?? []).sort()).toEqual([...won].sort());
	expect(SIEGE_ACHIEVEMENTS.filter((it) => !it.legend).map((it) => it.id)).toEqual(["siege_colossus"]);
	const pictures = SIEGE_ACHIEVEMENTS.map((it) => getAchievementGlyph(it.id)!.glyph.rows.join());
	expect(new Set(pictures).size).toBe(SIEGE_ACHIEVEMENTS.length);
	for (const it of SIEGE_ACHIEVEMENTS) {
		// the server pays nothing for it, so its table of rewards does not have to know it
		expect(it.reward).toBe(0);
		expect(ACHIEVEMENT_CHAIN_GROUPS[it.chain]).toBe("siege");
		for (const words of [achievements.en, achievements.ru]) for (const key of [`ach.${it.id}.title`, `ach.${it.id}.unlock`, `achc.${it.chain}`]) expect(words[key]).toBeTruthy();
	}
});

it("opens each by its own deed, and shows how far one has come", () => {
	expect(open({ siegeSnowNights: 3 })).toEqual(["silver", "frost"]);
	expect(open({ siegeCaves: 1 })).toEqual(["silver", "fire"]);
	expect(open({ siegeCaves: 5 })).toEqual(["silver", "fire", "sun"]);
	expect(open({ siegeRifts: 5 })).toEqual(["silver", "toxic"]);
	expect(open({ siegeBloodMoons: 2 })).toEqual(["silver", "void"]);
	expect(legendsOf(stats({ siegeRifts: 3 })).find((it) => it.id === "toxic")).toMatchObject({ open: false, current: 3, target: 5 });
});

it("nobody rides as a Legend he has not won", () => {
	expect(legendWorn("frost", legendsOf(stats()))).toBe("silver");
	expect(legendWorn("frost", legendsOf(stats({ siegeSnowNights: 3 })))).toBe("frost");
	expect(legendWorn(null, [])).toBe("silver");
});

describe("the deeds of a reign", () => {
	const morning = (days: number, over: Partial<Front> = {}) => deedsBetween(on({ days }), on({ days: days + 1, ...over }));
	it("counts a year of nights: three under snow, one under a red moon in eight", () => {
		const year = Array.from({ length: 16 }, (_, day) => morning(day));
		expect(year.filter((it) => it?.siegeSnowNights).length).toBe(Array.from({ length: 16 }, (_, d) => d).filter((d) => isWinter(d)).length);
		expect(year.filter((it) => it?.siegeBloodMoons).length).toBe(2);
		expect(moonForNight(year.findIndex((it) => it?.siegeBloodMoons) + 1)).toBe("blood");
		expect(morning(0)).toBeNull();
	});
	it("a night that cost the crown is no deed, nor is a save that is read", () => {
		expect(morning(6, { defeated: true })).toBeNull();
		expect(deedsBetween(on(), on({ days: 7 }))).toBeNull();
	});
	it("counts every portal once, on whatever island, and the caves of one reign", () => {
		const hp = { west: 3, east: 0 };
		expect(deedsBetween(on(), on({ hp }))).toEqual({ siegeRifts: 1 });
		expect(deedsBetween(on({ hp }), on({ hp, days: 0 }))).toBeNull();
		expect(deedsBetween(on({ hp }), on({ hp, detonated: true }))).toEqual({ siegeCaves: 1 });
		expect(deedsBetween(on({ island: 5, days: 40, colossus: 3 }), on({ island: 5, days: 40, colossus: 0 }))).toEqual({ siegeColossus: 1 });
		expect(deedsBetween(on(), on({ island: 5, days: 40, colossus: 0 }))).toBeNull();
		// a lost crown takes nothing back
		expect(deedsBetween(on({ hp, detonated: true }), on())).toBeNull();
	});
});
