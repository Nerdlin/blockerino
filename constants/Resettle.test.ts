import { SHORE_X, SITE } from "./CampLayout";
import { freshFront } from "./CampFront";
import { encodeFront, restoreFront } from "./FrontStorage";
import { LAND, resettled, settle } from "./Resettle";

it("moves the places of an old save to the land of today, once", () => {
	// the shore and the pier as they lay on the first land
	expect([settle(-46), settle(-56), settle(-38)]).toEqual([SHORE_X, SITE.pier, SITE.bell]);
	expect([148, 300, 452].map(settle)).toEqual([148, 300, 452]);
	for (let x = -110, was = -Infinity; x < 690; x++) { expect(settle(x)).toBeGreaterThan(was); was = settle(x); }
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
