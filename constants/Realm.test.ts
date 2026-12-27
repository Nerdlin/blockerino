// The second half of the last stage: two runes that answer one another, a squad sent to the other flank, the guests of the day and the edict of the winter.
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

import { SEASON_DAYS } from "./CampCalendar";
import { advanceExpedition, canPayAt, freshFront, lostFront, orderAssault, posts, settleAtDawn, STATION_COST, type Front } from "./CampFront";
import { SITE, TRADE_X } from "./CampLayout";
import { borders, KEEP_X, STANDS } from "./CampWorld";
import { backfill, knows } from "./Chronicle";
import { decree, edictDue, hirePrice, nightMend, taxed } from "./Edict";
import { encodeFront, restoreFront } from "./FrontStorage";
import { buyShard, callGuest, canSing, canTrade, FIRST_GUEST, GUEST_REACH, GUEST_X, guestHere, GUESTS, newMorning, orderSong, songOn, tidings, type Guest } from "./Guests";
import { siegecamp } from "./i18n/siegecamp";
import { leadFlank } from "./Raids";
import { coldFrom, CONDUCTOR, nearTower, resonanceAt, resonanceOf, RESONANCES, shockBlow } from "./Resonance";
import { SHARDS_MOST } from "./Runes";
import { SHIFT_REACH, SHIFT_X, shiftAt, shiftIndex, shiftSquad, shieldsLeft, SQUADS_MOST } from "./Shift";
import { moonForNight } from "./Siege";

const squad = (side: "west" | "east", over = {}) => ({ side, archers: 2, knight: false, armour: 0, ...over });
const WINTER = SEASON_DAYS * 3;

describe("runes that answer one another", () => {
	it("knows the four of them, whichever of the two holds which", () => {
		for (const [a, b, name] of [["fire", "ice", "shock"], ["ice", "bolt", "conductor"], ["fire", "bolt", "spark"], ["gold", "fire", "alchemy"], ["gold", "ice", "alchemy"], ["gold", "bolt", "alchemy"]] as const) {
			expect([resonanceOf(a, b), resonanceOf(b, a)]).toEqual([name, name]);
		}
		expect([resonanceOf("fire", "fire"), resonanceOf("fire", undefined), resonanceOf(undefined, undefined)]).toEqual([undefined, undefined, undefined]);
	});
	it("takes the wall that is stormed and the tower nearest to it, each side for itself", () => {
		const land = { cleared: 63, built: 63 };
		expect([nearTower(land, "west"), nearTower(land, "east"), nearTower({ cleared: 63, built: 4 }, "west"), nearTower(undefined, "east")]).toEqual(["p1", "p4", "tower", "tower"]);
		const front: Front = { ...freshFront, land, runes: { p2: { kind: "fire" }, p1: { kind: "ice" }, p5: { kind: "bolt" }, tower: { kind: "ice" } } };
		expect([resonanceAt(front, "west"), resonanceAt(front, "east")]).toEqual(["shock", undefined]);
		// the outer wall is lost: its rune has gone with it, and the inner one asks the tower of the castle
		expect(resonanceAt({ ...front, land: { cleared: 63, built: 59 }, runes: { west: { kind: "bolt" }, tower: { kind: "ice" } } }, "west")).toBe("conductor");
	});
	it("the shock is a third more for the great ones only", () => {
		expect([shockBlow("brute", "shock"), shockBlow("colossus", "shock"), shockBlow("raider", "shock"), shockBlow("brute", "spark"), shockBlow("brute")]).toEqual([1.3, 1.3, 1, 1, 1]);
	});
	it("the superconductor finds two more of the cold ones, never one twice", () => {
		const field = [{ key: "a", x: 10, cold: true }, { key: "b", x: 12, cold: false }, { key: "c", x: 14, cold: true }, { key: "d", x: 16, cold: true }, { key: "e", x: 18, cold: true }, { key: "f", x: 10 + CONDUCTOR.reach + 1, cold: true }];
		expect(coldFrom(field, new Set(["a"]), 10).map((it) => it.key)).toEqual(["c", "d"]);
	});
	it("is written into the chronicle by itself", () => {
		const front = backfill({ ...freshFront, runes: { west: { kind: "fire" }, tower: { kind: "bolt" } } });
		expect(knows(front, "resonance:spark")).toBe(true);
		expect(RESONANCES.filter((id) => knows(front, "resonance:" + id))).toEqual(["spark"]);
	});
});

