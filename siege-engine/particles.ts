import type { ArtId } from "./brush";
import { SIEGE_CONFIG } from "./config";
import type { Season } from "./scenery";
import type { Gait } from "./sim";

// Sparks, dust, fireflies and weather, in sixths of a cell of the world, stepped by the fixed clock. The engine puts them on the grid.

/** A speck is a square of `w` x `h`; with `art` it is a drawn strip instead (siege-engine/brush.ts), its middle at the place, played once over its life. */
export type Speck = { x: number; y: number; vx: number; vy: number; age: number; life: number; w: number; h: number; color: number; alpha: number; art?: ArtId; /** looks to the left */ flip?: boolean; /** quarter turns, clockwise */ turn?: 0 | 1 | 2 | 3; /** whole pixels of the grid off its place, for the parts of a small thing drawn of several */ dx?: number; dy?: number; /** `w` and `h` are pixels of the grid */ exact?: boolean };
/** Where a list is drawn: lit by the lamps, shining by itself, or in front of everything. */
export type Air = { dust: Speck[]; glow: Speck[]; front: Speck[] };
export type AirInput = {
	dt: number; time: number; /** left edge of the view */ left: number; width: number; /** of the whole picture */ height?: number; ground: number;
	day: number; dark: boolean; season: Season; weather: "clear" | "rain" | "snow"; wind: number; cave: boolean;
	fires: { x: number; y: number; rate: number }[];
	/** the rider's horse; `speed` signed, cells a second */
	hoof?: { x: number; speed: number; /** turns of its legs */ turns: number; gait: Gait; /** where he looks */ way?: 1 | -1 };
	/** the horse is spent: it breathes hard; `x` in sixths of a cell */
	breath?: { x: number; way: 1 | -1; moving: boolean };
	/** fireflies do not come out under a blood moon */
	blood?: boolean;
	/** how deep in the wood the middle of the view is, 0..1 */
	wood?: number;
	/** Nearest visible crown ahead, in sixths. Null when the road is clear. */
	crown?: { x: number; y: number } | null;
	wet?: number;
};
/** soft gold-green of a firefly */
const FIREFLIES = [0xd8e86a, 0xc2e064, 0x9fd45a];
/** birds in a flock never number more; a flock is not followed by another sooner than this, s */
const FLOCK_MOST = 4, FLOCK_REST = 14;
const alive = (list: Speck[]) => list.filter((s) => s.age < s.life);
const EMBERS = [0xfff0a0, 0xffc24a, 0xff8a2a, 0xe0521c];
const LEAVES: Record<Season, number[]> = { spring: [0xf6c6d8, 0xfbe4ec], summer: [0x7fae4a, 0xa8c65a], autumn: [0xd9822b, 0xb9502a, 0xe0b040], winter: [] };

export class Particles {
	private sparks: Speck[] = [];
	private dust: Speck[] = [];
	private drops: (Speck & { deep: number })[] = [];
	private floats: (Speck & { seed: number })[] = [];
	private flies: (Speck & { seed: number })[] = [];
	private flyIn = 0;
	private birds: (Speck & { seed: number; t: number })[] = [];
	private flockRest = 0;
	private ridden = 0;
	/** where a flock burst out of the crowns in this step, sixths; else null */
	flushed: number | null = null;
	private leaves: (Speck & { seed: number })[] = [];
	private rain = 0;
	private owed = 0;
	private puffs: Speck[] = [];
	private gold: Speck[] = [];
	private pace = 0;
	private spent = 0;
	private lastSpeed = 0;
	private braked = 0;
	private way = 0;
	constructor(private random: () => number = Math.random) {}

