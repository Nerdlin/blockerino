import { emptyCamp, sortieAid } from "./Camp";
import { calculateGameSizes, siegePanels, SIEGE_PANELS } from "./Board";
import { boardFront } from "./BoardCamp";
import { freshFront, purchaseAt, type Front } from "./CampFront";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const levels = (wall: number, tower = 0, fire = 0, flag = 0) => ({ levels: { wall, tower, fire, flag } });

it("walls, castle and archers of the camp each give a sortie something of their own", () => {
	expect(sortieAid(emptyCamp())).toEqual({ longerDays: 0, sturdyShield: false, archers: 0, archerRows: 2 });
	expect(sortieAid(levels(3))).toMatchObject({ sturdyShield: true, longerDays: 0 });
	expect(sortieAid(levels(3, 3, 3))).toMatchObject({ longerDays: 1, archers: 2, archerRows: 2 });
	expect(sortieAid(levels(6, 6, 6, 5), [{ archers: 4 }])).toMatchObject({ longerDays: 2, archers: 7, archerRows: 3 });
	expect(sortieAid(levels(6, 6, 6, 5), [{ archers: 4 }, { archers: 4 }])).toMatchObject({ archers: 11, archerRows: 4 });
});

it("the whole column of a Siege run fits a phone, so the score is never cut", () => {
	for (const [width, height, bars] of [[412, 892, 54], [412, 847, 0], [360, 740, 0], [360, 800, 48], [390, 844, 81], [360, 700, 0], [360, 640, 24], [320, 568, 20]]) {
		const size = calculateGameSizes({ width, height, boardLength: 8, extraHeight: siegePanels(height, bars) });
		const tall = height >= 700;
		const column = (tall ? 90 + SIEGE_PANELS.head + SIEGE_PANELS.strip : 70) + SIEGE_PANELS.night + size.GRID_BLOCK_SIZE * 8 + 6 + size.HAND_GAP! + size.HAND_BLOCK_SIZE * 5;
		expect([width, height, Math.round(column) <= height - bars]).toEqual([width, height, true]);
		expect(size.GRID_BLOCK_SIZE).toBeGreaterThanOrEqual(26);
	}
	// other modes keep their sizes
	expect(calculateGameSizes({ width: 412, height: 892, boardLength: 8 })).toEqual(calculateGameSizes({ width: 412, height: 892, boardLength: 8, extraHeight: 0 }));
});

it("the strip shows the camp as it stands and leaves what is under way in the camp", () => {
	const army = purchaseAt({ ...freshFront, island: 5, days: 9, hp: { west: 0, east: 0 }, fallen: { west: 1, east: 1 }, engine: true, land: { cleared: 63, built: 63, manor: 9 } }, "westShield", 6, 1, 280);
	const busy: Front = { ...army, bomb: 5, convoy: 480, detonated: true, strays: [{ key: "crew", tool: "hammer", x: 300 }] };
	const shown = boardFront(busy);
	expect(shown).toMatchObject({ island: 5, days: 9, engine: true, hp: freshFront.hp, squads: army.squads });
	// the night of the board comes to the wall by the castle, on every island
	expect(shown.land!.built & 36).toBe(0);
	for (const key of ["bomb", "convoy", "detonated", "strays"] as const) expect(shown[key]).toBeUndefined();
	expect(busy.bomb).toBe(5);
});

it("the castle does not wait for the banner", () => {
	expect(sortieAid(levels(6, 6, 6))).toMatchObject({ longerDays: 2 });
});
