import AsyncStorage from "@react-native-async-storage/async-storage";
import { atom, useAtom } from "jotai";
import { useCallback, useEffect, useState } from "react";
import { queueCrownLoss, settleCrownLoss } from "./CrownLoss";
import { supabase } from "./Supabase";
import { getAccountSession } from "./AccountSession";
import { siegeEventAt } from "./SiegeEvent";
import { BUILDING_IDS, DISTRICTS, STARTER_COINS, campBare, CAVE_WEEK, DISTRICT_COST, nextCost, buildDistrict, type District, settleCave, type BuildingId, type CampState, type StyleId, buyHero, buyStyle, ownedKey, styleCost, wearHero, emptyCamp, normalizeCamp, stonesForRun, FIRST_RUN_BONUS, upgradeBuilding, wearStyle, type UpgradeResult } from "./Camp";
import { heroCost, heroKey, type HeroSlot } from "./CampHero";
import { buildDistrictOnServer, breakHeartOnServer, addServerStones, buyHeroOnServer, wearHeroOnServer, buyServerStones, buyStyleOnServer, fetchServerCamp, importServerCamp, upgradeOnServer, wearStyleOnServer, type ServerCamp } from "./CampApi";
import { recallSnapshot } from "./CampSnapshot";
import { applyOp, emptyLedger, readLedger, record, replay, serverPrice, shortfall, type CampOp, type Ledger } from "./CampLedger";

// The camp on this device is the one that is played: every purchase and every coin counts here at once, with a connection
// or without. A guest has nothing else. For a signed-in player the server keeps the camp too: what he did waits in his
// ledger (constants/CampLedger.ts) and is told to the server in the background. Its answer wins where the two differ (it
// has the prices and the daily limits, and he may have played on another device), but no screen ever waits for it.
const CAMP_KEY = "CAMP_STATE_V1";
/** The book of one account. */
const ledgerKey = (owner: string) => "CAMP_LEDGER_V1:" + owner;
const FIRST_GAME_KEY = "CAMP_FIRST_GAME_DAY_V1";
const FIRST_RUN_KEY = "SIEGE_FIRST_RUN_DAY_V1";

export async function loadCamp(): Promise<CampState> {
	return settleCave(await readCamp(), Date.now());
}

async function readCamp(): Promise<CampState> {
	try {
		const raw = await AsyncStorage.getItem(CAMP_KEY);
		return raw ? normalizeCamp(JSON.parse(raw)) : emptyCamp();
	} catch {
		// damaged: the second copy has it (constants/CampSnapshot.ts)
		return (await recallSnapshot(AsyncStorage, await savedOwner()))?.camp ?? emptyCamp();
	}
}

export async function saveCamp(camp: CampState): Promise<void> {
	try {
		await AsyncStorage.setItem(CAMP_KEY, JSON.stringify(camp));
	} catch {
		// the camp is a bonus: a failed save is not worth interrupting a game
	}
}

async function loadLedger(owner: string): Promise<Ledger> {
	try {
		return readLedger(await AsyncStorage.getItem(ledgerKey(owner)), normalizeCamp);
	} catch {
		return emptyLedger();
	}
}
/** The book and the camp it makes go into the storage together: an app closed in between must not keep only one of them. */
async function saveBoth(owner: string, ledger: Ledger, camp: CampState): Promise<void> {
	try {
		await AsyncStorage.multiSet([[ledgerKey(owner), JSON.stringify(ledger)], [CAMP_KEY, JSON.stringify(camp)]]);
	} catch {
		// same as the camp itself
	}
}

const requestId = () => Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12).padEnd(10, "0");

const utcDay = (now: Date = new Date()) => now.toISOString().slice(0, 10);

/** Whose camp this is, as the device knows it: no network, so a purchase never waits. Null for a guest. */
async function savedOwner(): Promise<string | null> {
	try {
		return (await getAccountSession({ saved: true })).data.session?.user?.id ?? null;
	} catch {
		return null;
	}
}

