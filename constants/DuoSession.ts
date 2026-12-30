import type { createStore } from "jotai";
import { BOOTHS, CORE_X, type Booth } from "./CampWorld";
import { breakHeart, buildDistrict, CAVE_HP, caveOpen, DISTRICT_COST, DISTRICTS, emptyCamp, nextCost, normalizeCamp, STARTER_COINS, upgradeBuilding, type CampState, type District } from "./Camp";
import { DAY_MS } from "./CampClock";
import { freshFront, frontAtom, islandNumber, lostFront, type Front } from "./CampFront";
import { stayAtom, type CampStay } from "./CampStay";
import { CoopGuest, CoopHost, SEATS, type Coop, type Frame, type Hour } from "./CoopLink";
import { remembered } from "./Cutscene";
import { encodeFront, restoreFront } from "./FrontStorage";

// The village of up to four friends (docs/siege-coop-2.0-plan.md). It belongs to none of them and has nothing to do with the camp
// each has for himself: its own island, its own buildings, a purse and a crown for each. Every device keeps it, and the room keeps
// it as well, so any of them can play while the others are away. Of those who are there one leads: his scene runs the rules
// (CoopHost), the others' follow (CoopGuest). When the leader goes, the one in the lowest seat leads on from the same second.
//
// `rev` goes up by one with every save. Of two villages under one code the one with the higher number has been played further.

export type Seat = number;
export type Purse = { coins: number; crown: boolean };
/** a crown knocked off: it lies there for whoever is first */ export type Lying = { seat: Seat; x: number; since: number };
export type Goods = { camp: CampState; purses: Purse[]; lying: Lying[] };
export type DuoSave = { v: 1; code: string; seat: Seat; rev: number; /** the friend has been here */ met?: boolean; village: string | null };
export type DuoPhase = "seek" | "play" | "none" | "full" | "old" | "offline" | "elsewhere";
/** What the line tells and does; the room itself is RoomChannel (components/camp/CoopScene.tsx). */
export interface DuoLine {
	send(frame: Frame): void;
	/** false while the line is down */ keep(rev: number, village: string): boolean;
	giveUp(): void;
	/** begins the line anew */ renew(): void;
}
export type Joined = { /** null when the room keeps no villages */ kept: { seat: number; rev: number; d: string | null } | null; /** the seats of the others who are there */ friends: number[] };
type Parts = {
	store: ReturnType<typeof createStore>;
	line: DuoLine;
	/** writes the save on this device */ write(save: DuoSave): void;
	now(): number;
	clock(): { now: number; held: boolean };
	align(now: number, held: boolean): void;
	/** nobody looks at the game here: the other one leads better */ asleep(): boolean;
};

export const CROWN_LIES_MS = 12000, REDEEM = STARTER_COINS;
const SAVE_MS = 8000, SEEK_MS = 4000, DEAF_MS = 9000, SLEEP_MS = 1500, TURN_MS = 3000;
const purse = (): Purse => ({ coins: STARTER_COINS, crown: true });
const purses = (): Purse[] => Array.from({ length: SEATS }, purse);
const goods = (): Goods => ({ camp: emptyCamp(), purses: purses(), lying: [] });
const seatOf = (value: unknown): Seat => (Number.isInteger(value) && (value as number) >= 0 && (value as number) < SEATS ? (value as number) : 0);
export const newDuoCode = () => Array.from({ length: 6 }, () => Math.floor(Math.random() * 10)).join("");
export const newVillage = (code = newDuoCode()): DuoSave => ({ v: 1, code, seat: 0, rev: 0, village: null });

