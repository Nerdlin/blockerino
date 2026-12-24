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
