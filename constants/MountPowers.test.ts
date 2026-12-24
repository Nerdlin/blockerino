import { HERO_ITEMS } from "./CampHero";
import { freshRide, mountStats, rideStep } from "./CampWorld";
import { AEGIS_REACH, BREATH_BURNS, BREATH_MS, BREATH_REACH, burnsAt, covered, pounce, POUNCE_REST_MS, POWERS, powerReady, rideStats, small } from "./MountPowers";
import { challenges } from "./i18n/challenges";
import { onFx, type SiegeFx } from "@/siege-engine/fx";

describe("the powers of the mounts", () => {
	it("a button is there only for a rested mount that has one", () => {
		const fresh = freshRide();
		expect(powerReady("chestnut", 0, fresh, 1e6)).toBe(false);
		for (const mount of ["griffin", "fire", "crocodile"]) {
			const { rest, stamina } = POWERS[mount]!;
			expect(powerReady(mount, 0, fresh, 1e6)).toBe(true);
			expect(powerReady(mount, 1e6 - rest + 1, fresh, 1e6)).toBe(false);
			expect(powerReady(mount, 0, { stamina: stamina - .01, tired: false }, 1e6)).toBe(false);
			expect(powerReady(mount, 0, { stamina: 1, tired: true }, 1e6)).toBe(false);
		}
	});

	it("the golden shield covers whoever was near, for as long as it holds", () => {
		const aegis = { id: 1, x: 300, until: 5000, squad: false };
		expect(covered(aegis, 300 + AEGIS_REACH, 4999)).toBe(true);
		expect(covered(aegis, 301 + AEGIS_REACH, 4999)).toBe(false);
		expect(covered(aegis, 300, 5000)).toBe(false);
		expect(covered(null, 300, 0)).toBe(false);
	});

	it("the fire runs along the road before him, burns a while and goes out", () => {
		for (const way of [1, -1]) {
			const sweep = { x: 300, to: 300 + way * BREATH_REACH, ms: BREATH_MS };
			expect(burnsAt(sweep, 300 + way * 15, BREATH_MS * .3)).toBe(false);
			expect(burnsAt(sweep, 300 + way * 15, BREATH_MS)).toBe(true);
			expect(burnsAt(sweep, 300 + way * 15, BREATH_MS + BREATH_BURNS - 1)).toBe(true);
			expect(burnsAt(sweep, 300 + way * 15, BREATH_MS + BREATH_BURNS)).toBe(false);
			// behind him nobody is hurt, nor beyond the end of it
			expect(burnsAt(sweep, 300 - way * 2, BREATH_MS)).toBe(false);
			expect(burnsAt(sweep, 300 + way * (BREATH_REACH + 1), BREATH_MS)).toBe(false);
		}
	});

	it("the wolf lands before he leaps again, and leaves the big ones alone", () => {
		const heard: SiegeFx[] = [], stop = onFx(e => heard.push(e));
		expect(pounce(100, 1, 1e6)).toBe(true);
		expect(pounce(101, 1, 1e6 + POUNCE_REST_MS - 1)).toBe(false);
		expect(pounce(102, -1, 1e6 + POUNCE_REST_MS)).toBe(true);
		stop();
		expect(heard).toEqual([{ t: "pounce", x: 100, dir: 1 }, { t: "pounce", x: 102, dir: -1 }]);
		expect((["raider", "mask", "hunter", "brute", "flyer"] as const).filter(small)).toEqual(["raider", "mask", "hunter"]);
	});

	it("the bone horse gets his breath back three times faster at night, the others do not", () => {
		expect(rideStats("bone", false)).toBe(mountStats("bone"));
		expect(rideStats("wolf", true)).toBe(mountStats("wolf"));
		const rested = (night: boolean) => rideStep({ held: 0, stamina: .2, tired: false, speed: 0 }, false, .05, false, rideStats("bone", night)).stamina - .2;
		expect(rested(true)).toBeCloseTo(rested(false) * 3);
	});

	it("every mount says what it can do, in both languages", () => {
		for (const mount of [...HERO_ITEMS.mount, "stag", "griffin"]) for (const texts of Object.values(challenges)) {
			const text = (texts as Record<string, string>)[`camp.hero.power.${mount}`];
			expect([mount, !!text && text.length < 80]).toEqual([mount, true]);
		}
	});
});