export function readDuo(raw: string | null | undefined): DuoSave | null {
	try {
		const it = JSON.parse(raw ?? "") as DuoSave;
		if (it?.v !== 1 || !/^\d{6}$/.test(it.code)) return null;
		return { v: 1, code: it.code, seat: seatOf(it.seat), rev: Number.isSafeInteger(it.rev) && it.rev > 0 ? it.rev : 0, ...(it.met ? { met: true } : {}), village: typeof it.village === "string" ? it.village : null };
	} catch { return null; }
}
const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);
export function readVillage(raw: string | null, now: number): (Goods & { front: Front; stay: CampStay | null }) | null {
	try {
		const it = JSON.parse(raw ?? "") as { front: string; camp: unknown; purses: Purse[] };
		if (typeof it.front !== "string" || !it.camp || !Array.isArray(it.purses)) return null;
		const stay = (JSON.parse(it.front) as { stay?: CampStay }).stay ?? null;
		const of = (p: Purse): Purse => ({ coins: count(p?.coins), crown: p?.crown !== false });
		return { front: restoreFront(it.front, now), stay, camp: { ...normalizeCamp(it.camp), stones: 0 }, purses: purses().map((fresh, i) => (it.purses[i] ? of(it.purses[i]) : fresh)), lying: [] };
	} catch { return null; }
}
export function stayOf(hour: Hour | null, front: Front, x: number, now: number): CampStay | null {
	if (!hour) return null;
	const night = hour.stage === "walk" || hour.stage === "attack";
	return { x: Math.round(x * 10) / 10, island: islandNumber(front.island), day: front.days ?? 0, ms: hour.stage === "away" ? Math.max(0, Math.min(DAY_MS, now - hour.since)) : 0, ...(night ? { night } : {}) };
}

export class DuoSession {
	phase: DuoPhase = "seek";
	coop: Coop | null = null;
	/** goes up when the scene has to be built anew */ turn = 0;
	/** goes up with every coin */ version = 0;
	/** where this rider was left, for a scene that begins in the middle of a day */ private x = CORE_X + 24;
	private mine: Goods = goods();
	private listeners = new Set<() => void>();
	private friends = new Set<Seat>();
	private up = false;
	private begun = Date.now();
	private savedAt = Date.now();
	private saidAt = 0;
	private asleepFrom = 0;
	private goneAt = 0;
	/** how long after that the place of the leader is free */ private grace = 0;
	private ticked = Date.now();
	/** the phone has slept through the time in which the friend took the lead */ private slept = false;
	private last = "";
	private ended = false;
	/** his first time in this village: whatever the purse of his seat holds was somebody else's */ private fresh = false;
	private unhear: (() => void) | null = null;

	constructor(public save: DuoSave, private parts: Parts, /** he came by a code he was told: the village must be there already */ private guest = false) {}
	subscribe = (listener: () => void) => { this.listeners.add(listener); return () => void this.listeners.delete(listener); };
	private tell() { this.version++; this.listeners.forEach((listener) => listener()); }
	get leading() { return this.coop?.role === "host"; }
	get together() { return this.coop?.role === "host" ? this.coop.together : this.coop?.news === "together"; }
	get goods(): Goods { return this.coop?.role === "guest" ? (this.coop.world as Goods | null) ?? this.mine : this.mine; }
	get purse(): Purse { return this.goods.purses[this.save.seat]; }
	/** the seats of those who ride here now, his own first */
	get here(): Seat[] { return this.coop ? [this.save.seat, ...this.coop.peers.keys()] : [this.save.seat]; }
	/** how many would lead before him, now that the leader is gone */
	private get rank() { const gone = this.coop?.role === "guest" ? this.coop.hostSeat : -1; return [...this.friends].filter((seat) => seat !== gone && seat < this.save.seat).length; }

	// ---- who leads

