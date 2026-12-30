import { createContext, useSyncExternalStore } from "react";
import type { createStore } from "jotai";
import { frontAtom, type Attacker, type Front } from "./CampFront";
import { packFront, unpackFront, type PackedFront } from "@/siege-engine/phone/bridge";
import { applyFront, diff, type Patch } from "./CoopPatch";
import type { HeroWear } from "./CampHero";
import type { Charge, Skill } from "./HeroSkill";

// Two to four riders in one camp (docs/siege-coop-2.0-plan.md). The host's scene runs the camp as ever: the hour, the raiders, the coins on
// the road, the purse. The guest's scene is the same scene over the host's camp: it draws what the host tells it, rides its own
// horse, and sends what its rider does. Nothing of this touches the net: a wire is given to it, so a test joins them by a string.

type Store = ReturnType<typeof createStore>;
export const COOP_VERSION = 3;
/** So many riders share a village. */
export const SEATS = 4;
export type CoopNews = "waiting" | "together" | "lost" | "full" | "old" | "over";
/** What a rider does with his skill or the power of his mount: it happens in both scenes, and counts in the leader's. */
export type Cast = { skill?: Skill; power?: "gust" | "aegis" | "breath"; x: number; to: number; way: 1 | -1 };
/** A frame of the line. `from` is the page that sent it: a third one who knows the code is not listened to. */
export type Frame = { k: string; from: string; [part: string]: unknown };
export type Wire = { send: (frame: Frame) => void };

/** id, kind, cell, height, way, what he does, the picture of it, a tool in his hands */
export type FoeSeen = [id: string, kind: Attacker, x: number, h: number, way: 1 | -1, act: string, tool: string | 0];
export type Hour = { stage: "away" | "walk" | "attack" | "die"; since: number; dusk: boolean; wrath: boolean };
/** where a rider is, his gait, his head in the grass, swings of his sword, without his crown, what he sits on */
export type RiderSeen = { x: number; g: 0 | 1; e: 0 | 1; s: number; u: 0 | 1; wear: HeroWear | null; steed: string | 0 };
export type Report = { rider: RiderSeen; hour?: Hour; foes?: FoeSeen[] };
export type Drop = { id: number; x: number; take: () => void; /** it may be picked up: not in the first moments after it was thrown */ ripe?: () => boolean; lies?: () => boolean };

const DEAF_MS = 5000;
const TICK_MS = 80, STILL_MS = 500;
const round = (x: number) => Math.round(x * 100) / 100;

export type Village = { /** seats of those who are here */ readonly here: readonly number[]; coinsOf(seat: number): number; /** the crown of a seat falls at `x`; false when there was none */ unseat(seat: number, x: number): boolean; ask(method: string, arg?: string): Promise<boolean>; goods: { lying: { seat: number; x: number; since: number }[] } };
abstract class Side {
	abstract readonly role: "host" | "guest";
	readonly me = Math.random().toString(36).slice(2, 10);
	/** the other riders as they were last told of, by their seats */ peers = new Map<number, RiderSeen>();
	/** how many ride here now, he among them */ get riders() { return 1 + this.peers.size; }
	news: CoopNews = "waiting";
	/** the purses and the crowns (DuoSession) */ village: Village | null = null;
	/** he rides without his crown now */ bare = false;
	/** others who are here and wear a crown */ crowns = 0;
	/** a bit for the seat of everybody here whose crown can be bought back */ bareFriends = 0;
	/** set by the scene */ onCast: ((cast: Cast, seat: number) => void) | null = null;
	/** what the scene has to say about itself, asked for every beat */ report: (() => Report) | null = null;
	protected heard = 0;
	private last = "";
	private lastAt = 0;
	private listeners = new Set<() => void>();
	constructor(protected wire: Wire, readonly seat = 0) {}
	cast(cast: Cast) { this.send("cast", { c: cast, by: this.me, seat: this.seat }); }
	subscribe = (listener: () => void) => { this.listeners.add(listener); return () => void this.listeners.delete(listener); };
	protected tell(news = this.news) { this.news = news; this.listeners.forEach((listener) => listener()); }
	protected send(k: string, parts: object = {}) { this.wire.send({ ...parts, k, from: this.me }); }
	/** A beat goes out only when something moved, and now and then to say that he is still there. */
	protected beat(k: string, now: number, body: object, more: object) {
		const text = JSON.stringify(body);
		if (text === this.last && now - this.lastAt < STILL_MS) return;
		this.last = text;
		this.lastAt = now;
		this.send(k, { ...body, ...more });
	}
	abstract receive(frame: Frame): void;
	abstract tick(now?: number): void;
	abstract dispose(bye?: boolean): void;
	bye() { this.send("bye"); }
}

