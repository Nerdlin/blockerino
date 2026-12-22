/** The menu never leaves the screen: a column taller than the free height is drawn smaller (0.6 at the least). */
export function fitMainMenu(scale: number, width: number, height: number, column: number): number {
	if (column <= 0) return scale;
	// On a narrow screen the top row of icons sits above the column, on a wide one beside it.
	const free = height - (width < 700 ? 148 : 16);
	return Math.max(0.6, Math.min(scale, Math.floor((free / column) * 100) / 100));
}