	/** Nobody answers: he plays with what he has. */
	private alone() {
		if (this.save.village || !this.guest) this.lead();
		else this.stop("offline");
	}
	private stop(phase: DuoPhase) { this.drop(); this.phase = phase; this.tell(); }
	private drop() {
		this.unhear?.();
		this.unhear = null;
		this.coop?.dispose(false);
		this.coop = null;
	}
	private open(village: string | null) {
		const now = this.parts.now(), kept = readVillage(village, now);
		this.mine = kept ? { camp: kept.camp, purses: kept.purses, lying: [] } : goods();
		this.parts.store.set(stayAtom, kept?.stay ?? null);
		this.parts.store.set(frontAtom, kept?.front ?? freshFront);
		if (kept?.stay) this.x = kept.stay.x;
	}
	private lead(live = false, peers?: CoopGuest["peers"]) {
		this.drop();
		if (!live) this.open(this.save.village);
		if (this.fresh) { this.fresh = false; this.mine = { ...this.mine, purses: this.with(this.save.seat, purse()) }; }
		this.guest = false;
		// whoever opens the village, or stays in it alone, has a crown on
		const host: CoopHost = new CoopHost({ send: (frame) => this.parts.line.send(frame) }, {
			store: this.parts.store,
			world: () => ({ ...this.mine, rev: this.save.rev }),
			clock: this.parts.clock,
			call: async (method, arg) => this.deal(host.actor, method, arg),
			arrived: (seat, fresh) => {
				if (fresh) this.change({ purses: this.with(seat, purse()) });
				if (!this.save.met) { this.save = { ...this.save, met: true }; this.keep(true); }
			},
		}, this.save.seat);
		if (peers?.size) host.seed(peers);
		this.take(host);
		this.savedAt = Date.now();
		// a village just founded is on the device at once, or a closed window would lose its code
		if (!this.save.village) this.keep(true);
		if (this.friends.size) this.claim(true);
	}
	private follow() {
		this.drop();
		const guest = new CoopGuest({ send: (frame) => this.parts.line.send(frame) }, this.parts.store, this.parts.align, this.save.seat);
		guest.fresh = this.fresh;
		this.fresh = false;
		this.take(guest);
		guest.hello();
	}
	private take(coop: Coop) {
		this.coop = coop;
		coop.village = this;
		this.goneAt = 0;
		this.turn++;
		this.phase = "play";
		this.unhear = coop.subscribe(() => this.look());
		this.look();
	}
	private look() {
		const coop = this.coop;
		if (!coop) return;
		const { purses, lying } = this.goods, seat = this.save.seat;
		const worn = (it: Seat) => purses[it].crown && !lying.some((one) => one.seat === it), others = [...coop.peers.keys()];
		coop.bare = !worn(seat);
		coop.crowns = others.filter(worn).length;
		coop.bareFriends = others.reduce((bits, it) => (purses[it].crown ? bits : bits | (1 << it)), 0);
		if (coop.role === "guest" && coop.news === "old") return this.stop("old");
		if (coop.role === "guest" && coop.world && !this.save.met) this.save = { ...this.save, met: true };
		this.tell();
	}
	/** The leader is gone: from here on it is this scene that runs the village. */
	private inherit() {
		const coop = this.coop;
		if (coop?.role !== "guest") return;
		if (!coop.world || !coop.front) { if (this.save.village) this.lead(); else this.stop("none"); return; }
		const { camp, purses } = coop.world as Goods, front = coop.front, x = coop.report?.().rider.x ?? this.x;
		this.mine = { camp, purses, lying: [] };
		this.parts.store.set(stayAtom, stayOf(coop.hour, front, x, this.parts.clock().now));
		this.drop();
		this.parts.store.set(frontAtom, front);
		this.parts.align(this.parts.clock().now, false);
		// ahead of the one who has just let it go
		this.save = { ...this.save, rev: this.save.rev + 1 };
		const left = new Map([...coop.peers].filter(([seat]) => seat !== coop.hostSeat && this.friends.has(seat)));
		this.lead(true, left);
		this.keep(true);
	}
	/** The leader is gone: the next one takes his place at once, the others a little later, should he not. */
	private orphan(grace: number) { if (!this.goneAt) { this.goneAt = Date.now(); this.grace = grace; } }
	/** Several who lead under one code: the village that has been played further goes on. */
	private claim(now = false) {
		if (!now && Date.now() - this.saidAt < 1000) return;
		this.saidAt = Date.now();
		this.parts.line.send({ k: "lead", from: this.coop!.me, rev: this.save.rev, seat: this.save.seat });
	}

	// ---- the line

