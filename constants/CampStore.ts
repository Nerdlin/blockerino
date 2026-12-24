import AsyncStorage from "@react-native-async-storage/async-storage";
import { atom, useAtom } from "jotai";
import { useCallback, useEffect, useState } from "react";
import { queueCrownLoss, settleCrownLoss } from "./CrownLoss";
import { supabase } from "./Supabase";
import { getAccountSession } from "./AccountSession";
import { siegeEventAt } from "./SiegeEvent";
import { STARTER_COINS, campBare, DISTRICT_COST, nextCost, buildDistrict, type District, breakHeart, settleCave, type BuildingId, type CampState, type StyleId, buyHero, buyStyle, wearHero, earnStones, emptyCamp, normalizeCamp, stonesForRun, potOn, type ScenePot, FIRST_RUN_BONUS, SCENE_POT_MAX, SCENE_POT_PER_NIGHT, upgradeBuilding, wearStyle, type UpgradeResult } from "./Camp";
import type { HeroSlot } from "./CampHero";
import { buildDistrictOnServer, breakHeartOnServer, addServerStones, buyHeroOnServer, wearHeroOnServer, buyServerStones, buyStyleOnServer, fetchServerCamp, importServerCamp, upgradeOnServer, wearStyleOnServer, type ServerCamp } from "./CampApi";

// The camp on this device is the copy a game reads (it works offline). For a signed-in player the server holds the real
// camp: stones earned offline wait in PENDING until they are sent, a camp made before the account is imported once, and
// buildings and stones bought with coins are always done by the server (it has the prices and the daily limits).
const CAMP_KEY = "CAMP_STATE_V1";
const PENDING_KEY = "CAMP_PENDING_STONES_V1";
const FIRST_GAME_KEY = "CAMP_FIRST_GAME_DAY_V1";
const FIRST_RUN_KEY = "SIEGE_FIRST_RUN_DAY_V1";
const POT_KEY = "CAMP_SCENE_POT_V1";

export async function loadCamp(): Promise<CampState> {
	return settleCave(await readCamp(), Date.now());
}

async function readCamp(): Promise<CampState> {
	try {
		const raw = await AsyncStorage.getItem(CAMP_KEY);
		return raw ? normalizeCamp(JSON.parse(raw)) : emptyCamp();
	} catch {
		return emptyCamp();
	}
}

export async function saveCamp(camp: CampState): Promise<void> {
	try {
		await AsyncStorage.setItem(CAMP_KEY, JSON.stringify(camp));
	} catch {
		// the camp is a bonus: a failed save is not worth interrupting a game
	}
}

/** Stones that wait for the server. `sent` is the part already asked for, whose answer has not come: it is asked for
 * again under the same id, so the server pays it once. One stored value, or a closed app could keep half of the change. */
interface Pending {
	amount: number;
	sent?: { id: string; amount: number };
}

const whole = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

async function loadPending(): Promise<Pending> {
	try {
		const raw: unknown = JSON.parse((await AsyncStorage.getItem(PENDING_KEY)) ?? "0");
		if (!raw || typeof raw !== "object") return { amount: whole(raw) };
		const { amount, sent } = raw as { amount?: unknown; sent?: { id?: unknown; amount?: unknown } };
		const total = whole(amount);
		const part = Math.min(100, total, whole(sent?.amount));
		return part > 0 && typeof sent?.id === "string" ? { amount: total, sent: { id: sent.id, amount: part } } : { amount: total };
	} catch {
		return { amount: 0 };
	}
}

/** False when the device could not keep it. */
async function savePending(pending: Pending): Promise<boolean> {
	try {
		if (pending.amount > 0) await AsyncStorage.setItem(PENDING_KEY, JSON.stringify(pending));
		else await AsyncStorage.removeItem(PENDING_KEY);
		return true;
	} catch {
		return false;
	}
}

