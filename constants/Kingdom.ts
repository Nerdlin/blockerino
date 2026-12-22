// Kingdom: a side-scrolling monarch game. You ride along one line of land, drop coins on things to pay for them and keep
// a small realm alive through the nights. This file is only the simulation (no React, no timers): the screen feeds it
// input and a time step, and draws what is in the state. Distances are in world units (one unit is one art pixel).

export const KINGDOM_HALF_WORLD = 1700;
export const DAY_SECONDS = 80;
/** The night starts at this share of the day and runs until the day wraps. */
export const NIGHT_START = 0.62;
export const POUCH_MAX = 24;
export const WALK_SPEED = 92;
export const SPRINT_SPEED = 205;
export const STAMINA_MAX = 5;
const COIN_PICKUP = 16;
const COIN_RATE = 0.16;
const REACH = 46;
const PORTAL_X = 1500;
/** The land is won at this day: the greed stops coming for good (the realm can keep playing). */
export const KINGDOM_WIN_DAY = 20;

export type SubjectKind = "vagrant" | "peasant" | "builder" | "archer" | "farmer";
export type PlotKind = "hall" | "wall" | "tower" | "farm";
export type GreedKind = "imp" | "brute" | "floater" | "breeder";
export type ToolKind = "bow" | "hammer" | "scythe";

export const PLOT_MAX_LEVEL: Record<PlotKind, number> = { hall: 3, wall: 3, tower: 3, farm: 2 };
/** Coins to pay for level 1, 2, 3 of a plot kind (the hall starts at level 1, so its table starts with level 2). */
export const PLOT_COST: Record<PlotKind, readonly number[]> = {
	hall: [0, 8, 18],
	wall: [3, 7, 14],
	tower: [4, 9, 16],
	farm: [5, 9, 0],
};
/** Seconds of builder work for each level. */
export const PLOT_WORK: Record<PlotKind, readonly number[]> = {
	hall: [0, 7, 11],
	wall: [4, 6, 8],
	tower: [5, 7, 9],
	farm: [5, 6, 0],
};
export const WALL_HP = [0, 70, 150, 280] as const;
export const TOOL_OF: Record<ToolKind, SubjectKind> = { bow: "archer", hammer: "builder", scythe: "farmer" };

export interface Subject {
	id: number;
	kind: SubjectKind;
	x: number;
	tx: number;
	dir: 1 | -1;
	moving: boolean;
	/** What the subject is walking to do: a tool stand, a plot to build, a tower to man, a farm to work. */
	job?: { type: "tool"; stand: number } | { type: "build"; plot: number } | { type: "tower"; plot: number } | { type: "farm"; plot: number } | { type: "repair"; plot: number };
	/** Role to take when the tool stand is reached. */
	role?: SubjectKind;
	work: number;
	cooldown: number;
	idle: number;
	hurt: number;
}

export interface Plot {
	id: number;
	kind: PlotKind;
	x: number;
	side: -1 | 0 | 1;
	level: number;
	paid: number;
	/** Seconds of builder work done on the level being built. */
	progress: number;
	hp: number;
	/** Hall level needed before the plot shows up. */
	unlock: number;
	/** Seconds until a farm lays its next coin. */
	timer: number;
	/** Pulse (seconds) shown after a coin lands or a level is built. */
	flash: number;
}

export interface ToolStand { id: number; tool: ToolKind; x: number; stock: number; timer: number; paid: number }
export interface Coin { id: number; x: number; y: number; vy: number; age: number }
export interface Greed { id: number; kind: GreedKind; x: number; dir: 1 | -1; hp: number; maxHp: number; speed: number; hit: number; stun: number; attack: number; carry: boolean; target?: number }
export interface Arrow { id: number; x: number; y: number; vx: number; vy: number; target: number; dmg: number }
export interface Monarch { x: number; dir: 1 | -1; moving: boolean; sprint: boolean; stamina: number; coins: number; hurt: number; stun: number; dropTimer: number; crown: boolean; dropping: number; dropPrev: boolean }
export interface Spawn { at: number; kind: GreedKind; side: -1 | 1 }

