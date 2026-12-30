import { PEOPLE } from "./CampPeople";
import { HERO_PRICES, HERO_ITEMS, HERO_SLOTS, defaultHero, heroCost, heroOf, heroSheets, ownedHeroOf } from "./CampHero";

describe("hero of the camp", () => {
	it.each(HERO_ITEMS.legend.filter(item => item !== "none"))("draws every pose of %s on the same grid", item => {
		const base = "hero_legend_" + item;
		for (const [key, counts] of [[base, [6, 8]], [base + "_idle", [8]], [base + "_run", [6, 8, 9, 10]], ["hero_graze_legend_" + item, [8]]] as const) {
			expect(PEOPLE[key]).toMatchObject({ w: 76, h: 76, ppc: PEOPLE[base].ppc });
			expect(counts).toContain(PEOPLE[key].frames);
		}
	});

	it("keeps every outfit and mount in phase at both speeds", () => {
		for (const slot of HERO_SLOTS.filter(s => s !== "legend")) {
			for (const item of HERO_ITEMS[slot]) {
				const key = "hero_" + slot + "_" + item;
				expect(PEOPLE[key]).toMatchObject({ w: 80, h: 80, frames: 8, ppc: 12 });
				expect(PEOPLE[key + "_run"]).toMatchObject({ w: 80, h: 80, frames: 5, ppc: 12 });
			}
		}
		expect(PEOPLE.hero_mount_griffin_flap).toMatchObject({ w: 104, h: 104, frames: 4, ppc: 12 });
	});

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
		const sql = fs.readFileSync(path.join(__dirname, "..", "supabase", "migrations", "20261210100000_camp_hero.sql"), "utf8");
		const rows = [...sql.matchAll(/\('(\w+)', '(\w+)', (\d+)\)/g)].map((m) => m[1] + ":" + m[2] + ":" + m[3]);
		const expected = HERO_SLOTS.flatMap((slot) => HERO_ITEMS[slot].map((item) => slot + ":" + item + ":" + heroCost(slot, item)));
		expect(rows.sort()).toEqual(expected.sort());
	});
});