	step(i: AirInput) {
		const C = SIEGE_CONFIG.particles, r = this.random;
		const inView = (x: number, margin = 12) => i.left - margin + ((((x - i.left + margin) % (i.width + 2 * margin)) + i.width + 2 * margin) % (i.width + 2 * margin));
		for (const fire of i.fires) {
			if (r() > fire.rate * C.embersPerSecond * i.dt || this.sparks.length > C.max / 3) continue;
			this.sparks.push({ x: fire.x + (r() - 0.5) * 5, y: fire.y, vx: (r() - 0.5) * 8, vy: -14 - r() * 22, age: 0, life: 0.9 + r() * 1.3, w: 1, h: 1, color: EMBERS[0], alpha: 1 });
		}
		for (const s of this.sparks) {
			s.age += i.dt;
			s.vx += (i.wind * 16 - s.vx * 0.6) * i.dt + Math.sin(i.time * 6 + s.y * 0.4) * 9 * i.dt;
			s.vy *= 1 - 0.45 * i.dt;
			s.x += s.vx * i.dt;
			s.y += s.vy * i.dt;
			const k = s.age / s.life;
			// it cools and winks out; a pixel is never half there
			s.color = EMBERS[Math.min(3, Math.floor(k * 4))];
			s.alpha = k < 0.75 || Math.floor(s.age * 14) % 2 ? 1 : 0;
		}
		this.sparks = this.sparks.filter((s) => s.age < s.life);

		if (i.hoof) this.hooves(i, i.hoof);
		else this.lastSpeed = 0;
		this.breathe(i);
		if (i.weather === "clear" && i.crown && (i.wet ?? 0) > .1 && this.dust.length < 90 && r() < i.dt * 2)
			this.dust.push({ x: i.crown.x + (r() - .5) * 26, y: i.crown.y, vx: i.wind * 5, vy: 48, age: 0, life: Math.max(.1, (i.ground - i.crown.y) / 70), w: 1, h: 2, color: 0xb1d0d8, alpha: .7 });
		for (const list of [this.puffs, this.gold]) for (const p of list) {
			p.age += i.dt;
			if (list === this.gold) p.vy += 60 * i.dt;
			p.x += p.vx * i.dt;
			p.y += p.vy * i.dt;
			p.alpha = p.age < 0 ? 0 : 1;
		}
		this.puffs = alive(this.puffs);
		this.gold = alive(this.gold);
		for (const d of this.dust) {
			d.age += i.dt;
			d.vy += 26 * i.dt;
			d.x += d.vx * i.dt;
			d.y = Math.min(i.ground, d.y + d.vy * i.dt);
			d.alpha = d.age < 0 ? 0 : 1;
			if (d.w > 1 && !d.art && d.age > d.life * 0.6) d.w = 1;
		}
		this.dust = alive(this.dust);

		// weather comes on gently
		this.rain += ((i.weather === "clear" || i.cave ? 0 : 1) - this.rain) * Math.min(1, i.dt * 0.8);
		const snow = i.weather === "snow", high = i.height ?? 270;
		const count = i.cave ? 0 : Math.round((snow ? C.snow : C.rain) * this.rain);
		while (this.drops.length < count) this.drops.push({ x: i.left + r() * i.width, y: r() * high, vx: 0, vy: 0, age: r() * 9, life: 0, w: 1, h: 1, color: 0xffffff, alpha: 1, deep: r() });
		if (this.drops.length > count) this.drops.length = count;
		for (const d of this.drops) {
			d.age += i.dt;
			const near = 0.5 + d.deep * 0.7;
			d.vy = (snow ? C.snowSpeed : C.rainSpeed) * near;
			d.vx = snow ? i.wind * 12 + Math.sin(d.age * 1.4 + d.deep * 20) * 7 : d.vy * 0.2 * (0.6 + i.wind);
			d.x += d.vx * i.dt;
			d.y += d.vy * i.dt;
			if (d.y > high + 2) { d.y = -6; d.x = i.left + r() * i.width; }
			d.x = inView(d.x);
			d.w = snow && d.deep > 0.78 ? 2 : 1;
			d.h = snow ? d.w : 4 + Math.round(d.deep * 8);
			d.color = snow ? 0xf2f7ff : i.day > 0.5 ? 0xe4f0fb : 0xb4cdec;
			d.alpha = snow ? 0.45 + d.deep * 0.5 : 0.24 + d.deep * 0.4;
		}

		this.flock(i);
		this.fireflies(i);
		this.shed(i);

		const wanted = i.cave || i.blood || i.dark ? 0 : C.motes;
		while (this.floats.length < wanted) this.floats.push({ x: i.left + r() * i.width, y: i.ground - 4 - r() * 60, vx: 0, vy: 0, age: r() * 20, life: 0, w: 1, h: 1, color: 0, alpha: 0, seed: r() });
		if (this.floats.length > wanted) this.floats.length = wanted;
		for (const f of this.floats) {
			f.age += i.dt;
			const s = f.seed * 40;
			f.x = inView(f.x + (Math.sin(f.age * 0.7 + s) * 6 + i.wind * 5) * i.dt);
			f.y += Math.cos(f.age * 0.9 + s * 2) * 5 * i.dt;
			f.y = Math.max(i.ground - 90, Math.min(i.ground - 3, f.y));
			f.color = 0xfff3cc;
			f.alpha = Math.sin(f.age * 0.6 + s) > 0.55 ? 0.5 * i.day : 0;
		}

		const colors = LEAVES[i.season];
		const falling = i.cave || !colors.length ? 0 : i.season === "autumn" ? C.leaves : Math.round(C.leaves / 3);
		while (this.leaves.length < falling) this.leaves.push({ x: i.left + r() * i.width, y: r() * i.ground, vx: 0, vy: 0, age: r() * 9, life: 0, w: 2, h: 1, color: 0, alpha: 1, seed: r() });
		if (this.leaves.length > falling) this.leaves.length = falling;
		for (const l of this.leaves) {
			l.age += i.dt;
			l.x = inView(l.x + (8 + i.wind * 18 + Math.sin(l.age * 2.2 + l.seed * 9) * 12) * i.dt);
			l.y += (9 + l.seed * 7 + Math.cos(l.age * 4.4 + l.seed * 9) * 6) * i.dt;
			if (l.y > i.ground) { l.y = i.ground - 60 - r() * 50; l.x = i.left + r() * i.width; }
			l.color = colors[Math.floor(l.seed * colors.length)];
			// a leaf turning over: wide, then on its edge
			l.w = Math.sin(l.age * 5 + l.seed * 20) > 0 ? 2 : 1;
		}
	}