	joined({ kept, friends }: Joined) {
		if (this.ended) return;
		this.up = true;
		this.friends = new Set(friends);
		const friend = friends.length > 0;
		if (kept) {
			const newcomer = !this.save.village && this.save.rev === 0;
			// a code made up here that turns out to be somebody's village
			if (newcomer && !this.guest && !this.coop && (kept.seat !== 0 || kept.d)) return this.stop("full");
			this.fresh = newcomer && this.guest;
			this.save = { ...this.save, seat: seatOf(kept.seat) };
		} else if (this.guest) { this.save = { ...this.save, seat: 1 }; this.fresh = !this.save.village; }
		const newer = !!kept?.d && kept.rev > this.save.rev;
		if (newer) this.save = { ...this.save, rev: kept!.rev, village: kept!.d };
		const slept = this.slept;
		this.slept = false;
		// whoever was awake has led since then, however often this one has saved before it fell asleep
		if (slept && friend && this.coop) return this.follow();
		if (friend) return this.leading ? this.claim(true) : this.coop ? (this.coop as CoopGuest).hello() : this.follow();
		if (!this.coop) {
			if (this.save.village || !this.guest) return this.lead();
			// nobody has ever built anything under this code
			if (kept) { this.parts.line.giveUp(); return this.stop("none"); }
			return this.follow();
		}
		// he has played here without a line, and the friend went further in the meantime
		if (this.leading && newer) this.lead();
		else if (this.leading) this.keep(true);
	}
	full() { this.up = false; if (!this.coop) this.stop("full"); }
	down() { this.up = false; }
	/** The same player has opened the village on another device. */
	replaced() { if (!this.ended) { this.stop("elsewhere"); this.ended = true; } }
	/** The game may be gone in a moment. */
	flush() { if (this.leading) this.keep(true); else if (this.coop?.role === "guest" && this.coop.world) this.copy(this.save.rev); }
	/** One of the others has come to the room, or left it. */
	seen(seat: Seat, there: boolean) {
		if (there) this.friends.add(seat);
		else this.friends.delete(seat);
		if (there && this.leading) this.claim(true);
		if (this.coop?.role !== "guest" || seat !== this.coop.hostSeat) return;
		if (there) this.goneAt = 0;
		else this.orphan(2500);
	}
	receive(frame: Frame) {
		const coop = this.coop;
		if (this.ended || !coop || frame.from === coop.me) return;
		if (coop.role === "host") {
			if (frame.k === "lead") {
				const rev = Number(frame.rev), better = rev > this.save.rev || (rev === this.save.rev && Number(frame.seat) < this.save.seat);
				if (!better) return this.claim(true);
				// whoever followed him goes on with the other one
				this.parts.line.send({ k: "yield", from: coop.me, page: frame.from });
				this.follow();
				return;
			}
			if (frame.k === "tick" || frame.k === "world") return this.claim();
		} else {
			const leads = frame.from === coop.leader;
			if (frame.k === "bye" || frame.k === "yours") {
				if (!leads || !coop.world) return;
				if (frame.k === "bye") this.friends.delete(coop.hostSeat);
				this.orphan(0);
				if (!this.rank && !this.parts.asleep()) this.inherit();
				return;
			}
			if (frame.k === "yield") { if (leads && frame.page !== coop.me) coop.turnTo(String(frame.page)); return; }
			if (frame.k === "lead") {
				// somebody else than the one he follows: only when that one is gone
				if (coop.leader && !leads && !this.goneAt && coop.silence < 1500) return;
				this.goneAt = 0;
				coop.turnTo(frame.from);
				return;
			}
			if (frame.k === "kept" && leads && coop.world) return this.copy(Number(frame.rev));
		}
		coop.receive(frame);
		// which save this is: whoever leads on from it has to be ahead of it
		if (frame.k === "world" && this.coop === coop && coop.role === "guest" && coop.front) this.copy(Number((frame.world as { rev?: number } | undefined)?.rev));
	}

	// ---- time

