jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import { clearOfThings, edgeTrees, EDGE, orderAxe, roadOf, standing, TALL } from "./Axe";
import { besieged, CAVE_GAP, caveX, chart, canPayAt, damageFront, CHEST_GEMS, wantedDeed, DOCK_HP, dockLeft, dockX, expeditionAction, advanceExpedition, freshFront, gemCost, gems, gemsShort, pickCoin, tossCoin, ISLANDS, orderAssault, portalX, posts, resolveAssault, ASSAULT_MS, riftSites, ruinX, SAGE_GEMS, seat, setDown, settleAtDawn, VAGRANTS_MOST, vagrantsHere, type Front } from "./CampFront";
import { borders, KEEP_X, WORLD_PROPS } from "./CampWorld";
import { SHORE_X, SITE } from "./CampLayout";
import { BOLT, deerPicture, freshDeer, SCARE, stepDeer, type Deer } from "./Deer";
import { campGone, GUARDS, lastGuard } from "./Edge";
import { encodeFront, restoreFront } from "./FrontStorage";
import { GRID } from "./GridArt";
import { DOCK_FRAMES, isTorn, CONTACT, SWEEP, LASH, lashPose, squadPose, SQUAD_BEAT, thrownTo, within } from "./Lash";
import { handsOn, nextTask } from "./Builder";
import { CUT_MS, MARKS_MOST, marksOf, sheltered, frontier, orderPlot, plots, settlePlot } from "./Frontier";
import { lairs, leadFlank, raidParty } from "./Raids";
import { WOOD } from "./Wildwood";

// What the live test on the phone of 2026-12-27 has asked for: gems for the hermits, the portal by the pier, a cave of its own, the
// banner outside the walls, vagrants who come back, an axe for the edge of the wood, and deer that can be driven.

const on = (island = 1, more: Partial<Front> = {}): Front => ({ ...freshFront, island, ...more });
const squad = { side: "west" as const, archers: 4, knight: true, armour: 4 };

describe("the first visit to a hermit", () => {
	it("is paid in gems on every island, never in coins, and only once", () => {
		for (const island of [1, 2, 3, 4]) {
			const poor = on(island, { recruits: [1] });
			expect(gems(poor)).toBe(1);
			expect(expeditionAction(poor, "sage", 0, false)).toBeNull();
			expect(gemsShort(poor, "sage")).toBe(SAGE_GEMS - 1);
			const rich = { ...poor, dock: 0 }, riding = advanceExpedition(rich, "sage");
			expect(expeditionAction(rich, "sage", 0, false)).toBe("sage");
			expect(gemCost("sage")).toBe(SAGE_GEMS);
			expect(gems(riding)).toBe(gems(rich) - SAGE_GEMS);
			// set down on the way he gets up again for a coin: the gems are not asked for a second time
			const again = seat(setDown(riding, 300));
			expect(gems(again)).toBe(gems(riding));
			expect(advanceExpedition(again, "tower").guides).toContain(ISLANDS[island - 1].sage);
			expect(gemsShort(advanceExpedition(again, "tower"), "sage")).toBe(0);
		}
	});
	it("keeps the purse of an old save as it was", () => {
		// his first gem was counted by the hermit himself: nothing more is asked of a camp from before
		expect(gems(on(1, { hp: { west: 0, east: 0 }, guides: ["watch"] }))).toBe(1);
	});
	it("can be paid on the first island, and leaves a gem for its statue", () => {
		const all = on(1, { recruits: [1], hp: { west: 0, east: 0 }, dock: 0 });
		expect(gems(all)).toBeGreaterThanOrEqual(SAGE_GEMS + 1);
	});
});

