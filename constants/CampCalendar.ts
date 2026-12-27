import type { siegeSeason } from "./Siege";

// The year of the camp. The board of blocks has a calendar of its own (Siege.siegeSeason): two nights a season, for a short
// run. Here a season is long enough to be lived through: three days, and three days of snow have to be prepared for.

export type CampSeason = ReturnType<typeof siegeSeason>;
export const SEASON_DAYS = 3;
const YEAR: readonly CampSeason[] = ["spring", "summer", "autumn", "winter"];
/** A harsh winter, one of the vows of the Endless Siege, is longer. */
export const HARSH_DAYS = 5;
type Dated = { days?: number; endless?: { vows: readonly string[] } };
/** How long the snow lies in this reign. */
export const winterDays = (front: Dated) => (front.endless?.vows.includes("winter") ? HARSH_DAYS : SEASON_DAYS);
/** The season on a day, counted from the first morning of the campaign (0). */
export const campSeason = (day: number, winter: number = SEASON_DAYS): CampSeason => YEAR[Math.min(3, Math.floor((Math.max(0, Math.floor(day)) % (SEASON_DAYS * 3 + winter)) / SEASON_DAYS))];
/** Days that are over when the first snow falls. */
export const FIRST_WINTER = SEASON_DAYS * 3;
export const isWinter = (day = 0, winter: number = SEASON_DAYS) => campSeason(day, winter) === "winter";
/** Is it snowing in this reign? */
export const snowy = (front: Dated) => isWinter(front.days, winterDays(front));
export function campWeather(day: number, winter: number = SEASON_DAYS) {
	const season = campSeason(day, winter);
	return season === "winter" ? "snow" : season === "summer" || (day + 1) % 2 ? "clear" : "rain";
}