let queue: Promise<unknown> = Promise.resolve();
/** One change of the stored camp at a time. Nothing in here may ask the network. */
function serialize<T>(task: () => Promise<T>): Promise<T> {
	const next = queue.then(task, task);
	queue = next.catch(() => undefined);
	return next;
}

// A purchase asked for again while it is still on its way is the same purchase: a double tap, or a tap on the card while
// the rider pays at the stand, would otherwise buy (and charge) two levels.
const inFlight = new Map<string, Promise<unknown>>();
function once<T>(key: string, task: () => Promise<T>): Promise<T> {
	const running = inFlight.get(key);
	if (running) return running as Promise<T>;
	const next = task().finally(() => inFlight.delete(key));
	inFlight.set(key, next);
	return next;
}

/** What a screen needs besides the camp: the server's price and limits, and whether the player has an account. */
export interface CampMeta {
	signedIn: boolean;
	boughtToday: number;
	buyLimit: number;
	stonePrice: number;
}

export interface CampView {
	camp: CampState;
	meta: CampMeta;
}

const DEFAULT_META: CampMeta = { signedIn: false, boughtToday: 0, buyLimit: 3, stonePrice: 150 };
const metaOf = (owner: string | null, ledger?: Ledger): CampMeta => owner
	? { signedIn: true, boughtToday: ledger?.boughtToday ?? 0, buyLimit: ledger?.buyLimit ?? DEFAULT_META.buyLimit, stonePrice: ledger?.stonePrice ?? DEFAULT_META.stonePrice }
	: DEFAULT_META;

type CampChange = { camp: CampState; meta?: CampMeta };
const listeners = new Set<(change: CampChange) => void>();
/** The camp changes outside its own screen too: a run pays into it, and the server answers in the background. */
export function onCampChange(listener: (change: CampChange) => void): () => void {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}
const tell = (change: CampChange) => listeners.forEach((listener) => listener(change));

/**
 * One deed of the player. `decide` looks at the camp and says what is to be written down, or null for "no". It counts at
 * once; the server hears of it later.
 */
function act(decide: (camp: CampState) => CampOp | readonly CampOp[] | null): Promise<CampView & { done: boolean }> {
	return serialize(async () => {
		const owner = await savedOwner();
		const ledger = owner ? await loadLedger(owner) : undefined;
		const camp = await loadCamp();
		const said = decide(camp);
		const ops = said === null ? [] : Array.isArray(said) ? said as CampOp[] : [said as CampOp];
		if (!ops.length) return { camp, meta: metaOf(owner, ledger), done: false };
		const next = replay(camp, ops);
		if (owner && ledger) {
			await saveBoth(owner, { ...ledger, base: ledger.base ?? camp, ops: ops.reduce(record, ledger.ops) }, next);
			syncSoon();
		} else await saveCamp(next);
		return { camp: next, meta: metaOf(owner, ledger), done: true };
	});
}
const coinsIn = (n: number): CampOp => ({ k: "add", at: Date.now(), n });
const coinsOut = (n: number): CampOp => ({ k: "spend", at: Date.now(), n });

// ---- telling the server ---------------------------------------------------------------------------------------------

/** Goes up when the camp is lost: an answer to a question from before that is thrown away. */
let reign = 0;