it("shows the price of a hut to whoever has no gems, and the far chest of every island holds enough for it", () => {
	const poor = { ...freshFront, recruits: [] };
	expect(wantedDeed(poor, "sage")).toBe("sage");
	expect(gemsShort(poor, "sage")).toBe(SAGE_GEMS);
	for (const island of [1, 2, 3, 4, 5]) {
		const front = advanceExpedition({ ...poor, island }, "crystal");
		expect(gems(front)).toBe(CHEST_GEMS);
		expect(wantedDeed(front, "sage")).toBeNull();
		expect(expeditionAction(front, "sage", 0, false)).toBe("sage");
	}
});
describe("the portal by the pier", () => {
	it("stands on the planks over the water, and never in one picture with the portal of the wood", () => {
		ISLANDS.forEach((_, i) => {
			const front = on(i + 1), sites = riftSites(front), dock = sites.find((it) => it.dock)!;
			expect(dock).toMatchObject({ x: dockX(front), side: "west", open: true, next: true });
			expect(dockX(front)).toBe(SITE.dock + ISLANDS[i].inset);
			expect(SITE.dock + 6).toBeLessThan(SHORE_X);
			expect(SITE.dock - 6).toBeGreaterThan(SITE.pier - 9);
			for (const it of sites) if (it !== dock) expect(Math.abs(it.x - dock.x)).toBeGreaterThan(780 / 8 + 12);
		});
	});
	it("sends raiders from the side of the ship while it lives, fewer than a portal of the wood", () => {
		const clean = on(2, { here: 6, hp: { west: 0, east: 0 }, detonated: true });
		expect(lairs(clean)).toEqual(["west"]);
		expect(portalX(clean, "west")).toBe(dockX(clean));
		const few = raidParty(clean, "ordinary").west.length, many = raidParty({ ...clean, hp: { west: 3, east: 0 } }, "ordinary").west.length;
		expect(few).toBeGreaterThan(0);
		expect(few).toBeLessThan(many);
		expect(lairs({ ...clean, dock: 0 })).toEqual([]);
	});
	it("falls to the sword of the rider, gives a gem and is avenged", () => {
		let front = on(1);
		for (let i = 0; i < DOCK_HP; i++) front = damageFront(front, dockX(front) + 3, 50);
		expect(front).toMatchObject({ dock: 0, wrath: "west", hp: { west: 3 } });
		expect(gems(front)).toBe(gems(on(1)) + 1);
		expect(damageFront(front, dockX(front), 60)).toBe(front);
		// a blow on it does not touch the other, nor the other way round
		expect(damageFront(on(1), portalX(on(1), "west"), 1)).toMatchObject({ hp: { west: 2 } });
		expect(damageFront(on(1), portalX(on(1), "west"), 1).dock).toBeUndefined();
	});
	it("is where a squad goes once the wood is clean, and a knight with his archers breaks it", () => {
		const front = on(1, { hp: { west: 0, east: 3 }, squads: [squad] });
		expect(besieged(front, "west")).toBe(true);
		expect(canPayAt(front, "westFlag", 3)).toBe(true);
		const order = orderAssault(front, 0, "west", 200, front.squads![0]);
		expect(order.assault!.target).toBe(dockX(front));
		const fought = resolveAssault(order, ASSAULT_MS + 6100);
		expect(dockLeft(fought)).toBe(0);
		// every exchange but the last has cost him a coin of his armour, however many guards a portal of the wood has there
		expect(fought.squads![0].armour).toBeLessThan(squad.armour - 1);
		expect(canPayAt({ ...front, dock: 0 }, "westFlag", 3)).toBe(false);
	});
	it("is gone for good on a shore that has a lighthouse or a ship from before, and stays gone after a voyage", () => {
		expect(dockLeft(on(1, { beacon: 1 }))).toBe(0);
		expect(dockLeft(on(1, { boat: true }))).toBe(0);
		const away = advanceExpedition(on(1, { boat: true, dock: 0, hp: { west: 0, east: 0 }, days: 4 }), "sail");
		expect(dockLeft(away)).toBe(DOCK_HP);
		const back = advanceExpedition({ ...away, boat: true, course: 1 }, "sail");
		expect([back.island, dockLeft(back)]).toEqual([1, 0]);
		// the gem of it is not paid a second time
		expect(gems(back)).toBe(gems(on(1, { dock: 0, hp: { west: 0, east: 0 } })));
		expect(chart(back)[0].portals).toBe(0);
	});
	it("raises its tentacle for the blink of an eye, strikes and rests", () => {
		expect([0, LASH.wind - 1, CONTACT, CONTACT + LASH.lies, CONTACT + LASH.lies + LASH.rests].map(lashPose)).toEqual(["wind", "wind", "down", "rest", "wind"]);
		// whoever sees it rise at the end of its reach still gets away; at its foot nobody does
		expect(12 * LASH.wind / 1000).toBeGreaterThan(LASH.reach / 2);
		expect(SWEEP.map((_, i) => lashPose(LASH.wind + 25 * i))).toEqual(SWEEP);
		expect(lashPose(CONTACT - 1)).toBe("snap");
		expect(LASH).toMatchObject({ wind: 600, whip: 125, lies: 325, throwMs: 450 });
		expect(within(50, 45)).toBe(true);
		expect(within(45 + LASH.reach, 45)).toBe(false);
		for (const x of [38, 45, 54]) expect(within(thrownTo(x, 45), 45)).toBe(false);
	});
	it("falls on a squad with every one of its blows", () => {
		for (let i = 0; i < 3; i++) {
			const at = 5000 + i * SQUAD_BEAT;
			expect([at - 150, at + 10, at + LASH.lies + 10].map((t) => squadPose(t, 5000, 3))).toEqual(["wind", "down", "rest"]);
		}
		expect(squadPose(5000 + 3 * SQUAD_BEAT, 5000, 3)).toBe("rest");
	});
	it("has a picture for everything it does", () => {
		expect(GRID.dock!.frames).toBe(Object.keys(DOCK_FRAMES).length);
		expect([DOCK_HP, DOCK_HP / 2, 0].map((n) => isTorn(n, DOCK_HP))).toEqual([false, true, false]);
	});
	it("survives a restart", () => {
		expect(restoreFront(encodeFront(on(1, { dock: 2, days: 3 })), 5).dock).toBe(2);
		expect(restoreFront(encodeFront(on(1, { dock: 99, days: 3 })), 5).dock).toBeUndefined();
	});
});

