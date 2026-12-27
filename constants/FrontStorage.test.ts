import { createStore } from "jotai";
import { frontAtom, freshFront, resolveChase, purchaseAt, type Front } from "./CampFront";
import { connectFront, encodeFront, restoreFront } from "./FrontStorage";
import { readStay, stayAtom, stayHere } from "./CampStay";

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
	const smith = purchaseAt({ ...army, land: { cleared: 4, built: 4 } }, "forge", 6, 6, 200, 325);
	expect(restoreFront(encodeFront(smith), 3800).squads?.[0].knight).toBe(true);
	const departure = { ...army, hp: {west: 0, east: 0}, boat: true, sailing: 50, days: 17 };
	const next = restoreFront(encodeFront(departure), 6000);
	expect(next).toMatchObject({island: 2, days: 17, bankedGems: 2});
	expect(restoreFront(encodeFront(next), 7000)).toEqual(next);
	const chase = {x: 25, portal: 18, crown: true, start: 10};
	expect(restoreFront(encodeFront({...army, chase}), 20000).chase).toEqual(chase);
	// the bomb stays where it was left on the road: it does not go into the cave without its rider
	const waiting = restoreFront(encodeFront({...army, bomb: 2, convoy: 480}), 30000);
	expect(waiting.detonated).toBeUndefined();
	expect(waiting).toMatchObject({bomb: 2, convoy: 480});
	expect(waiting.tunnel).toBeUndefined();
	expect(restoreFront(encodeFront(waiting), 90000)).toEqual(waiting);
});

it("keeps a lost wall and the stack of barrels, and reads a save with the single barrel", () => {
	const kept = { ...freshFront, land: { cleared: 36, built: 32, fallen: 4 }, engine: true, cracked: true, barrels: 3, strays: [{ key: "gunner1", tool: "hammer" as const, x: 140 }] };
	expect(restoreFront(encodeFront(kept), 100)).toMatchObject({ land: { cleared: 36, built: 32, fallen: 4 }, engine: true, barrels: 3, strays: kept.strays });
	const old = restoreFront(encodeFront({ ...freshFront, engine: true, days: 9, barrel: true } as Front), 100);
	expect(old).toMatchObject({ days: 9, barrels: 1 });
	expect("barrel" in old).toBe(false);
	// a wall cannot stand and lie in ruins at once, nor fall where none was built; seven barrels do not fit
	for (const wrong of [{ land: { cleared: 4, built: 4, fallen: 4 } }, { land: { cleared: 0, built: 0, fallen: 4 } }, { land: { cleared: 2, built: 0, fallen: 2 } }, { barrels: 7 }]) {
		const mended = restoreFront(encodeFront({ ...freshFront, days: 9, island: 3, pikes: true, ...wrong }), 100);
		// the wrong thing alone is left out: the days and the islands stay with the player
		expect(mended).toEqual({ ...freshFront, days: 9, island: 3, pikes: true });
	}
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

it("leaves out what is broken and expires the expedition with the cave reward", () => {
	const saved: Front = {...freshFront, days: 22, vault: 1};
	expect(restoreFront(encodeFront(saved, 400), 399)).toEqual(saved);
	expect(restoreFront(encodeFront(saved, 400), 400)).toBe(freshFront);
	expect(restoreFront("{", 400)).toBe(freshFront);
	// what is wrong is left out, what the player has reached is not
	expect(restoreFront(encodeFront({...saved, recruits: [1,2,3,4]}), 400)).toEqual(saved);
	expect(restoreFront(encodeFront({...saved, proceeds: -5}), 400)).toEqual(saved);
});

it("keeps a lost crown terminal after restart and drops the army and island", () => {
	const army = purchaseAt(freshFront, "eastShield", 6, 6, 100, 311);
	const chase = {x: 25, portal: 18, crown: true, start: 10};
	const lost = resolveChase({...army, island: 2, proceeds: 10, chase}, 60000);
	expect(restoreFront(encodeFront(lost), 60001)).toEqual({...freshFront, defeated: true, held: 1});
});

it("mends a save piece by piece: one wrong island, squad or thief never costs the campaign", () => {
	const whole: Front = {
		...freshFront, hp: { west: 0, east: 2 }, island: 4, days: 31, tech: 2, mounts: ["chestnut", "wolf"], steed: "wolf", land: { cleared: 9, built: 9, manor: 1 },
		squads: [{ side: "west", archers: 4, knight: true, armour: 3 }], coasts: { 1: { day: 3, cave: true, beacon: 2 }, 2: { day: 9, beacon: 1 } },
	};
	const broken: Record<string, unknown>[] = [
		{ squads: [{ side: "north", archers: 1, armour: 0 }] }, { coasts: { ...whole.coasts, 3: { day: -5 } } }, { chase: { x: "?", portal: 1, start: 2 } },
		{ strays: [{ key: "nobody", tool: "bow", x: 3 }] }, { assault: { side: "west", start: 5, hits: 0, squad: { side: "west" } } }, { steed: "dragon" }, { hp: { west: 9, east: 2 } }, { convoy: -3 },
	];
	for (const wrong of broken) {
		const back = restoreFront(JSON.stringify({ front: { ...whole, ...wrong }, resetAt: 0 }), 100), [key] = Object.keys(wrong);
		expect(back).toMatchObject({ island: 4, days: 31, tech: 2, land: whole.land });
		if (key !== "coasts") expect(back.coasts).toEqual(whole.coasts);
		else expect(Object.keys(back.coasts!)).toEqual(["1", "2"]);
		if (key !== "squads") expect(back.squads).toEqual(whole.squads);
	}
	// a march whose squad is not found again is called off, and the squad is at home
	expect(restoreFront(JSON.stringify({ front: { ...whole, assault: { side: "west", start: 5, hits: 0, squad: whole.squads![0] } }, marching: -1, resetAt: 0 }), 100)).toMatchObject({ days: 31, squads: whole.squads });
});

it("keeps the place of the rider and the hour with the expedition, through a restart", async () => {
	const storage = device(), store = createStore(), link = connectFront(store, storage);
	await link.switchPlayer(null);
	store.set(frontAtom, { ...freshFront, days: 6, island: 2 });
	const stay = { x: 431.5, island: 2, day: 6, ms: 64000 };
	store.set(stayAtom, stay);
	await link.flush();
	link.close();
	const next = createStore(), again = connectFront(next, storage);
	await again.switchPlayer(null);
	expect(next.get(frontAtom)).toMatchObject({ days: 6, island: 2 });
	expect(next.get(stayAtom)).toEqual(stay);
	expect(stayHere(next.get(stayAtom), 2, 6)).toEqual(stay);
	// it says nothing about another day or island
	expect(stayHere(next.get(stayAtom), 2, 7)).toBeNull();
	expect(readStay({ x: "a" })).toBeNull();
	// another player has not been here
	await again.switchPlayer("a");
	expect(next.get(stayAtom)).toBeNull();
	again.close();
});
