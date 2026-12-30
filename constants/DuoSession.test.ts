import { createStore } from "jotai";
import { frontAtom, type Front } from "./CampFront";
import type { CoopGuest, Frame } from "./CoopLink";
import { CROWN_LIES_MS, DuoSession, newVillage, readDuo, readVillage, type DuoSave, type Seat } from "./DuoSession";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

/** The room of the worker in small: two seats, one kept village, who is there. */
class Room {
	seats: (string | null)[] = [null, null, null, null];
	kept: { rev: number; d: string } | null = null;
	there = new Map<string, DuoSession>();
	/** every page hears everything in the order it was said */ private line: (() => void)[] = [];
	private busy = false;
	say(runs: (() => void)[]) {
		this.line.push(...runs);
		if (this.busy) return;
		this.busy = true;
		while (this.line.length) this.line.shift()!();
		this.busy = false;
	}
	take(user: string) { let i = this.seats.indexOf(user); if (i < 0) { i = this.seats.indexOf(null); if (i >= 0) this.seats[i] = user; } return i; }
}
let clock = 0;
beforeEach(() => { clock = 1_000_000; jest.spyOn(Date, "now").mockImplementation(() => clock); });
afterEach(() => jest.restoreAllMocks());

function rider(room: Room, user: string, save: DuoSave, guest = false) {
	const store = createStore(), it = { store, save, online: false, asleep: false } as { store: typeof store; save: DuoSave; online: boolean; asleep: boolean; duo: DuoSession; on(): void; off(): void; quit(): void; wait(ms: number): void };
	const others = () => [...room.there].filter(([name]) => name !== user).map(([, duo]) => duo);
	const seat = () => room.seats.indexOf(user);
	it.duo = new DuoSession(save, {
		store, now: () => clock, clock: () => ({ now: clock, held: false }), align: () => undefined, asleep: () => it.asleep, write: (s) => { it.save = s; },
		line: {
			send: (f) => { if (it.online) room.say(others().map((duo) => () => duo.receive(JSON.parse(JSON.stringify(f)) as Frame))); },
			keep: (rev, d) => { if (it.online && (!room.kept || rev > room.kept.rev)) room.kept = { rev, d }; return it.online; },
			renew: () => { it.off(); it.on(); },
			giveUp: () => { room.seats[room.seats.indexOf(user)] = null; if (!room.seats.some(Boolean)) room.kept = null; },
		},
	}, guest);
	it.on = () => {
		if (room.take(user) < 0) return it.duo.full();
		it.online = true;
		const friends = [...room.there.keys()].filter((name) => name !== user).map((name) => room.seats.indexOf(name));
		room.there.set(user, it.duo);
		others().forEach((duo) => duo.seen(seat(), true));
		it.duo.joined({ kept: { seat: seat(), rev: room.kept?.rev ?? 0, d: room.kept?.d ?? null }, friends });
	};
	it.off = () => { it.online = false; room.there.delete(user); it.duo.down(); others().forEach((duo) => duo.seen(seat(), false)); };
	it.quit = () => { it.duo.end(); it.off(); };
	// the scene of each says where its rider is
	const beat = (duo: DuoSession) => {
		if (duo.coop) duo.coop.report ??= () => ({ rider: { x: 300, g: 0, e: 0, s: 0, u: 0, wear: null, steed: 0 }, hour: { stage: "away", since: clock, dusk: false, wrath: false }, foes: [] });
		duo.tick(clock);
	};
	it.wait = (ms) => { for (let t = 0; t < ms; t += 250) { clock += 250; beat(it.duo); others().forEach(beat); } };
	return it;
}
const front = (r: ReturnType<typeof rider>) => r.store.get(frontAtom);
const days = (r: ReturnType<typeof rider>, n: number) => r.store.set(frontAtom, (f: Front) => ({ ...f, days: n }));
function pair() {
	const room = new Room(), a = rider(room, "a", newVillage("123456"));
	a.on();
	const b = rider(room, "b", newVillage("123456"), true);
	b.on();
	a.wait(500);
	return { room, a, b };
}

