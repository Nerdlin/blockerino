import type { siegeSeason } from "./Siege";

// The year of the camp. The board of blocks has a calendar of its own (Siege.siegeSeason): two nights a season, for a short
// run. Here a season is long enough to be lived through: three days, and three days of snow have to be prepared for.

export type CampSeason = ReturnType<typeof siegeSeason>;
export const SEASON_DAYS = 3;
const YEAR: readonly CampSeason[] = ["spring", "summer", "autumn", "winter"];
/** The season on a day, counted from the first morning of the campaign (0). */
export const campSeason = (day: number): CampSeason => YEAR[Math.floor(Math.max(0, day) / SEASON_DAYS) % YEAR.length];
/** Days that are over when the first snow falls. */
export const FIRST_WINTER = SEASON_DAYS * 3;
export const isWinter = (day = 0) => campSeason(day) === "winter";
export function campWeather(day: number) {
	const season = campSeason(day);
	return season === "winter" ? "snow" : season === "summer" || (day + 1) % 2 ? "clear" : "rain";
}
