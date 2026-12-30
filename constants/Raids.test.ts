jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import { boardFront } from "./BoardCamp";
import { CAVE_GAP, caveX, advanceExpedition, chart, count, inBank, reignDue, damageFront, freshFront, gateDamage, gateHealth, gems, interestOn, orderAssault, portalX, resolveAssault, riftSites, settleAtDawn, BANK_ROOM, canPayAt, purchaseAt, goodsOf, RIFTS_ALL, STATION_COST, type Front, type Squad } from "./CampFront";
import { campSeason, campWeather, FIRST_WINTER, isWinter, SEASON_DAYS } from "./CampCalendar";
import { hpOf, lairs, leadFlank, menace, MOST, raidParty, type Party } from "./Raids";
import { moonForNight } from "./Siege";
import { encodeFront, restoreFront } from "./FrontStorage";
import { plotCost } from "./Frontier";

const on = (island: number, here: number, over: Partial<Front> = {}): Front => ({ ...freshFront, island, here, days: here, ...over });
const night = (island: number, here: number, moon = "ordinary" as Parameters<typeof raidParty>[1]) => raidParty(on(island, here), moon);
const all = (party: Party) => [...party.west, ...party.east];
/** arrows it takes to bring all of them down */
const weight = (party: Party) => all(party).reduce((n, kind) => n + hpOf(kind, party.level), 0);

describe("the raids of the first island", () => {
	it("leave three nights to learn: a few plain raiders, from one side", () => {
		const first = [0, 1, 2].map(here => night(1, here));
		expect(first.map(party => all(party).length)).toEqual([1, 2, 3]);
		for (const party of first) {
			expect(new Set(all(party))).toEqual(new Set(["raider"]));
			expect(Math.min(party.west.length, party.east.length)).toBe(0);
		}
	});
	it("storm both gates from the fourth night on, and bring masks with the fifth", () => {
		for (let here = 3; here < 30; here++) {
			const party = night(1, here);
			expect(party.west.length).toBeGreaterThan(0);
			expect(party.east.length).toBeGreaterThan(0);
		}
		expect(all(night(1, 3))).not.toContain("mask");
		expect(all(night(1, 4))).toContain("mask");
	});
	it("send flyers, then brutes, then the hunter of crowns", () => {
		const first = (kind: string) => Array.from({ length: 40 }, (_, here) => all(night(1, here))).findIndex(party => party.includes(kind as never));
		expect(first("flyer")).toBeGreaterThan(first("mask"));
		expect(first("brute")).toBeGreaterThan(first("flyer"));
		expect(first("hunter")).toBeGreaterThan(first("brute"));
	});
});

it("bear more as the campaign goes on, once the field is full", () => {
	expect(["raider", "mask", "brute"].map(kind => hpOf(kind as never, 1))).toEqual([1, 3, 14]);
	for (const kind of ["raider", "mask", "flyer", "hunter", "brute"] as const) expect(hpOf(kind, 28)).toBeGreaterThan(hpOf(kind, 5));
	// but nobody becomes a wall himself
	expect(hpOf("brute", 200)).toBe(hpOf("brute", 30));
	expect(weight(night(5, 20))).toBeGreaterThan(weight(night(5, 6)) * 1.3);
});

it("grow heavier with the nights and with every island, but never flood the field", () => {
	for (let island = 1; island <= 5; island++) {
		expect(weight(night(island, 12))).toBeGreaterThan(weight(night(island, 4)) * 1.25);
		if (island > 1) expect(weight(night(island, 4))).toBeGreaterThan(weight(night(island - 1, 4)));
		for (let here = 0; here < 60; here++) for (const moon of ["ordinary", "blood", "wrath"] as const) {
			const party = night(island, here, moon);
			expect(Math.max(party.west.length, party.east.length)).toBeLessThanOrEqual(MOST.lead);
		}
	}
});