export interface KingdomState {
	t: number;
	day: number;
	time: number;
	night: boolean;
	bloodMoon: boolean;
	over: boolean;
	won: boolean;
	monarch: Monarch;
	subjects: Subject[];
	plots: Plot[];
	stands: ToolStand[];
	coins: Coin[];
	greed: Greed[];
	arrows: Arrow[];
	spawns: Spawn[];
	nightClock: number;
	nextId: number;
	vagrantTimer: number;
	/** Visible hint for the screen: what a dropped coin would pay for right now. */
	focus: Focus | null;
	/** Coins paid by hand this run and kills, for the end card. */
	stats: { coinsSpent: number; kills: number; built: number };
}

export type Focus = { type: "plot"; id: number } | { type: "vagrant"; id: number } | { type: "stand"; id: number };
export type KingdomEvent =
	| { type: "coin" | "pay" | "recruit" | "built" | "hit" | "kill" | "arrow" | "dawn" | "dusk" | "crown" | "pickup" | "wallfall" | "bloodmoon" | "win"; x: number };

export interface KingdomInput { dir: -1 | 0 | 1; sprint: boolean; drop: boolean }
export type Rng = () => number;

function plot(id: number, kind: PlotKind, x: number, side: -1 | 0 | 1, unlock: number, level = 0): Plot {
	return { id, kind, x, side, level, paid: 0, progress: 0, hp: level > 0 && kind === "wall" ? WALL_HP[level] : 0, unlock, timer: 6, flash: 0 };
}

export function createPlots(): Plot[] {
	const plots: Plot[] = [plot(0, "hall", 0, 0, 0, 1)];
	let id = 1;
	for (const side of [-1, 1] as const) {
		plots.push(plot(id++, "farm", side * 150, side, 1));
		plots.push(plot(id++, "tower", side * 240, side, 1));
		plots.push(plot(id++, "wall", side * 350, side, 1));
		plots.push(plot(id++, "farm", side * 470, side, 2));
		plots.push(plot(id++, "tower", side * 580, side, 2));
		plots.push(plot(id++, "wall", side * 700, side, 2));
		plots.push(plot(id++, "tower", side * 920, side, 3));
		plots.push(plot(id++, "wall", side * 1040, side, 3));
	}
	return plots;
}

export interface KingdomBoost { coins: number; archers: number; wall: number; peasants: number }

export function createKingdom(rng: Rng = Math.random, boost: KingdomBoost = { coins: 0, archers: 0, wall: 0, peasants: 0 }): KingdomState {
	const state: KingdomState = {
		t: 0,
		day: 1,
		time: 0.08,
		night: false,
		bloodMoon: false,
		over: false,
		won: false,
		monarch: { x: 0, dir: 1, moving: false, sprint: false, stamina: STAMINA_MAX, coins: 9 + boost.coins, hurt: 0, stun: 0, dropTimer: 0, crown: true, dropping: 0, dropPrev: false },
		subjects: [],
		plots: createPlots(),
		stands: [
			{ id: 0, tool: "bow", x: -118, stock: 1, timer: 0, paid: 0 },
			{ id: 1, tool: "scythe", x: -56, stock: 1, timer: 0, paid: 0 },
			{ id: 2, tool: "hammer", x: 118, stock: 1, timer: 0, paid: 0 },
		],
		coins: [],
		greed: [],
		arrows: [],
		spawns: [],
		nightClock: 0,
		nextId: 1,
		vagrantTimer: 4,
		focus: null,
		stats: { coinsSpent: 0, kills: 0, built: 0 },
	};
	for (const x of [-420, 380, -610]) addSubject(state, "vagrant", x + (rng() - 0.5) * 30);
	addSubject(state, "archer", -70);
	addSubject(state, "builder", 70);
	for (let i = 0; i < boost.archers; i++) addSubject(state, "archer", (i % 2 ? 1 : -1) * (100 + i * 14));
	for (let i = 0; i < boost.peasants; i++) addSubject(state, "peasant", (i % 2 ? 1 : -1) * (40 + i * 12));
	if (boost.wall > 0) {
		for (const p of state.plots) {
			if (p.kind === "wall" && p.unlock === 1) { p.level = boost.wall; p.hp = WALL_HP[boost.wall]; }
		}
	}
	return state;
}