export type HostParts = {
	store: Store;
	/** what the guest's scene is made of besides the expedition: the levels, the looks, the shop as data */ world: () => object;
	/** the hour of the island and whether it stands */ clock: () => { now: number; held: boolean };
	call: (method: string, arg?: string) => Promise<unknown>;
	/** somebody has come to a seat; `fresh`: for the first time */ arrived?: (seat: number, fresh: boolean) => void;
};
type Guest = { seat: number; heard: number; done: number };
export class CoopHost extends Side {
	readonly role = "host" as const;
	private guests = new Map<string, Guest>();
	private rev = 0;
	private sentWorld = "";
	private stale = true;
	/** coins that lie on the road here: the guest sees them and asks for the one he rides over */ drops = new Map<number, Drop>();
	private fallen: string[] = [];
	private seeded = 0;
	/** He takes over from another leader: those who were here still are, and have a moment to say so. */
	seed(peers: Map<number, RiderSeen>) { this.peers = new Map(peers); this.seeded = Date.now(); }
	/** the seat whose coins are gained or lost at this moment */ private acting: number | null = null;
	get actor() { return this.acting ?? this.seat; }
	/** Runs a gain or a loss of another rider: the purse asks for it at once (DuoSession). */
	asRider<T>(seat: number, run: () => T): T { this.acting = seat; try { return run(); } finally { this.acting = null; } }
	/** set by the scene */ onStrike: ((x: number) => void) | null = null;
	onToss: ((x: number) => void) | null = null;
	private close: () => void;
	constructor(wire: Wire, private parts: HostParts, seat = 0) {
		super(wire, seat);
		this.close = parts.store.sub(frontAtom, () => { this.stale = true; });
	}
	dispose(bye = true) { this.close(); if (bye) this.bye(); }
	get together() { return this.peers.size > 0; }
	/** One of the raiders is down: his picture there falls as well, and does not just go. */
	fell(id: string) { if (this.guests.size) this.fallen.push(id); }
	strikeGuest(seat: number, x: number, coin: boolean) { for (const [to, it] of this.guests) if (it.seat === seat) this.send("hit", { to, x, coin }); }
	private front() {
		this.stale = false;
		const { chase: _own, ...front } = this.parts.store.get(frontAtom);
		this.send("front", { rev: ++this.rev, acks: Object.fromEntries([...this.guests].map(([page, it]) => [page, it.done])), packed: packFront(front as Front) });
	}
	private world(force = false) {
		const world = this.parts.world(), text = JSON.stringify(world);
		if (!force && text === this.sentWorld) return;
		this.sentWorld = text;
		this.send("world", { v: COOP_VERSION, world, now: this.parts.clock().now });
	}
	receive(frame: Frame) {
		if (frame.from === this.me) return;
		if (frame.k === "hello") {
			const seat = Number(frame.seat);
			if (frame.v !== COOP_VERSION) return this.send("no", { to: frame.from, why: "old" });
			if (!Number.isInteger(seat) || seat < 0 || seat >= SEATS || seat === this.seat) return;
			// the room keeps the seats: a new page in one of them is the same friend
			for (const [page, it] of this.guests) if (it.seat === seat && page !== frame.from) this.guests.delete(page);
			const known = this.guests.get(frame.from);
			this.guests.set(frame.from, { seat, heard: Date.now(), done: known?.done ?? 0 });
			this.parts.arrived?.(seat, frame.fresh === true);
			this.world(true);
			this.front();
			this.tell("together");
			return;
		}
		const it = this.guests.get(frame.from);
		if (!it) return;
		it.heard = Date.now();
		switch (frame.k) {
			case "me": this.peers.set(it.seat, frame.r as RiderSeen); this.tell("together"); break;
			case "deed": {
				const id = Number(frame.id);
				if (id > it.done) {
					it.done = id;
					this.parts.store.set(frontAtom, (now: Front) => applyFront(now, frame.p as Patch));
				}
				this.front();
				break;
			}
			case "call":
				void this.asRider(it.seat, () => this.parts.call(String(frame.method), frame.arg as string | undefined)).catch(() => false)
					.then((result) => { this.world(); this.send("reply", { to: frame.from, id: frame.id, result: result === true }); });
				break;
			case "strike": this.onStrike?.(Number(frame.x)); break;
			case "toss": this.onToss?.(Number(frame.x)); break;
			case "take": { const drop = this.drops.get(Number(frame.id)); this.drops.delete(Number(frame.id)); if (drop) this.asRider(it.seat, drop.take); break; }
			// the others see it too
			case "cast": this.onCast?.(frame.c as Cast, it.seat); this.send("cast", { c: frame.c, by: frame.from, seat: it.seat }); break;
			case "bye": this.leave(frame.from); break;
		}
	}
	private leave(page: string) {
		const it = this.guests.get(page);
		if (!it) return;
		this.guests.delete(page);
		this.peers.delete(it.seat);
		this.tell(this.peers.size ? "together" : "waiting");
	}
	tick(now = Date.now()) {
		for (const [page, it] of this.guests) {
			if (now - it.heard > DEAF_MS && this.peers.delete(it.seat)) this.tell(this.peers.size ? "together" : "lost");
			// his page is kept for a minute
			if (now - it.heard > 60000) this.leave(page);
		}
		if (this.seeded && now - this.seeded > DEAF_MS) {
			this.seeded = 0;
			const seats = new Set([...this.guests.values()].map((it) => it.seat));
			for (const seat of [...this.peers.keys()]) if (!seats.has(seat)) this.peers.delete(seat);
			this.tell(this.peers.size ? "together" : "waiting");
		}
		if (!this.guests.size) return;
		if (this.stale) this.front();
		this.world();
		const seen = this.report?.(), clock = this.parts.clock();
		const dead = this.fallen.splice(0);
		this.beat("tick", now, { h: clock.held ? 1 : 0, s: this.seat, r: [...(seen ? [[this.seat, seen.rider]] : []), ...this.peers], t: seen?.hour ?? null, f: seen?.foes ?? [], c: [...this.drops.values()].filter((it) => it.lies?.() ?? true).map((it) => [it.id, round(it.x), it.ripe?.() === false ? 0 : 1]), ...(dead.length ? { dead } : {}) }, { n: clock.now });
	}
}