/** The server has spoken: its camp is the ground, and what it has not heard of yet is laid on top again. `asked` is the reign of the question. */
function adopt(asked: number, owner: string, server: ServerCamp, change: (ledger: Ledger) => Ledger = (ledger) => ledger): Promise<Ledger | null> {
	return serialize(async () => {
		if (asked !== reign) return null;
		const held = await readCamp(), told = change(await loadLedger(owner));
		// the week of the reward ends on the server with every building gone. A reign that has begun within it keeps its own: they are told anew
		const vowed = held.vowed && server.camp.caveUntil ? { vowed: true as const } : {}, kept = held.vowed && !server.camp.caveUntil ? standing(held, server.camp, told.ops) : [];
		const ledger: Ledger = { ...told, ops: [...kept, ...told.ops], base: { ...server.camp, ...vowed }, known: true, boughtToday: server.boughtToday, buyLimit: server.buyLimit, stonePrice: server.stonePrice };
		const was = JSON.stringify(held);
		const camp = settleCave(replay(ledger.base!, ledger.ops), Date.now());
		await saveBoth(owner, ledger, camp);
		if (JSON.stringify(camp) !== was) tell({ camp, meta: metaOf(owner, ledger) });
		return ledger;
	});
}
/** What stands here and neither on the server nor in the book: each level of it as a purchase that has been paid for long ago. */
function standing(held: CampState, there: CampState, ops: readonly CampOp[]): CampOp[] {
	const at = Date.now(), missing: CampOp[] = [];
	for (const id of BUILDING_IDS) for (let to = there.levels[id] + 1; to <= held.levels[id]; to++) if (!ops.some((op) => op.k === "up" && op.id === id && op.to === to)) missing.push({ k: "up", at, id, to, n: 0 });
	for (const id of DISTRICTS) for (let to = (there.districts?.[id] ?? 0) + 1; to <= (held.districts?.[id] ?? 0); to++) if (!ops.some((op) => op.k === "plot" && op.id === id && op.to === to)) missing.push({ k: "plot", at, id, to, n: 0 });
	return missing;
}
/** Keeps a note about the first line of the book before it is sent. False when the book was closed meanwhile. */
function mark(asked: number, owner: string, change: (op: CampOp) => CampOp): Promise<boolean> {
	return serialize(async () => {
		const ledger = await loadLedger(owner);
		if (asked !== reign || !ledger.ops.length) return false;
		await AsyncStorage.setItem(ledgerKey(owner), JSON.stringify({ ...ledger, ops: [change(ledger.ops[0]), ...ledger.ops.slice(1)] }));
		return true;
	}).catch(() => false);
}
const drop = (ledger: Ledger): Ledger => ({ ...ledger, ops: ledger.ops.slice(1) });
/** Takes `n` coins off the first line, and the line away with the last of them. */
const lessen = (n: number) => (ledger: Ledger): Ledger => {
	const [op, ...rest] = ledger.ops;
	if (op?.k !== "add" && op?.k !== "spend") return ledger;
	const { n: had, at, k } = op;
	return { ...ledger, ops: had > n ? [{ k, at, n: had - n } as CampOp, ...rest] : rest };
};

/**
 * The first line is a purchase that costs more on the server than it did here: the server is given the difference first. The same request
 * is asked again until it is answered, and over the limit of the day the purchase waits for the next one; here it has counted long ago.
 */
async function topUp(asked: number, owner: string, ledger: Ledger, op: Extract<CampOp, { k: "up" | "plot" }>): Promise<Ledger | null> {
	if (!op.sent && ledger.full === utcDay()) return null;
	const sent = op.sent ?? { id: requestId(), amount: Math.min(100, shortfall(op)) };
	if (!op.sent && !(await mark(asked, owner, (first) => ({ ...first, sent }) as CampOp))) return null;
	const called = await addServerStones(sent.amount, sent.id);
	if (called.kind !== "ok") return null;
	const granted = Math.min(sent.amount, called.granted ?? sent.amount), over = granted < sent.amount;
	const next = await adopt(asked, owner, called.server, (book) => {
		const [first, ...rest] = book.ops as [typeof op, ...CampOp[]], { sent: _, ...line } = first;
		return { ...book, ops: [{ ...line, n: (line.n ?? serverPrice(line)) + granted }, ...rest], ...(over ? { full: utcDay() } : {}) };
	});
	return over ? null : next;
}

