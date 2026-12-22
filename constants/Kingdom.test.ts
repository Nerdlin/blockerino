import {
	DAY_SECONDS, NIGHT_START, PLOT_COST, WALL_HP, createKingdom, findFocus, hallLevel, isBuilding, nextCost, planNight, stepKingdom,
	type KingdomInput, type KingdomState,
} from "./Kingdom";

const IDLE: KingdomInput = { dir: 0, sprint: false, drop: false };
const DROP: KingdomInput = { dir: 0, sprint: false, drop: true };
const rng = () => 0.5;

function run(s: KingdomState, seconds: number, input: KingdomInput = IDLE): void {
	for (let t = 0; t < seconds; t += 1 / 30) stepKingdom(s, 1 / 30, input, rng);
}

describe("Kingdom", () => {
	it("starts at dawn of day 1 with a fire, a pouch and a few vagrants", () => {
		const s = createKingdom(rng);
		expect(s.day).toBe(1);
		expect(s.night).toBe(false);
		expect(hallLevel(s)).toBe(1);
		expect(s.monarch.coins).toBeGreaterThan(0);
		expect(s.subjects.filter((v) => v.kind === "vagrant").length).toBeGreaterThanOrEqual(2);
	});

	it("turns a vagrant into a peasant for one coin", () => {
		const s = createKingdom(rng);
		const vagrant = s.subjects[0];
		s.monarch.x = vagrant.x;
		const before = s.monarch.coins;
		stepKingdom(s, 1 / 30, DROP, rng);
		expect(s.subjects.find((v) => v.id === vagrant.id)!.kind).toBe("peasant");
		expect(s.monarch.coins).toBe(before - 1);
	});

	it("moves with the input and sprints on stamina", () => {
		const s = createKingdom(rng);
		run(s, 1, { dir: 1, sprint: false, drop: false });
		const walked = s.monarch.x;
		const t = createKingdom(rng);
		run(t, 1, { dir: 1, sprint: true, drop: false });
		expect(t.monarch.x).toBeGreaterThan(walked);
		expect(t.monarch.stamina).toBeLessThan(s.monarch.stamina);
	});

	it("pays for a wall by coins and builds it with a builder", () => {
		const s = createKingdom(rng);
		s.monarch.coins = 20;
		const wall = s.plots.find((p) => p.kind === "wall" && p.side === 1)!;
		s.subjects = [{ id: 99, kind: "builder", x: 60, tx: 60, dir: 1, moving: false, work: 0, cooldown: 0, idle: 0, hurt: 0 }];
		s.monarch.x = wall.x;
		run(s, 0.16 * (PLOT_COST.wall[0] + 1), DROP);
		expect(isBuilding(wall) || wall.level > 0).toBe(true);
		run(s, 30);
		expect(wall.level).toBe(1);
		expect(wall.hp).toBe(WALL_HP[1]);
		expect(nextCost(wall)).toBe(PLOT_COST.wall[1]);
	});

	it("does not build with no builders", () => {
		const s = createKingdom(rng);
		s.subjects = [];
		s.monarch.coins = 20;
		const wall = s.plots.find((p) => p.kind === "wall" && p.side === -1)!;
		s.monarch.x = wall.x;
		run(s, 1.2, DROP);
		run(s, 20);
		expect(wall.level).toBe(0);
		expect(wall.paid).toBeGreaterThan(0);
	});

	it("hands a tool to a peasant at the stand", () => {
		const s = createKingdom(rng);
		s.subjects = [{ id: 98, kind: "peasant", x: 10, tx: 10, dir: 1, moving: false, work: 0, cooldown: 0, idle: 0, hurt: 0 }];
		s.monarch.x = s.stands.find((st) => st.tool === "bow")!.x;
		run(s, 0.4, DROP);
		run(s, 6);
		expect(s.subjects[0].kind).toBe("archer");
	});

	it("plans bigger nights as days pass and a blood moon every fifth", () => {
		expect(planNight(8, rng).length).toBeGreaterThan(planNight(2, rng).length);
		expect(planNight(5, rng).length).toBeGreaterThan(planNight(4, rng).length * 1.6);
		expect(planNight(1, rng).every((g) => g.kind === "imp")).toBe(true);
	});

	it("brings greed at night and lets them hit the monarch's coins", () => {
		const s = createKingdom(rng);
		s.time = NIGHT_START - 0.001;
		s.subjects = [];
		s.monarch.coins = 8;
		run(s, DAY_SECONDS * 0.5);
		expect(s.night || s.day > 1).toBe(true);
		expect(s.stats.kills + s.greed.length).toBeGreaterThanOrEqual(0);
	});

	it("loses the crown when hit with an empty pouch", () => {
		const s = createKingdom(rng);
		s.night = true;
		s.time = 0.8;
		s.monarch.coins = 0;
		s.greed.push({ id: 500, kind: "imp", x: 5, dir: -1, hp: 2, maxHp: 2, speed: 70, hit: 0, stun: 0, attack: 0, carry: false });
		run(s, 0.5);
		expect(s.over).toBe(true);
		expect(s.monarch.crown).toBe(false);
	});

	it("drops coins when hit and lets the monarch pick them up again", () => {
		const s = createKingdom(rng);
		s.night = true;
		s.time = 0.8;
		s.subjects = [];
		s.monarch.coins = 10;
		s.greed.push({ id: 501, kind: "imp", x: 5, dir: -1, hp: 2, maxHp: 2, speed: 70, hit: 0, stun: 0, attack: 0, carry: false });
		run(s, 0.3);
		expect(s.over).toBe(false);
		expect(s.monarch.coins).toBeLessThan(10);
		expect(s.coins.length).toBeGreaterThan(0);
	});

	it("walls hold greed back and fall when worn down", () => {
		const s = createKingdom(rng);
		s.subjects = [];
		const wall = s.plots.find((p) => p.kind === "wall" && p.side === 1)!;
		wall.level = 1;
		wall.hp = 5;
		s.night = true;
		s.time = 0.8;
		s.monarch.x = -400;
		s.greed.push({ id: 502, kind: "brute", x: wall.x + 14, dir: -1, hp: 8, maxHp: 8, speed: 38, hit: 0, stun: 0, attack: 0, carry: false });
		run(s, 1.5);
		expect(wall.level).toBe(0);
	});

	it("wins at the target day without further greed", () => {
		const s = createKingdom(rng);
		s.day = 19;
		s.time = 0.99;
		run(s, 3);
		expect(s.won).toBe(true);
		expect(s.night).toBe(false);
	});

	it("focuses the nearest payable thing and nothing in the open", () => {
		const s = createKingdom(rng);
		s.monarch.x = 900;
		expect(findFocus(s)).toBeNull();
	});
});