it("make a red moon a raid of its own, and give a quiet night after it", () => {
	expect([6, 7, 8].map(moonForNight)).toEqual(["ordinary", "blood", "rest"]);
	const red = night(1, 6, "blood");
	expect(weight(red)).toBeGreaterThan(weight(night(1, 6)) * 1.5);
	expect(red.west.length && red.east.length).toBeTruthy();
	// the first one of a campaign is masks alone, the second brings the great ones
	expect(all(red)).toContain("mask");
	for (const kind of ["brute", "flyer", "hunter"]) expect(all(red)).not.toContain(kind);
	expect(all(night(1, 14, "blood"))).toContain("brute");
	expect(all(night(1, 7, "rest"))).toEqual([]);
});

it("falls on one gate harder than on the other, in turns", () => {
	const lead = [3, 4, 5, 6].map(here => leadFlank(on(1, here)));
	expect(new Set(lead).size).toBe(2);
	expect(lead[0]).not.toBe(lead[1]);
	const party = night(3, 5), side = leadFlank(on(3, 5));
	expect(party[side].length).toBeGreaterThanOrEqual(party[side === "west" ? "east" : "west"].length);
});

describe("the revenge for a portal", () => {
	const hit = (front: Front, side: "west" | "east", now = 1000) => { for (let i = 0; i < 3; i++) front = damageFront(front, portalX(front, side), now); return front; };
	it("is owed the moment it breaks, comes from there alone, and is led by the strongest", () => {
		const broken = hit(on(2, 3), "west");
		expect(broken).toMatchObject({ hp: { west: 0 }, wrath: "west" });
		const party = raidParty(broken, "wrath");
		expect(party.east).toEqual([]);
		expect(party.west).toContain("brute");
		expect(party.west).toContain("mask");
		expect(weight(party)).toBeGreaterThan(weight(raidParty(on(2, 3), "ordinary")));
		// it survives a restart, and nothing else can stand in its place
		expect(restoreFront(encodeFront(broken), 5).wrath).toBe("west");
		expect(restoreFront(encodeFront({ ...broken, wrath: "north" as never }), 5).wrath).toBeUndefined();
	});
	it("opens the next portal of the side, deeper in the wood, where the island has more than one", () => {
		const front = on(4, 3), first = portalX(front, "east");
		const once = hit(front, "east");
		expect(once).toMatchObject({ hp: { east: 3 }, deep: { east: 1 }, wrath: "east" });
		expect(portalX(once, "east")).toBeGreaterThan(first + 20);
		expect(gems(once)).toBe(gems(front) + 1);
		const twice = hit(once, "east");
		expect(twice.hp.east).toBe(0);
		expect(gems(twice)).toBe(gems(front) + 2);
		// behind the last one, a good way off, the cave opens
		expect(portalX(twice, "east")).toBe(portalX(once, "east") + CAVE_GAP);
		expect(portalX(twice, "east")).toBe(caveX(twice));
		expect(riftSites(twice).filter(r => r.side === "east").every(r => !r.open)).toBe(true);
	});
	it("counts the portals of the islands, more on each", () => {
		const left = chart(on(1, 0)).map(c => c.portals);
		expect(left.reduce((a, b) => a + b, 0)).toBe(RIFTS_ALL);
		expect([...left].sort((a, b) => a - b)).toEqual(left);
		expect(left[4]).toBeGreaterThan(left[0]);
	});
});

it("keeps coming out of the cave in the east until the cave is gone", () => {
	const open = on(1, 6, { dock: 0, hp: { west: 0, east: 0 } });
	expect(lairs(open)).toEqual(["east"]);
	expect(raidParty(open, "ordinary").east.length).toBeGreaterThan(0);
	expect(raidParty(open, "ordinary").east.length).toBeLessThan(raidParty(on(1, 6, { dock: 0, hp: { west: 0, east: 3 } }), "ordinary").east.length);
	expect(lairs({ ...open, detonated: true })).toEqual([]);
	expect(all(raidParty({ ...open, detonated: true }, "ordinary"))).toEqual([]);
});