	tick(now = Date.now()) {
		if (this.ended) return;
		const gap = now - this.ticked;
		this.ticked = now;
		if (gap > DEAF_MS) { this.slept = true; this.asleepFrom = this.goneAt = 0; this.parts.line.renew(); return; }
		if (!this.coop) { if (this.phase === "seek" && now - this.begun > SEEK_MS) this.alone(); return; }
		this.coop.tick(now);
		if (this.coop.role === "guest") {
			// a phone in a pocket leads nobody
			if (this.parts.asleep()) return;
			const turn = this.rank * TURN_MS, deaf = this.coop.silence;
			if (deaf > DEAF_MS + turn || (this.coop.world && this.goneAt && now - this.goneAt > this.grace + turn)) this.inherit();
			return;
		}
		const { lying } = this.mine, seat = this.save.seat, here = this.here, hour = this.parts.clock().now;
		const gone = lying.filter((it) => hour - it.since > CROWN_LIES_MS);
		if (gone.length) {
			for (const it of gone) this.change({ lying: this.mine.lying.filter((one) => one !== it), purses: this.with(it.seat, { ...this.mine.purses[it.seat], crown: false }) });
			if (!here.some((it) => this.mine.purses[it].crown)) this.fall();
		} else if (here.length === 1 ? this.coop.bare : !here.some((it) => this.mine.purses[it].crown))
			// whoever had a crown has ridden off: somebody has to rule
			this.change({ lying: lying.filter((it) => it.seat !== seat), purses: this.with(seat, { ...this.mine.purses[seat], crown: true }) });
		if (now - this.savedAt > SAVE_MS) this.keep();
		if (!this.parts.asleep()) this.asleepFrom = 0;
		else if (this.coop.together) {
			this.asleepFrom ||= now;
			if (now - this.asleepFrom > SLEEP_MS) this.hand();
		}
	}
	/** He has put the game away: the friend leads on, and he follows when he is back. */
	private hand() {
		this.asleepFrom = 0;
		this.keep(true);
		this.parts.line.send({ k: "yours", from: this.coop!.me });
		this.follow();
	}
	end() {
		if (this.ended) return;
		this.flush();
		this.ended = true;
		this.unhear?.();
		this.coop?.dispose();
		this.coop = null;
	}

	// ---- the save

	private text(front: Front, stay: CampStay | null, { camp, purses }: Goods) { return JSON.stringify({ front: encodeFront(front, 0, stay), camp, purses }); }
	/** The leader writes it down, here and in the room. */
	keep(force = false) {
		if (!this.leading) return;
		this.savedAt = Date.now();
		const { store } = this.parts, village = this.text(store.get(frontAtom), store.get(stayAtom), this.mine);
		if (village === this.last && !force) return;
		if (village !== this.last) {
			this.last = village;
			this.save = { ...this.save, rev: this.save.rev + 1, village };
			this.parts.write(this.save);
		}
		this.parts.line.keep(this.save.rev, village);
		if (this.coop?.role === "host" && this.coop.together) this.parts.line.send({ k: "kept", from: this.coop.me, rev: this.save.rev });
	}
	/** The follower has a copy of the same: should the other never come back, nothing is lost. */
	private copy(rev: number) {
		const coop = this.coop as CoopGuest;
		if (!coop.front || !(rev >= this.save.rev)) return;
		this.save = { ...this.save, rev, village: this.text(coop.front, stayOf(coop.hour, coop.front, coop.report?.().rider.x ?? this.x, this.parts.clock().now), coop.world as Goods) };
		this.parts.write(this.save);
	}

	// ---- purses and crowns: only the leader's hand changes them

	private with(seat: Seat, it: Purse): Purse[] { return this.mine.purses.map((one, i) => (i === seat ? it : one)); }
	private change(part: Partial<Goods>) { this.mine = { ...this.mine, ...part }; this.look(); }
	/** Whose gain or loss this is: the scene of the leader says when it is another's (CoopHost.asRider). */
	private get at(): Seat { return this.coop?.role === "host" ? this.coop.actor : this.save.seat; }

