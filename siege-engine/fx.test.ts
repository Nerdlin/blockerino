import { emitFx, onFx, type SiegeFx } from "./fx";

test("an event reaches everyone who listens, until they stop", () => {
	const seen: SiegeFx[] = [], other: SiegeFx[] = [];
	const stop = onFx((e) => seen.push(e));
	const stopOther = onFx((e) => other.push(e));
	emitFx({ t: "coinPick", x: 4 });
	stop();
	emitFx({ t: "shake", px: 2 });
	stopOther();
	expect(seen).toEqual([{ t: "coinPick", x: 4 }]);
	expect(other).toHaveLength(2);
});

test("nobody listening is fine, and a listener may leave while being told", () => {
	expect(() => emitFx({ t: "shake", px: 1 })).not.toThrow();
	let calls = 0;
	const stop = onFx(() => { calls++; stop(); });
	const last = onFx(() => { calls++; });
	emitFx({ t: "shake", px: 1 });
	emitFx({ t: "shake", px: 1 });
	last();
	expect(calls).toBe(3);
});
