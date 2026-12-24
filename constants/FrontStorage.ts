import { enterTunnel, raidValid } from "./CaveRaid";
import { settlePlot } from "./Frontier";
import type { createStore } from "jotai";
import { BARRELS_MOST, LOAVES_MOST, PIER_COINS, BOMB_FROM, eatLoaves, frontAtom, freshFront, lostFront, finishSword, resolveAssault, advanceExpedition, settleLaunch, SHIP_COINS, type Front } from "./CampFront";
import { RIFT_HP, WORLD_W } from "./CampWorld";

type Storage = {
	getItem(key: string): Promise<string | null>;
	setItem(key: string, value: string): Promise<unknown>;
	removeItem(key: string): Promise<unknown>;
};
type Store = ReturnType<typeof createStore>;
const integer = (n: number, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= 0 && n <= max;
const location = (n: number) => Number.isFinite(n) && n >= 0 && n <= WORLD_W;

const validList = (items: string[] | undefined, allowed: string[]) => items === undefined ||
 (Array.isArray(items) && new Set(items).size === items.length && items.every(item => allowed.includes(item)));
/** only an outer wall can lie in rubble, on its own mound, and not while a new one stands there */
const ringsValid = ({fallen = 0, manor = 0, built, cleared}: NonNullable<Front["land"]>) => integer(manor,63) && !(manor & ~9) && !(manor & ~built) && integer(fallen,63) && !(fallen & ~36) && !(fallen & built) && !(fallen & ~cleared);
const validCoast = (c: Pick<Front,"land"|"beacon"|"chests"|"gates"|"regrowth"|"mine"|"barrels">) =>
 integer(c.beacon ?? 0,3) && integer(c.gates ?? 0,3) && integer(c.chests ?? 0,7) && integer(c.mine ?? 0,10) && integer(c.barrels ?? 0,BARRELS_MOST) &&
 (!c.land || (integer(c.land.cleared,63) && integer(c.land.built,63) && !(c.land.built & ~c.land.cleared) && ringsValid(c.land))) &&
 (!c.regrowth || (Array.isArray(c.regrowth) && c.regrowth.length === 6 && c.regrowth.every(t => integer(t))));

export function encodeFront(front: Front, resetAt = 0) {
	// Identity matters: the marching squad must not also guard its home wall.
	const marching = front.assault?.squad ? front.squads?.indexOf(front.assault.squad) : undefined;
	return JSON.stringify({ front, marching, resetAt });
}

export function restoreFront(raw: string | null, now: number): Front {
	if (!raw) return freshFront;
	try {
		const { front, marching, resetAt } = JSON.parse(raw) as {front: Front & {barrel?: boolean; bread?: number}; marching?: number; resetAt: number};
		// a save from the days of the single barrel
		if (front.barrel) front.barrels ??= 1;
		delete front.barrel;
		// a loaf used to be a man at once
		delete front.bread;
		if (!integer(resetAt) || (resetAt && resetAt <= now)) return freshFront;
		if (front.defeated) return lostFront(front);
		if (!integer(front.hp.west, RIFT_HP) || !integer(front.hp.east, RIFT_HP) || !front.fallen) return freshFront;
		if (!integer(front.days ?? 0) || !integer(front.island ?? 1) || front.island === 0 ||
			!integer(front.proceeds ?? 0) || !integer(front.vault ?? 0) || !integer(front.chests ?? 0, 7) || !integer(front.ship ?? 0, SHIP_COINS) ||
			!integer(front.tech ?? 0, 2) || !integer(front.gathered ?? 0, 63) || !integer(front.hailed ?? 0, 2) || !integer(front.course ?? 1, 5) ||
			!integer(front.bankedGems ?? 0) || !integer(front.tamed ?? 0, 7) ||
			!integer(front.trade ?? 0) || !integer(front.traded ?? 0) || !integer(front.pier ?? 0, PIER_COINS) || !location(front.convoy ?? 0) ||
			(front.loaves !== undefined && (!Array.isArray(front.loaves) || front.loaves.length > LOAVES_MOST || front.loaves.some(t => !integer(t))))) return freshFront;
		for (const t of [front.shipAt, front.launch, front.bell, front.landed, front.sailing, front.bomb, front.fallen.west, front.fallen.east, front.chase?.start]) {
			if (t !== undefined && !integer(t)) return freshFront;
		}
		if (front.chase && (!location(front.chase.x) || !location(front.chase.portal) || !integer(front.chase.start))) return freshFront;
		const keepers = ["watch","guard","baker","groom"];
  const mounts = ["chestnut","bone","unicorn","wolf","fire","crocodile","stag","griffin"];
  if (!validCoast(front) || !integer(front.credited ?? 0,3) || !validList(front.guides,keepers) ||
   (front.passenger !== undefined && !keepers.includes(front.passenger)) ||
   !validList(front.blessings,["speed","harvest","shield","charge"]) ||
   !validList(front.mounts,mounts) || (front.steed !== undefined && !mounts.includes(front.steed)) ||
   Object.entries(front.coasts ?? {}).some(([id,c]) => !/^[1-5]$/.test(id) || !integer(c.day) || !validCoast(c) || (c.hp && (!integer(c.hp.west, RIFT_HP) || !integer(c.hp.east, RIFT_HP))) || c.land?.job)) return freshFront;
  const land = front.land;
		if (land && (!integer(land.cleared,63) || !integer(land.built,63) || (land.built & ~land.cleared) ||
			(land.job && (!integer(land.job.index,5) || !integer(land.job.due))))) return freshFront;
		const teams = front.squads ?? [];
		const hires = front.recruits ?? [];
		if (!Array.isArray(hires) || hires.length > 3 || hires.some(t => !integer(t))) return freshFront;
		if (!Array.isArray(teams) || teams.length > 4 || teams.some(s =>
			(s.side !== "west" && s.side !== "east") || !integer(s.archers, 4) || !integer(s.armour, 6))) return freshFront;
		const strays = front.strays ?? [];
		if (!Array.isArray(strays) || strays.length > 14 || new Set(strays.map(s => s.key)).size !== strays.length ||
			strays.some(s => !/^(west|east|crew|field|hunter|hand[0-2]|farm[0-5]|tower[0-5]|gunner[01])$/.test(s.key) || !["bow", "hammer", "scythe"].includes(s.tool) || !location(s.x))) return freshFront;
		if (front.forging && (!integer(front.forging.start) || !integer(front.forging.index, teams.length - 1))) return freshFront;
		if (front.assault) {
			const order = front.assault;
			if ((order.side !== "west" && order.side !== "east") || !integer(order.start) || !integer(order.hits, RIFT_HP)) return freshFront;
			if (order.squad) {
				if (marching === undefined || !integer(marching, teams.length - 1) || teams[marching].side !== order.side) return freshFront;
				order.squad = teams[marching];
			}
		}
		// Preserve a chase even if the thief already escaped. The foreground scene
		// runs the normal loss transaction with both wallets when it mounts.
		let result = settleLaunch(settlePlot(resolveAssault(finishSword(front, now), now), now), now);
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
		const raw = front === freshFront ? null : encodeFront(front, resetAt);
		writes = writes.then(async () => {
			if (raw === null) await storage.removeItem(key);
			else await storage.setItem(key, raw);
		}).catch(() => { /* The live game still works when device storage is full. */ });
	};
	const replace = (front: Front) => {
		restoring = true;
		try { store.set(frontAtom, front); } finally { restoring = false; }
	};
	const unsubscribe = store.sub(frontAtom, save);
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
			const raw = await storage.getItem(key).catch(() => null);
			if (generation !== token || dirty) return;
			const front = restoreFront(raw, Date.now());
			if (front !== freshFront && raw) resetAt = JSON.parse(raw).resetAt;
			replace(front);
			if (raw && front === freshFront) save();
		},
		setRewardExpiry(until: number) {
			if (!owner || resetAt === until) return;
			if (resetAt && resetAt <= Date.now()) replace(freshFront);
			resetAt = until;
			save();
		},
		close() { generation++; unsubscribe(); },
		flush: () => writes,
	};
}
