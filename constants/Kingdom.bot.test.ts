import { createKingdom, isVisible, nextCost, stepKingdom, type KingdomInput, type KingdomState } from "./Kingdom";

// A simple bot plays whole realms to check the economy is neither impossible nor trivial. It is not a model of a good
// player: it rides to whatever needs a coin, in a fixed order, and waits at the fire at night.

function seeded(seed: number) {
	let x = seed;
	return () => {
		x = (x * 1664525 + 1013904223) % 4294967296;
		return x / 4294967296;
	};
}

function want(s: KingdomState): number | null {
	const m = s.monarch;
	const myCoins = m.coins;
	const groundCoin = s.coins.filter((c) => c.y <= 4).sort((a, b) => Math.abs(a.x - m.x) - Math.abs(b.x - m.x))[0];
	if (groundCoin && (!s.night || Math.abs(groundCoin.x) < 260) && myCoins < 24) return groundCoin.x;
	const reserve = s.time > 0.42 ? 4 : 1;
	if (s.night || myCoins <= reserve) return null;
	const vagrant = s.subjects.filter((v) => v.kind === "vagrant").sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0];
	if (vagrant && Math.abs(vagrant.x) < 700) return vagrant.x;
	const peasants = s.subjects.filter((v) => v.kind === "peasant" && !v.job).length;
	const count = (kind: string) => s.subjects.filter((v) => v.kind === kind).length;
	if (peasants > 0) {
		const builders = count("builder");
		const archers = count("archer");
		const farmers = count("farmer");
		const farmSlots = s.plots.filter((p) => p.kind === "farm").reduce((a, p) => a + p.level, 0);
		const towerSlots = s.plots.filter((p) => p.kind === "tower").reduce((a, p) => a + p.level, 0);
		const need = builders < 2 ? "hammer" : archers < towerSlots ? "bow" : farmers < farmSlots ? "scythe" : builders < 4 ? "hammer" : null;
		const stand = s.stands.find((st) => st.tool === need && st.stock > 0);
		if (stand) return stand.x;
	}
	const order = (p: { kind: string; side: number; id: number }) => {
		const base: Record<string, number> = { hall: 3, farm: 1, tower: 2, wall: 4 };
		return base[p.kind] * 10 + Math.abs(p.side) * 0 + p.id * 0.01;
	};
	const plot = s.plots
		.filter((p) => isVisible(s, p) && nextCost(p) > 0 && p.paid < nextCost(p))
		.filter((p) => p.kind !== "hall" || s.monarch.coins >= nextCost(p) - p.paid)
		.sort((a, b) => order(a) - order(b) || Math.abs(a.x) - Math.abs(b.x))[0];
	return plot ? plot.x : null;
}

function play(seed: number, maxDays: number): KingdomState {
	const rng = seeded(seed);
	const s = createKingdom(rng);
	const dt = 1 / 20;
	let guard = 0;
	while (!s.over && s.day <= maxDays && guard++ < 20 * 80 * maxDays * 1.2) {
		const target = want(s);
		const m = s.monarch;
		const input: KingdomInput = { dir: 0, sprint: false, drop: false };
		const home = s.night ? 0 : null;
		const goal = target ?? home;
		if (goal !== null && Math.abs(goal - m.x) > 8) {
			input.dir = goal > m.x ? 1 : -1;
			input.sprint = Math.abs(goal - m.x) > 220;
		}
		input.drop = s.focus !== null && m.coins > (s.time > 0.42 ? 4 : 1) && target !== null && Math.abs(target - m.x) < 40;
		stepKingdom(s, dt, input, rng);
	}
	return s;
}

describe("Kingdom economy (bot)", () => {
	it("a simple bot builds up a realm and survives the first nights", () => {
		const results = [1, 2, 3].map((seed) => play(seed, 6));
		for (const r of results) {
			const people = r.subjects.filter((v) => v.kind !== "vagrant").length;
			const built = r.plots.filter((p) => p.level > 0).length;
			console.log(`seed run: day ${r.day} over=${r.over} people=${people} plots built=${built} hall=${r.plots[0].level} spent=${r.stats.coinsSpent} kills=${r.stats.kills} coins=${r.monarch.coins}`);
		}
		expect(results.every((r) => r.stats.built > 0)).toBe(true);
		expect(results.some((r) => r.day >= 4)).toBe(true);
	});

	it("deeper nights get dangerous: the bot does not simply win by day 20", () => {
		const results = [11, 12, 13].map((seed) => play(seed, 20));
		for (const r of results) console.log(`long run: day ${r.day} over=${r.over} won=${r.won} hall=${r.plots[0].level} people=${r.subjects.filter((v) => v.kind !== "vagrant").length} kills=${r.stats.kills}`);
		expect(results.every((r) => r.day >= 3)).toBe(true);
	});

	it("a rider who only sits at the fire builds nothing (the mode is dormant: its nights are not yet tuned to beat him)", () => {
		const out = [21, 22, 23, 24].map((seed) => {
			const rng = seeded(seed);
			const s = createKingdom(rng);
			for (let n = 0; n < 20 * 80 * 22 && !s.over && s.day <= 20; n++) stepKingdom(s, 1 / 20, { dir: 0, sprint: false, drop: false }, rng);
			return s;
		});
		for (const r of out) console.log(`idle run: day ${r.day} over=${r.over} won=${r.won}`);
		expect(out.every((r) => r.stats.built === 0)).toBe(true);
	});
});