export class CoopGuest extends Side {
	readonly role = "guest" as const;
	private shown: Front | null = null;
	private rev = 0;
	private count = 0;
	private pending: { id: number; p: Patch }[] = [];
	private asked = new Map<number, (yes: boolean) => void>();
	private host: string | null = null;
	/** the page that leads, and its seat */ get leader() { return this.host; }
	hostSeat = -1;
	private setting = false;
	private helloAt = 0;
	/** the first time in this village */ fresh = false;
	/** the wait for his own skill: the host has another */ charge: Charge | undefined;
	private begun = Date.now();
	private taken = new Set<number>();
	world: { [part: string]: unknown } | null = null;
	hour: Hour | null = null;
	held = false;
	foes: FoeSeen[] = [];
	coins: [id: number, x: number, ripe?: 0 | 1][] = [];
	/** those who have just gone down */ dead = new Set<string>();
	onHit: ((x: number, coin: boolean) => void) | null = null;
	private close: () => void;
	constructor(wire: Wire, private store: Store, /** told the host's hour with every beat */ private align: (now: number, held: boolean) => void, seat = 1) {
		super(wire, seat);
		// Whatever the scene here does to the camp by itself (a harvest, a repair, a dawn) is the host's to do: it is taken back at once.
		this.close = store.sub(frontAtom, () => { if (!this.setting && this.shown && store.get(frontAtom) !== this.shown) this.put(this.shown); });
	}
	dispose(bye = true) { this.close(); this.asked.forEach((answer) => answer(false)); this.asked.clear(); if (bye) this.bye(); }
	/** the camp as it is shown here */ get front() { return this.shown; }
	get silence() { return this.heard ? Date.now() - this.heard : Date.now() - this.begun; }
	/** The host has gone into the cave alone: there is nothing to show of it here. */
	get cave() { return !!this.shown?.tunnel; }
	private put(front: Front) {
		this.shown = front;
		this.setting = true;
		try { this.store.set(frontAtom, front); } finally { this.setting = false; }
	}
	/** A deed of the rider himself. It is seen here at once, and put into the host's camp. */
	act = (update: Front | ((now: Front) => Front)) => {
		if (!this.shown) return;
		const before = this.shown, next = typeof update === "function" ? update(before) : update, p = next === before ? null : diff(before, next);
		if (!p) return;
		const deed = { id: ++this.count, p };
		this.pending.push(deed);
		this.put(next);
		this.send("deed", deed);
	};
	call = (method: string, arg?: string): Promise<boolean> => new Promise((resolve) => {
		const id = ++this.count;
		const late = setTimeout(() => this.asked.get(id)?.(false), 6000);
		this.asked.set(id, (yes) => { clearTimeout(late); this.asked.delete(id); resolve(yes); });
		this.send("call", { id, method, arg });
	});
	strike(x: number) { this.send("strike", { x: round(x) }); }
	toss(x: number) { this.send("toss", { x: round(x) }); }
	take(id: number) {
		if (this.taken.has(id)) return;
		this.taken.add(id);
		this.coins = this.coins.filter(([it]) => it !== id);
		this.send("take", { id });
		this.tell();
	}
	/** The line is there, or there again. */
	hello(now = Date.now()) {
		this.helloAt = now;
		this.send("hello", { v: COOP_VERSION, seat: this.seat, ...(this.fresh ? { fresh: true } : {}) });
	}
	/** Another page leads from now on: the village goes on under him, and the scene here with it. */
	turnTo(page: string) {
		if (this.host !== page) {
			this.host = page;
			this.rev = 0;
			this.pending = [];
			this.taken.clear();
			this.heard = Date.now();
		}
		this.hello();
	}
	receive(frame: Frame) {
		if (frame.from === this.me || (frame.to !== undefined && frame.to !== this.me) || (this.host && frame.from !== this.host)) return;
		if (frame.k === "no") {
			this.tell(frame.why === "old" ? "old" : "full");
			return;
		}
		if (frame.k === "world" && !this.host) {
			if (frame.v !== COOP_VERSION) return this.tell("old");
			this.host = frame.from;
		}
		if (!this.host) return;
		this.heard = Date.now();
		switch (frame.k) {
			case "world":
				this.align(Number(frame.now), this.held);
				this.world = frame.world as { [part: string]: unknown };
				this.fresh = false;
				this.tell();
				break;
			case "front": {
				if (Number(frame.rev) < this.rev) break;
				this.rev = Number(frame.rev);
				const lost = this.news === "lost";
				this.pending = this.pending.filter((deed) => deed.id > Number((frame.acks as Record<string, number> | undefined)?.[this.me] ?? 0));
				this.put(this.pending.reduce((front, deed) => applyFront(front, deed.p), unpackFront(frame.packed as PackedFront)));
				if (lost) this.pending.forEach((deed) => this.send("deed", deed));
				if (this.news !== "together") this.tell("together");
				break;
			}
			case "tick": {
				this.held = frame.h === 1;
				this.align(Number(frame.n), this.held);
				this.hostSeat = Number(frame.s);
				this.peers = new Map((frame.r as [number, RiderSeen][]).filter(([seat]) => seat !== this.seat));
				this.hour = frame.t as Hour | null;
				this.foes = frame.f as FoeSeen[];
				const lying = frame.c as [number, number, 0 | 1][];
				for (const id of this.taken) if (!lying.some(([it]) => it === id)) this.taken.delete(id);
				this.coins = lying.filter(([id]) => !this.taken.has(id));
				for (const id of (frame.dead as string[] | undefined) ?? []) this.dead.add(id);
				this.tell(this.news === "lost" ? "together" : this.news);
				break;
			}
			case "cast": if (frame.by !== this.me) this.onCast?.(frame.c as Cast, Number(frame.seat)); break;
			case "hit": this.onHit?.(Number(frame.x), frame.coin === true); break;
			case "reply": this.asked.get(Number(frame.id))?.(frame.result === true); break;
			case "bye": this.tell("over"); break;
		}
	}
	tick(now = Date.now()) {
		if (this.news === "over" || this.news === "full" || this.news === "old") return;
		if (!this.host) {
			if (now - this.begun > 20000) return this.tell("over");
			if (now - this.helloAt > 2000) this.hello(now);
			return;
		}
		if (now - this.heard > 60000) return this.tell("over");
		if (now - this.heard > DEAF_MS) {
			if (this.news !== "lost") this.tell("lost");
			if (now - this.helloAt > 2000) this.hello(now);
			return;
		}
		const seen = this.report?.();
		if (seen) this.beat("me", now, { r: seen.rider }, {});
	}
}
export type Coop = CoopHost | CoopGuest;
export const COOP_BEAT = TICK_MS;
/** Null for whoever rules alone. */
export const CoopContext = createContext<Coop | null>(null);
export const seenX = round;
const nothing = () => () => undefined;
/** Something of the other side that a component shows: it is drawn again only when that changes. */
export function useCoop<T extends string | number | boolean>(coop: Coop | null, look: (coop: Coop) => T): T | undefined {
	const read = () => (coop ? look(coop) : undefined);
	return useSyncExternalStore(coop?.subscribe ?? nothing, read, read);
}