it("keeps the cave apart from the last portal, and builds the teleport on the ruins and not before its mouth", () => {
	ISLANDS.forEach((_, i) => {
		const front = on(i + 1), last = Math.max(...riftSites(front).filter((it) => it.side === "east").map((it) => it.x));
		expect(caveX(front) - last).toBe(CAVE_GAP);
		expect(ruinX(front, "east")).toBe(last);
		expect(portalX({ ...front, hp: { west: 3, east: 0 } }, "east")).toBe(caveX(front));
	});
});

describe("the banner", () => {
	it("stands outside the outermost wall of each side and moves out with the next one", () => {
		for (const built of [0, 4, 32, 36]) {
			const { west, east } = frontier(3, built), at = posts(west, east);
			expect(at.westFlag).toBeLessThan(west - 2);
			expect(at.eastFlag).toBeGreaterThan(east + 2);
		}
		const inner = posts(...Object.values(frontier(3, 0)) as [number, number]), outer = posts(...Object.values(frontier(3, 36)) as [number, number]);
		expect(outer.westFlag).toBeLessThan(inner.westFlag - 100);
		expect(outer.eastFlag).toBeGreaterThan(inner.eastFlag + 60);
	});
	it("waits where the first wall will be while there is none", () => {
		const { west, east } = borders(0), at = posts(west, east), first = borders(1);
		expect(at.westFlag).toBeLessThan(first.west);
		expect(at.eastFlag).toBeGreaterThan(first.east);
	});
});