	/** Something the rider in `seat` wants. A follower's wish goes to the leader. */
	private deal(seat: Seat, method: string, arg?: string): boolean {
		const it = this.mine.purses[seat], { camp } = this.mine;
		switch (method) {
			case "pickup": this.change({ camp: { ...camp, earned: camp.earned + 1 }, purses: this.with(seat, { ...it, coins: it.coins + 1 }) }); return true;
			case "raise": {
				const lying = this.mine.lying.filter((it) => it.seat !== Number(arg));
				if (lying.length === this.mine.lying.length) return false;
				this.change({ lying });
				return true;
			}
			case "again": {
				const front = this.parts.store.get(frontAtom);
				if (!front.defeated) return false;
				this.parts.store.set(frontAtom, { ...freshFront, ...remembered(front) });
				return true;
			}
		}
		// without a crown nobody takes his coins
		if (!it.crown || this.mine.lying.some((one) => one.seat === seat)) return false;
		switch (method) {
			case "hire": {
				const n = Math.max(1, Math.floor(Number(arg) || 1));
				if (it.coins < n) return false;
				this.change({ purses: this.with(seat, { ...it, coins: it.coins - n }) });
				return true;
			}
			case "redeem": {
				const friend = Number(arg), his = this.mine.purses[friend];
				if (friend === seat || !his || his.crown || it.coins < REDEEM) return false;
				const purses = this.with(seat, { ...it, coins: it.coins - REDEEM });
				purses[friend] = { ...his, crown: true };
				this.change({ purses });
				return true;
			}
			case "buy": {
				const [stand, shown] = (arg ?? "").split(":");
				if (!Object.prototype.hasOwnProperty.call(BOOTHS, stand)) return false;
				const id = BOOTHS[stand as Booth].building;
				if (shown && nextCost(camp, id) !== Number(shown)) return false;
				const done = upgradeBuilding({ ...camp, stones: it.coins }, id);
				if (!done.ok) return false;
				this.change({ camp: { ...done.camp, stones: 0 }, purses: this.with(seat, { ...it, coins: done.camp.stones }) });
				return true;
			}
			case "grow": {
				const [yard, shown] = (arg ?? "").split(":"), rich = { ...camp, stones: it.coins };
				if (!(DISTRICTS as readonly string[]).includes(yard) || DISTRICT_COST[camp.districts?.[yard as District] ?? 0] !== Number(shown)) return false;
				const done = buildDistrict(rich, yard as District);
				if (done === rich) return false;
				this.change({ camp: { ...done, stones: 0 }, purses: this.with(seat, { ...it, coins: done.stones }) });
				return true;
			}
			default: return false;
		}
	}
	/** The rider of this scene, or the one it acts for. */
	ask(method: string, arg?: string): Promise<boolean> {
		if (this.coop?.role === "guest") return this.coop.call(method, arg);
		// at once: a loss of another rider is told by who asks now
		return Promise.resolve(this.deal(this.at, method, arg));
	}
	coinsOf(seat: Seat): number { return this.mine.purses[seat]?.coins ?? 0; }
	/** A blow at an empty purse while there are other crowns in the village: his lies on the road. False when he had none to lose. */
	unseat(seat: Seat, x: number): boolean {
		if (!this.leading || !this.mine.purses[seat] || this.mine.lying.some((it) => it.seat === seat) || !this.mine.purses[seat].crown) return false;
		this.change({ lying: [...this.mine.lying, { seat, x, since: this.parts.clock().now }] });
		return true;
	}
	finish(): boolean {
		if (!this.leading || !caveOpen(this.mine.camp)) return false;
		this.change({ camp: breakHeart({ ...this.mine.camp, caveHits: CAVE_HP }, Date.now()) });
		return true;
	}
	/** The village is lost: the ground is bare, and all begin again with what a new one has. */
	defeat() {
		if (!this.leading) return;
		const { caveUntil, caveHits } = this.mine.camp;
		this.change({ camp: { ...emptyCamp(), ...(caveUntil ? { caveUntil, caveHits } : {}) }, purses: purses(), lying: [] });
	}
	private fall() {
		this.parts.store.set(frontAtom, lostFront);
		this.defeat();
	}
}