async function addPending(amount: number): Promise<void> {
	const pending = await loadPending();
	await savePending({ ...pending, amount: pending.amount + amount });
}

const requestId = () => Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12).padEnd(10, "0");

const utcDay = (now: Date = new Date()) => now.toISOString().slice(0, 10);

async function readPot(): Promise<ScenePot> {
	try {
		const raw = await AsyncStorage.getItem(POT_KEY);
		return potOn(raw ? JSON.parse(raw) : null, utcDay());
	} catch {
		return potOn(null, utcDay());
	}
}

async function savePot(pot: ScenePot): Promise<void> {
	try {
		await AsyncStorage.setItem(POT_KEY, JSON.stringify(pot));
	} catch {
		// same as the camp itself
	}
}

/** How many coins the island's scene can still pay today. */
export async function loadScenePot(): Promise<number> {
	return (await readPot()).left;
}

async function isSignedIn(): Promise<boolean> {
	try {
		const { data } = await getAccountSession();
		return !!data.session?.user;
	} catch {
		return false;
	}
}

let queue: Promise<unknown> = Promise.resolve();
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
	const next = serialize(task).finally(() => inFlight.delete(key));
	inFlight.set(key, next);
	return next;
}

/** What a screen needs besides the camp: the server's price and limits, and whether the account has a server camp. */
export interface CampMeta {
	signedIn: boolean;
	resetPending?: boolean;
	boughtToday: number;
	buyLimit: number;
	stonePrice: number;
}

export interface CampView {
	camp: CampState;
	meta: CampMeta;
}

const DEFAULT_META: CampMeta = { signedIn: false, boughtToday: 0, buyLimit: 3, stonePrice: 150 };

function viewOf(server: ServerCamp): CampView {
	return { camp: server.camp, meta: { signedIn: true, boughtToday: server.boughtToday, buyLimit: server.buyLimit, stonePrice: server.stonePrice } };
}

/**
 * Brings the device copy and the server together (signed-in players only): imports a camp made before the account,
 * sends stones that waited, and keeps what the server says. Without a connection the device copy stands.
 */
async function syncNow(): Promise<CampView> {
	const saved = await readCamp();
	const local = settleCave(saved, Date.now());
	if (!(await isSignedIn())) {
		if (saved !== local) await saveCamp(local);
		return { camp: local, meta: DEFAULT_META };
	}
	if (!(await settleCrownLoss())) return { camp: local, meta: { ...DEFAULT_META, signedIn: true, resetPending: true } };
	const found = await fetchServerCamp();
	let pending = await loadPending();
	let server = found.kind === "ok" ? found.server : null;
	if (found.kind === "none") {
		// The stones that wait are part of the device camp too. They stay out of the import and go their own way below:
		// were the answer of the import lost, they would come in twice.
		const imported = await importServerCamp({ ...local, stones: Math.max(0, local.stones - pending.amount), earned: Math.max(0, local.earned - pending.amount) });
		if (imported.kind === "ok") server = imported.server;
	}
	if (!server) return { camp: local, meta: { ...DEFAULT_META, signedIn: found.kind !== "unauthenticated" } };
	// the server takes at most 100 a call: the rest goes in further calls, not away
	while (pending.amount > 0) {
		const sent = pending.sent ?? { id: requestId(), amount: Math.min(100, pending.amount) };
		pending = { amount: pending.amount, sent };
		// the id is kept before it is used
		if (!(await savePending(pending))) break;
		const answer = await addServerStones(sent.amount, sent.id);
		if (answer.kind !== "ok") break;
		server = answer.server;
		pending = { amount: pending.amount - sent.amount };
		await savePending(pending);
	}
	// still offline: show what the server has plus what is waiting
	if (pending.amount > 0) server = { ...server, camp: earnStones(server.camp, pending.amount) };
	await saveCamp(server.camp);
	return viewOf(server);
}