describe("the fire of the vagrants", () => {
	it("has two of them, loses one with every coin and gets one back every morning", () => {
		let front = on();
		expect(vagrantsHere(front)).toBe(VAGRANTS_MOST);
		// a coin on the grass hires nobody until it is picked up
		front = tossCoin(tossCoin(front, 500), 502);
		expect([vagrantsHere(front), front.spare, front.tossed]).toEqual([2, undefined, [500, 502]]);
		expect(tossCoin(front, 504)).toBe(front);
		front = pickCoin(pickCoin(front, 502, 1), 500, 2);
		expect([vagrantsHere(front), front.spare, front.tossed, front.recruits]).toEqual([0, 2, undefined, [1]]);
		expect(pickCoin(front, 500, 3)).toBe(front);
		expect(tossCoin(front, 500)).toBe(front);
		front = settleAtDawn(front);
		expect(vagrantsHere(front)).toBe(1);
		front = settleAtDawn(settleAtDawn(front));
		expect(vagrantsHere(front)).toBe(VAGRANTS_MOST);
	});
	it("keeps everybody who was hired in reserve, and they take the empty places in the morning", () => {
		let front = on(1);
		for (let i = 0; i < 30; i++) front = pickCoin(tossCoin({ ...front, vagrants: 2 }, 500), 500, 10);
		expect(front.spare).toBe(30);
		front = settleAtDawn({ ...front, squads: [{ side: "east", archers: 3, knight: true, armour: 0 }] });
		expect([front.spare, front.squads![0].archers]).toEqual([29, 4]);
	});
	it("is empty for good without its trees", () => {
		const gone = on(1, { land: { cleared: 0, built: 0, felled: [...GUARDS] } });
		expect(vagrantsHere(gone)).toBe(0);
		expect(vagrantsHere(settleAtDawn(gone))).toBe(0);
	});
});