	/** Fireflies: the whole night, and fewer in the deep wood at dusk and even under thick crowns at noon. They come and go one by one. */
	private fireflies(i: AirInput) {
		const C = SIEGE_CONFIG.particles, r = this.random, deep = (i.wood ?? 0) > 0.55;
		if (i.cave || i.blood || i.season === "winter") { this.flies.length = 0; return; }
		const wanted = i.dark ? C.fireflies : deep ? (i.day < 0.7 ? 10 : 5) : 0;
		// a picture that opens on the night has them already
		const born = () => this.flies.push({ x: i.left + r() * i.width, y: i.ground - 4 - r() * 40, vx: 0, vy: 0, age: r() * 20, life: 0, w: 1, h: 1, color: 0, alpha: 0, seed: r() });
		this.flyIn -= i.dt;
		if (!this.flies.length && i.dark) while (this.flies.length < wanted) born();
		else if (this.flies.length !== wanted && this.flyIn <= 0) {
			this.flyIn = 0.3;
			if (this.flies.length < wanted) born();
			else this.flies.pop();
		}
		const span = i.width + 24;
		for (const f of this.flies) {
			f.age += i.dt;
			const s = f.seed * 40;
			// A damped offset returns to the same drifting patch after a rider passes.
			const dx = i.hoof ? f.x - i.hoof.x : Infinity;
			const flee = i.hoof && i.hoof.gait !== "idle" ? Math.max(0, 1 - Math.abs(dx) / 26) : 0;
			const offset = f.vx;
			f.vx += (flee * (dx < 0 ? -15 : 15) - offset) * Math.min(1, i.dt * (flee ? 9 : 1.7));
			f.x += f.vx - offset + Math.sin(f.age * 0.5 + s) * 4 * i.dt;
			f.x = i.left - 12 + ((((f.x - i.left + 12) % span) + span) % span);
			f.y = Math.max(i.ground - 46, Math.min(i.ground - 3, f.y + Math.cos(f.age * 0.7 + s * 2) * 3.5 * i.dt));
			f.color = FIREFLIES[Math.floor(f.seed * FIREFLIES.length)];
			const glow = Math.sin(f.age * 1.6 + s);
			f.alpha = glow > 0.7 ? 1 : glow > 0.35 ? 0.6 : glow > 0.05 ? 0.3 : 0;
		}
	}