function addSubject(s: KingdomState, kind: SubjectKind, x: number): Subject {
	const subject: Subject = { id: s.nextId++, kind, x, tx: x, dir: x > 0 ? -1 : 1, moving: false, work: 0, cooldown: 0, idle: 0, hurt: 0 };
	s.subjects.push(subject);
	return subject;
}

export const plotById = (s: KingdomState, id: number) => s.plots[id];
export const hallLevel = (s: KingdomState) => s.plots[0].level;
export const isVisible = (s: KingdomState, p: Plot) => p.unlock <= hallLevel(s);
/** Coins a plot needs for its next level, or 0 when it is at its top level. */
export function nextCost(p: Plot): number {
	return p.level >= PLOT_MAX_LEVEL[p.kind] ? 0 : PLOT_COST[p.kind][p.level];
}
export function nightness(s: KingdomState): number {
	const t = s.time;
	if (t < 0.06) return 1 - t / 0.06;
	if (t < NIGHT_START - 0.08) return 0;
	if (t < NIGHT_START) return (t - (NIGHT_START - 0.08)) / 0.08;
	if (t < 0.94) return 1;
	return 1 - (t - 0.94) / 0.06;
}
function isBloodMoon(day: number): boolean {
	return day >= 5 && day % 5 === 0;
}

/** The greed of one night, spread over its length. */
export function planNight(day: number, rng: Rng = Math.random): Spawn[] {
	const blood = isBloodMoon(day);
	const count = Math.min(96, Math.round((1.5 + day * 2 + day * day * 0.3) * (blood ? 2 : 1)));
	const spawns: Spawn[] = [];
	for (let i = 0; i < count; i++) {
		const roll = rng();
		let kind: GreedKind = "imp";
		if (day >= 7 && roll > 0.93) kind = "breeder";
		else if (day >= 5 && roll > 0.8) kind = "floater";
		else if (day >= 3 && roll > 0.6) kind = "brute";
		spawns.push({ at: (i / count) * 0.8 + rng() * 0.12, kind, side: rng() < 0.5 ? -1 : 1 });
	}
	return spawns.sort((a, b) => a.at - b.at);
}

const GREED_STATS: Record<GreedKind, { hp: number; speed: number }> = {
	imp: { hp: 2, speed: 70 },
	brute: { hp: 8, speed: 38 },
	floater: { hp: 3, speed: 58 },
	breeder: { hp: 26, speed: 24 },
};
const WALL_DAMAGE: Record<GreedKind, number> = { imp: 4, brute: 15, floater: 0, breeder: 28 };

/** The thing a dropped coin would pay for, within reach of the monarch. */
export function findFocus(s: KingdomState): Focus | null {
	const mx = s.monarch.x;
	let best: Focus | null = null;
	let bestDist = REACH;
	for (const p of s.plots) {
		if (!isVisible(s, p) || nextCost(p) === 0 || (p.kind === "wall" && p.level > 0 && p.hp < WALL_HP[p.level])) continue;
		if (isBuilding(p)) continue;
		const d = Math.abs(p.x - mx);
		if (d < bestDist) { bestDist = d; best = { type: "plot", id: p.id }; }
	}
	for (const v of s.subjects) {
		if (v.kind !== "vagrant") continue;
		const d = Math.abs(v.x - mx);
		if (d < bestDist) { bestDist = d; best = { type: "vagrant", id: v.id }; }
	}
	for (const st of s.stands) {
		const d = Math.abs(st.x - mx);
		if (d < bestDist && st.stock > 0) { bestDist = d; best = { type: "stand", id: st.id }; }
	}
	return best;
}
/** A plot whose price is paid and now waits for, or gets, builder work. */
export function isBuilding(p: Plot): boolean {
	const cost = nextCost(p);
	return cost > 0 && p.paid >= cost;
}