describe("a squad for the other flank", () => {
	const both: Front = { ...freshFront, squads: [squad("west"), squad("west", { knight: true, archers: 4 }), squad("east")] };
	it("the strongest one that is free goes over, and nothing else of it changes", () => {
		expect(shiftIndex(both, "east")).toBe(1);
		const moved = shiftSquad(both, "east");
		expect(moved.squads).toEqual([both.squads![0], { ...both.squads![1], side: "east" }, both.squads![2]]);
		expect(shiftSquad(freshFront, "east")).toBe(freshFront);
	});
	it("a squad on its way to a portal is not called back, and nobody goes while the horn or the smith has them", () => {
		const out = orderAssault({ ...freshFront, squads: [squad("west")] }, 5, "west", 100, undefined), away = { ...out, assault: { ...out.assault!, squad: out.squads![0] } };
		expect(shiftIndex(away, "east")).toBe(-1);
		expect(shiftIndex({ ...both, horn: "west" }, "east")).toBe(-1);
		expect(shiftIndex({ ...both, forging: { index: 0, start: 1 } }, "east")).toBe(-1);
	});
	it("does not make room for more squads than the king can have, and the save holds", () => {
		const four: Front = { ...freshFront, squads: [squad("west"), squad("west"), squad("east"), squad("east")] };
		const moved = shiftSquad(four, "east");
		expect(moved.squads!.filter((s) => s.side === "east")).toHaveLength(3);
		expect(moved.squads).toHaveLength(SQUADS_MOST);
		expect([shieldsLeft(moved, "west"), canPayAt(moved, "westShield", 3)]).toEqual([0, false]);
		expect([shieldsLeft(shiftSquad(both, "east"), "west"), canPayAt(shiftSquad(both, "east"), "westShield", 3)]).toEqual([1, true]);
		expect(restoreFront(encodeFront(moved), 10).squads).toEqual(moved.squads);
	});
	it("stands on either side of the door, clear of the hall and of the shields", () => {
		expect([shiftAt(SHIFT_X.west), shiftAt(SHIFT_X.east), shiftAt(KEEP_X), shiftAt(SITE.westShield), shiftAt(SITE.eastShield)]).toEqual(["west", "east", null, null, null]);
		expect(SHIFT_X.west - SITE.westShield).toBeGreaterThanOrEqual(3.4 + SHIFT_REACH - .01);
		expect(KEEP_X - SHIFT_X.west).toBeGreaterThanOrEqual(3.1 + SHIFT_REACH);
	});
});

