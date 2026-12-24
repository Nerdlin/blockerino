import { advanceExpedition as act, campaignStats, cavesDown, chart, chestCoins, crownSafe, expeditionAction, freshFront, GRACE_NIGHTS, launchShip, LAUNCH_MS, mineOf, raiders, settleLaunch, SHIP_COINS, SHIP_WORK_MS, shipReady, shipStage, techFor, techOf, triumph, type Front } from "./CampFront";
import { encodeFront, restoreFront } from "./FrontStorage";

const clear: Front = { ...freshFront, hp: { west: 0, east: 0 }, fallen: { west: 1, east: 1 } };
const sailTo = (front: Front, course: number) => act({ ...front, boat: true, course }, "sail");

it("builds the ship in stages, each of them worked on by the builders", () => {
	let front = clear, now = 1000;
	for (let coin = 1; coin <= SHIP_COINS; coin++) {
		front = act(front, "ship", now);
		expect(front.ship).toBe(coin);
		if (coin % 2 === 0) {
			// the builders are at work: the next coin has to wait, and the stage is not to be seen yet
			expect(act(front, "ship", now + 10)).toBe(front);
			expect(shipStage(front, now + 10)).toBe(coin / 2 - 1);
			now += SHIP_WORK_MS;
			expect(shipStage(front, now)).toBe(coin / 2);
		}
	}
	expect(shipReady(front, now)).toBe(true);
	expect(expeditionAction(front, "stocks", 2, false)).toBeNull();
	// the western portal stands between the stocks and the sea
	expect(launchShip({ ...front, hp: { west: 1, east: 0 } }, now).launch).toBeUndefined();
	const rolling = launchShip(front, now);
	expect(rolling.launch).toBe(now);
	expect(settleLaunch(rolling, now + LAUNCH_MS - 1).boat).toBeFalsy();
	const afloat = settleLaunch(rolling, now + LAUNCH_MS);
	expect(afloat).toMatchObject({ boat: true, ship: undefined, launch: undefined });
	// a game closed meanwhile finds her at the pier
	expect(restoreFront(encodeFront(rolling), now + LAUNCH_MS + 5).boat).toBe(true);
	expect(expeditionAction(afloat, "bell", 2, false)).toBe("bell");
	expect(expeditionAction(act(afloat, "bell", now), "boat", 2, false)).toBe("sail");
});

it("sails where the chart was pointed, and never into the fog", () => {
	const second = sailTo(clear, 2);
	expect(second.island).toBe(2);
	expect(chart(second).map((c) => c.open)).toEqual([true, false, true, false, false]);
	expect(sailTo(second, 1).island).toBe(1);
	expect(sailTo(second, 5).island).toBe(3);
	const third = sailTo({ ...second, ...clear, island: 2, coasts: second.coasts }, 3);
	expect(chart(third).map((c) => c.visited)).toEqual([true, true, true, false, false]);
	expect(sailTo(third, 1).island).toBe(1);
});

it("an island left alone decays, a lighthouse keeps it and the ship", () => {
	const land = { built: 63, cleared: 63 };
	const back = (beacon: number, days: number) => {
		const away = sailTo({ ...clear, land, beacon, gates: 2 }, 2);
		return sailTo({ ...away, days }, 1);
	};
	expect(back(0, 8)).toMatchObject({ island: 1, decay: 5, boat: false, wreck: true, ship: SHIP_COINS / 2, gates: 2 });
	expect(back(0, 0).decay).toBe(3);
	expect(back(2, 0).decay).toBe(1);
	expect(back(3, 40)).toMatchObject({ decay: 0, boat: true, wreck: false });
	expect(back(3, 40).land?.built).toBe(63);
	expect(back(0, 8).land!.built).toBeLessThan(63);
	// the chart says so beforehand
	const away = { ...sailTo({ ...clear, land, beacon: 1 }, 2), days: 2 };
	expect(chart(away)[0]).toMatchObject({ beacon: 1, decay: sailTo(away, 1).decay });
});

it("stone comes from the second island and iron from the fourth", () => {
	expect([1, 2, 3, 4, 5].map((island) => mineOf({ island })?.tech ?? 0)).toEqual([0, 1, 0, 2, 0]);
	let front: Front = { ...freshFront, island: 2 };
	for (let i = 0; i < 6; i++) { expect(techOf(front, { wall: 2 })).toBe(0); front = act(front, "mine"); }
	expect(techOf(front, { wall: 2 })).toBe(1);
	expect(expeditionAction(front, "mine", 2, false)).toBeNull();
	expect(sailTo({ ...front, hp: clear.hp }, 3).tech).toBe(1);
	expect([1, 2, 3, 4, 5, 6].map(techFor)).toEqual([0, 0, 1, 1, 2, 2]);
	// a camp built before there were mines keeps what it can do
	expect(techOf(freshFront, { wall: 6 })).toBe(2);
});

it("every island sends more than the one before", () => {
	const waves = [1, 2, 3, 4, 5].map((island) => raiders(8, false, island));
	for (let night = 0; night < 40; night++) for (let island = 2; island <= 5; island++)
		expect(raiders(night, false, island).length).toBeGreaterThan(raiders(night, false, island - 1).length - Number(night > 16));
	expect(waves[0]).not.toContain("flyer");
	expect(waves[2]).toContain("flyer");
	expect(waves[1]).not.toContain("brute");
	expect(waves[3]).toEqual(expect.arrayContaining(["brute", "hunter"]));
	expect(raiders(0, false, 1)).toHaveLength(1);
	expect(crownSafe(freshFront)).toBe(true);
	expect(crownSafe({ ...freshFront, days: GRACE_NIGHTS })).toBe(false);
	expect(crownSafe({ ...freshFront, island: 2 })).toBe(false);
	expect([0, 1, 2].map((i) => chestCoins(1, i))).toEqual([4, 6, 7]);
	expect(chestCoins(4, 0)).toBeGreaterThan(chestCoins(2, 0));
});

it("celebrates the last island once and all five once more", () => {
	const down = { hp: { west: 0, east: 0 }, cave: true, day: 3 };
	const last: Front = { ...clear, island: 5, detonated: true, days: 30, coasts: { 1: down, 2: down, 3: { ...down, cave: false }, 4: down } };
	expect(triumph({ ...clear, detonated: true })).toBe(0);
	expect(triumph(last)).toBe(1);
	expect(cavesDown(last)).toBe(4);
	expect(triumph({ ...last, hailed: 1 })).toBe(0);
	const all = { ...last, hailed: 1, coasts: { ...last.coasts, 3: down } };
	expect(triumph(all)).toBe(2);
	expect(triumph({ ...all, hailed: 2 })).toBe(0);
	expect(campaignStats(all)).toMatchObject({ days: 31, caves: 5, portals: 10 });
	expect(restoreFront(encodeFront(all), 0)).toMatchObject({ hailed: 1, island: 5 });
});