describe("the village of two", () => {
	it("one makes it, the other comes by the code: a purse and a crown each", () => {
		const { a, b } = pair();
		expect([a.duo.leading, b.duo.leading, b.duo.phase]).toEqual([true, false, "play"]);
		expect([a.duo.save.seat, b.duo.save.seat]).toEqual<Seat[]>([0, 1]);
		expect(b.duo.purse).toEqual({ coins: 8, crown: true });
	});
	it("each pays out of his own purse, and both see the building", async () => {
		const { a, b } = pair();
		await expect(b.duo.ask("hire", "3")).resolves.toBe(true);
		expect([a.duo.purse.coins, b.duo.purse.coins]).toEqual([8, 5]);
		await expect(b.duo.ask("buy", "hall:3")).resolves.toBe(true);
		a.wait(250);
		expect([a.duo.purse.coins, b.duo.purse.coins]).toEqual([8, 2]);
		expect([a.duo.goods.camp.levels.fire, b.duo.goods.camp.levels.fire]).toEqual([1, 1]);
		await expect(b.duo.ask("hire", "3")).resolves.toBe(false);
	});
	it("the leader goes, and the other plays on from there; coming back he follows", async () => {
		const { room, a, b } = pair();
		days(a, 5);
		await a.duo.ask("hire", "2");
		a.wait(500);
		a.quit();
		expect([b.duo.leading, front(b).days, b.duo.purse.coins]).toEqual([true, 5, 8]);
		days(b, 6);
		b.wait(9000);
		const again = rider(room, "a", a.save);
		again.on();
		b.wait(500);
		expect([again.duo.leading, b.duo.leading]).toEqual([false, true]);
		expect([front(again).days, again.duo.purse.coins]).toEqual([6, 6]);
	});
	it("one plays while the other is away, by turns, and never enters the code again", () => {
		const { room, a, b } = pair();
		a.wait(1000);
		a.quit();
		b.quit();
		const alone = rider(room, "b", b.save);
		alone.on();
		expect(alone.duo.leading).toBe(true);
		days(alone, 9);
		alone.quit();
		const later = rider(room, "a", readDuo(JSON.stringify(a.save))!);
		later.on();
		expect([later.duo.leading, front(later).days]).toEqual([true, 9]);
	});
	it("without any line he plays with the copy of his device", () => {
		const { room, a } = pair();
		days(a, 4);
		a.quit();
		const offline = rider(room, "a", a.save);
		offline.wait(4500);
		expect([offline.duo.leading, front(offline).days]).toEqual([true, 4]);
	});
	it("of two that went apart the one played further goes on", () => {
		const { room, a, b } = pair();
		a.wait(1000);
		a.quit();
		b.quit();
		const x = rider(room, "a", a.save), y = rider(room, "b", b.save);
		x.wait(4500);
		y.wait(4500);
		for (let i = 1; i < 6; i++) { days(y, 20 + i); y.wait(8500); }
		days(x, 7);
		x.wait(8500);
		x.on();
		y.on();
		y.wait(2000);
		expect([x.duo.leading, y.duo.leading]).toEqual([false, true]);
		expect(front(x).days).toBe(25);
	});
	it("a silent leader is replaced; who puts the game away hands it over", () => {
		const { room, a, b } = pair();
		a.wait(500);
		a.online = false;
		for (let t = 0; t < 10000; t += 250) { clock += 250; b.duo.tick(clock); }
		expect(b.duo.leading).toBe(true);
		const second = pair();
		second.a.asleep = true;
		second.a.wait(2500);
		expect([second.a.duo.leading, second.b.duo.leading]).toEqual([false, true]);
		void room;
	});
	it("who slept while he led comes back to what the friend has done", () => {
		const { a, b } = pair();
		a.online = false;
		for (let t = 0; t < 14000; t += 250) { clock += 250; b.duo.tick(clock); }
		expect(b.duo.leading).toBe(true);
		days(b, 12);
		// he has saved more often than the friend, and still follows
		for (let i = 0; i < 9; i++) a.duo.keep(true);
		a.wait(1500);
		expect([a.duo.leading, b.duo.leading, front(a).days]).toEqual([false, true, 12]);
	});
	it("a code nobody has built under is no village, and a fifth rider finds every seat taken", () => {
		const empty = new Room(), lost = rider(empty, "x", newVillage("000000"), true);
		lost.on();
		expect([lost.duo.phase, empty.seats]).toEqual(["none", [null, null, null, null]]);
		const { room } = pair(), more = ["c", "d", "e"].map((name) => rider(room, name, newVillage("123456"), true));
		more.forEach((it) => it.on());
		expect(more.map((it) => it.duo.phase)).toEqual(["play", "play", "full"]);
	});
	it("a new friend in the seat of the one who left begins with a purse of his own", async () => {
		const { room, a, b } = pair();
		await b.duo.ask("hire", "7");
		b.quit();
		room.seats[1] = null;
		const c = rider(room, "c", newVillage("123456"), true);
		c.on();
		a.wait(500);
		expect(c.duo.purse).toEqual({ coins: 8, crown: true });
	});
});

