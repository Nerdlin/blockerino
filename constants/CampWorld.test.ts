import { FORT_CELL } from "./BuildingArt";
import { engineAt, FIRE_REACH, KEEP_X, siegeProjectile, WALL_DECK } from "./CampWorld";
import { SITE } from "./CampLayout";
import { BARRELS_MOST, engineBlow, manned, shopStands, type Front, portalX, finishSword, SMITH_MS, gateDamage, settleAtDawn, wantsGem, chasePosition, resolveChase, purchaseAt, stationAt, posts, canPayAt, advanceExpedition, expeditionAction, gems, ASSAULT_MS, orderAssault, resolveAssault, freshFront, damageFront } from "./CampFront";
import { chaseEnd } from "./HeroHit";
import { fallWall, plots } from "./Frontier";
import { RIFT_HP, TENT_X, hitRift, coast, leadTarget, HERO_TIRED, mountStats, arrowFlight, coinHeight, freshRide, rideStep, borders, RIFT_WEST, RIFT_EAST, RIFT_HEIGHT, MARCH_MS, SPAWN_GAP_MS, OPEN_MS, constructionSites, SCAFFOLD, hireRoute, canCollectDrop, DROP_MS, STANDS, standAt, CAMERA_MARGIN, CORE_X, HERO_ROUTE, HERO_RUN, HERO_TROT, WORLD_PROPS, WORLD_W, cameraStops, keepFor } from "./CampWorld";