	/** A rider going fast through the wood by day puts up the birds: a few of them, out of the crowns ahead, up and away in a loose fan. */
	private flock(i: AirInput) {
		const r = this.random, h = i.hoof;
		this.flushed = null;
		this.flockRest = Math.max(0, this.flockRest - i.dt);
		for (const b of this.birds) {
			b.t += i.dt;
			if (b.t < 0) continue;
			const glide = b.t > .55 && Math.sin(b.t * 4 + b.seed * 9) > .45;
			const far = b.seed > .68;
			b.alpha = far ? Math.max(0, 1 - b.t / 2.4) : 1;
			b.vy += ((glide ? 3 : -18 - b.seed * 14) - b.vy) * i.dt * 3;
			b.x += (b.vx * (far ? .62 : 1) + i.wind * 6) * i.dt;
			b.y += b.vy * i.dt;
			b.age = glide ? .32 : (b.age + i.dt * (b.t < .48 ? 7.5 : 4.2 + b.seed * 1.6)) % 1;
		}
		if (this.birds.length) this.birds = this.birds.filter((b) => (b.seed <= .68 || b.t < 2.4) && b.y > -8 && b.x > i.left - 60 && b.x < i.left + i.width + 60 && b.t < 9);
		const speed = h ? Math.abs(h.speed) : 0;
		if (!h || speed > 60 || (h.gait !== "trot" && h.gait !== "gallop")) return;
		if (i.cave || i.blood || i.weather !== "clear" || i.day < 0.7 || (i.wood ?? 0) <= 0.4) return;
		this.ridden += speed * i.dt;
		if (this.ridden < 20) return;
		this.ridden = 0;
		if (i.crown === null || this.flockRest || r() >= (i.season === "winter" ? 1 / 9 : 1 / 3)) return;
		this.flockRest = FLOCK_REST;
		const way = Math.sign(h.speed), x = i.crown?.x ?? h.x + way * (45 + r() * 45), high = i.crown ? i.ground - i.crown.y : 70 + r() * 30;
		let delay = 0;
		const color = i.day > 0.85 ? 0x3a3f4c : 0x4a3438;
		for (let n = 2 + Math.floor(r() * 3); n > 0 && this.birds.length < FLOCK_MOST; n--) {
			this.birds.push({ x: x + (r() - 0.5) * 18, y: i.ground - high - r() * 10, vx: way * (8 + r() * 62) - (r() < 0.25 ? way * 30 : 0), vy: -(26 + r() * 30), age: 0, life: 1, w: 1, h: 1, color, alpha: delay ? 0 : 1, art: "bird", flip: false, seed: r(), t: -delay });
			delay += .05 + r() * .13;
		}
		for (const b of this.birds) b.flip = b.vx < 0;
		const leaves = LEAVES[i.season].length ? LEAVES[i.season] : [0x8a6a4a];
		for (let n = 4 + Math.floor(r() * 3); n > 0; n--)
			this.dust.push({ x: x + (r() - 0.5) * 24, y: i.ground - high + r() * 16, vx: (r() - 0.5) * 18, vy: -r() * 8, age: 0, life: 1.8 + r(), w: 1, h: 1, color: leaves[Math.floor(r() * leaves.length)], alpha: 1, art: "leaf" });
		this.flushed = x;
	}

	/** A gust in the deep wood shakes a few more leaves down, hardly any before autumn. */
	private shed(i: AirInput) {
		const r = this.random, colors = LEAVES[i.season];
		if (i.cave || !colors.length || (i.wood ?? 0) <= 0.4 || Math.abs(i.wind) <= 0.45) return;
		if (r() >= (i.season === "autumn" ? 1.6 : 0.25) * i.dt || this.dust.length >= 90) return;
		this.dust.push({ x: i.left + r() * i.width, y: i.ground - 70 - r() * 40, vx: i.wind * 14, vy: 0, age: 0, life: 3, w: 1, h: 1, color: colors[Math.floor(r() * colors.length)], alpha: 1, art: "leaf" });
	}