export function stepKingdom(s: KingdomState, dt: number, input: KingdomInput, rng: Rng = Math.random): KingdomEvent[] {
	const events: KingdomEvent[] = [];
	if (s.over) return events;
	s.t += dt;
	stepClock(s, dt, events, rng);
	stepMonarch(s, dt, input, events, rng);
	stepFarms(s, dt, events);
	stepStands(s, dt);
	stepSubjects(s, dt, events, rng);
	stepGreed(s, dt, events, rng);
	stepArrows(s, dt, events);
	stepCoins(s, dt);
	for (const p of s.plots) p.flash = Math.max(0, p.flash - dt);
	s.focus = findFocus(s);
	return events;
}

function stepClock(s: KingdomState, dt: number, events: KingdomEvent[], rng: Rng): void {
	s.time += dt / DAY_SECONDS;
	const wasNight = s.night;
	s.night = s.time >= NIGHT_START && !s.won;
	if (s.night && !wasNight) {
		s.bloodMoon = isBloodMoon(s.day);
		s.spawns = planNight(s.day, rng);
		s.nightClock = 0;
		events.push({ type: s.bloodMoon ? "bloodmoon" : "dusk", x: s.monarch.x });
	}
	if (s.night) {
		s.nightClock += dt / (DAY_SECONDS * (1 - NIGHT_START));
		while (s.spawns.length && s.spawns[0].at <= s.nightClock) {
			const spawn = s.spawns.shift()!;
			const st = GREED_STATS[spawn.kind];
			s.greed.push({ id: s.nextId++, kind: spawn.kind, x: spawn.side * PORTAL_X, dir: (spawn.side * -1) as 1 | -1, hp: st.hp, maxHp: st.hp, speed: st.speed * (0.9 + rng() * 0.2), hit: 0, stun: 0, attack: 0, carry: false });
		}
	}
	if (s.time >= 1) {
		s.time -= 1;
		s.day += 1;
		s.night = false;
		s.greed = [];
		s.arrows = [];
		s.spawns = [];
		events.push({ type: "dawn", x: 0 });
		if (s.day >= KINGDOM_WIN_DAY && !s.won) {
			s.won = true;
			events.push({ type: "win", x: 0 });
		}
		morningTribute(s);
		for (const sub of s.subjects) if (sub.kind === "vagrant" && Math.abs(sub.x) > 1100) sub.tx = sub.x * 0.6;
	}
}

/** At dawn the hall pays tribute: coins fall near the fire and farmers bring theirs. */
function morningTribute(s: KingdomState): void {
	const farmers = s.subjects.filter((v) => v.kind === "farmer").length;
	const peasants = s.subjects.filter((v) => v.kind !== "vagrant").length;
	const n = 2 + hallLevel(s) + Math.min(6, Math.floor(peasants / 2)) + farmers * 2;
	for (let i = 0; i < n; i++) dropCoin(s, (i - n / 2) * 12 + 6);
}

function dropCoin(s: KingdomState, x: number): void {
	s.coins.push({ id: s.nextId++, x, y: 70 + Math.random() * 12, vy: 0, age: 0 });
}

function stepCoins(s: KingdomState, dt: number): void {
	for (const c of s.coins) {
		c.age += dt;
		if (c.y > 0) {
			c.vy -= 520 * dt;
			c.y = Math.max(0, c.y + c.vy * dt);
		}
	}
}