describe("the axe at the edge of the wood", () => {
	const wall = frontier(3, 36);
	it("offers the two nearest trees on each side, and the two right outside the outer wall", () => {
		for (const island of [1, 2, 3, 4, 5]) for (const line of [frontier(3, 0), wall]) {
			const front = on(island), edge = edgeTrees(front, line), all = standing(front, line);
			for (const way of [-1, 1]) {
				const side = all.filter((it) => (it.x - KEEP_X) * way > 0).sort((a, b) => (a.x - b.x) * way), out = side.filter((it) => (it.x - (way < 0 ? line.west : line.east)) * way > 0);
				expect(edge).toEqual(expect.arrayContaining(side.slice(0, EDGE)));
				expect(out.length).toBeGreaterThan(EDGE);
				expect(edge).toEqual(expect.arrayContaining(out.slice(0, EDGE)));
				// deeper in the wood nothing can be marked yet
				expect(edge).not.toContainEqual(out[EDGE + 2]);
			}
		}
	});
	it("moves on tree by tree", () => {
		let front = on(1);
		const seen = new Set<number>();
		for (let i = 0; i < 6; i++) {
			const next = edgeTrees(front, wall).filter((it) => it.x < wall.west)[0], ordered = orderAxe(front, next.tree, next.x);
			expect(seen.has(next.tree)).toBe(false);
			seen.add(next.tree);
			expect(ordered.land!.axe).toMatchObject({ tree: next.tree, left: CUT_MS });
			// nobody pays twice for the same tree
			expect(orderAxe(ordered, next.tree, next.x)).toBe(ordered);
			front = settlePlot(handsOn(ordered, 0), CUT_MS);
			expect(front.land!.axe).toBeUndefined();
			expect(front.land!.felled).toHaveLength(i + 1);
		}
		// a plot that is cleared later forgets none of them
		expect(settlePlot(handsOn(orderPlot(front, 1), 0), CUT_MS).land!.felled).toHaveLength(6);
		expect(restoreFront(encodeFront({ ...front, days: 2 }), 5).land!.felled).toEqual([...seen]);
		expect(restoreFront(encodeFront({ ...front, days: 2, land: { ...front.land!, felled: [1, 1] } }), 5).land).toBeUndefined();
	});
	const mark = (front: Front, n: number) => { for (let i = 0; i < n; i++) { const next = edgeTrees(front, wall).filter((it) => it.x < wall.west)[0]; front = orderAxe(front, next.tree, next.x); } return front; };
	const chop = (front: Front, now = 0) => settlePlot(handsOn(front, now), now + CUT_MS);
	it("takes up to six marked trees, and they fall in the order they were paid for", () => {
		let front = mark(on(1), MARKS_MOST);
		const order = marksOf(front.land).map((it) => it.tree);
		expect(new Set(order).size).toBe(MARKS_MOST);
		// that is enough: nothing more is offered, and nobody can pay for a seventh
		expect(edgeTrees(front, wall)).toEqual([]);
		const seventh = standing(front, wall).find((it) => !order.includes(it.tree))!;
		expect(orderAxe(front, seventh.tree, seventh.x)).toBe(front);
		expect(marksOf(restoreFront(encodeFront({ ...front, days: 2 }), 5).land).map((it) => it.tree)).toEqual(order);
		for (let i = 1; i <= MARKS_MOST; i++) {
			front = chop(front, i * 10000);
			expect(front.land!.felled).toEqual(order.slice(0, i));
			// there is room for one more at once
			expect(edgeTrees(front, wall).length).toBeGreaterThan(0);
		}
		expect(front.land!.axe ?? front.land!.queue).toBeUndefined();
	});
	it("lets a building go first, and comes back to the trees", () => {
		let front = orderPlot(mark(on(1, { land: { cleared: 0, built: 0 } }), 3), 0);
		const order = marksOf(front.land).map((it) => it.tree);
		expect(front.land).toMatchObject({ job: { index: 0 } });
		expect(front.land!.axe).toBeUndefined();
		expect(order).toHaveLength(3);
		expect(nextTask(front)!.key).toBe("plot0t");
		// a tree can be marked while they are at it
		front = mark(front, 1);
		expect(marksOf(front.land)).toHaveLength(4);
		front = chop(front);
		expect(front.land!.job).toBeUndefined();
		expect(front.land!.axe!.tree).toBe(marksOf(front.land)[0].tree);
		expect(restoreFront(encodeFront({ ...front, days: 2 }), 5).land).toEqual(front.land);
	});
	it("forgets the trees that go down with a new outer wall", () => {
		const bare = on(1, { land: { cleared: 4, built: 0 } }), line = frontier(3, 0), inside = standing(bare, line).filter((it) => it.x > plots[2].x && it.x < line.west);
		expect(inside.length).toBeGreaterThan(0);
		const front = orderAxe(orderPlot(bare, 2), inside[0].tree, inside[0].x), done = settlePlot(handsOn(front, 0), 99999);
		expect(done.land!.built).toBe(4);
		expect(marksOf(done.land)).toEqual([]);
	});
	it("does not trust a save with a tree marked twice or with nobody to cut it", () => {
		const front = mark(on(1), 3), land = front.land!;
		for (const bad of [{ ...land, queue: [land.queue![0], land.queue![0]] }, { ...land, axe: undefined }, { ...land, queue: [{ tree: 9999, x: 100 }] }, { ...land, felled: [land.queue![0].tree] }]) expect(restoreFront(encodeFront({ ...front, days: 2, land: bad }), 5).land).toBeUndefined();
	});
	it("waits for the morning beyond the walls", () => {
		const it = edgeTrees(on(), wall).find((t) => t.x < wall.west)!, front = orderAxe(on(), it.tree, it.x);
		expect(nextTask(front, (x) => sheltered(x, wall))).toBeUndefined();
		expect(nextTask(front)).toMatchObject({ x: it.x, tree: true });
	});
	it("never offers what cannot be seen: trees behind a building, a portal or the rock", () => {
		for (const island of [1, 2, 3, 4, 5]) for (const { x } of standing(on(island), wall)) expect(clearOfThings(x, true, on(island), roadOf(wall))).toBe(true);
		for (const { x } of standing(on(1), wall)) for (const site of riftSites(on(1))) expect(Math.abs(site.x - x)).toBeGreaterThan(9);
	});
	it("knows the two trees that guard the vagrants, and both can be reached and seen", () => {
		expect(GUARDS.every((tree) => tree >= 0 && WORLD_PROPS.some((p) => p.tree === tree && p.h > TALL))).toBe(true);
		const front = on(1), shown = standing(front, wall).map((it) => it.tree);
		expect(shown).toEqual(expect.arrayContaining([...GUARDS]));
		// with the outer wall built beside them they are the next two for the axe, and the only two before the camp
		const built = on(1, { land: { cleared: 63, built: 63 } });
		expect(edgeTrees(built, { west: 115, east: 480 }).filter((it) => it.x > 480).map((it) => it.tree)).toEqual([...GUARDS]);
		for (const tree of GUARDS) expect(WOOD[tree].x).toBeLessThan(SITE.tent);
		expect(campGone({ felled: [GUARDS[0]] })).toBe(false);
		expect(lastGuard({ felled: [GUARDS[0]] }, GUARDS[1])).toBe(true);
	});
});

