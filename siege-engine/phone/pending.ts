// Purchases on their way through the bridge. A scene that is taken down before the page hears the answer would be charged
// and get nothing, so whoever closes a scene waits for these first.

export function createPending(limit = 6000) {
	const open: ReturnType<typeof setTimeout>[] = [];
	let waiting: (() => void)[] = [];
	const listeners = new Set<() => void>();
	const changed = () => {
		if (!open.length) {
			waiting.forEach((done) => done());
			waiting = [];
		}
		listeners.forEach((listener) => listener());
	};
	const end = () => {
		if (!open.length) return;
		clearTimeout(open.shift());
		changed();
	};
	return {
		begin() {
			// a page that never answers does not keep the scene open for ever
			open.push(setTimeout(end, limit));
			changed();
		},
		end,
		busy: () => open.length > 0,
		idle: () => new Promise<void>((done) => (open.length ? waiting.push(done) : done())),
		subscribe(listener: () => void) {
			listeners.add(listener);
			return () => { listeners.delete(listener); };
		},
	};
}
export const pendingPurchases = createPending();

/**
 * The page is a world of its own: what happened there in the last moment is still on its way when its window closes. Before a
 * window goes, its page is asked to tell everything, and the window waits for the answer. A page that does not answer is not
 * waited for longer than `limit`.
 */
export function createFarewell(limit = 700) {
	const pages = new Set<(n: number) => void>();
	const waiting = new Map<number, () => void>();
	let asked = 0;
	return {
		/** A page that can be asked: `ask` hands it the number of the question. */
		join(ask: (n: number) => void) {
			pages.add(ask);
			return () => void pages.delete(ask);
		},
		answered: (n: number) => waiting.get(n)?.(),
		all: async (): Promise<void> => {
			await Promise.all([...pages].map((ask) => new Promise<void>((done) => {
				const n = ++asked;
				const over = () => { clearTimeout(timer); waiting.delete(n); done(); };
				const timer = setTimeout(over, limit);
				waiting.set(n, over);
				ask(n);
			})));
		},
	};
}
export const farewell = createFarewell();