function stepMonarch(s: KingdomState, dt: number, input: KingdomInput, events: KingdomEvent[], rng: Rng): void {
	const m = s.monarch;
	m.hurt = Math.max(0, m.hurt - dt);
	m.stun = Math.max(0, m.stun - dt);
	m.dropTimer = Math.max(0, m.dropTimer - dt);
	m.dropping = Math.max(0, m.dropping - dt);
	const dir = m.stun > 0 ? 0 : input.dir;
	m.moving = dir !== 0;
	if (dir !== 0) m.dir = dir;
	m.sprint = m.moving && input.sprint && m.stamina > 0.05;
	m.stamina = Math.max(0, Math.min(STAMINA_MAX, m.stamina + (m.sprint ? -dt * 1.2 : m.moving ? dt * 0.5 : dt * 1.6)));
	const speed = m.sprint ? SPRINT_SPEED : WALK_SPEED;
	if (m.stun > 0) m.x += -m.dir * 80 * dt;
	else m.x += dir * speed * dt;
	m.x = Math.max(-KINGDOM_HALF_WORLD, Math.min(KINGDOM_HALF_WORLD, m.x));
	for (let i = s.coins.length - 1; i >= 0; i--) {
		const c = s.coins[i];
		if (c.y <= 4 && Math.abs(c.x - m.x) < COIN_PICKUP && m.coins < POUCH_MAX && c.age > 0.35) {
			m.coins += 1;
			s.coins.splice(i, 1);
			events.push({ type: "pickup", x: m.x });
		}
	}
	if (input.drop && m.dropTimer <= 0 && m.stun <= 0 && (s.focus || !m.dropPrev)) {
		m.dropTimer = COIN_RATE;
		payFocus(s, events, rng);
	}
	m.dropPrev = input.drop;
}

function payFocus(s: KingdomState, events: KingdomEvent[], rng: Rng): void {
	const m = s.monarch;
	if (m.coins <= 0) return;
	const focus = s.focus ?? findFocus(s);
	m.dropping = 0.25;
	if (!focus) {
		// A coin on the ground: you can pick it up again, it is a way to carry nothing and to bait
		m.coins -= 1;
		s.coins.push({ id: s.nextId++, x: m.x + m.dir * 10, y: 22, vy: 60, age: 0 });
		events.push({ type: "coin", x: m.x });
		return;
	}
	m.coins -= 1;
	s.stats.coinsSpent += 1;
	if (focus.type === "plot") {
		const p = plotById(s, focus.id);
		p.paid += 1;
		p.flash = 0.35;
		events.push({ type: "pay", x: p.x });
	} else if (focus.type === "vagrant") {
		const v = s.subjects.find((u) => u.id === focus.id);
		if (v) {
			v.kind = "peasant";
			v.tx = v.x > 0 ? 40 : -40;
			v.idle = 0;
			events.push({ type: "recruit", x: v.x });
		}
	} else {
		const st = s.stands[focus.id];
		st.paid += 1;
		events.push({ type: "pay", x: st.x });
		if (st.paid >= 1) {
			st.paid = 0;
			const peasant = s.subjects.find((v) => v.kind === "peasant" && !v.job);
			if (peasant) {
				st.stock -= 1;
				peasant.job = { type: "tool", stand: st.id };
				peasant.role = TOOL_OF[st.tool];
				peasant.tx = st.x;
			} else {
				// no peasant is free: the coin stays with the stand for the next one
				st.paid = 0;
				m.coins += 1;
				s.stats.coinsSpent -= 1;
			}
		}
	}
	void rng;
}

function stepFarms(s: KingdomState, dt: number, events: KingdomEvent[]): void {
	if (s.night) return;
	for (const p of s.plots) {
		if (p.kind !== "farm" || p.level === 0) continue;
		const farmers = s.subjects.filter((v) => v.kind === "farmer" && v.job?.type === "farm" && v.job.plot === p.id && Math.abs(v.x - p.x) < 40).length;
		if (farmers === 0) continue;
		p.timer -= dt * farmers;
		if (p.timer <= 0) {
			p.timer = 11 - p.level * 2;
			dropCoin(s, p.x + (Math.random() - 0.5) * 24);
			events.push({ type: "coin", x: p.x });
		}
	}
}

function stepStands(s: KingdomState, dt: number): void {
	for (const st of s.stands) {
		if (st.stock >= 2) continue;
		st.timer += dt;
		if (st.timer > 18) { st.timer = 0; st.stock += 1; }
	}
}

function nearestFreeWork(s: KingdomState, v: Subject): Plot | undefined {
	// builders take paid plots, oldest wins by distance
	let best: Plot | undefined;
	let bestD = Infinity;
	for (const p of s.plots) {
		if (!isVisible(s, p) || !isBuilding(p)) continue;
		const taken = s.subjects.some((u) => u !== v && u.kind === "builder" && u.job?.type === "build" && u.job.plot === p.id);
		if (taken && !(p.kind === "hall")) continue;
		const d = Math.abs(p.x - v.x);
		if (d < bestD) { bestD = d; best = p; }
	}
	return best;
}