describe("the wide camp", () => {
	it("places the handover next to the rider and sends each worker into their district", () => {
		for (const id of ["hammer", "scythe", "bow"] as const) {
			for (const offset of [-3, 0, 3]) {
				const rider = STANDS[id].x + offset;
				const route = hireRoute(id, rider);
				expect(Math.abs(route.exchange - rider)).toBeGreaterThan(3.5);
				expect(Math.abs(route.from - route.exchange)).toBeCloseTo(4);
				expect(route.job).toBeLessThan(STANDS[id].x);
			}
		}
	});
	it("requires a manual rider close to a landed, unexpired drop", () => {
		expect(canCollectDrop(0, 40, 40, 900)).toBe(false);
		expect(canCollectDrop(1, 40, 40, 200)).toBe(false);
		expect(canCollectDrop(1, 40, 44, 1000)).toBe(false);
		expect(canCollectDrop(1, 40, 43, 1000)).toBe(true);
		expect(canCollectDrop(1, 40, 40, 20000)).toBe(true);
		expect(canCollectDrop(1, 40, 40, DROP_MS)).toBe(false);
	});
	it("leaves a clear approach to each shop and a gap between payment zones", () => {
		expect(standAt(STANDS.hammer.x + 4)).toBeNull();
		for (const id of ["hammer", "bow"] as const) {
			expect(standAt(STANDS[id].x)).toBe(id);
			expect(HERO_ROUTE.some((stop) => standAt(stop.x) === id)).toBe(true);
			// as in Kingdom: on either side of the fire, a dozen cells from it, well inside the first walls
			expect(Math.abs(STANDS[id].x - KEEP_X)).toBeLessThan(15);
			expect(STANDS[id].x).toBeGreaterThan(borders(1).west + 12);
			expect(STANDS[id].x).toBeLessThan(borders(1).east - 12);
		}
		expect(standAt(KEEP_X)).toBe("hall");
		// the scythes belong to the farm by the brook: nothing is sold there
		expect(standAt(STANDS.scythe.x)).toBeNull();
		expect(STANDS.scythe.x + 3).toBeLessThan(CORE_X - 26);
	});
	it("keeps both rifts beyond a full landscape view while the defended area grows", () => {
		expect(RIFT_HEIGHT).toBeLessThan(12);
		let previous = 0;
		for (let level = 0; level <= 6; level++) {
			const { west, east } = borders(level);
			expect(east - west).toBeGreaterThan(previous);
			expect(west - RIFT_WEST).toBeGreaterThan(104);
			expect(RIFT_EAST - east).toBeGreaterThan(104);
			previous = east - west;
		}
		expect(OPEN_MS + SPAWN_GAP_MS * 2 + 300).toBeLessThan(MARCH_MS);
	});
	it("places a portal beyond the village on each bank", () => {
		const portals = WORLD_PROPS.filter((p) => p.motion === "portal");
		expect(portals).toHaveLength(2);
		expect(portals[0].x + portals[0].w).toBeLessThan(STANDS.scythe.x);
		expect(portals[1].x).toBeGreaterThan(STANDS.bow.x);
	});
	it("keeps the monarch's round inside what the camera can show", () => {
		for (const stop of HERO_ROUTE) {
			expect(stop.x).toBeGreaterThan(CAMERA_MARGIN);
			expect(stop.x).toBeLessThan(WORLD_W - CAMERA_MARGIN);
			expect(stop.wait).toBeGreaterThan(0);
		}
	});
	it("gallops faster than it trots", () => {
		expect(HERO_RUN).toBeGreaterThan(HERO_TROT);
	});
	it("keeps every prop inside the world and none of the stands on top of another", () => {
		for (const p of WORLD_PROPS) {
			expect(p.x).toBeGreaterThanOrEqual(0);
			expect(p.x + p.w).toBeLessThanOrEqual(WORLD_W + 8);
		}
		const stands = WORLD_PROPS.filter((p) => p.w === 32 / 6 && p.h === 40 / 6).sort((a, b) => a.x - b.x);
		for (let i = 1; i < stands.length; i++) expect(stands[i].x - (stands[i - 1].x + stands[i - 1].w)).toBeGreaterThan(0);
	});
	it("builds a bigger keep as the camp grows", () => {
		const small = keepFor({ wall: 0, tower: 0, fire: 0, flag: 0 });
		const big = keepFor({ wall: 6, tower: 6, fire: 6, flag: 6 });
		expect(big.h).toBeGreaterThan(small.h);
		expect(CORE_X).toBeGreaterThan(0);
	});
	it("sweeps the camera across the world and back", () => {
		const stops = cameraStops(64);
		expect(stops[1]).toBe(CAMERA_MARGIN);
		expect(stops[3]).toBe(WORLD_W - CAMERA_MARGIN - 64);
	});
	it("puts builders at the structure being upgraded, including both gates", () => {
		const levels = { wall: 4, fire: 4, tower: 4, flag: 4 };
		const [west, east] = constructionSites("wall", levels);
		expect(west + SCAFFOLD.w).toBeLessThan(CORE_X);
		expect(east).toBeGreaterThan(CORE_X + 64);
		expect(constructionSites("fire", levels)[0] + SCAFFOLD.w / 2).toBeCloseTo(KEEP_X);
		expect(constructionSites("tower", levels)[0]).toBeLessThan(constructionSites("flag", levels)[0]);
	});
});

describe("manual riding", () => {
	it("walks, gathers into a gallop, tires to a slow walk and recovers, and stops with him", () => {
		let ride = freshRide();
		const advance = (frames: number, moving = true) => {
			for (let i = 0; i < frames; i++) ride = rideStep(ride, moving, 0.02);
		};
		advance(1);
		// the button answers in the first frame
		expect(ride.speed).toBeGreaterThan(1.5);
		advance(14);
		expect(ride.speed).toBeCloseTo(2.6);
		advance(20);
		expect(ride.speed).toBeGreaterThan(2.6);
		expect(ride.speed).toBeLessThan(HERO_TROT);
		advance(45);
		// 1.6 s of holding: a full gallop
		expect(ride.speed).toBe(HERO_RUN);
		advance(420);
		expect(ride.tired).toBe(true);
		advance(20);
		expect(ride.speed).toBeGreaterThan(HERO_TIRED);
		advance(60);
		expect(ride.speed).toBeCloseTo(HERO_TIRED);
		advance(300);
		expect(ride.tired).toBe(false);
		advance(60);
		expect(ride.speed).toBe(HERO_RUN);
		advance(1, false);
		expect(ride.speed).toBe(0);
		advance(205, false);
		expect(ride).toEqual(freshRide());
	});
	it("caps long frame gaps and preserves the reserve on a turn", () => {
		const state = { ...freshRide(), stamina: 0.2, tired: true };
		expect(rideStep(state, true, 60)).toEqual(rideStep(state, true, 0.064));
		expect(rideStep(state, false, 0)).toEqual(state);
	});
});

