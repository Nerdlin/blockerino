import type { Language } from "./Localization";

// The days of a conversation: which message opens a new day, and what the plate over it says.
// Everything is counted by the calendar of the device, so a message lands under the day its reader lived it.
// The names of the months are here and not from Intl: Hermes on older phones formats dates its own way.

const MONTHS: Record<Language, readonly string[]> = {
	en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
	ru: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
};
const WORDS: Record<Language, { today: string; yesterday: string }> = {
	en: { today: "Today", yesterday: "Yesterday" },
	ru: { today: "Сегодня", yesterday: "Вчера" },
};
/** A date older than this many days carries its year. */
export const RECENT_DAYS = 30;

/** The number of the local calendar day, so that two of them can be subtracted whatever the clocks did in between; null for a broken date. */
export function dayNumber(at: string | number | Date): number | null {
	const date = new Date(at);
	if (Number.isNaN(date.getTime())) return null;
	return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

/** "Today", "Yesterday", "20 December", "22 November 2026". */
export function dayLabel(day: number, today: number, language: Language): string {
	if (day === today) return WORDS[language].today;
	if (day === today - 1) return WORDS[language].yesterday;
	const date = new Date(day * 86_400_000), now = new Date(today * 86_400_000);
	const name = `${date.getUTCDate()} ${MONTHS[language][date.getUTCMonth()]}`;
	return date.getUTCFullYear() === now.getUTCFullYear() && today - day <= RECENT_DAYS ? name : `${name} ${date.getUTCFullYear()}`;
}

/** Which messages, oldest first, open a new day: the id of the message and the day. A message without a date belongs to the day before it. */
export function dayStarts(messages: readonly { id: number; at: string }[]): Map<number, number> {
	const starts = new Map<number, number>();
	let last: number | null = null;
	for (const { id, at } of messages) {
		const day = dayNumber(at);
		if (day === null || day === last) continue;
		starts.set(id, day);
		last = day;
	}
	return starts;
}