function stepSubjects(s: KingdomState, dt: number, events: KingdomEvent[], rng: Rng): void {
	// vagrants arrive during the day
	s.vagrantTimer -= dt;
	if (s.vagrantTimer <= 0 && !s.night) {
		s.vagrantTimer = 9 + rng() * 8;
		const vagrants = s.subjects.filter((v) => v.kind === "vagrant").length;
		const cap = 3 + hallLevel(s) * 2;
		if (vagrants < cap) {
			const side = rng() < 0.5 ? -1 : 1;
			const v = addSubject(s, "vagrant", side * (1180 + rng() * 80));
			v.tx = side * (460 + rng() * 280);
		}
	}
	for (let i = s.subjects.length - 1; i >= 0; i--) {
		const v = s.subjects[i];
		v.hurt = Math.max(0, v.hurt - dt);
		if (v.kind === "vagrant") {
			wander(v, dt, rng, v.tx, 90, 34);
			continue;
		}
		assignJob(s, v);
		runJob(s, v, dt, events, rng);
	}
}

function wander(v: Subject, dt: number, rng: Rng, home: number, range: number, speed: number): void {
	v.idle -= dt;
	if (Math.abs(v.x - v.tx) < 3 || v.idle <= 0) {
		if (v.idle <= 0) {
			v.idle = 2 + rng() * 4;
			v.tx = home + (rng() - 0.5) * range * 2;
		}
	}
	moveTo(v, v.tx, speed, dt);
}

function moveTo(v: Subject, tx: number, speed: number, dt: number): boolean {
	const dx = tx - v.x;
	if (Math.abs(dx) < 2) { v.moving = false; return true; }
	v.dir = dx > 0 ? 1 : -1;
	v.moving = true;
	v.x += v.dir * Math.min(Math.abs(dx), speed * dt);
	return false;
}

function assignJob(s: KingdomState, v: Subject): void {
	if (v.job && v.job.type !== "repair") return;
	if (v.kind === "builder") {
		const work = nearestFreeWork(s, v);
		if (work) { v.job = { type: "build", plot: work.id }; return; }
		if (!v.job) {
			const wall = s.plots.find((p) => p.kind === "wall" && p.level > 0 && p.hp < WALL_HP[p.level] * 0.9);
			if (wall) v.job = { type: "repair", plot: wall.id };
		}
	} else if (v.kind === "archer") {
		const towers = s.plots.filter((p) => p.kind === "tower" && p.level > 0);
		for (const t of towers) {
			const manned = s.subjects.filter((u) => u.kind === "archer" && u.job?.type === "tower" && u.job.plot === t.id).length;
			if (manned < t.level) { v.job = { type: "tower", plot: t.id }; return; }
		}
	} else if (v.kind === "farmer") {
		for (const p of s.plots) {
			if (p.kind !== "farm" || p.level === 0) continue;
			const worked = s.subjects.filter((u) => u.kind === "farmer" && u.job?.type === "farm" && u.job.plot === p.id).length;
			if (worked < p.level) { v.job = { type: "farm", plot: p.id }; return; }
		}
	}
}

