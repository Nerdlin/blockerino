/**
 * Where the scene lies on a screen of this size. A phone's browser held upright shows it on its side, so the island fills the
 * whole glass; where the system turns the screen itself (`system`, constants/ScreenTurn.ts) nothing is turned in here.
 */
export function stagePlan(width: number, height: number, system = false) {
	const tall = height > width * 1.15;
	const turned = tall && !system;
	const w = turned ? height : width, h = turned ? width : height;
	// a low window shows the ground close, a high one more of the sky; upright the island must still be wide enough to steer
	const rows = turned || w > h * 1.6 ? (h < 520 ? 36 : 48) : w > h ? 55 : 50;
	const scale = Math.min(h / rows, w / 37);
	return { tall, turned, width: Math.min(w, scale * 152), rows, scale, w, h };
}
