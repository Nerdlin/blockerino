// The land has grown (2026-12-28): what lies outside the outer walls stands further out than it did. A save from before that is moved
// over once, when it is read, so that nobody wakes up in the sea and a tool that was dropped lies where it was dropped.

/** The land as it is now. A save without a number is of the first one. */
export const LAND = 2;
/** Where a cell of the first land is now. The shore and all before it went out by SHORE_OUT, the ground behind it was stretched. */
export function settle(x: number): number {
	for (const [a, b, c, d] of STRETCH) if (x <= b) return Math.round((c + (x - a) / (b - a) * (d - c)) * 10) / 10;
	return x;
}
/** from..to of the first land, and where that is today */
const STRETCH: readonly (readonly [number, number, number, number])[] = [[-120, 0, -162, -42], [0, 14, -42, 14]];

type Placed = { x?: unknown };
const move = (it: unknown, ...keys: string[]) => {
	if (!it || typeof it !== "object") return;
	const at = it as Record<string, unknown>;
	for (const key of keys) if (typeof at[key] === "number" && Number.isFinite(at[key])) at[key] = settle(at[key] as number);
};
/** The save as it is written, with every place in it moved to the land of today. What cannot be read is given back as it is. */
export function resettled(raw: string | null): string | null {
	if (!raw) return raw;
	try {
		const saved = JSON.parse(raw) as { land?: number; stay?: Placed; front?: Record<string, unknown> } | null;
		if (!saved || typeof saved !== "object" || (saved.land ?? 1) >= LAND) return raw;
		const { front } = saved;
		move(saved.stay, "x");
		if (front && typeof front === "object") {
			move(front.resting, "x");
			move(front.chase, "x", "portal");
			move(front.assault, "target");
			move((front.land as { axe?: unknown } | undefined)?.axe, "x");
			if (Array.isArray(front.strays)) for (const stray of front.strays) move(stray, "x");
		}
		return JSON.stringify({ ...saved, land: LAND });
	} catch {
		return raw;
	}
}