	/** Dust in pairs of footfalls, and a burst thrown forward when he pulls up. */
	private hooves(i: AirInput, h: NonNullable<AirInput["hoof"]>) {
		const C = SIEGE_CONFIG.hero, r = this.random;
		const speed = Math.abs(h.speed), before = this.lastSpeed;
		// a jump of the rules is not a ride
		if (speed > 60) { this.lastSpeed = 0; return; }
		this.lastSpeed = h.speed;
		this.braked = Math.max(0, this.braked - i.dt);
		const wet = !i.cave && i.season !== "winter" && (i.weather === "rain" || (i.wet ?? 0) > .4);
		const color = wet ? 0xa5c3d0 : i.season === "winter" || i.weather === "snow" ? 0xe8f0fa : i.cave ? 0x6d5a78 : 0xb59a72;
		const speck = (x: number, vx: number, vy: number, life: number, w: number) => this.dust.push({ x, y: i.ground - 1, vx, vy, age: 0, life, w, h: 1, color, alpha: 1 });
		/** a clod turned up by a hoof, and the dust that rolls after it */
		const roll = (x: number, vx: number, art: ArtId, life: number) => this.puffs.push({ x, y: i.ground, vx, vy: 0, age: 0, life, w: 1, h: 1, color, alpha: 1, art, flip: vx < 0 });
		const fall = Math.floor(h.turns * 2);
		if (fall !== this.pace && (h.gait === "trot" || h.gait === "gallop")) {
			const way = -Math.sign(h.speed);
			for (let n = h.gait === "gallop" ? 3 : 1; n > 0; n--) speck(h.x + way * (4 + r() * 8), way * (4 + r() * 10), -5 - r() * 9, 0.4 + r() * 0.4, r() < 0.4 ? 2 : 1);
			if (wet) speck(h.x + way * 6, way * 12, -22, .28, 1);
			else if (h.gait === "gallop") roll(h.x + way * (7 + r() * 5), way * (8 + r() * 8), r() < 0.5 ? "scuff7" : "scuff12", 0.42 + r() * 0.14);
		}
		this.pace = fall;
		// he wheels round on the spot: a scrape of earth from under the hooves covers the turn
		if (h.way && this.way && h.way !== this.way && !this.braked)
			for (let n = 5 + Math.floor(r() * 3); n > 0; n--) speck(h.x - h.way * (2 + r() * 9), -h.way * (6 + r() * 20), -5 - r() * 11, 0.3 + r() * 0.3, r() < 0.4 ? 2 : 1);
		if (h.way) this.way = h.way;
		if (wet || this.braked || Math.abs(before) <= C.gallopFrom - 0.4) return;
		if (h.speed * before > 0 && (Math.abs(before) - speed) / i.dt <= 20) return;
		this.braked = 0.6;
		const way = Math.sign(before);
		roll(h.x + way * 9, way * 26, "scuff20", 0.6);
		roll(h.x + way * 3, way * 14, "scuff12", 0.5);
		for (let n = 8 + Math.floor(r() * 3); n > 0; n--) speck(h.x + way * (6 + r() * 8), way * (10 + r() * 30), -6 - r() * 16, 0.35 + r() * 0.35, r() < 0.5 ? 2 : 1);
	}

	private breathe(i: AirInput) {
		const b = i.breath, r = this.random;
		if (!b) { this.spent = 0; return; }
		this.spent += i.dt;
		if (this.spent < (b.moving ? 0.9 : 1.3)) return;
		this.spent = 0;
		// one curl out of the nostrils that opens and breaks into dots
		this.puffs.push({ x: b.x + b.way * 21, y: i.ground - 23 + (r() - 0.5) * 2, vx: b.way * (7 + r() * 2), vy: -2, age: 0, life: 0.8, w: 1, h: 1, color: 0xdfe6ee, alpha: 1, art: "curl", flip: b.way < 0 });
	}

