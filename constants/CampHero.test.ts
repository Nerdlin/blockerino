import { PEOPLE } from "./CampPeople";
import { HERO_PRICES, HERO_ITEMS, HERO_SLOTS, defaultHero, heroCost, heroOf, heroSheets, ownedHeroOf } from "./CampHero";

describe("hero of the camp", () => {
	it("has a baked sheet for every item", () => {
		for (const slot of HERO_SLOTS) for (const item of HERO_ITEMS[slot]) if (!(slot === "legend" && item === "none")) expect(PEOPLE[`hero_${slot}_${item}`]).toBeDefined();
	});

	it("starts as the free silver legend", () => {
		expect(heroSheets(defaultHero())).toEqual(["hero_legend_silver"]);
	});

	it("dresses your own hero in the free items, layered bottom first", () => {
		expect(heroSheets({ ...defaultHero(), legend: "none" })).toEqual(["hero_mount_chestnut", "hero_cape_red", "hero_body_human", "hero_outfit_king", "hero_weapon_sword"]);
	});

	it("shows a legend alone, in place of the layers", () => {
		expect(heroSheets({ ...defaultHero(), legend: "fire" })).toEqual(["hero_legend_fire"]);
	});

	it("prices the first item of a slot at zero and every other item above it", () => {
		for (const slot of HERO_SLOTS) {
			expect(heroCost(slot, HERO_ITEMS[slot][0])).toBe(0);
			for (const item of HERO_ITEMS[slot].slice(1)) if (!(slot === "legend" && item === "none")) expect(HERO_PRICES[slot + ":" + item]).toBeGreaterThan(0);
		}
	});

	it("restores a custom rider without treating the free selector as a purchase", () => {
  const owned=ownedHeroOf(["legend:none","body:orc","outfit:ranger","weapon:spear"]);
  expect(owned).toEqual(["body:orc","outfit:ranger","weapon:spear"]);
  const hero={...defaultHero(),legend:"none",body:"orc",outfit:"ranger",weapon:"spear"};
  expect(heroOf(hero,owned)).toEqual(hero);
  expect(heroOf(hero,[])).toEqual({...defaultHero(),legend:"none"});
 });

 it("keeps only known, bought items", () => {
		expect(ownedHeroOf(["mount:bone", "mount:bone", "mount:chestnut", "cape:pink", "x:y", 3])).toEqual(["mount:bone"]);
		expect(heroOf({ mount: "bone", cape: "blue" }, ["mount:bone"])).toEqual({ ...defaultHero(), mount: "bone" });
		expect(heroOf({ mount: "bone", weapon: "axe" }, null)).toEqual({ ...defaultHero(), mount: "bone" });
		expect(heroOf(null, [])).toEqual(defaultHero());
	});
});

describe("hero prices on the server", () => {
	it("match the migration table", () => {
		const fs = require("fs") as typeof import("fs");
		const path = require("path") as typeof import("path");
		const sql = fs.readFileSync(path.join(__dirname, "..", "supabase", "siege-pending", "20261210100000_camp_hero.sql"), "utf8");
		const rows = [...sql.matchAll(/\('(\w+)', '(\w+)', (\d+)\)/g)].map((m) => m[1] + ":" + m[2] + ":" + m[3]);
		const expected = HERO_SLOTS.flatMap((slot) => HERO_ITEMS[slot].map((item) => slot + ":" + item + ":" + heroCost(slot, item)));
		expect(rows.sort()).toEqual(expected.sort());
	});
});