/** Sends the first line of the book. Returns the book as it is afterwards, or null when the rest has to wait. */
async function sendFirst(asked: number, owner: string, ledger: Ledger): Promise<Ledger | null> {
	const op = ledger.ops[0], base = ledger.base ?? emptyCamp();
	/** the server has it already, or will never have it */
	const settled = () => adopt(asked, owner, { camp: base, ...limits(ledger) }, drop);
	switch (op.k) {
		case "add": {
			if (op.gift && !op.sent && !campBare(base)) return settled();
			if (!op.sent && ledger.full === utcDay()) return null;
			// the server takes at most 100 a call; the same id is asked again until it is answered, so nothing is paid twice
			const sent = op.sent ?? { id: requestId(), amount: Math.min(100, op.n) };
			if (!op.sent && !(await mark(asked, owner, (first) => ({ ...first, sent }) as CampOp))) return null;
			const called = await addServerStones(sent.amount, sent.id);
			if (called.kind !== "ok") return null;
			const granted = Math.min(sent.amount, called.granted ?? sent.amount);
			const over = granted < sent.amount;
			// what is over the limit of the day stays in the book, not lost
			const next = await adopt(asked, owner, called.server, (book) => ({ ...lessen(granted)(book), ...(over ? { full: utcDay() } : {}) }));
			return over ? null : next;
		}
		case "spend": {
			// an answer that was lost: fewer coins there than before the question mean it was heard
			if (op.before !== undefined && base.stones < op.before) return adopt(asked, owner, { camp: base, ...limits(ledger) }, lessen(1));
			if (base.stones < 1) return settled();
			if (!(await mark(asked, owner, (first) => ({ ...first, before: base.stones }) as CampOp))) return null;
			const { data, error } = await supabase.rpc("siege_hire_recruit");
			if (error) return null;
			if (typeof data !== "number" || data < 0) return settled();
			return adopt(asked, owner, { camp: { ...base, stones: data }, ...limits(ledger) }, lessen(1));
		}
		case "up": {
			if (base.levels[op.id] >= op.to) return settled();
			// the coins went elsewhere on another device: nothing is given for a purchase that cannot be paid
			if (base.stones < (op.n ?? 0)) return settled();
			if (shortfall(op)) return topUp(asked, owner, ledger, op);
			const called = await upgradeOnServer(op.id);
			if (called.kind === "error" || called.kind === "no_camp") return null;
			return called.server ? adopt(asked, owner, called.server, drop) : settled();
		}
		case "plot": {
			if ((base.districts?.[op.id] ?? 0) >= op.to) return settled();
			// the coins went elsewhere on another device: nothing is given for a purchase that cannot be paid
			if (base.stones < (op.n ?? 0)) return settled();
			if (shortfall(op)) return topUp(asked, owner, ledger, op);
			if (base.stones < serverPrice(op)) return settled();
			const server = await buildDistrictOnServer(op.id);
			return server ? adopt(asked, owner, server, drop) : null;
		}
		case "look": {
			const owned = op.style === "classic" || base.ownedStyles.includes(ownedKey(op.building, op.style));
			if (owned && base.styles[op.building] === op.style) return settled();
			if (!owned && base.stones < styleCost(op.building, op.style)) return settled();
			const called = owned ? await wearStyleOnServer(op.building, op.style) : await buyStyleOnServer(op.building, op.style);
			if (called.kind === "error" || called.kind === "no_camp") return null;
			return called.kind === "ok" ? adopt(asked, owner, called.server, drop) : settled();
		}
		case "hero": {
			const cost = heroCost(op.slot, op.item), owned = !cost || base.ownedHero.includes(heroKey(op.slot, op.item));
			if (owned && base.hero[op.slot] === op.item) return settled();
			if (!owned && base.stones < cost) return settled();
			const called = owned ? await wearHeroOnServer(op.slot, op.item) : await buyHeroOnServer(op.slot, op.item);
			if (called.kind === "error" || called.kind === "no_camp") return null;
			return called.kind === "ok" ? adopt(asked, owner, called.server, drop) : settled();
		}
		case "heart": {
			if (base.caveUntil || Date.now() > op.at + CAVE_WEEK) return settled();
			const server = await breakHeartOnServer();
			return server?.camp.caveUntil ? adopt(asked, owner, server, drop) : null;
		}
	}
}
const limits = (ledger: Ledger) => ({ boughtToday: ledger.boughtToday ?? 0, buyLimit: ledger.buyLimit ?? DEFAULT_META.buyLimit, stonePrice: ledger.stonePrice ?? DEFAULT_META.stonePrice });