function runJob(s: KingdomState, v: Subject, dt: number, events: KingdomEvent[], rng: Rng): void {
	const job = v.job;
	const night = s.night;
	if (!job) {
		// idle at the fire; at night everyone is inside the walls
		const home = v.kind === "archer" ? (v.x < 0 ? -90 : 90) : v.x < 0 ? -60 : 60;
		v.idle -= dt;
		if (v.idle <= 0) { v.idle = 2 + rng() * 3; v.tx = home + (rng() - 0.5) * 70; }
		moveTo(v, v.tx, 38, dt);
		if (v.kind === "archer") {
			v.cooldown = Math.max(0, v.cooldown - dt);
			const target = v.cooldown <= 0 ? nearestGreedTo(s, v.x, 230) : undefined;
			if (target) {
				v.cooldown = 1.4;
				v.dir = target.x > v.x ? 1 : -1;
				shoot(s, v.x, 22, target, events);
			}
		}
		return;
	}
	if (job.type === "tool") {
		if (moveTo(v, s.stands[job.stand].x, 48, dt)) {
			const role = v.role ?? "peasant";
			v.kind = role;
			v.role = undefined;
			v.job = undefined;
			events.push({ type: "recruit", x: v.x });
		}
		return;
	}
	const p = plotById(s, job.plot);
	if (job.type === "build") {
		if (!isBuilding(p)) { v.job = undefined; return; }
		if (moveTo(v, p.x + (v.id % 2 ? -14 : 14), 54, dt)) {
			v.dir = p.x > v.x ? 1 : -1;
			const level = p.level;
			p.progress += dt;
			if (p.progress >= PLOT_WORK[p.kind][level]) {
				p.progress = 0;
				p.level += 1;
				p.paid = 0;
				p.flash = 0.9;
				if (p.kind === "wall") p.hp = WALL_HP[p.level];
				s.stats.built += 1;
				v.job = undefined;
				events.push({ type: "built", x: p.x });
			}
		}
		return;
	}
	if (job.type === "repair") {
		if (p.level === 0 || p.hp >= WALL_HP[p.level]) { v.job = undefined; return; }
		if (moveTo(v, p.x - Math.sign(p.x) * 16, 54, dt)) {
			p.hp = Math.min(WALL_HP[p.level], p.hp + dt * 10);
		}
		return;
	}
	if (job.type === "tower") {
		if (p.level === 0) { v.job = undefined; return; }
		const post = p.x + (v.id % 3 - 1) * 8;
		moveTo(v, post, 50, dt);
		v.cooldown = Math.max(0, v.cooldown - dt);
		if (v.cooldown <= 0) {
			const target = nearestGreedTo(s, p.x, 300 + p.level * 40);
			if (target) {
				v.cooldown = 1.15 - p.level * 0.12;
				v.dir = target.x > v.x ? 1 : -1;
				shoot(s, v.x, 52 + p.level * 18, target, events);
			}
		}
		return;
	}
	// farm
	if (p.level === 0) { v.job = undefined; return; }
	if (night) { moveTo(v, v.x < 0 ? -50 : 50, 50, dt); return; }
	if (Math.abs(v.x - p.x) > 20) moveTo(v, p.x + (v.id % 3 - 1) * 14, 48, dt);
	else v.moving = false;
}

function nearestGreedTo(s: KingdomState, x: number, range: number): Greed | undefined {
	let best: Greed | undefined;
	let bestD = range;
	for (const g of s.greed) {
		const d = Math.abs(g.x - x);
		if (d < bestD) { bestD = d; best = g; }
	}
	return best;
}

function shoot(s: KingdomState, x: number, y: number, target: Greed, events: KingdomEvent[]): void {
	const dir = target.x > x ? 1 : -1;
	const dist = Math.abs(target.x - x);
	const flight = Math.max(0.18, dist / 420);
	s.arrows.push({ id: s.nextId++, x, y, vx: dir * (dist / flight), vy: -(y - 14) / flight, target: target.id, dmg: 1 });
	events.push({ type: "arrow", x });
}

function stepArrows(s: KingdomState, dt: number, events: KingdomEvent[]): void {
	for (let i = s.arrows.length - 1; i >= 0; i--) {
		const a = s.arrows[i];
		a.x += a.vx * dt;
		a.y += a.vy * dt;
		const g = s.greed.find((u) => u.id === a.target);
		const reached = g ? Math.abs(g.x - a.x) < 10 || (a.vx > 0 ? a.x > g.x : a.x < g.x) : a.y <= 12;
		if (reached || a.y <= 2) {
			if (g && Math.abs(g.x - a.x) < 40) {
				g.hp -= a.dmg;
				g.hit = 0.2;
				g.stun = Math.max(g.stun, 0.1);
				if (g.hp <= 0) killGreed(s, g, events);
			}
			s.arrows.splice(i, 1);
		}
	}
}

