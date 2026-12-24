// A look's name stands on one line in a narrow card: its size follows its length, since a word broken in two
// ("Королевски / й") reads as a fault and adjustsFontSizeToFit does nothing on the web.

/** Mean width of a letter in ems, a little over what the two pixel faces measure: Silkscreen Bold, and Pixelify for Russian. */
export const emWidth = (name: string): number => (/[а-яё]/i.test(name) ? 0.66 : 0.88);

/** The largest size, up to `max`, at which `name` fits `width` on one line. */
export function fitFontSize(name: string, width: number, max: number): number {
	return Math.min(max, Math.floor((2 * width) / (name.length * emWidth(name))) / 2);
}