it("spreads the places of the walls and towers evenly on both sides", () => {
	const { west, east } = borders(3), [, westTower, westWall, , eastTower, eastWall] = plots.map((p) => p.x);
	// the tower stands between the two walls of its side, nearer to the outer one, never in the shadow of either
	for (const [inner, tower, outer] of [[west, westTower, westWall], [east, eastTower, eastWall]]) {
		expect(Math.abs(tower - outer)).toBeGreaterThan(20);
		expect(Math.abs(tower - inner)).toBeGreaterThan(40);
	}
	expect(Math.abs(Math.abs(westTower - westWall) - Math.abs(eastTower - eastWall))).toBeLessThan(8);
});

describe("a deer", () => {
	const wood = { west: 100, east: 210 };
	const run = (d: Deer, ms: number, of: (d: Deer) => { rider: number | null; speed?: number; lure?: boolean }) => { const seen = new Set<string>(); for (let t = 0; t < ms; t += 16) { d = stepDeer(d, 16, { ...wood, ...of(d) }); seen.add(d.mode); } return { d, seen }; };
	it("grazes, looks round and strolls while nobody is near, and never leaves his wood", () => {
		const { d, seen } = run(freshDeer(171), 90000, () => ({ rider: null }));
		expect([...seen].sort()).toEqual(["graze", "look", "walk"]);
		expect(d.x).toBeGreaterThanOrEqual(wood.west);
		expect(d.x).toBeLessThanOrEqual(wood.east);
	});
	it("runs away from the rider, to whichever side he does not come from", () => {
		for (const way of [1, -1]) {
			const { d } = run(freshDeer(150), 1500, (it) => ({ rider: it.x - way * 5, speed: 12 }));
			expect((d.x - 150) * way).toBeGreaterThan(8);
			expect(d.way).toBe(way);
			expect(d.pace).toBeLessThanOrEqual(BOLT);
		}
		// A moving rider draws his eye just before escape. A distant stationary rider does not.
		expect(stepDeer(freshDeer(150), 16, { ...wood, rider: 150 - SCARE - 1, speed: 5 })).toMatchObject({ mode: "look", way: -1, pace: 0 });
		expect(stepDeer(freshDeer(150), 16, { ...wood, rider: 150 - SCARE - 1 }).mode).toBe("graze");
	});
	it("stops when he is out of reach and looks back", () => {
		const { d } = run(freshDeer(150), 600, (it) => ({ rider: it.x - 5, speed: 12 }));
		expect(stepDeer(d, 16, { ...wood, rider: null })).toMatchObject({ mode: "look", way: -1, pace: 0 });
	});
	it("can be driven all the way to the bows by a horse that keeps behind him", () => {
		let rider = 130;
		const { d } = run(freshDeer(150), 20000, () => { rider = Math.min(205, rider + .1); return { rider, speed: 6 }; });
		expect(d.x).toBe(wood.east);
	});
	it("follows a stag instead, and only shows pictures that are there", () => {
		const { d } = run(freshDeer(120), 4000, () => ({ rider: 160, lure: true }));
		expect(d.x).toBeGreaterThan(150);
		let it = freshDeer(171);
		for (let t = 0; t < 60000; t += 40) {
			it = stepDeer(it, 40, { ...wood, rider: t > 30000 ? it.x - 4 : null, speed: 9 });
			const { sheet, frame } = deerPicture(it, 2.9, 3.2);
			expect(frame).toBeGreaterThanOrEqual(0);
			expect(frame).toBeLessThan([8, 5, 8][sheet]);
		}
	});
});

it("tells the side of the night before it comes: the dog and the raid agree", () => {
	for (let here = 0; here < 8; here++) for (const island of [1, 3]) {
		const front = on(island, { here, days: here + 3, coasts: {} }), side = leadFlank(front), party = raidParty(front, "ordinary");
		expect(party[side].length).toBeGreaterThanOrEqual(party[side === "west" ? "east" : "west"].length);
	}
});
