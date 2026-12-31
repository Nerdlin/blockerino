import { enterTunnel, raidValid } from "./CaveRaid";
import { FARM_MASK, MARKS_MOST, marksOf, PLOT_MASK, plots, RING } from "./Frontier";
import { campsValid } from "./Camps";
import { settleWork, worksValid } from "./Builder";
import { groundValid, racksValid } from "./Racks";
import { knownValid } from "./Chronicle";
import { guestsValid } from "./Guests";
import { farmersValid } from "./Farmers";
import { endlessValid } from "./Endless";
import { CUTS, remembered } from "./Cutscene";
import { WOOD } from "./Wildwood";
import { recallSnapshot } from "./CampSnapshot";
import { readStay, stayAtom, type CampStay } from "./CampStay";
import type { createStore } from "jotai";
import { BARRELS_MOST, DOCK_HP, VAGRANTS_MOST, LOAVES_MOST, PIER_COINS, BOMB_FROM, eatLoaves, frontAtom, freshFront, lostFront, finishSword, resolveAssault, advanceExpedition, settleLaunch, SHIP_COINS, type Front } from "./CampFront";
import { RIFT_HP, WORLD_W } from "./CampWorld";
import { LAND, resettled } from "./Resettle";
import { CAMERA_WEST } from "./CampLayout";
import { SITES } from "./Works";
import { chargeValid } from "./HeroSkill";
import { cardsValid, SUPPLIES } from "./SortieGift";
import { runesValid } from "./Runes";
import { doctrinesValid } from "./Doctrines";
import { giftsValid, isleValid } from "./Isles";
import { colossusValid } from "./Colossus";

