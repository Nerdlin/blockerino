import {
	advanceExpedition, bake, BOMB_FROM, BOMB_SPEED, bombTarget, canBake, CONVOY_REACH, convoyStep, convoyWaits, eatLoaves, expeditionAction, freshFront, gems,
	collectGoods, goodsOf, LOAF_MS, LOAVES_MOST, merchantHere, payTrade, PIER_COINS, pourGoods, TRADE_COINS, TRADE_GIFT, wantsTrade, type Front,
} from "./CampFront";
import { handsOn } from "./Builder";
import { SITE } from "./CampLayout";
import { BUILD_MS, emptyLand, farmGrows, orderPlot, plots, settlePlot } from "./Frontier";
import { boltAt, boltReaches, BOLT_THROUGH } from "./CampFoes";
import { canGraze, gustLanding, GUST_REACH, onGrass } from "./CampWorld";
import { encodeFront, restoreFront } from "./FrontStorage";
import { lastShelter, merchantGone } from "./MerchantWood";

const front = (over: Partial<Front> = {}): Front => ({ ...freshFront, ...over });

describe("the merchant", () => {
	it("brings a full cart, asks for a coin and comes back with a heap in the morning", () => {
		// on the first day he waits for the fire of the camp
		expect(goodsOf(front({ days: 0 }))).toBe(0);
		let f = front({ days: 0, tally: { spent: 3 } });
		expect(TRADE_GIFT).toBe(TRADE_COINS);
		expect(goodsOf(f)).toBe(TRADE_GIFT);
		f = pourGoods(f);
		expect(f.cargo).toBe(31);
		f = collectGoods(f, 2);
		expect(f.cargo).toBe(27);
		expect(collectGoods(f, 2)).toBe(f);
		expect(pourGoods(f)).toBe(f);
		for (let i = 0; i < TRADE_COINS; i++) f = collectGoods(f, i);
		expect(f.cargo).toBeUndefined();
		f = pourGoods(f);
		expect(goodsOf(f)).toBe(0);
		expect(wantsTrade(f)).toBe(true);
		f = payTrade(f);
		expect(wantsTrade(f)).toBe(false);
		expect(goodsOf(f)).toBe(0);
		f = { ...f, days: 1 };
		expect(goodsOf(f)).toBe(TRADE_COINS);
		f = pourGoods(f);
		expect(goodsOf(f)).toBe(0);
		// nobody paid him: an empty cart
		expect(goodsOf({ ...f, days: 2 })).toBe(0);
	});
	it("lives on the first two islands, for as long as the trees round his camp stand", () => {
		expect([1, 2, 3, 4, 5].map(island => merchantHere(front({ island })))).toEqual([true, true, false, false, false]);
		expect(lastShelter({ cleared: 0 }, 1)).toBe(false);
		expect(lastShelter({ cleared: 2 }, 2)).toBe(true);
		expect(lastShelter({ cleared: 2 }, 0)).toBe(false);
		expect(merchantGone({ cleared: 6 })).toBe(true);
		const alone = front({ land: { ...emptyLand, cleared: 6 }, trade: 0, days: 1 });
		expect(goodsOf(alone)).toBe(0);
		expect(wantsTrade(alone)).toBe(false);
	});
});

describe("the bakery", () => {
	const baker = front({ guides: ["baker"] });
	it("sells no more bread than the shelf holds", () => {
		expect(canBake(front())).toBe(false);
		let f = baker;
		for (let i = 0; i < 6; i++) f = bake(f, 1000 + i);
		expect(f.loaves).toHaveLength(LOAVES_MOST);
		expect([canBake(f), canBake({ ...baker, spare: 30 })]).toEqual([false, true]);
	});
	it("keeps the loaf on the shelf until its vagrant has come for it", () => {
		const f = bake(bake(baker, 1000), 3000);
		expect(eatLoaves(f, 1000 + LOAF_MS - 1)).toBe(f);
		const one = eatLoaves(f, 1000 + LOAF_MS);
		expect(one.loaves).toEqual([3000]);
		expect([one.spare, one.coming]).toEqual([1, [{ since: 1000 + LOAF_MS, x: SITE.bakery }]]);
		expect(eatLoaves(one, 3000 + LOAF_MS).loaves).toBeUndefined();
	});
	it("survives a restart, and the bread is eaten meanwhile", () => {
		const saved = encodeFront(bake(baker, 1000));
		expect(restoreFront(saved, 2000).loaves).toEqual([1000]);
		const later = restoreFront(saved, 1000 + LOAF_MS * 2);
		expect(later.loaves).toBeUndefined();
		expect(later.spare).toBe(1);
	});
});