function killGreed(s: KingdomState, g: Greed, events: KingdomEvent[]): void {
	s.greed = s.greed.filter((u) => u !== g);
	s.stats.kills += 1;
	events.push({ type: "kill", x: g.x });
	if (g.carry) { s.coins.push({ id: s.nextId++, x: g.x, y: 30, vy: 90, age: 0 }); }
}

function stepGreed(s: KingdomState, dt: number, events: KingdomEvent[], rng: Rng): void {
	const m = s.monarch;
	for (const g of [...s.greed]) {
		g.hit = Math.max(0, g.hit - dt);
		g.stun = Math.max(0, g.stun - dt);
		g.attack = Math.max(0, g.attack - dt);
		if (g.stun > 0) continue;
		// flight home with loot
		if (g.carry) {
			g.dir = g.x > 0 ? 1 : -1;
			g.x += g.dir * g.speed * 1.3 * dt;
			if (Math.abs(g.x) > PORTAL_X) s.greed = s.greed.filter((u) => u !== g);
			continue;
		}
		g.dir = g.x > 0 ? -1 : 1;
		// walls block everyone but floaters
		let blocked: Plot | undefined;
		if (g.kind !== "floater") {
			for (const p of s.plots) {
				if (p.kind !== "wall" || p.level === 0 || Math.sign(p.x) !== Math.sign(g.x)) continue;
				if (Math.abs(p.x) < Math.abs(g.x) && Math.abs(g.x) - Math.abs(p.x) < 18) { blocked = p; break; }
			}
		}
		if (blocked) {
			g.attack = 0.3;
			blocked.hp -= WALL_DAMAGE[g.kind] * dt;
			if (blocked.hp <= 0) {
				blocked.level -= 1;
				blocked.paid = 0;
				blocked.progress = 0;
				blocked.hp = WALL_HP[blocked.level];
				blocked.flash = 0.6;
				events.push({ type: "wallfall", x: blocked.x });
			}
			continue;
		}
		g.x += g.dir * g.speed * dt;
		// the monarch
		if (Math.abs(g.x - m.x) < 16 && m.hurt <= 0) {
			m.hurt = 1.4;
			m.stun = 0.5;
			g.stun = 0.4;
			if (m.coins > 0) {
				const lost = Math.min(m.coins, Math.max(3, Math.ceil(m.coins * 0.6)));
				m.coins -= lost;
				for (let i = 0; i < lost; i++) s.coins.push({ id: s.nextId++, x: m.x + (rng() - 0.5) * 70, y: 40 + rng() * 30, vy: 120 + rng() * 80, age: 0 });
				events.push({ type: "hit", x: m.x });
			} else {
				m.crown = false;
				s.over = true;
				events.push({ type: "crown", x: m.x });
				return;
			}
		}
		// subjects: a touch turns a peasant back into a vagrant
		for (const v of s.subjects) {
			if (v.kind === "vagrant" || v.hurt > 0 || Math.abs(g.x - v.x) > 12) continue;
			v.hurt = 1;
			v.kind = "vagrant";
			v.job = undefined;
			v.tx = v.x;
			g.carry = g.kind === "imp";
			events.push({ type: "hit", x: v.x });
			break;
		}
		// the fire: when the greed reaches it the hall burns down a level; a hall at its lowest is robbed instead
		if (Math.abs(g.x) < 20) {
			const hall = s.plots[0];
			hall.flash = 1;
			events.push({ type: "wallfall", x: 0 });
			if (hall.level > 1) {
				hall.level -= 1;
				hall.paid = 0;
				s.greed = s.greed.filter((u) => u !== g);
			} else {
				g.carry = true;
				for (const v of s.subjects) {
					if (v.kind !== "vagrant" && Math.abs(v.x) < 90) { v.kind = "vagrant"; v.job = undefined; v.tx = v.x; }
				}
			}
		}
	}
}

export function stateSummary(s: KingdomState): { day: number; coins: number; subjects: number; hall: number } {
	return { day: s.day, coins: s.monarch.coins, subjects: s.subjects.filter((v) => v.kind !== "vagrant").length, hall: hallLevel(s) };
}
