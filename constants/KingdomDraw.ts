import {
	KINGDOM_HALF_WORLD, PLOT_MAX_LEVEL, nextCost, PLOT_WORK, WALL_HP, hallLevel, isBuilding, isVisible, nightness,
	type Greed, type KingdomState, type Plot, type Subject,
} from "./Kingdom";

// What the Kingdom screen draws, as a flat list of sprites in world coordinates. Pure (no React), so it can be tested:
// wx is the world x of the sprite's foot, lift is how many art pixels above the ground the foot is.

export interface Draw {
	key: string;
	kind: "sheet" | "image";
	name: string;
	frame: number;
	wx: number;
	lift: number;
	/** Size of the art relative to the screen's art scale. */
	k: number;
	flip: boolean;
	opacity: number;
	z: number;
}

export const PORTAL_WORLD_X = 1500;
/** Height of the archers' platform above the ground for tower levels 0..3. */
export const TOWER_LIFT = [0, 50, 78, 92] as const;
const GREED_SCALE = { imp: 1, brute: 1.55, floater: 0.9, breeder: 2.5 } as const;

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export function mix(a: string, b: string, k: number): string {
	const x = hex(a);
	const y = hex(b);
	const c = x.map((v, i) => Math.round(v + (y[i] - v) * Math.max(0, Math.min(1, k))));
	return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

// Sky keyframes over the day (0 dawn .. 1 dawn again)
const SKY: { t: number; top: string; bottom: string }[] = [
	{ t: 0, top: "#3d4c8c", bottom: "#f2a06c" },
	{ t: 0.1, top: "#6aaef0", bottom: "#ffe3b0" },
	{ t: 0.45, top: "#58a4ee", bottom: "#cfeaff" },
	{ t: 0.58, top: "#6a8fd8", bottom: "#ffd29a" },
	{ t: 0.66, top: "#7a4f9c", bottom: "#ff8a52" },
	{ t: 0.74, top: "#1b1f4e", bottom: "#4a3470" },
	{ t: 0.86, top: "#080c26", bottom: "#1c2354" },
	{ t: 0.95, top: "#0c1232", bottom: "#2a2e68" },
	{ t: 1, top: "#3d4c8c", bottom: "#f2a06c" },
];
export function skyColors(time: number): { top: string; bottom: string } {
	const t = ((time % 1) + 1) % 1;
	for (let i = 1; i < SKY.length; i++) {
		if (t <= SKY[i].t) {
			const a = SKY[i - 1];
			const b = SKY[i];
			const k = (t - a.t) / (b.t - a.t);
			return { top: mix(a.top, b.top, k), bottom: mix(a.bottom, b.bottom, k) };
		}
	}
	return { top: SKY[0].top, bottom: SKY[0].bottom };
}

/** How dark the whole scene is drawn, 0 (day) to 1 (deep night). */
export function darkness(s: KingdomState): number {
	return Math.min(1, nightness(s) * 1.05);
}

export function hash(n: number): number {
	const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return x - Math.floor(x);
}

const frameOf = (t: number, fps: number) => Math.floor(t * fps);

function plotDraws(s: KingdomState, t: number, p: Plot, out: Draw[]): void {
	if (!isVisible(s, p)) return;
	const max = PLOT_MAX_LEVEL[p.kind];
	const building = isBuilding(p);
	const base = `plot${p.id}`;
	const imageName = (level: number): string => {
		if (p.kind === "hall") return `hall${level}`;
		if (p.kind === "farm") return "farm";
		return `${p.kind}${level}`;
	};
	const farmK = p.kind === "farm" && p.level >= 2 ? 1.35 : 1;
	if (p.level > 0) {
		const hpRatio = p.kind === "wall" ? Math.max(0.3, p.hp / WALL_HP[p.level]) : 1;
		out.push({ key: base, kind: "image", name: imageName(p.level), frame: 0, wx: p.x, lift: 0, k: farmK, flip: false, opacity: 0.55 + hpRatio * 0.45, z: p.kind === "farm" ? 8 : p.kind === "hall" ? 9 : 10 });
	}
	if (p.level < max && (p.level === 0 || building)) {
		// the blueprint of the next level: faint while it is being paid for, firmer as the builders work
		const cost = nextCost(p) || 1;
		const work = PLOT_WORK[p.kind][p.level] || 1;
		const opacity = building ? 0.4 + 0.5 * Math.min(1, p.progress / work) : 0.3 + 0.4 * Math.min(1, p.paid / cost);
		out.push({ key: `${base}n`, kind: "image", name: imageName(p.level + 1), frame: 0, wx: p.x, lift: 0, k: 1, flip: false, opacity, z: 12 });
	}
	if (p.level === 0 && !building) {
		// a coin hovering over an empty site tells the rider that something can be built here
		out.push({ key: `${base}c`, kind: "image", name: "coin", frame: 0, wx: p.x, lift: 6 + Math.sin(t * 3 + p.id) * 2.5, k: 0.8, flip: false, opacity: 0.95, z: 13 });
	}
}

/** Height in art pixels of what stands on a plot (or of the blueprint of its first level). */
export function plotHeight(p: Plot): number {
	const level = Math.max(1, p.level + (p.level < PLOT_MAX_LEVEL[p.kind] && isBuilding(p) ? 1 : 0));
	const heights: Record<string, readonly number[]> = { hall: [0, 64, 96, 128], wall: [0, 64, 80, 96], tower: [0, 112, 128, 128], farm: [0, 48, 48, 0] };
	return heights[p.kind][Math.min(level, 3)] || 48;
}

function subjectLook(s: KingdomState, v: Subject, t: number): { name: string; frame: number; k: number; lift: number } {
	let base: string = v.kind;
	let k = 1;
	if (v.kind === "vagrant") k = 0.44;
	let anim = v.moving ? "walk" : "idle";
	let lift = 0;
	if (v.kind === "builder" && v.job?.type === "build" && !v.moving) anim = "attack";
	if (v.kind === "builder" && v.job?.type === "repair" && !v.moving) anim = "attack";
	if (v.kind === "archer" && v.job?.type === "tower") {
		const tower = s.plots[v.job.plot];
		if (tower && Math.abs(v.x - tower.x) < 18) lift = TOWER_LIFT[tower.level] ?? 0;
		if (v.cooldown > 0.6) anim = "attack";
	}
	if (v.kind === "farmer" && v.job?.type === "farm" && !v.moving) anim = "idle";
	const fps = anim === "walk" ? 9 : anim === "attack" ? 12 : 5;
	const sheetName = `${base}-${anim}`;
	return { name: sheetName, frame: frameOf(t + v.id * 0.37, fps), k, lift };
}

function greedDraws(g: Greed, t: number, out: Draw[]): void {
	const k = GREED_SCALE[g.kind];
	const attacking = g.attack > 0;
	out.push({
		key: `g${g.id}`, kind: "sheet", name: attacking ? "greed-attack" : "greed-walk", frame: frameOf(t + g.id, attacking ? 12 : 8), wx: g.x,
		lift: g.kind === "floater" ? 26 + Math.sin(t * 4 + g.id) * 5 : 0, k, flip: g.dir < 0,
		opacity: g.hit > 0 ? 0.55 : 1, z: 25,
	});
}

export function buildDraws(s: KingdomState, t: number, left: number, right: number): Draw[] {
	const out: Draw[] = [];
	const inView = (x: number, pad = 90) => x > left - pad && x < right + pad;
	for (const p of s.plots) if (inView(p.x, 110)) plotDraws(s, t, p, out);
	for (const st of s.stands) if (inView(st.x)) out.push({ key: `st${st.id}`, kind: "image", name: `stand-${st.tool}`, frame: 0, wx: st.x, lift: 0, k: 1, flip: false, opacity: st.stock > 0 ? 1 : 0.45, z: 11 });
	for (const side of [-1, 1]) if (inView(side * PORTAL_WORLD_X, 140)) out.push({ key: `portal${side}`, kind: "image", name: "portal", frame: 0, wx: side * PORTAL_WORLD_X, lift: 0, k: 1.1, flip: side > 0, opacity: 1, z: 9 });
	for (const v of s.subjects) {
		if (!inView(v.x)) continue;
		const look = subjectLook(s, v, t);
		out.push({ key: `s${v.id}`, kind: "sheet", name: look.name, frame: look.frame, wx: v.x, lift: look.lift, k: look.k, flip: v.dir < 0, opacity: v.hurt > 0 ? 0.6 : 1, z: 20 + (v.id % 5) * 0.1 });
	}
	for (const g of s.greed) if (inView(g.x)) greedDraws(g, t, out);
	for (const c of s.coins) if (inView(c.x)) out.push({ key: `c${c.id}`, kind: "image", name: "coin", frame: 0, wx: c.x, lift: c.y > 0 ? c.y * 0.35 : 0, k: 0.6, flip: false, opacity: 1, z: 15 });
	const m = s.monarch;
	const moving = m.moving && m.stun <= 0;
	const sheet = moving ? (m.sprint ? "monarch-run" : "monarch-walk") : "monarch-idle";
	const fps = moving ? (m.sprint ? 15 : 9) : 6;
	out.push({ key: "monarch", kind: "sheet", name: sheet, frame: frameOf(t, fps), wx: m.x, lift: 0, k: 1, flip: m.dir < 0, opacity: m.hurt > 0 && Math.floor(t * 14) % 2 === 0 ? 0.35 : 1, z: 30 });
	out.sort((a, b) => a.z - b.z);
	return out;
}

export function worldLimit(): number {
	return KINGDOM_HALF_WORLD + 140;
}
export const hallArt = (s: KingdomState) => `hall${hallLevel(s)}`;