type Storage = {
	getItem(key: string): Promise<string | null>;
	setItem(key: string, value: string): Promise<unknown>;
	removeItem(key: string): Promise<unknown>;
};
type Store = ReturnType<typeof createStore>;
const integer = (n: number, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= 0 && n <= max;
/** Not a rule of the game, which has none: more people of a trade than this are a damaged save. */
const CROWD = 9999;
const location = (n: number) => Number.isFinite(n) && n >= CAMERA_WEST && n <= WORLD_W;

const validList = (items: string[] | undefined, allowed: string[]) => items === undefined ||
 (Array.isArray(items) && new Set(items).size === items.length && items.every(item => allowed.includes(item)));
/** only an outer wall can lie in rubble, on its own mound, and not while a new one stands there */
const ringsValid = ({fallen = 0, manor = 0, built, cleared}: NonNullable<Front["land"]>) => integer(manor,PLOT_MASK) && !(manor & ~FARM_MASK) && !(manor & ~built) && integer(fallen,PLOT_MASK) && !(fallen & ~(RING.west | RING.east)) && !(fallen & built) && !(fallen & ~cleared);
/** the trees of the edge that are gone, each once */
/** the trees that are marked: each once, none of them gone, and somebody at work before them */
const queueValid = (land: NonNullable<Front["land"]>) => Array.isArray(land.queue) && land.queue.length > 0 && !!(land.axe || land.job) && marksOf(land).length <= MARKS_MOST
	&& land.queue.every((it) => !!it && integer(it.tree, WOOD.length - 1) && location(it.x) && integer(it.left ?? 0) && !land.felled?.includes(it.tree)) && new Set(marksOf(land).map((it) => it.tree)).size === marksOf(land).length;
const felledValid = ({ felled }: NonNullable<Front["land"]>) => felled === undefined || (Array.isArray(felled) && new Set(felled).size === felled.length && felled.every(tree => integer(tree, WOOD.length - 1)));
const heightsValid = (h: Front["heights"]) => !h || (typeof h === "object" && Object.entries(h).every(([site, n]) => (SITES as readonly string[]).includes(site) && integer(n as number, 6)));
const validCoast = (c: Pick<Front,"land"|"heights"|"beacon"|"chests"|"gates"|"regrowth"|"mine"|"barrels"|"runes"|"doctrines"|"monolith"|"altar"|"crypt"|"dock">) => integer(c.dock ?? 0, DOCK_HP) && heightsValid(c.heights) && runesValid({ runes: c.runes }) && doctrinesValid(c.doctrines) && isleValid(c) &&
 integer(c.beacon ?? 0,3) && integer(c.gates ?? 0,3) && integer(c.chests ?? 0,7) && integer(c.mine ?? 0,10) && integer(c.barrels ?? 0,BARRELS_MOST) &&
 (!c.land || (integer(c.land.cleared,PLOT_MASK) && integer(c.land.built,PLOT_MASK) && !(c.land.built & ~c.land.cleared) && ringsValid(c.land) && felledValid(c.land))) &&
 (!c.regrowth || (Array.isArray(c.regrowth) && c.regrowth.length === 6 && c.regrowth.every(t => integer(t))));

/** The form of the save. A save without a number is from before there was one, and has the same form. */
export const EXPEDITION_VERSION = 1;
export function encodeFront(front: Front, resetAt = 0, stay: CampStay | null = null) {
	// Identity matters: the marching squad must not also guard its home wall.
	const marching = front.assault?.squad ? front.squads?.indexOf(front.assault.squad) : undefined;
	return JSON.stringify({ v: EXPEDITION_VERSION, land: LAND, front, marching, resetAt, ...(stay ? { stay } : {}) });
}

const KEEPERS = ["watch","guard","baker","groom"];
const MOUNTS = ["chestnut","bone","unicorn","wolf","fire","crocodile","stag","griffin"];
type SavedCoast = NonNullable<Front["coasts"]>[number];
/** a portal behind another one, the nights on an island and its book: from a save that has them */
const lairsValid = (c: Pick<Front, "deep" | "here" | "tally">) => integer(c.here ?? 0) && [c.deep?.west ?? 0, c.deep?.east ?? 0].every(n => integer(n, 1))
	&& Object.values(c.tally ?? {}).every(n => integer(n as number));
const coastValid = ([id, c]: [string, SavedCoast]) => /^[1-5]$/.test(id) && integer(c.day) && lairsValid(c) && farmersValid(c) && validCoast(c) && (!c.hp || (integer(c.hp.west, RIFT_HP) && integer(c.hp.east, RIFT_HP))) && !c.land?.job && !c.land?.axe && !c.land?.queue;
/** Can the game go on from this? */
function sound(front: Front, marching: number | undefined): boolean {
	if (!integer(front.hp.west, RIFT_HP) || !integer(front.hp.east, RIFT_HP) || !front.fallen) return false;
	if (!integer(front.days ?? 0) || !integer(front.island ?? 1) || front.island === 0 ||
		!integer(front.proceeds ?? 0) || !integer(front.lent ?? 0) || !integer(front.vault ?? 0) || !integer(front.chests ?? 0, 7) || !integer(front.ship ?? 0, SHIP_COINS) ||
		!integer(front.tech ?? 0, 2) || !integer(front.gathered ?? 0, 63) || !integer(front.hailed ?? 0, 2) || !integer(front.course ?? 1, 5) ||
		!integer(front.bankedGems ?? 0) || !integer(front.tamed ?? 0, 7) || !integer(front.dues ?? 0, 9) || !integer(front.vagrants ?? 0, VAGRANTS_MOST) || !integer(front.spare ?? 0, CROWD) || !knownValid(front.known) || !guestsValid(front) || !farmersValid(front) || !endlessValid(front) ||
		!integer(front.trade ?? 0) || !integer(front.cargo ?? 0, 31) || !integer(front.traded ?? 0) || !integer(front.pier ?? 0, PIER_COINS) || !location(front.convoy ?? 0) ||
		(front.loaves !== undefined && (!Array.isArray(front.loaves) || front.loaves.length > LOAVES_MOST || front.loaves.some(t => !integer(t))))) return false;
	for (const t of [front.shipAt, front.launch, front.bell, front.landed, front.sailing, front.bomb, front.fallen.west, front.fallen.east, front.chase?.start]) {
		if (t !== undefined && !integer(t)) return false;
	}
	if (front.chase && (!location(front.chase.x) || !location(front.chase.portal) || !integer(front.chase.start))) return false;
	if (!chargeValid(front.skill) || (front.supply !== undefined && !SUPPLIES.includes(front.supply)) || (front.temper !== undefined && typeof front.temper !== "boolean")) return false;
	if (!runesValid({ shards: front.shards }) || !cardsValid(front.cards) || !giftsValid(front) || !colossusValid(front.colossus)) return false;
	if (!lairsValid(front) || (front.wrath !== undefined && front.wrath !== "west" && front.wrath !== "east")) return false;
	if (!validCoast(front) || !integer(front.credited ?? 0,6) || !validList(front.guides,KEEPERS) ||
		(front.passenger !== undefined && !KEEPERS.includes(front.passenger)) ||
		(front.resting !== undefined && (!KEEPERS.includes(front.resting?.guide) || !location(front.resting.x))) ||
		(front.tools !== undefined && (!integer(front.tools?.bow, CROWD) || !integer(front.tools.hammer, CROWD))) ||
		!validList(front.blessings,["speed","harvest","shield","charge"]) ||
		!validList(front.scenes,[...CUTS]) || !validList(front.mounts,MOUNTS) || (front.steed !== undefined && !MOUNTS.includes(front.steed)) ||
		!Object.entries(front.coasts ?? {}).every(coastValid)) return false;
	const land = front.land;
	if (land && (!integer(land.cleared,PLOT_MASK) || !integer(land.built,PLOT_MASK) || (land.built & ~land.cleared) ||
		(land.job && (!integer(land.job.index,plots.length-1) || !integer(land.job.left ?? 0) || !integer(land.job.due ?? 0))) || (land.axe && (land.job || !integer(land.axe.tree,WOOD.length-1) || !location(land.axe.x) || !integer(land.axe.left ?? 0) || !integer(land.axe.due ?? 0))) ||
		(land.queue && !queueValid(land)))) return false;
	const teams = front.squads ?? [];
	if (!campsValid(front.camps) || !worksValid(front.works) || !racksValid(front) || !groundValid(front, location) || (front.tossed !== undefined && (!Array.isArray(front.tossed) || front.tossed.length > VAGRANTS_MOST || !front.tossed.every(location))) ||
		(front.coming !== undefined && (!Array.isArray(front.coming) || !front.coming.every(it => !!it && integer(it.since) && location(it.x))))) return false;
	const hires = front.recruits ?? [];
	if (!Array.isArray(hires) || hires.length > 3 || hires.some(t => !integer(t))) return false;
	if (!Array.isArray(teams) || teams.length > 4 || teams.some(s =>
		(s.side !== "west" && s.side !== "east") || !integer(s.archers, 4) || !integer(s.armour, 6))) return false;
	const strays = front.strays ?? [];
	if (!Array.isArray(strays) || strays.length > 14 || new Set(strays.map(s => s.key)).size !== strays.length ||
		strays.some(s => !/^(west|east|crew|field|hunter|hand[0-2]|farm[0-5]|tower(?:[0-6]|9|10|13|yard)(?::[12])?|gunner[01])$/.test(s.key) || !["bow", "hammer", "scythe"].includes(s.tool) || !location(s.x))) return false;
	if (front.forging && (!integer(front.forging.start) || !integer(front.forging.index, teams.length - 1))) return false;
	if (front.assault) {
		const order = front.assault;
		if ((order.side !== "west" && order.side !== "east") || !integer(order.start) || !integer(order.hits, RIFT_HP)) return false;
		if (order.squad && (marching === undefined || !integer(marching, teams.length - 1) || teams[marching].side !== order.side)) return false;
	}
	return true;
}
/** One thing in the save is wrong: it alone is left out, and the islands, the days and the squads stay with the player. */
function mend(front: Front, marching: number | undefined): Front {
	const fits = (next: Front) => { try { return sound(next, marching); } catch { return false; } };
	let kept: Front = freshFront;
	if (front.hp && fits({ ...kept, hp: front.hp })) kept = { ...kept, hp: front.hp };
	// what others lean on comes first
	const order = ["fallen", "island", "days", "land", "squads"], keys = Object.keys(front).filter(key => key !== "hp" && !order.includes(key));
	for (const key of [...order, ...keys] as (keyof Front)[]) {
		if (front[key] === undefined) continue;
		if (fits({ ...kept, [key]: front[key] })) kept = { ...kept, [key]: front[key] };
		else if (key === "coasts" && front.coasts && typeof front.coasts === "object") kept = { ...kept, coasts: Object.fromEntries(Object.entries(front.coasts).filter((entry) => { try { return coastValid(entry); } catch { return false; } })) };
	}
	return kept;
}
const untouched = JSON.stringify(freshFront);

export function restoreFront(written: string | null, now: number): Front {
	const raw = resettled(written);
	if (!raw) return freshFront;
	try {
		const { front: saved, marching, resetAt } = JSON.parse(raw) as {front: Front & {barrel?: boolean; bread?: number}; marching?: number; resetAt: number};
		if (!saved || typeof saved !== "object" || JSON.stringify(saved) === untouched) return freshFront;
		// a save from the days of the single barrel
		if (saved.barrel) saved.barrels ??= 1;
		delete saved.barrel;
		// a loaf used to be a man at once
		delete saved.bread;
		// the week of the reward is over: a new campaign for whoever has learned all this. A reign of the Endless Siege goes on
		if (integer(resetAt) && resetAt && resetAt <= now && !saved.endless) return begunAnew(saved);
		if (saved.defeated) return lostFront(saved);
		let front: Front = saved;
		try {
			if (!sound(front, marching)) front = mend(front, marching);
		} catch {
			front = mend(front, marching);
		}
		if (front.assault?.squad) front = { ...front, assault: { ...front.assault, squad: front.squads![marching!] } };
		// Preserve a chase even if the thief already escaped. The foreground scene
		// runs the normal loss transaction with both wallets when it mounts.
		let result = settleLaunch(settleWork(resolveAssault(finishSword(front, now), now), now), now);
		if (result.tunnel && !raidValid(result.tunnel)) result = { ...result, tunnel: enterTunnel() };
		// the bomb waits on the road where the rider left it
		if (result.bomb) result = { ...result, convoy: Math.max(BOMB_FROM, result.convoy ?? 0) };
		result = eatLoaves(result, now);
		if (result.sailing && now >= result.sailing + 5500) result = advanceExpedition(result, "sail");
		return result;
	} catch {
		return freshFront;
	}
}

/** A new campaign, with what he has seen and learned. */
function begunAnew(front: Front): Front {
	const memory = remembered(front);
	return Object.keys(memory).length ? mend({ ...freshFront, ...memory }, undefined) : freshFront;
}

function readable(raw: string): boolean {
	try {
		return !!JSON.parse(raw);
	} catch {
		return false;
	}
}

// Serialize writes per device so a slow save cannot resurrect a defeated expedition.
let writes = Promise.resolve();
export function connectFront(store: Store, storage: Storage) {
	let owner: string | undefined;
	let generation = 0;
	let resetAt = 0;
	let restoring = false;
	let dirty = false;
	const save = () => {
		if (restoring || !owner) return;
		dirty = true;
		const key = owner;
		const front = store.get(frontAtom);
		const stay = store.get(stayAtom);
		const raw = front === freshFront && !stay ? null : encodeFront(front, resetAt, stay);
		writes = writes.then(async () => {
			if (raw === null) await storage.removeItem(key);
			else await storage.setItem(key, raw);
		}).catch(() => { /* The live game still works when device storage is full. */ });
	};
	const replace = (front: Front, stay: CampStay | null = null) => {
		restoring = true;
		try { store.set(stayAtom, stay); store.set(frontAtom, front); } finally { restoring = false; }
	};
	const stopFront = store.sub(frontAtom, save), stopStay = store.sub(stayAtom, save);
	const unsubscribe = () => { stopFront(); stopStay(); };
	return {
		async switchPlayer(id: string | null) {
			const key = "CAMP_EXPEDITION_V1:" + (id ? "player:" + id : "guest");
			if (key === owner) return;
			const token = ++generation;
			owner = key;
			dirty = false;
			resetAt = 0;
			replace(freshFront);
			await writes;
			let raw = await storage.getItem(key).catch(() => null);
			// a save that cannot be read comes back from the second copy
			if (raw && !readable(raw)) {
				const copy = await recallSnapshot(storage, id);
				raw = copy && JSON.stringify({ ...copy.expedition, resetAt: 0 });
			}
			if (generation !== token || dirty) return;
			raw = resettled(raw);
			const front = restoreFront(raw, Date.now());
			const kept = raw && (front !== freshFront || readable(raw)) ? JSON.parse(raw) as { resetAt?: number; stay?: unknown } : undefined;
			if (front !== freshFront && kept) resetAt = integer(kept.resetAt ?? 0) ? kept.resetAt ?? 0 : 0;
			replace(front, kept ? readStay(kept.stay) : null);
		},
		setRewardExpiry(until: number) {
			if (!owner || resetAt === until) return;
			const front = store.get(frontAtom);
			if (resetAt && resetAt <= Date.now() && !front.endless) replace(begunAnew(front));
			resetAt = until;
			save();
		},
		close() { generation++; unsubscribe(); },
		flush: () => writes,
	};
}