/** The whole talk with the server: what it has, then everything it has not heard of. */
async function talk(): Promise<void> {
	const asked = reign;
	const { data } = await getAccountSession().catch(() => ({ data: { session: null } }));
	const owner = data.session?.user?.id;
	if (!owner) return;
	if (!(await settleCrownLoss())) return;
	const found = await fetchServerCamp();
	let server = found.kind === "ok" ? found.server : null;
	if (found.kind === "none") {
		// a camp from before the account moves in once; what was done since goes its own way below, never twice
		const imported = await importServerCamp((await loadLedger(owner)).base ?? (await loadCamp()));
		if (imported.kind === "ok") server = imported.server;
	}
	if (!server || asked !== reign) return;
	let ledger = await adopt(asked, owner, server);
	while (ledger?.ops.length) ledger = await sendFirst(asked, owner, ledger);
}

let talking: Promise<void> | null = null;
let again: ReturnType<typeof setTimeout> | undefined;
let connected = false;
/** How long until the book is tried again while the server is out of reach. */
const AGAIN_MS = 30000;
function syncSoon(ms = 1200) {
	if (!connected || again) return;
	again = setTimeout(() => {
		again = undefined;
		void syncCamp().then(async () => {
			const owner = await savedOwner();
			if (owner && (await loadLedger(owner)).ops.length) syncSoon(AGAIN_MS);
		});
	}, ms);
}
/** Keeps the server up to date while the app is open; `now` is for the moments the network is likely back. */
export function connectCampSync(): { now: () => void; close: () => void } {
	connected = true;
	const close = () => { connected = false; clearTimeout(again); again = undefined; };
	return { now: () => { clearTimeout(again); again = undefined; syncSoon(200); }, close };
}

/** The camp as it stands here. */
function viewNow(): Promise<CampView> {
	return serialize(async () => {
		const owner = await savedOwner();
		const saved = await readCamp(), camp = settleCave(saved, Date.now());
		if (saved !== camp && !owner) await saveCamp(camp);
		return { camp, meta: metaOf(owner, owner ? await loadLedger(owner) : undefined) };
	});
}

/** Talks to the server now, when there is one to talk to, and says how the camp stands afterwards. */
export async function syncCamp(): Promise<CampView> {
	talking ??= talk().catch(() => undefined).finally(() => { talking = null; });
	await talking;
	return viewNow();
}

// ---- what the player does -------------------------------------------------------------------------------------------

/** `shown`: the price on the button of a district, as in upgradeSavedBuilding. Without a district: the blow to the heart of the last cave. */
export function saveVillageAction(district?: District, shown?: number): Promise<CampView | null> {
	const deed = async () => {
		let stale = false;
		const { done, ...view } = await act((camp) => {
			const at = Date.now();
			if (!district) {
				const op: CampOp = { k: "heart", at };
				return applyOp(camp, op).caveUntil && !camp.caveUntil ? op : null;
			}
			const level = camp.districts?.[district] ?? 0;
			stale = shown !== undefined && DISTRICT_COST[level] !== shown;
			return stale || buildDistrict(camp, district) === camp ? null : { k: "plot", at, id: district, to: level + 1, n: DISTRICT_COST[level] };
		});
		return done || stale ? view : null;
	};
	return district ? once("district:" + district, deed) : deed();
}

/** A coin picked up on the island. */
export async function collectRaidCoin(): Promise<CampView> {
	const { done: _, ...view } = await act(() => coinsIn(1));
	return view;
}

/** Coins for whoever or whatever asks for them on the island: a recruit, a stall, a repair. All of them or none. */
export async function payRecruit(coins = 1): Promise<CampView | null> {
	const { done, ...view } = await act((camp) => (camp.stones < coins ? null : coinsOut(coins)));
	return done ? view : null;
}

/** The purse of a new campaign: only a bare camp gets it, here and on the server, so it is never paid twice. */
const fillPurse = () => act((camp) => (campBare(camp) ? { k: "add", at: Date.now(), n: STARTER_COINS, gift: true } : null));

/** Called when the Siege opens. An account that has never been heard of on this device is asked for first: its camp may be old. */
export async function startCampaign(): Promise<CampView> {
	const owner = await savedOwner();
	if (owner) {
		if ((await loadLedger(owner)).known) void syncCamp();
		else await syncCamp();
	}
	await fillPurse();
	return viewNow();
}

