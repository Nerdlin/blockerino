// A central hold stays a payment until release. A deliberate slide before the hold takes the reins.
export type Rein =
	/** he rides; 0 lets go */ | { t: "ride"; dir: -1 | 0 | 1; fast: boolean }
	/** held still in the middle of the picture: paying */ | { t: "pull"; on: boolean }
	| { t: "tap" };

/** pixels of the screen: a slide is a slide from here on, a gallop from there on */
export const SLIDE = 34, FAR = 96;
/** ms: held still for so long the finger means the side it lies on; let go before that it was a touch */
export const HOLD = 170;
/** the part of the width at either edge where a finger that lies still always means that side */
export const EDGE = .30;

type Touch = { x: number; y: number; at: number; mode: "" | "ride" | "pull"; side: -1 | 0 | 1; dir: -1 | 0 | 1; fast: boolean };

/** One finger, turned into what it means. Pure: the time comes from outside. `width` is the width of the scene. */
export function createReins(say: (rein: Rein) => void) {
	let touch: Touch | null = null;
	let last = { side: 0, at: -Infinity };
	const sideAt = (x: number, width: number) => x < width * EDGE ? -1 : x > width * (1 - EDGE) ? 1 : 0;
	const ride = (dir: -1 | 0 | 1, fast: boolean) => {
		if (!touch || (touch.mode === "ride" && touch.dir === dir && touch.fast === fast)) return;
		touch.mode = "ride";
		touch.dir = dir;
		touch.fast = fast;
		say({ t: "ride", dir, fast });
	};
	const pull = () => {
		if (!touch) return;
		touch.mode = "pull";
		say({ t: "pull", on: true });
	};
	return {
		down(x: number, y: number, at: number, width = Infinity) {
			const side = Number.isFinite(width) ? sideAt(x, width) : 0;
			touch = { x, y, at, mode: "", side, dir: 0, fast: false };
			if (side && side === last.side && at - last.at <= 310) ride(side, true);
			last.at = -Infinity;
		},
		move(x: number, y: number) {
			if (!touch) return;
			const dx = x - touch.x, dy = y - touch.y;
			if (touch.mode === "pull") return;
			// up and down mean nothing: only the way to the side does
			if (Math.abs(dx) >= SLIDE && Math.abs(dx) > Math.abs(dy) * 1.15)
				ride(dx > 0 ? 1 : -1, Math.abs(dx) >= FAR || (touch.fast && touch.dir === Math.sign(dx)));
		},
		/** Called while the finger lies still. */
		rest(at: number, width: number) {
			if (!touch || touch.mode !== "" || at - touch.at < HOLD) return;
			touch.side = sideAt(touch.x, width);
			if (!touch.side) pull();
			else ride(touch.side, false);
		},
		up(at: number) {
			const was = touch;
			touch = null;
			if (!was) return;
			if (was.side && was.mode !== "pull" && at - was.at <= 280) last = { side: was.side, at };
			if (!was.mode && was.side) {
				say({ t: "ride", dir: was.side, fast: false });
				say({ t: "ride", dir: 0, fast: false });
			} else if (was.mode === "ride") say({ t: "ride", dir: 0, fast: false });
			else if (was.mode === "pull") say({ t: "pull", on: false });
			else say({ t: "tap" });
		},
		/** The finger was taken away by the system: everything is let go, nothing is done. */
		drop() {
			last.at = -Infinity;
			const was = touch;
			touch = null;
			if (was?.mode === "ride") say({ t: "ride", dir: 0, fast: false });
			else if (was?.mode === "pull") say({ t: "pull", on: false });
		},
	};
}

// What the finger means is told to whoever can act on it now: the scene rides, the offer under the horse is paid.
const hands = new Set<(rein: Rein) => void>();
/** The offers that stand under the horse now. */
const offers = new Set<object>();
export const offered = () => offers.size > 0;
export function onOffer(): () => void {
	const mine = {};
	offers.add(mine);
	return () => void offers.delete(mine);
}
export const tellRein = (rein: Rein) => [...hands].forEach((hand) => hand(rein));
export function onRein(hand: (rein: Rein) => void): () => void {
	hands.add(hand);
	return () => void hands.delete(hand);
}