describe("four in one village", () => {
	function four() {
		const { room, a, b } = pair(), c = rider(room, "c", newVillage("123456"), true), d = rider(room, "d", newVillage("123456"), true);
		c.on();
		d.on();
		a.wait(1000);
		return { room, a, b, c, d, all: [a, b, c, d] };
	}
	it("each has his seat and his purse, and sees the three others", async () => {
		const { a, c, all } = four();
		expect(all.map((it) => [it.duo.save.seat, it.duo.leading, it.duo.coop!.riders])).toEqual([[0, true, 4], [1, false, 4], [2, false, 4], [3, false, 4]]);
		await expect(c.duo.ask("hire", "5")).resolves.toBe(true);
		a.wait(250);
		expect(all.map((it) => it.duo.goods.purses.map((p) => p.coins))).toEqual(Array(4).fill([8, 8, 3, 8]));
	});
	it("two of them ask at the same moment, and each gets his own answer", async () => {
		const { b, c } = four();
		await expect(Promise.all([b.duo.ask("hire", "9"), c.duo.ask("hire", "2")])).resolves.toEqual([false, true]);
	});
	it("a deed of one is seen by all, once", () => {
		const { a, d, all } = four();
		(d.duo.coop as CoopGuest).act((f) => ({ ...f, chests: (f.chests ?? 0) + 1 }));
		a.wait(500);
		expect(all.map((it) => front(it).chests)).toEqual([1, 1, 1, 1]);
	});
	it("the leader goes: the next seat leads, the others follow him, and nothing is lost", () => {
		const { a, b, c, d } = four();
		days(a, 5);
		a.wait(500);
		a.quit();
		// he counts them at once: a night that begins anew is as hard as it was
		expect([b.duo.leading, b.duo.coop!.riders]).toEqual([true, 3]);
		b.wait(500);
		expect([b, c, d].map((it) => [it.duo.leading, front(it).days, it.duo.coop!.riders])).toEqual([[true, 5, 3], [false, 5, 3], [false, 5, 3]]);
		days(b, 6);
		b.wait(500);
		expect([front(c).days, front(d).days]).toEqual([6, 6]);
	});
	it("a leader who falls silent is followed by one, not by three", () => {
		const { a, b, c, d } = four();
		a.online = false;
		for (let t = 0; t < 14000; t += 250) { clock += 250; [b, c, d].forEach((it) => it.duo.tick(clock)); }
		expect([b, c, d].map((it) => it.duo.leading)).toEqual([true, false, false]);
	});
	it("whoever does not follow the new leader is not counted for long", () => {
		const { a, b, c } = four();
		c.online = false;
		a.quit();
		expect(b.duo.coop!.riders).toBe(3);
		b.wait(5500);
		expect(b.duo.coop!.riders).toBe(2);
	});
	it("a deed after the leader has changed still counts", () => {
		const { a, b, c, d } = four();
		const act = (it: typeof c) => (it.duo.coop as CoopGuest).act((f) => ({ ...f, chests: (f.chests ?? 0) + 1 }));
		act(c); act(c); a.wait(500);
		a.quit();
		b.wait(500);
		act(c); act(d);
		b.wait(500);
		expect([b, c, d].map((it) => front(it).chests)).toEqual([4, 4, 4]);
	});
	it("the village stands while one of those who are there has a crown", () => {
		const { a, all } = four();
		for (const seat of [1, 2, 3]) a.duo.unseat(seat, 300 + seat);
		expect(a.duo.goods.lying).toHaveLength(3);
		a.wait(CROWN_LIES_MS + 500);
		expect([front(a).defeated, a.duo.coop!.bareFriends, all[1].duo.coop!.crowns]).toEqual([undefined, 0b1110, 1]);
		a.duo.unseat(0, 300);
		a.wait(CROWN_LIES_MS + 500);
		expect(front(a).defeated).toBe(true);
	});
	it("a village of two from before has room for two more", () => {
		const old = JSON.parse(four().a.save.village!) as { purses: unknown[] };
		expect(readVillage(JSON.stringify({ ...old, purses: [{ coins: 3, crown: true }, { coins: 4, crown: false }] }), clock)!.purses)
			.toEqual([{ coins: 3, crown: true }, { coins: 4, crown: false }, { coins: 8, crown: true }, { coins: 8, crown: true }]);
	});
});