describe("a squad at a portal", () => {
	const squad = (over: Partial<Squad> = {}): Squad => ({ side: "west", archers: 2, knight: false, armour: 0, ...over });
	const march = (island: number, team: Squad) => { const front = { ...on(island, 3), squads: [team] }; return resolveAssault(orderAssault(front, 0, "west", 300, front.squads[0]), 40000); };
	it("pays for every blow, with its coins first", () => {
		expect(march(1, squad({ armour: 2 })).squads![0]).toMatchObject({ armour: 1, archers: 2 });
		expect(march(3, squad({ armour: 1 })).squads![0]).toMatchObject({ armour: 0, archers: 1 });
	});
	it("is thrown back when there is nobody left in it", () => {
		const back = march(4, squad({ archers: 1 }));
		expect(back.assault).toBeUndefined();
		expect(back.hp.west).toBeGreaterThan(0);
		expect(back.wrath).toBeUndefined();
	});
});

describe("the year and the purse", () => {
	it("has three days of snow, and they come after the first red moon", () => {
		expect(SEASON_DAYS).toBe(3);
		expect(FIRST_WINTER).toBeGreaterThan(7);
		expect(Array.from({ length: 12 }, (_, day) => campSeason(day)).filter(s => s === "winter")).toHaveLength(3);
		expect(campWeather(FIRST_WINTER)).toBe("snow");
	});
	it("shuts the roads in winter: no merchant and no caravan", () => {
		const snow = on(1, 9), sun = on(1, 3);
		expect(isWinter(snow.days)).toBe(true);
		expect(goodsOf({ ...sun, trade: 2 })).toBeGreaterThan(0);
		expect(goodsOf({ ...snow, trade: 2 })).toBe(0);
		expect([canPayAt(sun, "caravan", 2), canPayAt(snow, "caravan", 2)]).toEqual([true, false]);
	});
	it("lets the banker keep savings, and live through the winter on them", () => {
		let front: Front = freshFront;
		for (let i = 0; i < 40; i++) front = purchaseAt(front, "deposit", 2, 0, 0);
		expect(front.proceeds).toBe(BANK_ROOM);
		expect(canPayAt(front, "deposit", 2)).toBe(false);
		expect([0, 3, 4, 8, 12, 24].map(interestOn)).toEqual([0, 0, 1, 2, 3, 3]);
		expect(settleAtDawn({ ...freshFront, proceeds: 12 }).proceeds).toBe(15);
		// what he was given today he gives back in the morning, or the same coin could be earned over and over
		expect(inBank(front)).toBe(0);
		expect(inBank(settleAtDawn(front))).toBe(BANK_ROOM + interestOn(BANK_ROOM));
		expect(inBank(restoreFront(encodeFront({ ...freshFront, proceeds: 9, lent: 4 }), 5))).toBe(5);
	});
	it("does not open the board of a reign that was over before books were kept", () => {
		expect(reignDue(count({ ...freshFront, detonated: true }, { spent: 3 }))).toBe(false);
		expect(reignDue({ ...count(freshFront, { spent: 3 }), detonated: true })).toBe(true);
	});
	it("shows the portals of the board's strip whole, however many are broken in the camp", () => {
		const strip = boardFront({ ...freshFront, island: 5, deep: { west: 1 }, wrath: "west" });
		expect(riftSites(strip).every(site => site.open)).toBe(true);
		expect(strip.wrath).toBeUndefined();
	});
	it("asks more for what weighs more", () => {
		expect(STATION_COST.westShield).toBeGreaterThan(STATION_COST.westCoin);
		expect(STATION_COST.engine).toBeGreaterThan(STATION_COST.barrel);
		const land = { cleared: 63, built: 0 };
		expect(plotCost({ cleared: 0, built: 0 }, 2, 3)).toBe(1);
		// a wall on a bare mound starts low and costs the same everywhere; one out of its ruins comes back as high as it was
		expect(plotCost(land, 2, 4)).toBe(plotCost(land, 2, 1));
		expect(plotCost({ ...land, fallen: 4 }, 2, 4)).toBeGreaterThan(plotCost(land, 2, 1));
	});
});

it("a wall bears so many blows, more with men behind it, fewer when it was left alone", () => {
	const front = on(1, 3);
	expect(gateDamage(front, "west", 0, 50)).toBe(0);
	expect(gateDamage(front, "west", 1, gateHealth(front, "west", 1))).toBe(1);
	expect(gateDamage(front, "west", 6, 14)).toBeLessThan(.2);
	const held = { ...front, squads: [{ side: "west" as const, archers: 2, knight: true, armour: 3 }] };
	expect(gateHealth(held, "west", 2)).toBeGreaterThan(gateHealth(front, "west", 2));
	expect(gateHealth(held, "east", 2)).toBe(gateHealth(front, "east", 2));
	expect(gateHealth({ ...front, decay: 5 }, "west", 4)).toBeLessThan(gateHealth(front, "west", 4) * .7);
});