describe("the guests of the day", () => {
	const days = (from: Front, n: number, random: () => number) => { const met: { day: number; id: Guest }[] = []; let front = from; for (let i = 0; i < n; i++) { front = newMorning({ ...front, days: (front.days ?? 0) + 1 }, random); const guest = guestHere(front); if (guest) met.push({ day: front.days!, id: guest.id }); } return met; };
	it("one comes every four or five days, never the same twice, and none in the first days", () => {
		let seed = 7;
		const met = days(freshFront, 80, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
		expect(met[0].day).toBe(FIRST_GUEST);
		for (let i = 1; i < met.length; i++) {
			expect([4, 5]).toContain(met[i].day - met[i - 1].day);
			expect(met[i].id).not.toBe(met[i - 1].id);
		}
		expect(new Set(met.map((it) => it.id)).size).toBe(3);
	});
	const day = (guest: NonNullable<Front["guest"]>, over: Partial<Front> = {}): Front => ({ ...freshFront, days: guest.day, guest, ...over });
	it("the trader has one shard, sells it once and is gone the next day", () => {
		const front = day({ id: "trader", day: 5, rune: "ice" });
		const bought = buyShard(front);
		expect(bought.shards).toEqual({ ice: 1 });
		expect([canTrade(front), canTrade(bought), buyShard(bought) === bought, canTrade({ ...front, days: 6 })]).toEqual([true, false, true, false]);
		expect(canTrade({ ...front, shards: { ice: SHARDS_MOST } })).toBe(false);
		// with a full purse of shards he does not come at all
		const full = { fire: SHARDS_MOST, ice: SHARDS_MOST, bolt: SHARDS_MOST, gold: SHARDS_MOST };
		for (const at of [0, .5, .99]) expect(callGuest({ ...freshFront, days: 9, shards: full }, () => at).guest!.id).not.toBe("trader");
	});
	it("the song of the minstrel lasts for one night", () => {
		const front = day({ id: "minstrel", day: 5 }), sung = orderSong(front);
		expect([canSing(front), canSing(sung), songOn(front), songOn(sung), songOn({ ...sung, days: 6 })]).toEqual([true, false, false, true, false]);
	});
	it("the scout tells of the side the raid will really fall on, and of a red moon before it comes", () => {
		for (let d = 0; d < 16; d++) {
			const front: Front = { ...freshFront, days: d, here: d }, news = tidings(front)!, then: Front = { ...front, days: d + news.nights, here: d + news.nights };
			expect(news.side).toBe(leadFlank(then));
			expect(moonForNight(then.days! + 1)).toBe(news.blood ? "blood" : "ordinary");
		}
		expect(tidings({ ...freshFront, days: 3, here: 3 })).toMatchObject({ blood: true, nights: 3 });
		expect(tidings({ ...freshFront, hp: { west: 0, east: 0 }, dock: 0, detonated: true })).toBeNull();
	});
	it("each has a place of his own, where nothing else is sold", () => {
		const taken = [SITE.stable, SITE.mill, TRADE_X, SITE.westShield, SITE.eastShield, SITE.treasury, SITE.forge, SITE.anvil, SITE.bomb, SITE.tower, SITE.bakery, KEEP_X, SHIFT_X.west, SHIFT_X.east, STANDS.scythe.x, posts(borders(1).west, 480).westFlag];
		for (const id of ["trader", "minstrel"] as const) for (const x of taken) expect(Math.abs(GUEST_X[id] - x)).toBeGreaterThanOrEqual(GUEST_REACH + 2.6);
	});
	it("goes along over the sea and through the save, and is forgotten with the crown", () => {
		const front = day({ id: "trader", day: 5, rune: "ice" }, { visit: 9, song: 5, edict: "watch", boat: true });
		expect(restoreFront(encodeFront(front), 10)).toEqual(front);
		expect(advanceExpedition(front, "sail")).toMatchObject({ guest: front.guest, visit: 9, song: 5, edict: "watch" });
		expect(lostFront(front).guest).toBeUndefined();
		// a damaged guest is left out and the rest stays
		const mended = restoreFront(JSON.stringify({ front: { ...front, guest: { id: "wizard", day: 5 } } }), 10);
		expect(mended.guest).toBeUndefined();
		expect(mended.days).toBe(5);
	});
});

describe("the edict of the winter", () => {
	const snow: Front = { ...freshFront, days: WINTER };
	it("is asked for once with the first snow, holds until the spring, and is asked for again a year later", () => {
		expect([edictDue({ ...snow, days: WINTER - 1 }), edictDue(snow)]).toEqual([false, true]);
		const told = decree(snow, "watch");
		expect([told.edict, edictDue(told), decree(told, "thrift").edict]).toEqual(["watch", false, "watch"]);
		expect(newMorning({ ...told, days: WINTER + 1 }).edict).toBe("watch");
		const spring = newMorning({ ...told, days: WINTER + SEASON_DAYS });
		expect(spring.edict).toBeUndefined();
		expect(edictDue({ ...spring, days: WINTER + 4 * SEASON_DAYS })).toBe(true);
	});
	it("the night watch mends twice as fast and costs a quarter of the morning", () => {
		const told: Front = { ...snow, edict: "watch" };
		expect(nightMend(told)).toBe(2);
		expect([1, 2, 3, 4, 8, 12].map((n) => taxed(told, n))).toEqual([1, 1, 2, 3, 6, 9]);
		expect([settleAtDawn({ ...told, proceeds: 12 }).proceeds, settleAtDawn({ ...snow, proceeds: 12 }).proceeds]).toEqual([14, 15]);
		expect(hirePrice(told, 6)).toBe(6);
	});
	it("sparing the treasury makes every pair of hands cheaper and the repairs by night slower", () => {
		const told: Front = { ...snow, edict: "thrift" };
		expect([1, 2, 3, STATION_COST.westShield].map((n) => hirePrice(told, n))).toEqual([1, 1, 2, 4]);
		expect(nightMend(told)).toBeLessThan(1);
		expect(taxed(told, 8)).toBe(8);
		expect(nightMend(freshFront)).toBe(1);
	});
	it("stands in the chronicle", () => expect(knows(backfill({ ...snow, edict: "thrift" }), "way:thrift")).toBe(true));
});

it("has its words in both languages, without long dashes", () => {
	expect(Object.keys(siegecamp.ru).sort()).toEqual(Object.keys(siegecamp.en).sort());
	expect(Object.values({ ...siegecamp.ru }).join("") + Object.values(siegecamp.en).join("")).not.toMatch(/[—–]/);
	for (const id of GUESTS.filter((it) => it !== "scout")) expect(siegecamp.ru["camp.guest." + id]).toBeTruthy();
});