describe("the crowns", () => {
	it("one that is not picked up is gone; the friend buys it back", async () => {
		const { a, b } = pair();
		expect(a.duo.unseat(1, 300)).toBe(true);
		a.wait(500);
		expect([b.duo.coop!.bare, await b.duo.ask("hire", "1")]).toEqual([true, false]);
		a.wait(CROWN_LIES_MS);
		expect(a.duo.coop!.bareFriends).toBe(0b10);
		await expect(a.duo.ask("redeem", "1")).resolves.toBe(true);
		a.wait(250);
		expect([a.duo.purse.coins, b.duo.purse.crown]).toEqual([0, true]);
	});
	it("either of them may pick it up in time", async () => {
		const { a, b } = pair();
		a.duo.unseat(0, 300);
		a.wait(500);
		await expect(b.duo.ask("raise", "0")).resolves.toBe(true);
		a.wait(CROWN_LIES_MS + 500);
		expect(a.duo.purse.crown).toBe(true);
	});
	it("the village falls only with the last crown, and either can begin again", async () => {
		const { a, b } = pair();
		a.duo.unseat(1, 300);
		a.wait(CROWN_LIES_MS + 500);
		expect(front(a).defeated).toBeFalsy();
		a.duo.unseat(0, 300);
		a.wait(CROWN_LIES_MS + 500);
		expect([front(a).defeated, front(b).defeated]).toEqual([true, true]);
		expect(a.duo.goods.purses).toEqual(Array(4).fill({ coins: 8, crown: true }));
		await expect(b.duo.ask("again")).resolves.toBe(true);
		a.wait(250);
		expect([front(a).defeated, front(b).defeated]).toEqual([undefined, undefined]);
	});
	it("left alone without a crown he gets one: somebody has to rule", () => {
		const { a, b } = pair();
		a.duo.unseat(0, 300);
		a.wait(CROWN_LIES_MS + 500);
		b.quit();
		a.wait(500);
		expect(a.duo.purse.crown).toBe(true);
	});
});

it("a damaged save is no village", () => {
	expect(readDuo("{")).toBeNull();
	expect(readDuo(JSON.stringify({ v: 1, code: "12", seat: 0 }))).toBeNull();
	expect(readDuo(JSON.stringify({ v: 1, code: "123456", seat: 1, rev: 4, village: "x" }))).toEqual({ v: 1, code: "123456", seat: 1, rev: 4, village: "x" });
});
