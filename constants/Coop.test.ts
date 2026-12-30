import { createStore } from "jotai";
import { frontAtom, freshFront, type Front } from "./CampFront";
import { CoopGuest, CoopHost, type Frame } from "./CoopLink";
import { apply, applyFront, diff } from "./CoopPatch";

const merge = <T,>(before: T, mine: T, theirs: T) => apply(theirs, diff(before, mine)!) as T;

describe("a deed put into a camp that has gone on", () => {
	it("keeps what both of them did to the same numbers", () => {
		expect(merge({ chests: 4, days: 2 }, { chests: 3, days: 2 }, { chests: 6, days: 3 })).toEqual({ chests: 5, days: 3 });
	});
	it("a coin that both took is taken once", () => {
		expect(merge({ gathered: 1 }, { gathered: 0b101 }, { gathered: 0b111 })).toEqual({ gathered: 0b111 });
		expect(merge<{ gathered?: number }>({}, { gathered: 2 }, { gathered: 3 })).toEqual({ gathered: 3 });
	});
	it("adds to a list and takes from it without losing the other's", () => {
		expect(merge({ strays: ["a", "b"] }, { strays: ["b"] }, { strays: ["a", "b", "c"] })).toEqual({ strays: ["b", "c"] });
	});
	it("a field that is gone goes, a new one comes", () => {
		expect(merge<object>({ ship: 1, bell: 5 }, { ship: 1, course: 2 }, { ship: 1, bell: 5, dog: true })).toEqual({ ship: 1, course: 2, dog: true });
	});
	it("says nothing when nothing changed, and survives JSON", () => {
		expect(diff({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBeNull();
		const p = diff({ a: [1, 2], b: { c: 1 } }, { a: [1, 3], b: {} });
		expect(apply({ a: [1, 2], b: { c: 1 } }, JSON.parse(JSON.stringify(p)))).toEqual({ a: [1, 3], b: {} });
	});
	it("the squad on the march is the one of the list", () => {
		const front = { ...freshFront, squads: [{ armour: 2 }] } as unknown as Front;
		const sent = { ...front, assault: { side: "east", start: 1, hits: 0, squad: front.squads![0] } } as unknown as Front;
		const next = applyFront(front, JSON.parse(JSON.stringify(diff(front, sent))));
		expect(next.assault!.squad).toBe(next.squads![0]);
	});
});

function two(call = async () => true as unknown) {
	const a = createStore(), b = createStore();
	a.set(frontAtom, { ...freshFront, chests: 2, days: 3 });
	let host: CoopHost, guest: CoopGuest;
	const over = (frame: Frame) => JSON.parse(JSON.stringify(frame)) as Frame;
	host = new CoopHost({ send: (f) => guest?.receive(over(f)) }, { store: a, world: () => ({ levels: { fire: 2 } }), clock: () => ({ now: 1000, held: false }), call });
	guest = new CoopGuest({ send: (f) => host.receive(over(f)) }, b, () => undefined);
	guest.hello();
	return { a, b, host, guest };
}

describe("two riders on one line", () => {
	it("the guest gets the camp of the host", () => {
		const { b, guest, host } = two();
		expect(b.get(frontAtom).days).toBe(3);
		expect(guest.world).toEqual({ levels: { fire: 2 } });
		expect([guest.news, host.news]).toEqual(["together", "together"]);
	});
	it("a deed of the guest is done in both camps, once", () => {
		const { a, b, guest } = two();
		guest.act((front) => ({ ...front, chests: front.chests! + 1 }));
		expect([a.get(frontAtom).chests, b.get(frontAtom).chests]).toEqual([3, 3]);
	});
	it("what the guest's scene does by itself is taken back", () => {
		const { a, b } = two();
		b.set(frontAtom, (front: Front) => ({ ...front, days: 9 }));
		expect([a.get(frontAtom).days, b.get(frontAtom).days]).toEqual([3, 3]);
	});
	it("what the host does is told with the next beat", () => {
		const { a, b, host } = two();
		a.set(frontAtom, (front: Front) => ({ ...front, days: 4 }));
		host.tick();
		expect(b.get(frontAtom).days).toBe(4);
	});
	it("whoever has not said hello, or has no seat, is not listened to", () => {
		const { host } = two(), strike = jest.fn();
		host.onStrike = strike;
		host.receive({ k: "hello", from: "fifth", v: 3, seat: 4 });
		host.receive({ k: "strike", from: "fifth", x: 4 });
		expect(strike).not.toHaveBeenCalled();
	});
	it("one coin on the road is one coin, whoever asks for it and how often", () => {
		const { host, guest } = two(), take = jest.fn();
		host.drops.set(7, { id: 7, x: 100, take });
		host.tick();
		expect(guest.coins).toEqual([[7, 100, 1]]);
		guest.take(7);
		guest.take(7);
		expect(take).toHaveBeenCalledTimes(1);
		expect(guest.coins).toEqual([]);
	});
	it("a purchase is answered by the host's shop", async () => {
		const call = jest.fn(async (method: string) => method === "hire"), { guest } = two(call as never);
		await expect(guest.call("hire", "1")).resolves.toBe(true);
		await expect(guest.call("buy", "wall:3")).resolves.toBe(false);
	});
	it("silence is a lost line, a word brings it back, a farewell ends it", () => {
		const { host, guest } = two(), later = Date.now() + 7000;
		guest.tick(later - 6900);
		(guest as unknown as { heard: number }).heard = later - 7000;
		(guest as unknown as { helloAt: number }).helloAt = later;
		guest.tick(later);
		expect(guest.news).toBe("lost");
		guest.hello(later);
		expect(guest.news).toBe("together");
		host.dispose();
		expect(guest.news).toBe("over");
	});
});
