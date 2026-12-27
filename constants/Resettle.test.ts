import { CAMERA_WEST, DOG_X, SHORE_X, SITE } from "./CampLayout";
import { RIFT_EAST, RIFT_WEST, WORLD_W } from "./CampWorld";
import { altarX, cryptX } from "./Isles";
import { freshFront } from "./CampFront";
import { encodeFront, restoreFront } from "./FrontStorage";
import { LAND, resettled, settle } from "./Resettle";
import { WOOD } from "./Wildwood";

it("moves the places of an old save to the land of today, once", () => {
	// the shore and the pier as they lay on the first land
	expect([settle(-46), settle(-56), settle(-38)]).toEqual([SHORE_X, SITE.pier, SITE.bell]);
	expect([-52.5, -25, -31].map(settle)).toEqual([SITE.dock, SITE.keeper, SITE.beacon]);
	// the portals of the west on every island, the altar, the stocks
	expect([22, 32, 42, 52, 62, 73, 94.8].map(settle)).toEqual([RIFT_WEST, RIFT_WEST + 10, RIFT_WEST + 20, RIFT_WEST + 30, RIFT_WEST + 40, altarX, SITE.stocks]);
	// the camp, the hut, the chest, the mine, the crypt, the cave and the portals before it
	expect([520, 530.5, 540, 562, 568, 581, 676, 694].map(settle)).toEqual([DOG_X, SITE.hermit, SITE.gemChest, SITE.mine, cryptX(3), cryptX(4), RIFT_EAST, WORLD_W]);
	expect([596, 602, 642].map(settle)).toEqual([660, 666, 706]);
	for (let x = 119; x <= 476; x += .5) expect(settle(x)).toBe(x);
	for (let x = -110, was = -Infinity; x <= 694; x += .5) { const now = settle(x); expect(now).toBeGreaterThan(was); expect(now - was).toBeLessThanOrEqual(was === -Infinity ? Infinity : 2); was = now; }
	expect(settle(-110)).toBe(CAMERA_WEST);
	const old = JSON.stringify({ v: 1, front: { ...freshFront, days: 4, resting: { guide: "watch", x: -20 }, strays: [{ key: "west", tool: "bow", x: 200 }] }, resetAt: 0, stay: { x: -30, island: 1, day: 4, ms: 5 } });
	const now = JSON.parse(resettled(old)!);
	expect(now).toMatchObject({ land: LAND, stay: { x: settle(-30) }, front: { days: 4, resting: { x: settle(-20) }, strays: [{ x: 200 }] } });
	expect(resettled(JSON.stringify(now))).toBe(JSON.stringify(now));
	expect(restoreFront(old, 0)).toMatchObject({ days: 4, resting: { guide: "watch", x: settle(-20) } });
	// what is written today is not moved again
	const front = restoreFront(old, 0);
	expect(restoreFront(encodeFront(front), 0)).toEqual(front);
	expect([resettled(null), resettled("{"), resettled("7")]).toEqual([null, "{", "7"]);
});

it("moves everything that lies somewhere, and leaves it where the save may lie", () => {
	const front = { ...freshFront, chase: { x: -40, portal: 62, start: 1 }, assault: { side: "west", start: 1, hits: 0, target: 62 }, convoy: 600, land: { axe: { tree: 0, x: -15, due: 5 } }, strays: [{ key: "east", tool: "bow", x: 694 }, { key: "west", tool: "bow", x: -110 }] };
	const now = JSON.parse(resettled(JSON.stringify({ v: 1, front, stay: { x: -110 } }))!);
	expect(now.front).toMatchObject({ chase: { x: settle(-40), portal: settle(62) }, assault: { target: settle(62) }, convoy: settle(600), land: { axe: { x: WOOD[0].x } } });
	expect([now.stay.x, ...now.front.strays.map((s: { x: number }) => s.x)]).toEqual([CAMERA_WEST, WORLD_W, CAMERA_WEST]);
});