it("takes the walls of an island left alone, never its fields and towers", () => {
	const land = { cleared: 63, built: 63, manor: 9 };
	const back = (days: number) => {
		const away = advanceExpedition({ ...freshFront, land, boat: true, hp: { west: 0, east: 0 }, course: 2 }, "sail");
		return advanceExpedition({ ...away, days, boat: true, course: 1 }, "sail");
	};
	expect(back(1)).toMatchObject({ decay: 0, land });
	expect(back(4).land).toMatchObject({ built: 59, fallen: 4, manor: 9 });
	expect(back(6).land).toMatchObject({ built: 27, fallen: 36 });
	const long = back(30);
	expect(long.decay).toBe(5);
	expect(long.land!.built).toBe(27);
	expect(long.land!.manor).toBeUndefined();
	// what still stands has to be mended first
	expect(gateDamage(long, "west", 3, long.wounds!.west!)).toBeGreaterThan(.5);
	expect(gateDamage(long, "west", 3, long.wounds!.west!)).toBeLessThan(1);
	expect(restoreFront(encodeFront(long), 0)).toMatchObject({ decay: 5, land: { fallen: 36 } });
});

it("is stronger the longer he stays, on the island and in the world", () => {
	expect(menace(on(1, 0))).toBe(1);
	expect(menace(on(1, 5))).toBeGreaterThan(menace(on(1, 4)));
	expect(menace(on(5, 0))).toBeGreaterThan(menace(on(1, 5)));
});

describe("a common village", () => {
	/** blows it takes to lay all of them down */
	const strength = (p: Party) => [...p.west, ...p.east].reduce((sum, kind) => sum + hpOf(kind, p.level), 0);
	const night = (here: number, riders: number, moon: "ordinary" | "blood" = "ordinary", island = 1) => raidParty({ ...freshFront, island, here, days: here }, moon, riders);
	it("is as before for one rider", () => {
		for (const here of [0, 5, 9, 14]) expect(night(here, 1)).toEqual(raidParty({ ...freshFront, here, days: here }, "ordinary"));
	});
	it("grows with every rider: half as much again for two, two or three times as much for four", () => {
		for (const [island, here, moon] of [[1, 5, "ordinary"], [1, 6, "blood"], [1, 9, "ordinary"], [1, 13, "blood"], [2, 8, "ordinary"], [3, 8, "ordinary"], [4, 9, "ordinary"], [5, 12, "blood"]] as const) {
			const by = [1, 2, 3, 4].map((n) => strength(night(here, n, moon, island))), told = [island, here, moon, ...by].join();
			for (let i = 1; i < 4; i++) expect([told, by[i] > by[i - 1]]).toEqual([told, true]);
			expect([told, by[1] / by[0] < 1.9, by[3] / by[0] > 1.5, by[3] / by[0] < 3.4]).toEqual([told, true, true, true]);
		}
	});
	it("they come tougher, and never more of them than a phone can draw", () => {
		expect([1, 2, 3, 4].map((n) => night(9, n).level - night(9, 1).level)).toEqual([0, 2, 4, 6]);
		// the first red moon meets wooden walls
		expect([1, 2, 3, 4].map((n) => night(6, n, "blood").level - night(6, 1, "blood").level)).toEqual([0, 1, 1, 2]);
		for (const island of [1, 3, 5]) for (const here of [6, 13, 25]) for (const moon of ["ordinary", "blood"] as const) {
			const p = night(here, 4, moon, island);
			expect(p.west.length + p.east.length).toBeLessThanOrEqual(28);
		}
		expect(night(9, 99)).toEqual(night(9, 4));
	});
	it("the first nights stay for learning, whoever is there", () => {
		expect(night(0, 4).west.length + night(0, 4).east.length).toBeLessThanOrEqual(3);
	});
});