/** What the last run brought home, told once to whoever shows the camp next. */
export interface RunReport {
	nights: number;
	/** Every coin of the run, with the bonus. */
	coins: number;
	/** The part of `coins` that was for the first run of the day. */
	bonus: number;
	/** What its feats have brought into the camp (SortieGift.ts). */
	gift?: import("./SortieGift").Gift;
}

let runReport: RunReport | null = null;
export function takeRunReport(): RunReport | null {
	const report = runReport;
	runReport = null;
	return report;
}

async function claimFirstRun(nights: number): Promise<number> {
	if (nights < 2) return 0;
	try {
		if ((await AsyncStorage.getItem(FIRST_RUN_KEY)) === utcDay()) return 0;
		await AsyncStorage.setItem(FIRST_RUN_KEY, utcDay());
		return FIRST_RUN_BONUS;
	} catch {
		return 0;
	}
}

/** The note of the last run, for a screen that may have stayed open under the game; null until there is one. */
export function useRunReport(): RunReport | null {
	const [report, setReport] = useState<RunReport | null>(null);
	useEffect(() => {
		const read = () => {
			const next = takeRunReport();
			if (next) setReport(next);
		};
		read();
		return onCampChange(read);
	}, []);
	return report;
}

/** One move of a run over the board: what it earned and what it cost, out of the camp's own purse and into it at once. */
export async function bankRun(gain: number, spent = 0): Promise<CampState> {
	const { camp, meta, done } = await act((now) => [
		...(gain > 0 ? [coinsIn(gain)] : []),
		...(spent > 0 && now.stones + gain > 0 ? [coinsOut(Math.min(spent, now.stones + Math.max(0, gain)))] : []),
	]);
	if (done) tell({ camp, meta });
	return camp;
}

/** What a survived night of a run pays on top: `night` is its number, 1 for the first. The second one of a day's first run has a bonus. */
export async function nightPay(night: number): Promise<{ coins: number; bonus: number }> {
	const multiplier = siegeEventAt().stoneMultiplier;
	const coins = stonesForRun(night, multiplier) - stonesForRun(night - 1, multiplier);
	return { coins, bonus: night === 2 ? await claimFirstRun(night) : 0 };
}

/** A run is over: its coins are in the purse already, this leaves the note for the camp's screen. */
export function closeRun(report: RunReport): void {
	if (report.coins <= 0 && !report.gift) return;
	runReport = report;
	void viewNow().then(tell);
}

/** Pays the nights of a finished kingdom at once. */
export async function earnRunStones(nights: number): Promise<number> {
	const base = stonesForRun(nights, siegeEventAt().stoneMultiplier);
	if (base <= 0) return 0;
	const bonus = await claimFirstRun(Math.floor(nights));
	const { camp, meta } = await act(() => coinsIn(base + bonus));
	runReport = { nights: Math.floor(nights), coins: base + bonus, bonus };
	tell({ camp, meta });
	return base + bonus;
}

export type CampUpgrade = UpgradeResult | { ok: false; camp: CampState; reason: "changed" };

/**
 * `shown` is the price the player agreed to. The card of the menu and the stand of the scene sell the same level: when one of
 * them has just sold it, an order the other still had on its way is for a level that is already there, and buys nothing.
 */
export function upgradeSavedBuilding(id: BuildingId, shown?: number): Promise<CampUpgrade & { meta?: CampMeta }> {
	return once("upgrade:" + id, async () => {
		let reason: "max" | "stones" | "changed" | undefined;
		const { done, camp, meta } = await act((now) => {
			if (shown !== undefined && nextCost(now, id) !== shown) { reason = "changed"; return null; }
			const result = upgradeBuilding(now, id);
			if (!result.ok) { reason = result.reason; return null; }
			const at = Date.now(), to = result.camp.levels[id];
			// the banner goes up with the hall, for nothing
			const banner = id === "fire" ? Array.from({ length: Math.max(0, to - now.levels.flag) }, (_, i): CampOp => ({ k: "up", at, id: "flag", to: now.levels.flag + i + 1, n: 0 })) : [];
			return [{ k: "up", at, id, to, n: nextCost(now, id)! }, ...banner];
		});
		return done ? { ok: true, camp, meta } : { ok: false, camp, meta, reason: reason! };
	});
}