describe("siege projectiles", () => {
	it("loses height at each bounce and settles on the ground", () => {
		expect([0, 450, 675, 787.5, 4200].map(coinHeight)).toEqual([0, 0, 0, 0, 0]);
		expect([225, 562.5, 731.25].map(coinHeight)).toEqual([2.5, 0.625, 0.15625]);
	});
	it("hits either target and turns the arrow along its path", () => {
		for (const sign of [-1, 1]) {
			const shot = (t: number) => arrowFlight(10 * sign, 4, t);
			expect(shot(0).degrees * sign).toBeLessThan(0);
			expect(shot(0.5).y).toBeLessThan(2);
			expect(shot(1)).toMatchObject({ x: 10 * sign, y: 4 });
			expect(shot(1).degrees * sign).toBeGreaterThan(0);
		}
	});
});

it("keeps a regular ride at trot and spends energy only on a sprint", () => {
	let ride = freshRide();
	for (let i = 0; i < 100; i++) ride = rideStep(ride, true, 0.02, false);
	expect(ride).toMatchObject({ speed: HERO_TROT, stamina: 1 });
	const run = (id: string) => {
		let next = ride;
		for (let i = 0; i < 50; i++) next = rideStep(next, true, 0.02, true, mountStats(id));
		return next;
	};
	expect(run("fire").speed).toBeGreaterThan(run("wolf").speed);
	expect(run("fire").stamina).toBeLessThan(run("bone").stamina);
	expect(rideStep(run("wolf"), false, 0.04, false, mountStats("unicorn")).stamina)
		.toBeGreaterThan(rideStep(run("wolf"), false, 0.04, false, mountStats("bone")).stamina);
});
it("brakes before a turn and settles without overshooting", () => {
	expect(coast(12, -5, 0.04)).toBeGreaterThan(0);
	expect(coast(-1, 0, 0.04)).toBe(0);
});
it("skids a little out of a gallop and stops short from a trot", () => {
	const stop = (from: number) => {
		let v = from, t = 0;
		while (v) { v = coast(v, 0, 1 / 60); t += 1 / 60; }
		return t;
	};
	expect(stop(12)).toBeGreaterThanOrEqual(0.3);
	expect(stop(12)).toBeLessThanOrEqual(0.36);
	expect(stop(5)).toBeLessThan(0.12);
});
it("leads a walker but never past the ends of its walk", () => {
	expect(leadTarget(100, 9.5, 650, 0, 200)).toBeCloseTo(106.175);
	expect(leadTarget(100, -9.5, 650, 200, 0)).toBeCloseTo(93.825);
	expect(leadTarget(100, 9.5, 650, 0, 102)).toBe(102);
	expect(leadTarget(100, -9.5, 650, 200, 98)).toBe(98);
});

it("leaves room for the catapult behind every western wall without moving the other flank", () => {
	for (let level = 0; level <= 6; level++) {
		const { west, east } = borders(level);
		// (there is no engine without a wall)
		if (level) expect(engineAt(west) + 10).toBeLessThan(SITE.treasury - 3);
		expect(west).toBeGreaterThan(STANDS.scythe.x);
	}
	// behind the outer wall the squads have the road to themselves, then the engine, the watchtower and the stall of the pikemen
	expect(engineAt(115)).toBeGreaterThan(115 + 3.2 + 4 * 2.7);
	expect(SITE.pikes - 2.6).toBeGreaterThan(plots[1].x + 3.5);
	expect(engineAt(115) + 9.9).toBeLessThan(plots[1].x - 4.4);
});