	/** Gold flashing off a coin, or chips off a hammer. */
	burst(x: number, y: number, count: number) {
		const r = this.random;
		for (let n = 0; n < count && this.gold.length < 60; n++)
			this.gold.push({ x, y, vx: (r() - 0.5) * 36, vy: -10 - r() * 18, age: 0, life: 0.35, w: 1, h: 1, color: r() < 0.3 ? 0xfff0a0 : 0xffc83a, alpha: 1 });
	}

	/** Chips fly from under the axe, splinters and a spark from under the hammer. */
	chips(x: number, y: number, count: number, kind: "build" | "chop") {
		const r = this.random, colors = kind === "chop" ? [0xe2bd84, 0xc4935a, 0x8a5c36] : [0xd9b078, 0x9a6b40];
		for (let n = 0; n < count && this.dust.length < 90; n++)
			this.dust.push({ x, y, vx: (r() - 0.5) * 44, vy: -14 - r() * 16, age: 0, life: 0.7 + r() * 0.4, w: r() < 0.4 ? 2 : 1, h: 1, color: colors[Math.floor(r() * colors.length)], alpha: 1, ...(r() < 0.4 ? { art: "chip" as const } : {}) });
		if (kind === "build") this.burst(x, y, 1);
	}
	/** A short cloud of gold round somebody who takes up his tool. */
	sparkle(x: number, ground: number) {
		const r = this.random;
		for (let n = 0; n < 18; n++) {
			const turn = (n / 18) * Math.PI * 2, far = 5 + r() * 5;
			this.gold.push({ x: x + Math.cos(turn) * far, y: ground - 10 + Math.sin(turn) * far * 1.1, vx: Math.cos(turn) * 9, vy: Math.sin(turn) * 9 - 24, age: 0, life: 0.55 + r() * 0.35, w: 1, h: 1, color: n % 4 ? 0xffc83a : 0xfff6c0, alpha: 1, ...(n % 3 ? {} : { art: "glint2" as const }) });
		}
	}
	/** Dust along the foot of what is being built. */
	cloud(x: number, ground: number, width: number, wait = 0) {
		const r = this.random;
		for (let n = 0; n < 14; n++) {
			const at = (r() - 0.5) * width, art = (["scuff7", "scuff12", "scuff12", "scuff20"] as const)[Math.floor(r() * 4)];
			this.puffs.push({ x: x + at, y: ground, vx: Math.sign(at) * (4 + r() * 9), vy: 0, age: -wait - r() * 0.12, life: 0.6 + r() * 0.5, w: 1, h: 1, color: r() < 0.5 ? 0xd9c7a2 : 0xb9a47e, alpha: 0, art, flip: at < 0 });
		}
	}
	/** A tree goes over: its leaves come off along the whole crown and drift down to the grass. */
	foliage(x: number, ground: number, high: number, way: 1 | -1, season: Season) {
		const r = this.random, colors = season === "winter" ? [0xf2f7ff, 0xc9d8ea] : season === "autumn" ? [0xd9822b, 0xb9502a, 0xe0b040] : [0x7fae4a, 0x5d8c3e, 0xa8c65a];
		for (let n = 0; n < 46; n++) {
			// from the ground up the crown lies further and further to the side it falls
			const up = 0.35 + 0.65 * r();
			this.dust.push({ x: x + way * up * high * (0.35 + 0.6 * r()) + (r() - 0.5) * 10, y: ground - up * high * (0.15 + 0.6 * r()), vx: way * (4 + r() * 18) + (r() - 0.5) * 16, vy: -16 + r() * 14, age: -r() * 0.35, life: 1.3 + r() * 1.1, w: 1, h: 1, color: colors[Math.floor(r() * colors.length)], alpha: 0, ...(r() < 0.6 ? { art: "leaf" as const } : {}) });
		}
		// the dust comes when it strikes the road, not when it begins to lean
		this.cloud(x + way * high * 0.5, ground, high * 0.8, 0.72);
	}

	get air(): Air {
		return { dust: [...this.dust.filter((d) => d.age >= 0), ...this.leaves, ...this.puffs.filter((p) => p.age >= 0), ...this.birds], glow: [...this.sparks, ...this.floats, ...this.flies, ...this.gold], front: this.drops };
	}
}
