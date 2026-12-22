import AsyncStorage from "@react-native-async-storage/async-storage";
import { atom, useAtom } from "jotai";
import { useCallback, useEffect } from "react";
import { queueCrownLoss, settleCrownLoss } from "./CrownLoss";
import { supabase } from "./Supabase";
import { getAccountSession } from "./AccountSession";
import { siegeEventAt } from "./SiegeEvent";
import { buildDistrict, type District, breakHeart, settleCave, type BuildingId, type CampState, type StyleId, buyHero, buyStyle, wearHero, earnStones, emptyCamp, normalizeCamp, stonesForRun, upgradeBuilding, wearStyle, type UpgradeResult } from "./Camp";
import type { HeroSlot } from "./CampHero";
import { buildDistrictOnServer, breakHeartOnServer, addServerStones, buyHeroOnServer, wearHeroOnServer, buyServerStones, buyStyleOnServer, fetchServerCamp, importServerCamp, upgradeOnServer, wearStyleOnServer, type ServerCamp } from "./CampApi";

// The camp on this device is the copy a game reads (it works offline). For a signed-in player the server holds the real
// camp: stones earned offline wait in PENDING until they are sent, a camp made before the account is imported once, and
// buildings and stones bought with coins are always done by the server (it has the prices and the daily limits).
const CAMP_KEY = "CAMP_STATE_V1";
const PENDING_KEY = "CAMP_PENDING_STONES_V1";
const FIRST_GAME_KEY = "CAMP_FIRST_GAME_DAY_V1";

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

async function loadPending(): Promise<number> {
	try {
		const value = Number(await AsyncStorage.getItem(PENDING_KEY));
		return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
	} catch {
		return 0;
	}
}

async function savePending(amount: number): Promise<void> {
	try {
		if (amount > 0) await AsyncStorage.setItem(PENDING_KEY, String(Math.floor(amount)));
		else await AsyncStorage.removeItem(PENDING_KEY);
	} catch {
		// same as the camp itself
	}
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
	if (found.kind === "ok") {
		let server = found.server;
		const pending = await loadPending();
		if (pending > 0) {
			const sent = await addServerStones(pending);
			if (sent.kind === "ok") {
				server = sent.server;
				await savePending(0);
			} else {
				// still offline: show what the server has plus what is waiting
				server = { ...server, camp: earnStones(server.camp, pending) };
			}
		}
		await saveCamp(server.camp);
		return viewOf(server);
	}
	if (found.kind === "none") {
		// the stones that waited are already part of the device camp
		const imported = await importServerCamp(local);
		if (imported.kind === "ok") {
			await savePending(0);
			await saveCamp(imported.server.camp);
			return viewOf(imported.server);
		}
	}
	return { camp: local, meta: { ...DEFAULT_META, signedIn: found.kind !== "unauthenticated" } };
}

export function saveVillageAction(district?: District) {
	return serialize(async () => {
		const { camp, meta } = await syncNow();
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

/** A physical pickup is one coin, independent of the weekly board multiplier.
 * Use the same serialized balance and offline queue as board rewards. */
export function collectRaidCoin(): Promise<CampView> {
	return serialize(async () => {
		const camp = earnStones(await loadCamp(), 1);
		await saveCamp(camp);
		if (!(await isSignedIn())) return { camp, meta: DEFAULT_META };
		await savePending((await loadPending()) + 1);
		return syncNow();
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

/** Pays the stones of a finished Siege run: into the device camp at once, to the server when it can be reached. */
export function earnRunStones(nights: number): Promise<number> {
	const amount = stonesForRun(nights, siegeEventAt().stoneMultiplier);
	if (amount <= 0) return Promise.resolve(0);
	return serialize(async () => {
		await saveCamp(earnStones(await loadCamp(), amount));
		if (await isSignedIn()) {
			await savePending((await loadPending()) + amount);
			await syncNow();
		}
		return amount;
	});
}

export type CampUpgrade = UpgradeResult | { ok: false; camp: CampState; reason: "offline" };

export function upgradeSavedBuilding(id: BuildingId): Promise<CampUpgrade & { meta?: CampMeta }> {
	return serialize(async () => {
		if (!(await isSignedIn())) {
			const result = upgradeBuilding(await loadCamp(), id);
			if (result.ok) await saveCamp(result.camp);
			return result;
		}
		const view = await syncNow();
		if (view.meta.resetPending) return { ok: false, reason: "offline", camp: view.camp } as const;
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
	return serialize(async () => {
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

export function loseCamp() {
	const player = getAccountSession().then(({ data }) => data.session?.user?.id).catch(() => undefined);
	return serialize(async () => {
		const { hero, styles, ownedHero, ownedStyles, caveUntil, caveHits } = await loadCamp();
		const camp = { ...emptyCamp(), hero, styles, ownedHero, ownedStyles, ...(caveUntil ? { caveUntil, caveHits } : {}) };
		// Pre-loss earnings must not be applied again on reconnect.
		await savePending(0);
		await saveCamp(camp);
		const owner = await player;
		if (owner) {
			await queueCrownLoss(owner);
			await settleCrownLoss();
		}
		return camp;
	});
}

/** The camp for a screen: the device copy at once, then whatever the server says; follows upgrades and purchases. */
export function useCamp() {
	const [view, setView] = useAtom(viewAtom);
	useEffect(() => {
		let alive = true;
		void loadCamp().then((camp) => alive && setView((current) => current ?? { camp, meta: DEFAULT_META }));
		void syncCamp().then((synced) => alive && setView(synced));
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
	const villageAction = useCallback(async (district?: District) => {
		const result = await saveVillageAction(district);
		if (result) setView(result);
		return !!result;
	}, [setView]);
	const hire = useCallback(async () => {
		const result = await payRecruit();
		if (result) setView(result);
		return !!result;
	}, [setView]);
	const collect = useCallback(async () => {
		const synced = await collectRaidCoin();
		setView(synced);
	}, [setView]);
	const upgrade = useCallback(
		async (id: BuildingId) => {
			const result = await upgradeSavedBuilding(id);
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
	return { hire, villageAction, camp: view?.camp ?? null, meta: view?.meta ?? DEFAULT_META, collect, upgrade, buy, buyLook, wearLook, buyHeroItem, wearHeroItem };
}