it("keeps a wooded approach on each side of the roadside camp and limits damage to the nearby rift", () => {
	const trees = WORLD_PROPS.filter(p => p.motion === "wind" && p.h >= 15);
	expect(TENT_X - borders(6).east).toBeGreaterThan(90);
	expect(RIFT_EAST - TENT_X).toBeGreaterThan(120);
	for (const [from, to] of [[RIFT_WEST, STANDS.scythe.x], [STANDS.bow.x, TENT_X], [TENT_X, RIFT_EAST]]) {
		expect(trees.filter(p => p.x > from && p.x + p.w < to).length).toBeGreaterThanOrEqual(3);
	}
	let rifts = { west: RIFT_HP, east: RIFT_HP };
	expect(hitRift(rifts, TENT_X)).toBe(rifts);
	for (let i = 0; i < RIFT_HP; i++) rifts = hitRift(rifts, RIFT_EAST - 5);
	expect(rifts).toEqual({ east: 0, west: RIFT_HP });
	expect(hitRift(rifts, RIFT_EAST)).toBe(rifts);
});

it("dates retaliation once per destroyed flank without mutating the fresh island", () => {
	const west = portalX(freshFront, "west");
	const first = damageFront(freshFront, west, 10);
	const second = damageFront(first, west, 20);
	expect(second.fallen).toEqual({});
	const fallen = damageFront(second, west, 30);
	expect(fallen.fallen).toEqual({ west: 30 });
	expect(damageFront(fallen, west, 40)).toBe(fallen);
	expect(fallen.hp.east).toBe(RIFT_HP);
	expect(freshFront.hp.west).toBe(RIFT_HP);
});

it("marches from the flag, deals three distinct hits and then targets the remaining flank", () => {
	const order = orderAssault(freshFront, 0);
	expect(orderAssault(order, 40)).toBe(order);
	expect(resolveAssault(order, ASSAULT_MS)).toBe(order);
	const first = resolveAssault(order, ASSAULT_MS + 2000);
	expect(first.hp.east).toBe(2);
	expect(resolveAssault(first, ASSAULT_MS + 2010)).toBe(first);
	const returned = resolveAssault(first, ASSAULT_MS * 2 + 6000);
	expect(returned.fallen.east).toBe(ASSAULT_MS + 6000);
	expect(orderAssault(returned, 60000).assault?.side).toBe("west");
});

it("requires gems for the hermit and shrine and a cleared coast for departure", () => {
	expect(advanceExpedition(freshFront, "sage")).toBe(freshFront);
	const hired = advanceExpedition({ ...freshFront, recruits: [1] }, "sage");
	expect(hired.hermit).toBe("riding");
	expect(expeditionAction(hired, "tower", 1, false)).toBe("tower");
	const trained = advanceExpedition(hired, "tower");
	expect(gems(trained)).toBe(0);
	expect(advanceExpedition(trained, "bell")).toBe(trained);
	const blessed = advanceExpedition({ ...trained, hp: { east: 0, west: 0 } }, "shrine");
	expect(gems(blessed)).toBe(1);
	// the last cave keeps the reward of the account
	expect(expeditionAction(blessed, "heart", 1, true)).toBeNull();
	expect(expeditionAction({ ...blessed, island: 5 }, "heart", 1, true)).toBe("heart");
	const next = advanceExpedition({ ...blessed, boat: true }, "sail");
	expect(next.island).toBe(2);
	expect(next.hp).toEqual(freshFront.hp);
	expect(gems(next)).toBe(1);
	expect(next.hermit).toBe("tower");
	expect(next.blessed).toBe(true);
});