/** `shown`: the price on the button of a district, as in upgradeSavedBuilding. */
export function saveVillageAction(district?: District, shown?: number): Promise<CampView | null> {
	const run = district ? <T>(task: () => Promise<T>) => once("district:" + district, task) : serialize;
	return run(async () => {
		const { camp, meta } = await syncNow();
		if (district && shown !== undefined && DISTRICT_COST[camp.districts?.[district] ?? 0] !== shown) return { camp, meta };
		const next = district ? buildDistrict(camp, district) : breakHeart(camp, Date.now());
		if (camp === next || meta.resetPending) return null;
		if (meta.signedIn) {
			const server = district ? await buildDistrictOnServer(district) : await breakHeartOnServer();
			if (!server || (!district && !server.camp.caveUntil)) return null;
			await saveCamp(server.camp);
			return viewOf(server);
		}
		await AsyncStorage.setItem(CAMP_KEY, JSON.stringify(next));
		return { camp: next, meta };
	});
}

export function syncCamp(): Promise<CampView> {
	return serialize(syncNow);
}

/** A physical pickup is one coin, independent of the weekly board multiplier, taken from the scene's pot: with an empty
 * pot it pays nothing until a run or a new day fills it. Use the same serialized balance and offline queue as board rewards. */
export function collectRaidCoin(own = false): Promise<CampView> {
	return serialize(async () => {
		// a coin won back from a thief and the coins of a chest are found once: they are not the pot's to refuse
		if (!own) {
			const pot = await readPot();
			if (pot.left < 1) return syncNow();
			await savePot({ ...pot, left: pot.left - 1 });
		}
		const signedIn = await isSignedIn();
		// waiting for the server first: if the app closes here, the coin is sent later instead of being written over
		if (signedIn) await addPending(1);
		const camp = earnStones(await loadCamp(), 1);
		await saveCamp(camp);
		return signedIn ? syncNow() : { camp, meta: DEFAULT_META };
	});
}

/**
 * The purse of a new campaign. A bare camp gets it, and has then earned something: it is never paid twice. For a signed-in
 * player it is queued like any other coins, so a loss without a connection starts with a full purse too.
 */
async function fillPurse(): Promise<CampState> {
	const bare = await loadCamp();
	if (!campBare(bare)) return bare;
	if (await isSignedIn()) await addPending(STARTER_COINS);
	const camp = earnStones(bare, STARTER_COINS);
	await saveCamp(camp);
	return camp;
}

/** Called when the Siege opens. What the server knows comes first: a camp that is empty on this device may be old there. */
export function startCampaign(): Promise<CampView> {
	return serialize(async () => {
		const view = await syncNow();
		if (view.meta.resetPending || !campBare(view.camp)) return view;
		const signedIn = await isSignedIn();
		// signed in without an answer: the server may have a camp, and nothing is given on a guess
		if (signedIn && (await fetchServerCamp()).kind === "error") return view;
		const camp = await fillPurse();
		return signedIn ? syncNow() : { ...view, camp };
	});
}

/** One recruit for the current island. Serialize with construction and pickups. */
export function payRecruit(): Promise<CampView | null> {
	return serialize(async () => {
		if (!(await isSignedIn())) {
			const current = await loadCamp();
			if (current.stones < 1) return null;
			const camp = { ...current, stones: current.stones - 1 };
			await saveCamp(camp);
			return { camp, meta: DEFAULT_META };
		}
		const view = await syncNow();
		if (view.meta.resetPending || view.camp.stones < 1) return null;
		const { data, error } = await supabase.rpc("siege_hire_recruit");
		if (error || typeof data !== "number" || data < 0) return null;
		const camp = { ...view.camp, stones: data };
		await saveCamp(camp);
		return { ...view, camp };
	});
}

/** What the last run brought home, told once to whoever shows the camp next. */
export interface RunReport {
	nights: number;
	coins: number;
	/** The part of `coins` that was for the first run of the day. */
	bonus: number;
	/** How much the island's pot grew. */
	pot: number;
}

