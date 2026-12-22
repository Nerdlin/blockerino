import { createStore } from "jotai";
import { frontAtom, freshFront, resolveChase, purchaseAt, type Front } from "./CampFront";
import { connectFront, encodeFront, restoreFront } from "./FrontStorage";

function device() {
	const map = new Map<string, string>();
	return {
		getItem: async (key: string) => map.get(key) ?? null,
		setItem: async (key: string, value: string) => { map.set(key, value); },
		removeItem: async (key: string) => { map.delete(key); },
	};
}

it("resumes one marching squad, never a second copy in the garrison", () => {
	const army = purchaseAt(freshFront, "eastShield", 6, 6, 100, 311);
	const raid = purchaseAt(army, "eastFlag", 6, 6, 200, 370);
	const live = restoreFront(encodeFront(raid), 2000);
	expect(live.assault?.squad).toBeDefined();
	expect(live.assault?.squad).toBe(live.squads?.[0]);
	const returned = restoreFront(encodeFront(raid), 62000);
	expect(returned.assault).toBeUndefined();
	expect(returned.hp.east).toBe(0);
	expect(returned.fallen.east).toBe(30200);
});

it("finishes elapsed jobs without duplicating rewards or discarding the thief", () => {
	const army = purchaseAt(freshFront, "westShield", 6, 6, 100, 285);
	const smith = purchaseAt(army, "forge", 6, 6, 200, 325);
	expect(restoreFront(encodeFront(smith), 3800).squads?.[0].knight).toBe(true);
	const departure = { ...army, hp: {west: 0, east: 0}, boat: true, sailing: 50, days: 17 };
	const next = restoreFront(encodeFront(departure), 6000);
	expect(next).toMatchObject({island: 2, days: 17, bankedGems: 2});
	expect(restoreFront(encodeFront(next), 7000)).toEqual(next);
	const chase = {x: 25, portal: 18, crown: true, start: 10};
	expect(restoreFront(encodeFront({...army, chase}), 20000).chase).toEqual(chase);
	const arrival = restoreFront(encodeFront({...army, bomb: 2}), 30000);
	expect(arrival.detonated).toBeUndefined();
	expect(arrival.tunnel?.phase).toBe("advance");
	expect(restoreFront(encodeFront(arrival), 90000)).toEqual(arrival);
});

it("isolates guest and accounts across restarts and cannot restore a pre-loss write", async () => {
	const storage = device();
	const store = createStore();
	const link = connectFront(store, storage);
	await link.switchPlayer(null);
	store.set(frontAtom, {...freshFront, days: 12, pikes: true, proceeds: 4});
	await link.switchPlayer("a");
	expect(store.get(frontAtom)).toBe(freshFront);
	store.set(frontAtom, {...freshFront, days: 5, engine: true});
	store.set(frontAtom, freshFront);
	await link.flush();
	link.close();
	const resumed = createStore();
	const next = connectFront(resumed, storage);
	await next.switchPlayer("a");
	expect(resumed.get(frontAtom)).toBe(freshFront);
	await next.switchPlayer(null);
	expect(resumed.get(frontAtom)).toMatchObject({days: 12, pikes: true, proceeds: 4});
	next.close();
});

it("ignores stale reads after account changes and after a new order", async () => {
	const store = createStore();
	const storage = device();
	let reply!: (s: string) => void;
	storage.getItem = () => new Promise(resolve => { reply = resolve; });
	const link = connectFront(store, storage);
	const first = link.switchPlayer("a");
	await Promise.resolve();
	const old = reply;
	const second = link.switchPlayer("b");
	await Promise.resolve();
	old(encodeFront({...freshFront, days: 80}));
	await first;
	expect(store.get(frontAtom)).toBe(freshFront);
	store.set(frontAtom, {...freshFront, days: 2});
	reply(encodeFront({...freshFront, days: 1}));
	await second;
	expect(store.get(frontAtom).days).toBe(2);
	link.close();
});

it("discards broken snapshots and expires the expedition with the cave reward", () => {
	const saved: Front = {...freshFront, days: 22, vault: 1};
	expect(restoreFront(encodeFront(saved, 400), 399)).toEqual(saved);
	expect(restoreFront(encodeFront(saved, 400), 400)).toBe(freshFront);
	expect(restoreFront("{", 400)).toBe(freshFront);
	expect(restoreFront(encodeFront({...saved, recruits: [1,2,3,4]}), 400)).toBe(freshFront);
	expect(restoreFront(encodeFront({...saved, proceeds: -5}), 400)).toBe(freshFront);
});

it("keeps a lost crown terminal after restart and drops the army and island", () => {
	const army = purchaseAt(freshFront, "eastShield", 6, 6, 100, 311);
	const chase = {x: 25, portal: 18, crown: true, start: 10};
	const lost = resolveChase({...army, island: 2, proceeds: 10, chase}, 60000);
	expect(restoreFront(encodeFront(lost), 60001)).toEqual({...freshFront, defeated: true});
});