it("caps garrisons by side, forges swords and sends a paid squad from its own flag", () => {
	const map = posts(260, 375);
	expect(stationAt(map.eastFlag, map)).toBe("eastFlag");
	expect(canPayAt(freshFront, "eastFlag", 6, 4)).toBe(false);
	let front: Front = { ...freshFront, land: { cleared: 32, built: 32 } };
	for (const id of ["eastShield","westShield","eastShield","westShield"] as const) {
		front = purchaseAt(front, id, 6, 4, 100, map[id]);
	}
	expect(front.squads).toHaveLength(4);
	expect(canPayAt(front, "eastShield", 6, 4)).toBe(false);
	expect(canPayAt(front, "forge", 4, 4)).toBe(false);
	front = purchaseAt(front, "forge", 6, 4, 200, map.forge);
	expect(canPayAt(front, "eastFlag", 6, 4)).toBe(false);
	expect(finishSword(front, 199 + SMITH_MS)).toBe(front);
	front = finishSword(front, 200 + SMITH_MS);
	front = purchaseAt(front, "eastCoin", 6, 4, 300 + SMITH_MS, map.eastCoin);
	front = purchaseAt(front, "eastFlag", 6, 4, 400 + SMITH_MS, map.eastFlag);
	expect(front.assault).toMatchObject({ side: "east", origin: map.eastFlag, squad: { knight: true, armour: 3, archers: 4 } });
	expect(resolveAssault(front, 400 + SMITH_MS + ASSAULT_MS + 2000).hp.east).toBe(1);
	expect(canPayAt(front, "eastFlag", 6, 4)).toBe(false);
});

it("leaves the crown on the ground first and loses only when it is grabbed", () => {
	const chase = { start: 500, x: 100, portal: 20, crown: true };
	const live = { ...freshFront, chase };
	expect(chasePosition(chase, 1700).carrying).toBe(false);
	expect(resolveChase(live, 1700, 40)).toBe(live);
	expect(resolveChase(live, 1700, 95).chase?.slain).toBeDefined();
	// the grab does not end it: the loss is told first
	expect(resolveChase(live, chaseEnd(chase) - 1)).toBe(live);
	expect(resolveChase(live, chaseEnd(chase)).defeated).toBe(true);
	expect(resolveChase({ ...live, chase: { ...chase, crown: false } }, 20000)).toMatchObject({ chase: undefined });
	expect(resolveChase({ ...live, chase: { ...chase, crown: false } }, 20000).defeated).toBeFalsy();
});


it("keeps what the banker was given, brings the caravan once at dawn, and carries both across islands", () => {
	const bank = purchaseAt(purchaseAt(freshFront, "deposit", 2, 0, 100, 0), "deposit", 2, 0, 110, 0);
	expect(bank.proceeds).toBe(2);
	const dawn = settleAtDawn(purchaseAt(bank, "caravan", 2, 0, 200, 0));
	expect(dawn).toMatchObject({ proceeds: 5, caravan: false });
	// a coin of interest on every four
	expect(settleAtDawn(dawn).proceeds).toBe(6);
	// a save from when a single coin was lent for a day
	expect(settleAtDawn({ ...freshFront, deposit: true }).proceeds).toBe(2);
	expect(advanceExpedition({ ...dawn, boat: true }, "sail").proceeds).toBe(5);
});

it("wins the beast of an island over for one gem, once", () => {
	expect(expeditionAction({ ...freshFront, bankedGems: 2 }, "mount", 0, false)).toBeNull();
	expect(expeditionAction({ ...freshFront, island: 2 }, "mount", 0, false)).toBeNull();
	expect(wantsGem({ ...freshFront, island: 2 }, "mount")).toBe(true);
	const rich = { ...freshFront, island: 2, bankedGems: 2 };
	const riding = advanceExpedition(rich, "mount");
	expect(riding).toMatchObject({ mounted: true, steed: "wolf", mounts: ["chestnut", "wolf"] });
	expect(gems(riding)).toBe(1);
	// he is known on this island ever after
	expect(advanceExpedition({ ...riding, mounted: undefined }, "mount")).toEqual({ ...riding, mounted: undefined });
	expect(gems(advanceExpedition({ ...riding, boat: true }, "sail"))).toBe(1);
});

/** a camp whose outer walls stand on both sides */
const grown: Front = { ...freshFront, land: { cleared: 36, built: 36 } };