let runReport: RunReport | null = null;
export function takeRunReport(): RunReport | null {
	const report = runReport;
	runReport = null;
	return report;
}

type CampChange = { camp: CampState; meta?: CampMeta };
const listeners = new Set<(change: CampChange) => void>();
/** A game pays outside the camp's screen, which may still be open underneath: it hears of it here. */
export function onCampChange(listener: (change: CampChange) => void): () => void {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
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

/** Pays the stones of a finished Siege run: into the device camp at once, to the server when it can be reached. */
export function earnRunStones(nights: number): Promise<number> {
	const base = stonesForRun(nights, siegeEventAt().stoneMultiplier);
	if (base <= 0) return Promise.resolve(0);
	return serialize(async () => {
		const bonus = await claimFirstRun(Math.floor(nights));
		const amount = base + bonus;
		const pot = await readPot();
		const left = Math.min(SCENE_POT_MAX, pot.left + Math.floor(nights) * SCENE_POT_PER_NIGHT);
		await savePot({ ...pot, left });
		const signedIn = await isSignedIn();
		if (signedIn) await addPending(amount);
		let change: CampChange = { camp: earnStones(await loadCamp(), amount) };
		await saveCamp(change.camp);
		if (signedIn) change = await syncNow();
		runReport = { nights: Math.floor(nights), coins: amount, bonus, pot: left - pot.left };
		listeners.forEach((listener) => listener(change));
		return amount;
	});
}

export type CampUpgrade = UpgradeResult | { ok: false; camp: CampState; reason: "offline" | "changed" };

/**
 * `shown` is the price the player agreed to. The card of the menu and the stand of the scene sell the same level: when one of
 * them has just sold it, an order the other still had on its way is for a level that is already there, and buys nothing.
 */
export function upgradeSavedBuilding(id: BuildingId, shown?: number): Promise<CampUpgrade & { meta?: CampMeta }> {
	const changed = (camp: CampState) => shown !== undefined && nextCost(camp, id) !== shown;
	return once("upgrade:" + id, async () => {
		if (!(await isSignedIn())) {
			const local = await loadCamp();
			if (changed(local)) return { ok: false, camp: local, reason: "changed" } as const;
			const result = upgradeBuilding(local, id);
			if (result.ok) await saveCamp(result.camp);
			return result;
		}
		const view = await syncNow();
		if (view.meta.resetPending) return { ok: false, reason: "offline", camp: view.camp } as const;
		if (changed(view.camp)) return { ok: false, camp: view.camp, meta: view.meta, reason: "changed" } as const;
		const called = await upgradeOnServer(id);
		if (called.kind === "ok") {
			await saveCamp(called.server.camp);
			return { ok: true, camp: called.server.camp, meta: viewOf(called.server).meta };
		}
		if (called.kind === "error" || called.kind === "no_camp") return { ok: false, camp: view.camp, reason: "offline" } as const;
		const camp = called.server?.camp ?? view.camp;
		return { ok: false, camp, reason: called.kind === "max" ? "max" : "stones" } as const;
	});
}

export type StyleBuy = { ok: true; camp: CampState; meta?: CampMeta } | { ok: false; camp: CampState; reason: "owned" | "stones" | "offline" | "unknown" };

/** Buys a look of one building with stones (the server decides for a signed-in player) and puts it on. */
export function buySavedStyle(building: BuildingId, style: StyleId): Promise<StyleBuy> {
	return serialize(async () => {
		if (!(await isSignedIn())) {
			const result = buyStyle(await loadCamp(), building, style);
			if (result.ok) await saveCamp(result.camp);
			return result;
		}
		const view = await syncNow();
		if (view.meta.resetPending) return { ok: false, reason: "offline", camp: view.camp } as const;
		const called = await buyStyleOnServer(building, style);
		if (called.kind === "ok") {
			await saveCamp(called.server.camp);
			return { ok: true, camp: called.server.camp, meta: viewOf(called.server).meta };
		}
		if (called.kind === "error" || called.kind === "no_camp") return { ok: false, camp: view.camp, reason: "offline" } as const;
		const camp = called.server?.camp ?? view.camp;
		return { ok: false, camp, reason: called.kind === "owned" ? "owned" : "stones" } as const;
	});
}

export type HeroBuy = { ok: true; camp: CampState; meta?: CampMeta } | { ok: false; camp: CampState; reason: "owned" | "stones" | "offline" | "unknown" };

/** Buys an item of the hero with stones (the server decides for a signed-in player) and puts it on. */
export function buySavedHero(slot: HeroSlot, item: string): Promise<HeroBuy> {
	return serialize(async () => {
		if (!(await isSignedIn())) {
			const result = buyHero(await loadCamp(), slot, item);
			if (result.ok) await saveCamp(result.camp);
			return result;
		}
		const view = await syncNow();
		if (view.meta.resetPending) return { ok: false, reason: "offline", camp: view.camp } as const;
		const called = await buyHeroOnServer(slot, item);
		if (called.kind === "ok") {
			await saveCamp(called.server.camp);
			return { ok: true, camp: called.server.camp, meta: viewOf(called.server).meta };
		}
		if (called.kind === "error" || called.kind === "no_camp") return { ok: false, camp: view.camp, reason: "offline" } as const;
		const camp = called.server?.camp ?? view.camp;
		return { ok: false, camp, reason: called.kind === "owned" ? "owned" : "stones" } as const;
	});
}

/** Puts on an item of the hero that the camp owns. */
export function wearSavedHero(slot: HeroSlot, item: string): Promise<{ camp: CampState; meta?: CampMeta }> {
	return serialize(async () => {
		if (!(await isSignedIn())) {
			const camp = wearHero(await loadCamp(), slot, item);
			await saveCamp(camp);
			return { camp };
		}
		const view = await syncNow();
		if (view.meta.resetPending) return view;
		const called = await wearHeroOnServer(slot, item);
		if (called.kind === "ok") {
			await saveCamp(called.server.camp);
			return { camp: called.server.camp, meta: viewOf(called.server).meta };
		}
		return { camp: view.camp, meta: view.meta };
	});
}

/** Puts on a look of a building that the camp owns. */
export function wearSavedStyle(building: BuildingId, style: StyleId): Promise<{ camp: CampState; meta?: CampMeta }> {
	return serialize(async () => {
		if (!(await isSignedIn())) {
			const camp = wearStyle(await loadCamp(), building, style);
			await saveCamp(camp);
			return { camp };
		}
		const view = await syncNow();
		if (view.meta.resetPending) return view;
		const called = await wearStyleOnServer(building, style);
		if (called.kind === "ok") {
			await saveCamp(called.server.camp);
			return { camp: called.server.camp, meta: viewOf(called.server).meta };
		}
		return { camp: view.camp, meta: view.meta };
	});
}

export type BuyResult =
	| { ok: true; view: CampView; coins: number }
	| { ok: false; reason: "daily_limit" | "not_enough_coins" | "offline" | "guest"; view: CampView };

/** Stones for coins (the server takes the coins and keeps the daily limit). Only for signed-in players. */
export function buyStones(count: number): Promise<BuyResult> {
	return once("stones", async () => {
		if (!(await isSignedIn())) return { ok: false, reason: "guest", view: { camp: await loadCamp(), meta: DEFAULT_META } } as const;
		const view = await syncNow();
		if (view.meta.resetPending) return { ok: false, reason: "offline", view } as const;
		const called = await buyServerStones(count);
		if (called.kind === "ok") {
			await saveCamp(called.server.camp);
			return { ok: true, view: viewOf(called.server), coins: called.coins } as const;
		}
		if (called.kind === "error") return { ok: false, reason: "offline", view } as const;
		return { ok: false, reason: called.kind, view: called.server ? viewOf(called.server) : view } as const;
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
const potAtom = atom<number | null>(null);

export function loseCamp() {
	const player = getAccountSession().then(({ data }) => data.session?.user?.id).catch(() => undefined);
	return serialize(async () => {
		const { hero, styles, ownedHero, ownedStyles, caveUntil, caveHits } = await loadCamp();
		const camp = { ...emptyCamp(), hero, styles, ownedHero, ownedStyles, ...(caveUntil ? { caveUntil, caveHits } : {}) };
		// Pre-loss earnings must not be applied again on reconnect.
		await savePending({ amount: 0 });
		await saveCamp(camp);
		const owner = await player;
		if (owner) {
			await queueCrownLoss(owner);
			await settleCrownLoss();
		}
		return fillPurse();
	});
}

/** The camp for a screen: the device copy at once, then whatever the server says; follows upgrades and purchases. */
export function useCamp() {
	const [view, setView] = useAtom(viewAtom);
	const [pot, setPot] = useAtom(potAtom);
	useEffect(() => {
		const stop = onCampChange(({ camp, meta }) => {
			setView((current) => ({ camp, meta: meta ?? current?.meta ?? DEFAULT_META }));
			void loadScenePot().then(setPot);
		});
		return stop;
	}, [setView, setPot]);
	useEffect(() => {
		let alive = true;
		void loadScenePot().then((left) => alive && setPot(left));
		void loadCamp().then((camp) => alive && setView((current) => current ?? { camp, meta: DEFAULT_META }));
		void startCampaign().then((synced) => alive && setView(synced));
		return () => {
			alive = false;
		};
	}, [setView, setPot]);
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
	const hire = useCallback(async () => {
		const result = await payRecruit();
		if (result) setView(result);
		return !!result;
	}, [setView]);
	const collect = useCallback(async (own = false) => {
		const synced = await collectRaidCoin(own);
		setView(synced);
		setPot(await loadScenePot());
	}, [setView, setPot]);
	const upgrade = useCallback(
		async (id: BuildingId, shown?: number) => {
			const result = await upgradeSavedBuilding(id, shown);
			setView((current) => ({ camp: result.camp, meta: result.meta ?? current?.meta ?? DEFAULT_META }));
			return result;
		},
		[setView]
	);
	const buyLook = useCallback(
		async (building: BuildingId, style: StyleId) => {
			const result = await buySavedStyle(building, style);
			setView((current) => ({ camp: result.camp, meta: (result.ok && result.meta) || current?.meta || DEFAULT_META }));
			return result;
		},
		[setView]
	);
	const wearLook = useCallback(
		async (building: BuildingId, style: StyleId) => {
			const result = await wearSavedStyle(building, style);
			setView((current) => ({ camp: result.camp, meta: result.meta ?? current?.meta ?? DEFAULT_META }));
			return result;
		},
		[setView]
	);
	const buyHeroItem = useCallback(
		async (slot: HeroSlot, item: string) => {
			const result = await buySavedHero(slot, item);
			setView((current) => ({ camp: result.camp, meta: (result.ok && result.meta) || current?.meta || DEFAULT_META }));
			return result;
		},
		[setView]
	);
	const wearHeroItem = useCallback(
		async (slot: HeroSlot, item: string) => {
			const result = await wearSavedHero(slot, item);
			setView((current) => ({ camp: result.camp, meta: result.meta ?? current?.meta ?? DEFAULT_META }));
			return result;
		},
		[setView]
	);
	const buy = useCallback(
		async (count: number) => {
			const result = await buyStones(count);
			setView(result.view);
			return result;
		},
		[setView]
	);
	return { pot, hire, villageAction, camp: view?.camp ?? null, meta: view?.meta ?? DEFAULT_META, collect, upgrade, buy, buyLook, wearLook, buyHeroItem, wearHeroItem };
}