describe("the bomb on the road", () => {
	it("rolls beside its rider and waits for him when he is far ahead or behind", () => {
		expect(convoyStep(400, 600, 400, 1000)).toBe(400 + BOMB_SPEED);
		for (const rider of [400 - CONVOY_REACH - 1, 400 + CONVOY_REACH + 1]) {
			expect(convoyWaits(400, rider)).toBe(true);
			expect(convoyStep(400, 600, rider, 1000)).toBe(400);
		}
		expect(convoyStep(599, 600, 598, 1000)).toBe(600);
		expect(bombTarget(front())).toBeGreaterThan(BOMB_FROM);
	});
});

describe("the farms", () => {
	const farm = plots.findIndex(p => p.type === "farm"), bit = 1 << farm;
	it("grow once, from a wheel in the brook to a house of stone", () => {
		const wheel = front({ land: { ...emptyLand, cleared: bit, built: bit } });
		expect(farmGrows(wheel.land!, farm)).toBe(true);
		const built = settlePlot(handsOn(orderPlot(wheel, farm), 0), BUILD_MS);
		expect(built.land).toMatchObject({ built: bit, manor: bit });
		expect(orderPlot(built, farm)).toBe(built);
		expect(restoreFront(encodeFront(built), 1e6).land?.manor).toBe(bit);
	});
	it("never grow out of a tower or a wall", () => {
		plots.forEach((p, i) => expect(farmGrows({ ...emptyLand, cleared: 16383, built: 16383 }, i)).toBe(p.type === "farm"));
	});
});

describe("the broken pier and the beasts", () => {
	it("is mended for two coins before the bell can be rung", () => {
		let f = front({ boat: true, pier: PIER_COINS });
		for (let i = 0; i < PIER_COINS; i++) {
			expect(expeditionAction(f, "bell", 1, false)).toBe("pier");
			f = advanceExpedition(f, "pier");
		}
		expect(f.pier).toBeUndefined();
		expect(expeditionAction(f, "bell", 1, false)).toBe("bell");
	});
	it("gives the stag and the griffin for a gem, once", () => {
		for (const [island, beast] of [[2, "stag"], [3, "griffin"]] as const) {
			const poor = front({ island });
			expect(expeditionAction(poor, "purse", 1, false)).toBeNull();
			const rich = front({ island, bankedGems: 1 });
			expect(expeditionAction(rich, "purse", 1, false)).toBe("beast");
			const tamed = advanceExpedition(rich, "beast");
			expect(tamed.steed).toBe(beast);
			expect(tamed.mounts).toContain(beast);
			expect(gems(tamed)).toBe(0);
			expect(expeditionAction({ ...tamed, bankedGems: 5 }, "purse", 1, false)).toBeNull();
		}
	});
});

describe("what sweeps the road", () => {
	it("a bolt is loosed where they stand thickest and goes on through them", () => {
		expect(boltAt(300, [], 72)).toBeNull();
		expect(boltAt(300, [400], 72)).toBeNull();
		expect(boltAt(300, [270, 262, 340], 72)).toBe(300 - 30 - BOLT_THROUGH);
		expect(boltAt(300, [270, 340, 350], 72)).toBe(300 + 40 + BOLT_THROUGH);
		const bolt = { id: 1, kind: "bolt" as const, x: 300, to: 250, ms: 500 };
		expect(boltReaches(bolt, 275)).toBe(250);
		expect(boltReaches(bolt, 301)).toBeNull();
		expect(boltReaches(bolt, 249)).toBeNull();
	});
	it("the wings throw everybody near away from the rider, never behind his own portal", () => {
		const gust = { x: 300 };
		expect(gustLanding(300 - GUST_REACH - 1, gust, 18)).toBeNull();
		expect(gustLanding(290, gust, 18)!).toBeLessThan(290);
		expect(gustLanding(310, gust, 622)!).toBeGreaterThan(310);
		expect(gustLanding(20, { x: 24 }, 18)).toBe(18);
		// the nearer he is the further he flies
		expect(298 - gustLanding(298, gust, 18)!).toBeGreaterThan(286 - gustLanding(286, gust, 18)!);
	});
});

it("a mount eats on open grass, and in the snow only the griffin finds something", () => {
	expect(canGraze("chestnut", false)).toBe(true);
	expect(canGraze("unicorn", true)).toBe(false);
	expect(canGraze("griffin", true)).toBe(true);
	const glades = [{ x: 150, half: 10, open: 1 }, { x: 300, half: 10, open: 1 }, { x: 450, half: 10, open: .2 }];
	expect(onGrass(150, glades, [261, 379])).toBe(true);
	expect(onGrass(165, glades, [261, 379])).toBe(false);
	expect(onGrass(300, glades, [261, 379])).toBe(false);
	expect(onGrass(450, glades, [261, 379])).toBe(false);
});