it("opens the shops one after another, and only behind an outer wall", () => {
	const west: Front = { ...freshFront, land: { cleared: 4, built: 4 } }, east: Front = { ...freshFront, land: { cleared: 32, built: 32 } };
	// a village inside its first walls has none of them, however tall its castle is
	for (const id of ["pikes", "engine", "barrel", "forge"] as const) for (let tier = 0; tier <= 6; tier++) expect(canPayAt(freshFront, id, tier, 6)).toBe(false);
	const opens = (front: Front, shop: "pikes" | "workshop" | "forge") => [0, 1, 2, 3, 4, 5, 6].find(tier => shopStands(front, shop, tier));
	expect([opens(west, "pikes"), opens(west, "workshop"), opens(west, "forge")]).toEqual([3, 4, 5]);
	expect([opens(east, "pikes"), opens(east, "workshop"), opens(east, "forge")]).toEqual([undefined, undefined, 5]);
	// with the wall lost they stand there still, and sell nothing until there is a new one
	const lost = fallWall(west, "west");
	expect(shopStands(lost, "pikes", 6) && shopStands(lost, "workshop", 6)).toBe(true);
	expect(canPayAt(lost, "pikes", 6, 6) || canPayAt(lost, "engine", 6, 6)).toBe(false);
});

it("only sells a pair of pikes once", () => {
	expect(canPayAt(grown, "pikes", 2, 1)).toBe(false);
	const guards = purchaseAt(grown, "pikes", 3, 1, 100, 0);
	expect(guards.pikes).toBe(true);
	expect(canPayAt(guards, "pikes", 6, 1)).toBe(false);
});

it("sells the engine first, then fire barrels one by one until the stack is full", () => {
	expect(canPayAt(grown, "engine", 3, 1)).toBe(false);
	expect(canPayAt(grown, "barrel", 6, 1)).toBe(false);
	const deployed = purchaseAt(grown, "engine", 4, 1, 500, 0);
	expect(deployed.engine).toBe(true);
	expect(canPayAt(deployed, "engine", 6, 1)).toBe(false);
	let stocked = deployed;
	for (let n = 1; n <= BARRELS_MOST; n++) {
		stocked = purchaseAt(stocked, "barrel", 4, 1, 600, 0);
		expect(stocked.barrels).toBe(n);
	}
	expect(purchaseAt(stocked, "barrel", 4, 1, 600, 0)).toBe(stocked);
});

it("breaks the engine at the second blow, and lets the crew mend one by the morning", () => {
	const engine: Front = { ...grown, engine: true, barrels: 2 };
	const hit = engineBlow(engine);
	expect(hit).toMatchObject({ engine: true, cracked: true });
	expect(settleAtDawn(hit).cracked).toBeUndefined();
	const broken = engineBlow(hit);
	expect(broken.engine || broken.cracked).toBeFalsy();
	// the stack by the workshop is not lost with it, and there is a new engine to be had
	expect(broken.barrels).toBe(2);
	expect(canPayAt(broken, "engine", 4, 1)).toBe(true);
	expect(engineBlow(broken)).toBe(broken);
});

it("needs a man at the engine", () => {
	const engine: Front = { ...grown, engine: true }, robbed = (...keys: string[]) => ({ ...engine, strays: keys.map(key => ({ key, tool: "hammer" as const, x: 150 })) });
	expect(manned(engine) && manned(robbed("gunner0"))).toBe(true);
	expect(manned(robbed("gunner0", "gunner1"))).toBe(false);
	expect(manned(grown)).toBe(false);
});

it("opens a breach on an undefended flank but spares a cleared coast", () => {
	expect(gateDamage(freshFront, "west", 1, 20)).toBe(1);
	expect(gateDamage(freshFront, "west", 6, 20)).toBeLessThan(1);
	expect(gateDamage(freshFront, "west", 1, 0)).toBe(0);
});

it("clears the rampart and lands in the middle of the enemy lane, clear of the farm", () => {
	for (let level = 1; level <= 6; level++) {
		const wall = borders(level);
		expect(STANDS.scythe.x + 2).toBeLessThan(wall.west - FIRE_REACH);
		for (let step = 0; step <= 100; step++) {
			const point = siegeProjectile(step / 100);
			if (point.x >= 0 && point.x <= 9) expect(point.height - .75).toBeGreaterThan(WALL_DECK[level] / FORT_CELL);
		}
	}
	expect(siegeProjectile(1).x).toBeCloseTo(-FIRE_REACH / 2, 6);
	expect(siegeProjectile(1).height).toBe(.75);
});
