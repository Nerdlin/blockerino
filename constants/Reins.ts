// The scene is steered with one finger anywhere on it, as KTC is on a phone: put it down and slide it, or just hold it on one
// side of the picture, and the horse goes that way; slide further and he gallops. Pull it down and hold: coins go out of the
// purse. A short touch throws one coin or strikes. The big square buttons are still there for whoever wants them.

export type Rein =
	/** he rides; 0 lets go */ | { t: "ride"; dir: -1 | 0 | 1; fast: boolean }
	/** pulled down and held: paying */ | { t: "pull"; on: boolean }
	| { t: "tap" };

/** pixels of the screen: a slide is a slide from here on, a gallop from there on, a pull down from there on */
export const SLIDE = 14, FAR = 96, PULL = 26;
/** ms: held still for so long the finger means the side it lies on; let go before that it was a touch */
export const HOLD = 170;

type Touch = { x: number; y: number; at: number; mode: "" | "ride" | "pull"; dir: -1 | 0 | 1; fast: boolean };

/** One finger, turned into what it means. Pure: the time comes from outside. `width` is the width of the scene. */
export function createReins(say: (rein: Rein) => void) {
	let touch: Touch | null = null;
	const ride = (dir: -1 | 0 | 1, fast: boolean) => {
		if (!touch || (touch.mode === "ride" && touch.dir === dir && touch.fast === fast)) return;
		touch.mode = "ride";
		touch.dir = dir;
		touch.fast = fast;
		say({ t: "ride", dir, fast });
	};
	return {
		down(x: number, y: number, at: number) { touch = { x, y, at, mode: "", dir: 0, fast: false }; },
		move(x: number, y: number) {
			if (!touch || touch.mode === "pull") return;
			const dx = x - touch.x, dy = y - touch.y;
			if (touch.mode === "" && dy >= PULL && dy > Math.abs(dx) * 1.2) {
				touch.mode = "pull";
				say({ t: "pull", on: true });
			} else if (Math.abs(dx) >= SLIDE && (touch.mode === "ride" || Math.abs(dx) > dy)) ride(dx > 0 ? 1 : -1, Math.abs(dx) >= FAR);
		},
		/** Called while the finger lies still. */
		rest(at: number, width: number) {
			if (touch && touch.mode === "" && at - touch.at >= HOLD) ride(touch.x > width / 2 ? 1 : -1, false);
		},
		up(at: number) {
			const was = touch;
			touch = null;
			if (!was) return;
			if (was.mode === "ride") say({ t: "ride", dir: 0, fast: false });
			else if (was.mode === "pull") say({ t: "pull", on: false });
			else if (at - was.at < HOLD * 1.6) say({ t: "tap" });
		},
		/** The finger was taken away by the system: everything is let go, nothing is done. */
		drop() {
			const was = touch;
			touch = null;
			if (was?.mode === "ride") say({ t: "ride", dir: 0, fast: false });
			else if (was?.mode === "pull") say({ t: "pull", on: false });
		},
	};
}

// What the finger means is told to whoever can act on it now: the scene rides, the offer under the horse is paid.
const hands = new Set<(rein: Rein) => void>();
export const tellRein = (rein: Rein) => [...hands].forEach((hand) => hand(rein));
export function onRein(hand: (rein: Rein) => void): () => void {
	hands.add(hand);
	return () => void hands.delete(hand);
}