export type StyleBuy = { ok: true; camp: CampState; meta?: CampMeta } | { ok: false; camp: CampState; meta?: CampMeta; reason: "owned" | "stones" | "unknown" };

/** Buys a look of one building with the camp's coins and puts it on. */
export async function buySavedStyle(building: BuildingId, style: StyleId): Promise<StyleBuy> {
	let reason: "owned" | "stones" | "unknown" = "unknown";
	const { done, camp, meta } = await act((now) => {
		const result = buyStyle(now, building, style);
		if (!result.ok) { reason = result.reason; return null; }
		return { k: "look", at: Date.now(), building, style };
	});
	return done ? { ok: true, camp, meta } : { ok: false, camp, meta, reason };
}

export type HeroBuy = StyleBuy;

/** Buys an item of the hero with the camp's coins and puts it on. */
export async function buySavedHero(slot: HeroSlot, item: string): Promise<HeroBuy> {
	let reason: "owned" | "stones" | "unknown" = "unknown";
	const { done, camp, meta } = await act((now) => {
		const result = buyHero(now, slot, item);
		if (!result.ok) { reason = result.reason; return null; }
		return { k: "hero", at: Date.now(), slot, item };
	});
	return done ? { ok: true, camp, meta } : { ok: false, camp, meta, reason };
}

/** Puts on an item of the hero that the camp owns. */
export const wearSavedHero = (slot: HeroSlot, item: string): Promise<CampView> =>
	act((camp) => (wearHero(camp, slot, item).hero[slot] === item && camp.hero[slot] !== item ? { k: "hero", at: Date.now(), slot, item } : null));

/** Puts on a look of a building that the camp owns. */
export const wearSavedStyle = (building: BuildingId, style: StyleId): Promise<CampView> =>
	act((camp) => (wearStyle(camp, building, style).styles[building] === style && camp.styles[building] !== style ? { k: "look", at: Date.now(), building, style } : null));

export type BuyResult =
	| { ok: true; view: CampView; coins: number }
	| { ok: false; reason: "daily_limit" | "not_enough_coins" | "offline" | "guest"; view: CampView };

/** Camp coins for Blockerino coins. The one trade that needs a connection: the wallet and the daily limit are the server's. */
export function buyStones(count: number): Promise<BuyResult> {
	return once("stones", async () => {
		const owner = await savedOwner();
		if (!owner) return { ok: false, reason: "guest", view: await viewNow() } as const;
		await syncCamp();
		const asked = reign;
		const called = await buyServerStones(count);
		if (called.kind !== "error" && called.server) await adopt(asked, owner, called.server);
		const view = await viewNow();
		if (called.kind === "ok") return { ok: true, view, coins: called.coins } as const;
		return { ok: false, reason: called.kind === "error" ? "offline" : called.kind, view } as const;
	});
}

/** True the first time it is asked on a UTC day (the wall pays extra on the first finished game of the day). */
export async function claimFirstGameOfDay(now: Date = new Date()): Promise<boolean> {
	const today = now.toISOString().slice(0, 10);
	try {
		if ((await AsyncStorage.getItem(FIRST_GAME_KEY)) === today) return false;
		await AsyncStorage.setItem(FIRST_GAME_KEY, today);
		return true;
	} catch {
		return false;
	}
}

export const viewAtom = atom<CampView | null>(null);

/** The crown is lost: buildings and coins go, what was worn and won stays. Counts at once; the server is told when it can be. */
export async function loseCamp(): Promise<CampState> {
	await serialize(async () => {
		// answers to older questions are about a camp that is no more
		reign += 1;
		const owner = await savedOwner();
		const { hero, styles, ownedHero, ownedStyles, caveUntil, caveHits } = await loadCamp();
		const camp: CampState = { ...emptyCamp(), hero, styles, ownedHero, ownedStyles, ...(caveUntil ? { caveUntil, caveHits } : {}) };
		if (owner) {
			// the server first hears of the loss, and only then of anything after it
			await queueCrownLoss(owner);
			// what is left in the treasury there is spent like any other coin, and the heir starts with the purse of a new campaign
			const book = await loadLedger(owner), left = book.base?.stones ?? 0;
			const base = { ...camp, stones: left, earned: book.base?.earned ?? 0 };
			const ops = [...(left > 0 ? [coinsOut(left)] : []), coinsIn(STARTER_COINS)];
			await saveBoth(owner, { ...book, base, ops }, replay(base, ops));
		} else await saveCamp(camp);
	});
	const { camp } = await fillPurse();
	syncSoon();
	return camp;
}

/** Bare ground for a reign of the Endless Siege. `less`: coins the vow of the scant purse takes from the first ones. */
export async function newReign(less = 0): Promise<CampState> {
	const lost = await loseCamp();
	if (!lost.caveUntil && less <= 0) return lost;
	if (lost.caveUntil) await serialize(async () => {
		const owner = await savedOwner(), camp: CampState = { ...(await readCamp()), vowed: true };
		if (!owner) return saveCamp(camp);
		const book = await loadLedger(owner);
		await saveBoth(owner, { ...book, base: book.base && { ...book.base, vowed: true } }, camp);
	});
	return less > 0 ? (await act((camp) => coinsOut(Math.min(less, camp.stones)))).camp : (await viewNow()).camp;
}

/** The camp for a screen: the device copy, which follows every purchase, every run and whatever the server says. */
export function useCamp() {
	const [view, setView] = useAtom(viewAtom);
	useEffect(() => onCampChange(({ camp, meta }) => setView((current) => ({ camp, meta: meta ?? current?.meta ?? DEFAULT_META }))), [setView]);
	useEffect(() => {
		let alive = true;
		void viewNow().then((here) => alive && setView(here));
		void startCampaign().then((started) => alive && setView(started));
		return () => {
			alive = false;
		};
	}, [setView]);
	const until = view?.camp.caveUntil;
	useEffect(() => {
		if (!until) return;
		const timer = setTimeout(() => {
			void syncCamp().then(setView);
		}, Math.min(604800000, Math.max(1000, until - Date.now())));
		return () => clearTimeout(timer);
	}, [until, setView]);
	const villageAction = useCallback(async (district?: District, shown?: number) => {
		const result = await saveVillageAction(district, shown);
		if (result) setView(result);
		return !!result;
	}, [setView]);
	const hire = useCallback(async (coins?: number) => {
		const result = await payRecruit(coins);
		if (result) setView(result);
		return !!result;
	}, [setView]);
	const collect = useCallback(async () => setView(await collectRaidCoin()), [setView]);
	/** Shows what came of a purchase and hands it on. */
	const shown = useCallback(<T extends { camp: CampState; meta?: CampMeta }>(result: T): T => {
		setView((current) => ({ camp: result.camp, meta: result.meta ?? current?.meta ?? DEFAULT_META }));
		return result;
	}, [setView]);
	const upgrade = useCallback(async (id: BuildingId, price?: number) => shown(await upgradeSavedBuilding(id, price)), [shown]);
	const buyLook = useCallback(async (building: BuildingId, style: StyleId) => shown(await buySavedStyle(building, style)), [shown]);
	const wearLook = useCallback(async (building: BuildingId, style: StyleId) => shown(await wearSavedStyle(building, style)), [shown]);
	const buyHeroItem = useCallback(async (slot: HeroSlot, item: string) => shown(await buySavedHero(slot, item)), [shown]);
	const wearHeroItem = useCallback(async (slot: HeroSlot, item: string) => shown(await wearSavedHero(slot, item)), [shown]);
	const buy = useCallback(async (count: number) => {
		const result = await buyStones(count);
		setView(result.view);
		return result;
	}, [setView]);
	return { hire, villageAction, camp: view?.camp ?? null, meta: view?.meta ?? DEFAULT_META, collect, upgrade, buy, buyLook, wearLook, buyHeroItem, wearHeroItem };
}
