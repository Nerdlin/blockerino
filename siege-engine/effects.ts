import type { SiegeFx } from "./fx";
import type { Speck } from "./particles";
import type { Season } from "./scenery";

// What the blows, the beasts and the weather throw about: rubble, slime, splashes, rings of rain on the water, smoke of the
// chimneys. Every list is made once and used round and round, so a battle allocates nothing; a spent speck has alpha 0.
// Places are virtual pixels, x in the world, y on the screen.

export const EFFECT_POOLS = { dust: 360, glow: 160, rings: 40, splashes: 12, leap: 64, chimneys: 8, puffs: 5 } as const;
/** a ring is at most two ends and two arcs */
const RING_PARTS = 4;
/** seconds of a ring's three steps */
const RING_LIFE = 0.36;
const RINGS_PER_SECOND = 75;
/** seconds between two puffs of one chimney, and how long a puff lasts */
const PUFF_EVERY = 0.75, PUFF_LIFE = 3.4;
export const BLAST_SECONDS = 1.7;

/** A speck with a fall of its own: gravity, the air's drag, the floor it lands on. */
export type Bit = Speck & {
	g: number; drag: number; floor: number;
	/** share of the fall it comes back up with; below 0 it is gone when it lands */ bounce: number;
	/** full strength */ peak: number;
};

export type EffectStage = {
	/** rows of the ground and of the water's edge (null: no water here) */ ground: number; line: number | null;
	season: Season; snow: boolean;
};
export type EffectStep = {
	dt: number; time: number; left: number; width: number; height: number; line: number | null; wind: number;
	/** rain on open water */ rain: boolean; night: boolean;
	/** tops of the chimneys in view, screen pixels */ chimneys: readonly { x: number; y: number }[]; chimneyCount: number;
};
export type Blast = { x: number; y: number; dir: 1 | -1; age: number; on: boolean };

const bit = (): Bit => ({ x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 0, w: 1, h: 1, color: 0xffffff, alpha: 0, g: 0, drag: 0, floor: 1e9, bounce: 0, peak: 1 });
const bits = (n: number) => Array.from({ length: n }, bit);

/** body, the lit side, the shaded one */
const ROCK = [[0x8a8278, 0xcac2b4, 0x46404a], [0x756e84, 0xb4aec0, 0x383448], [0x8c7660, 0xc8ae8a, 0x4a3a34]];
const DUST = [0xb9a98a, 0x9d8f78, 0xcdbf9e];
const WOOD = [0xe2bd84, 0xc4935a, 0x8a5c36, 0x6a4228];
// more blue than the purple wanted: the warm hours push it back
const SLIME = [0x6a3cc8, 0x8e62f0, 0x42248a, 0xbc98ff];
const WATERDROP = [0xcfe6f6, 0x9cc4e2, 0xf2fbff];
const GOLD = [0xfff6d0, 0xffe08a, 0xf2b63c];
const FLAME = [0xfff0b0, 0xffc24a, 0xff8a2a, 0xe2521c];
const FIRE = [0xfff6d0, 0xffc24a, 0xff7a22, 0xc94cf0, 0x8a46e8];
const LEAF: Record<Season, readonly number[]> = { spring: [0xf6c6d8, 0x9cc46a, 0xfbe4ec], summer: [0x7fae4a, 0xa8c65a, 0x5d8c3e], autumn: [0xd9822b, 0xb9502a, 0xe0b040], winter: [0xf2f7ff, 0xc9d8ea] };

export class Effects {
	readonly dust = bits(EFFECT_POOLS.dust);
	readonly glow = bits(EFFECT_POOLS.glow);
	/** rings first, then the splashes on the bank line */
	readonly water = bits(EFFECT_POOLS.rings * RING_PARTS + EFFECT_POOLS.splashes * 2);
	/** what comes out of the water: drawn over it, for nothing of the world is seen below the line */
	readonly leap = bits(EFFECT_POOLS.leap);
	readonly smoke = bits(EFFECT_POOLS.chimneys * EFFECT_POOLS.puffs * 2);
	readonly blast: Blast = { x: 0, y: 0, dir: 1, age: 0, on: false };
	private rings = Array.from({ length: EFFECT_POOLS.rings }, () => ({ x: 0, y: 0, age: RING_LIFE, wide: false }));
	private puffs = Array.from({ length: EFFECT_POOLS.chimneys * EFFECT_POOLS.puffs }, () => ({ x: 0, y: 0, age: PUFF_LIFE, seed: 0 }));
	/** every chimney that smokes: its place in the world and the wait for its next puff */
	private stacks = Array.from({ length: EFFECT_POOLS.chimneys }, () => ({ x: 0, y: 0, wait: 0, seen: false, used: false }));
	private gust = { x: 0, dir: 0, age: 9, power: 0 };
	private owed = 0;
	private splashOwed = 0;
	private at = { dust: 0, glow: 0, leap: 0, ring: 0, splash: 0 };
	constructor(private random: () => number = Math.random) {}

	private launch(list: Bit[], key: "dust" | "glow" | "leap", x: number, y: number, vx: number, vy: number, life: number, w: number, h: number, color: number, peak = 1, g = 0, floor = 1e9, bounce = 0, drag = 0, delay = 0) {
		const b = list[this.at[key]];
		this.at[key] = (this.at[key] + 1) % list.length;
		b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.age = -delay; b.life = life; b.w = w; b.h = h; b.color = color;
		b.peak = peak; b.alpha = delay > 0 ? 0 : peak; b.g = g; b.floor = floor; b.bounce = bounce; b.drag = drag;
	}
	private dirt(x: number, y: number, vx: number, vy: number, life: number, size: number, color: number, peak = 1, g = 0, floor = 1e9, bounce = 0, drag = 0, delay = 0) {
		this.launch(this.dust, "dust", x, y, vx, vy, life, size, size, color, peak, g, floor, bounce, drag, delay);
	}
	private spark(x: number, y: number, vx: number, vy: number, life: number, size: number, color: number, g = 0, floor = 1e9, bounce = 0, drag = 0, delay = 0) {
		this.launch(this.glow, "glow", x, y, vx, vy, life, size, size, color, 1, g, floor, bounce, drag, delay);
	}
	/** A bit of a splash: it falls back and is gone at its own floor. */
	private drop(x: number, y: number, vx: number, vy: number, w: number, h: number, color: number, floor: number, delay = 0, life = 1.2) {
		this.launch(this.leap, "leap", x, y, vx, vy, life, w, h, color, 0.95, 190, floor, -1, 0, delay);
	}
	private pick<T>(list: readonly T[]): T { return list[Math.floor(this.random() * list.length) % list.length]; }
	private span(a: number, b: number) { return a + this.random() * (b - a); }

	/** A soft rounded puff is two boxes crossed, the corners cut wider as it grows. */
	private puff(x: number, y: number, vx: number, vy: number, life: number, size: number, color: number, peak: number, delay = 0) {
		const cut = Math.max(1, Math.round(size / 5)), thin = Math.max(1, size - 2 * cut);
		this.launch(this.dust, "dust", x, y + cut, vx, vy, life, size, thin, color, peak, -2, 1e9, 0, 1.6, delay);
		this.launch(this.dust, "dust", x + cut, y, vx, vy, life, thin, size, color, peak, -2, 1e9, 0, 1.6, delay);
	}
	/** A stone with the light on its upper left and shade under it, all of it falling as one. */
	private rock(x: number, y: number, vx: number, vy: number, life: number, size: number, floor: number, bounce: number, delay = 0) {
		const [body, lit, shade] = this.pick(ROCK), top = Math.ceil(size / 2), high = size - (size > 3 ? 1 : 0), stop = floor - size;
		if (size > 1) this.launch(this.dust, "dust", x + 1, y + 1, vx, vy, life, size, high, shade, 1, 190, stop + 1, bounce, 0, delay);
		this.launch(this.dust, "dust", x, y, vx, vy, life, size, high, body, 1, 190, stop, bounce, 0, delay);
		if (size > 1) this.launch(this.dust, "dust", x, y, vx, vy, life, top, Math.max(1, top - 1), lit, 1, 190, stop, bounce, 0, delay);
	}
	private cloud(x: number, ground: number, wide: number, n: number, color: number, delay = 0) {
		for (let i = 0; i < n; i++) {
			const at = (this.random() - 0.5) * wide, size = 3 + Math.floor(this.random() * 5);
			this.puff(x + at, ground - size - this.random() * 6, (at / Math.max(8, wide / 2)) * this.span(8, 26), -this.span(2, 14), this.span(0.7, 1.5), size, color, 0.7, delay + this.random() * 0.15);
		}
	}

	/** Shows what has happened; returns how hard the screen shakes for it, virtual pixels. */
	handle(e: SiegeFx, stage: EffectStage): number {
		const { ground, line } = stage;
		const earth = stage.snow ? 0xe8f0fa : DUST[0];
		switch (e.t) {
			case "stoneThrow":
			case "catapult":
			case "bolt": {
				const way = Math.sign(e.toX - e.x) || 1, x = e.x * 6;
				this.cloud(x - way * 6, ground, 18, e.t === "bolt" ? 4 : 6, earth);
				if (e.t === "bolt") for (let i = 0; i < 5; i++) this.dirt(x + way * 6, ground - this.span(14, 22), way * this.span(20, 70), this.span(-20, 10), this.span(0.2, 0.45), 1, this.pick(WOOD), 0.9, 90, ground);
				return e.t === "bolt" ? 1 : 0;
			}
			case "stoneHit": {
				const x = e.x * 6, y = e.row === undefined ? ground - 4 : e.row * 6;
				this.cloud(x, Math.min(ground, y + 6), 26, 7, earth);
				for (let i = 0; i < 18; i++) this.rock(x + this.span(-4, 4), y - this.span(2, 8), this.span(-75, 75), -this.span(30, 110), this.span(0.8, 1.6), 2 + Math.floor(this.random() * this.random() * 4), ground, 0.3);
				return 2.5;
			}
			case "spit": {
				const x = e.x * 6;
				for (let i = 0; i < 26; i++) {
					const side = i % 2 ? 1 : -1, size = i % 5 ? 2 : 3;
					this.dirt(x + side * this.span(2, 8), ground - this.span(22, 32), side * this.span(8, 62), -this.span(10, 75), this.span(0.8, 1.6), size, this.pick(SLIME), 1, 180, ground - size, 0);
				}
				for (let i = 0; i < 6; i++) this.launch(this.dust, "dust", x + this.span(-22, 20), ground - 1, 0, 0, this.span(1.2, 2), 3 + Math.floor(this.random() * 4), 1, SLIME[i % 3], 0.85, 0, 1e9, 0, 0, 0.35 + this.random() * 0.2);
				return 0;
			}
			case "grab": {
				const x = e.x * 6, y = e.row * 6;
				for (let i = 0; i < 14; i++) {
					const turn = (i / 14) * Math.PI * 2;
					this.dirt(x + Math.cos(turn) * 5, y + Math.sin(turn) * 5, Math.cos(turn) * this.span(14, 34), Math.sin(turn) * this.span(10, 24), this.span(0.3, 0.7), i % 3 ? 2 : 3, i % 2 ? 0x8a5cc0 : 0xf6e6c8, 0.95, 60, ground, 0, 2);
				}
				return 0;
			}
			case "wingBeat": {
				const x = e.x * 6;
				this.gust.x = x; this.gust.dir = e.dir; this.gust.age = 0; this.gust.power = 1;
				for (let i = 0; i < 12; i++) {
					const size = 2 + Math.floor(this.random() * 4);
					this.puff(x + this.span(-30, 30), ground - size - this.span(0, 4), e.dir * this.span(45, 130), -this.span(2, 16), this.span(0.5, 1), size, earth, 0.6, this.random() * 0.15);
				}
				const leaves = LEAF[stage.season];
				for (let i = 0; i < 22; i++) this.launch(this.dust, "dust", x + this.span(-60, 60), ground - this.span(2, 60), e.dir * this.span(50, 150), this.span(-35, 10), this.span(0.7, 1.5), 2, 1, this.pick(leaves), 1, 45, ground - 1, 0, 0.9);
				// the air itself is seen as a few long thin strokes
				for (let i = 0; i < 16; i++) this.launch(this.dust, "dust", x + e.dir * this.span(4, 40), ground - this.span(3, 52), e.dir * this.span(130, 230), 0, this.span(0.3, 0.6), 7 + Math.floor(this.random() * 11), 1, 0xf2f6fc, 0.8, 0, 1e9, 0, 1, this.random() * 0.25);
				// and its front runs out as two curved walls of white, one after the other
				for (let wave = 0; wave < 2; wave++) for (let i = 0; i < 12; i++) {
					const up = i / 11, bow = Math.sin(up * Math.PI) * 9;
					this.launch(this.dust, "dust", x + e.dir * (10 + bow), ground - 3 - up * 42, e.dir * 215, 0, 0.5, i % 3 ? 2 : 3, 4, 0xffffff, wave ? 0.45 : 0.8, 0, 1e9, 0, 0.9, wave * 0.16);
				}
				return 0;
			}
			case "splash": {
				if (line === null) return 0;
				const x = e.x * 6, at = line + 7;
				for (let i = 0; i < 18; i++) this.drop(x + this.span(-3, 3), at, this.span(-30, 30), -this.span(25, 75), i % 4 ? 1 : 2, i % 4 ? 1 : 2, this.pick(WATERDROP), at + this.span(0, 5));
				// the fish: back, belly, tail and eye, all thrown alike so it stays a fish
				const way = this.random() < 0.5 ? -1 : 1, from = x - way * 12;
				const part = (dx: number, dy: number, w: number, h: number, color: number) => this.drop(from + (way > 0 ? dx : -dx - w), at - 3 + dy, way * 22, -105, w, h, color, at + 3 + dy, 0.06);
				part(0, 0, 7, 1, 0x4d6f8c); part(-1, 1, 9, 1, 0x8fb4c8); part(0, 2, 7, 1, 0xe6f2f4); part(-3, 0, 2, 1, 0x4d6f8c); part(-3, 2, 2, 1, 0x4d6f8c); part(5, 1, 1, 1, 0x1c2c3c);
				for (let i = 0; i < 8; i++) this.drop(x + way * 14 + this.span(-4, 4), at + 1, this.span(-24, 24), -this.span(15, 50), 1, 1, this.pick(WATERDROP), at + 2, 1.08, 0.6);
				return 0;
			}
			case "spearBreak": {
				const x = e.x * 6;
				for (let i = 0; i < 14; i++) {
					const long = this.random() < 0.4;
					this.launch(this.dust, "dust", x, ground - this.span(14, 24), this.span(-60, 60), -this.span(10, 80), this.span(0.6, 1.2), long ? 4 : 2, 1, this.pick(WOOD), 1, 200, ground - 1, 0.3, 0);
				}
				for (let i = 0; i < 4; i++) this.spark(x + this.span(-2, 2), ground - 19, this.span(-30, 30), this.span(-30, 10), 0.18, 1, 0xfff0c0);
				return 0.8;
			}
			case "caveBlast": {
				const x = e.x * 6, y = ground - 18, b = this.blast;
				b.x = x; b.y = y; b.dir = e.dir; b.age = 0; b.on = true;
				this.gust.x = x; this.gust.dir = e.dir; this.gust.age = 0; this.gust.power = 2;
				for (let i = 0; i < 26; i++) {
					const out = i % 4 ? e.dir : -e.dir;
					this.rock(x + this.span(-8, 8), y + this.span(-12, 8), out * this.span(30, 170), -this.span(30, 170), this.span(1.2, 2.2), 2 + Math.floor(this.random() * this.random() * 5), ground, 0.35, this.random() * 0.08);
				}
				for (let i = 0; i < 70; i++) {
					const out = i % 4 ? e.dir : -e.dir;
					this.spark(x + this.span(-6, 6), y + this.span(-10, 10), out * this.span(20, 190), -this.span(-20, 130), this.span(0.6, 2.2), i % 6 ? 1 : 2, this.pick(FIRE), 55, ground - 1, 0.25, 1.1, this.random() * 0.2);
				}
				for (let i = 0; i < 24; i++) {
					const size = 6 + Math.floor(this.random() * 8);
					this.puff(x + this.span(-16, 16) + e.dir * this.span(0, 30), y + this.span(-14, 12), e.dir * this.span(-10, 70), -this.span(6, 34), this.span(1.8, 3.4), size, i % 3 ? 0x3c2c4c : 0x6a4a70, 0.55, 0.15 + this.random() * 0.45);
				}
				const leaves = LEAF[stage.season];
				for (let i = 0; i < 40; i++) {
					const out = i % 3 ? e.dir : -e.dir, far = this.span(20, 210);
					this.launch(this.dust, "dust", x + out * far, ground - this.span(20, 90), out * this.span(40, 130), this.span(-40, 0), this.span(1.1, 2.2), 2, 1, this.pick(leaves), 1, 38, ground - 1, 0, 0.8, far / 320);
				}
				return 8;
			}
			case "collapse": {
				const x = e.x * 6, wide = Math.max(2, e.w) * 6;
				this.cloud(x, ground, wide * 1.3, 12, earth, 0.2);
				// the big ones come last and stay on top of the heap
				for (let i = 0; i < 34; i++) {
					const big = i > 22, size = big ? 5 + Math.floor(this.random() * 5) : 2 + Math.floor(this.random() * 3);
					const at = (this.random() - 0.5) * wide * (big ? 0.7 : 1), heap = Math.max(0, 1 - Math.abs(at) / (wide / 2)) * (big ? 16 : 6);
					this.rock(x + at - size / 2, ground - this.span(38, 66), at * this.span(0, 0.5), this.span(0, 30), this.span(3, 4), size, ground - heap, 0.22, (i / 34) * 0.6 + this.random() * 0.1);
				}
				this.cloud(x, ground - 14, wide, 7, DUST[1], 0.55);
				return 4;
			}
			case "graze": {
				const x = e.x * 6, green = stage.snow ? [0xe8f0fa, 0x9cb08a] : [0x8fbf52, 0x6a9a40, 0xb8d46a];
				for (let i = 0; i < 4; i++) this.dirt(x + this.span(-3, 3), ground - this.span(2, 5), this.span(-12, 12), -this.span(10, 30), this.span(0.35, 0.7), 1, this.pick(green), 1, 110, ground - 1);
				return 0;
			}
			case "aegis": {
				const x = e.x * 6;
				for (let i = 0; i < 40; i++) {
					const turn = (i / 40) * Math.PI;
					this.spark(x + Math.cos(turn) * this.span(20, 34), ground - Math.sin(turn) * this.span(20, 46), Math.cos(turn) * this.span(4, 26), -this.span(8, 34), this.span(0.6, 1.5), i % 5 ? 1 : 2, this.pick(GOLD), 12, 1e9, 0, 0.8, this.random() * 0.2);
				}
				return 0.8;
			}
			case "breath": {
				const x = e.x * 6, long = (e.toX - e.x) * 6, way = Math.sign(long) || 1, time = e.ms / 1000;
				for (let i = 0; i < 60; i++) {
					const u = this.random();
					this.spark(x + long * u, ground - this.span(2, 6 + 22 * u), way * this.span(10, 90), -this.span(10, 60), this.span(0.5, 1.4), i % 4 ? 1 : 2, this.pick(FLAME), 40, ground - 1, 0.2, 0.9, u * time);
				}
				for (let i = 0; i < 12; i++) {
					const u = this.random(), size = 4 + Math.floor(this.random() * 5);
					this.puff(x + long * u, ground - this.span(14, 30), way * this.span(4, 24), -this.span(8, 22), this.span(1, 2), size, 0x4a3c44, 0.4, u * time + 0.25);
				}
				return 1.6;
			}
			case "pounce": {
				const x = e.x * 6;
				for (let i = 0; i < 8; i++) {
					const size = 2 + Math.floor(this.random() * 4);
					this.puff(x - e.dir * this.span(6, 22), ground - size - this.span(0, 3), -e.dir * this.span(14, 50), -this.span(4, 18), this.span(0.4, 0.9), size, earth, 0.7);
				}
				for (let i = 0; i < 3; i++) this.launch(this.dust, "dust", x + e.dir * (6 + i * 3), ground - 16 + i * 5, e.dir * this.span(30, 50), 30, 0.16, 5, 1, 0xf2f6fa, 0.9, 0, 1e9, 0, 0, 0.1);
				return 1.2;
			}
			case "hoofFire": {
				const x = e.x * 6;
				for (let i = 0; i < 4; i++) this.spark(x + this.span(-14, 12), ground - this.span(0, 3), -e.dir * this.span(20, 80), -this.span(14, 62), this.span(0.3, 0.8), i % 3 ? 1 : 2, this.pick(FLAME), 130, ground - 1, 0.35, 0.6);
				return 0;
			}
			default: return 0;
		}
	}

	/** A spark off the torch in the rider's hand. */
	ember(x: number, y: number) {
		this.spark(x + this.span(-1, 1), y, this.span(-7, 7), -this.span(12, 30), this.span(0.35, 0.8), 1, this.random() < 0.5 ? 0xffc24a : 0xff8a2a, 6, 1e9, 0, 1);
	}

	/** How hard a gust of wings or a blast bends what grows at a place of the world, -2..2 pixels. */
	gustAt(x: number): number {
		const g = this.gust;
		if (!g.power) return 0;
		// the front runs out from where it began, and the grass springs back behind it
		const since = g.age - Math.abs(x - g.x) / 320;
		if (since < 0 || since > 0.8) return 0;
		const side = g.power > 1 ? (x < g.x ? -1 : 1) : g.dir;
		return side * Math.round(g.power * 2 * (1 - since / 0.8) * (Math.abs(x - g.x) < 150 * g.power ? 1 : 0));
	}

	/** The reduced motion: nothing flies, a chimney holds one quiet wisp. */
	calm(chimneys: readonly { x: number; y: number }[], count: number, left: number) {
		for (const list of [this.dust, this.glow, this.leap, this.water, this.smoke]) for (const b of list) { b.alpha = 0; b.life = 0; b.age = 0; }
		for (const r of this.rings) r.age = RING_LIFE;
		for (const p of this.puffs) p.age = PUFF_LIFE;
		for (const c of this.stacks) c.used = false;
		this.blast.on = false;
		this.gust.power = 0;
		for (let c = 0; c < Math.min(count, EFFECT_POOLS.chimneys); c++)
			for (let i = 0; i < 3; i++) this.blob(c * EFFECT_POOLS.puffs + i, chimneys[c].x + left + [0, 1, 3][i], chimneys[c].y - 3 - i * 5, 3 + i, 0.85 - i * 0.18, 0xf2f0ea);
	}

	step(i: EffectStep) {
		for (const list of [this.dust, this.glow, this.leap]) for (const b of list) {
			if (b.age >= b.life) { b.alpha = 0; continue; }
			b.age += i.dt;
			if (b.age >= b.life || b.age < 0) { b.alpha = 0; continue; }
			b.vy += b.g * i.dt;
			if (b.drag) { const k = Math.max(0, 1 - b.drag * i.dt); b.vx *= k; b.vy *= k; }
			b.x += b.vx * i.dt;
			b.y += b.vy * i.dt;
			if (b.vy > 0 && b.y >= b.floor) {
				if (b.bounce < 0) { b.age = b.life; b.alpha = 0; continue; }
				b.y = b.floor;
				const back = b.vy * b.bounce;
				b.vy = back > 14 ? -back : 0;
				b.vx *= back > 14 ? 0.55 : 0;
				if (!b.vy) b.g = 0;
			}
			// full until the last third
			b.alpha = b.peak * Math.min(1, 3 * (1 - b.age / b.life));
		}
		this.gust.age += i.dt;
		if (this.gust.age > 1.6) this.gust.power = 0;
		if (this.blast.on && (this.blast.age += i.dt) > BLAST_SECONDS) this.blast.on = false;
		this.rain(i);
		this.smoulder(i);
	}

	private ringPart(slot: number, x: number, y: number, w: number, alpha: number) {
		const b = this.water[slot];
		b.x = x; b.y = y; b.w = w; b.h = 1; b.alpha = alpha; b.color = 0xc4dcf0;
	}

	private rain(i: EffectStep) {
		const r = this.random, line = i.line;
		const on = i.rain && line !== null && i.height - line > 3;
		this.owed = on ? this.owed + i.dt * RINGS_PER_SECOND * (i.width / 480) : 0;
		for (; this.owed >= 1; this.owed--) {
			const ring = this.rings[this.at.ring];
			this.at.ring = (this.at.ring + 1) % this.rings.length;
			const depth = r() ** 1.25;
			ring.x = i.left + r() * i.width;
			ring.y = Math.round(line! + 2 + depth * Math.max(1, i.height - line! - 3));
			ring.age = 0;
			ring.wide = depth > 0.3;
		}
		for (let n = 0; n < this.rings.length; n++) {
			const ring = this.rings[n], from = n * RING_PARTS;
			if (ring.age < RING_LIFE) ring.age += i.dt;
			const stage = ring.age >= RING_LIFE ? -1 : Math.floor((ring.age / RING_LIFE) * 3);
			const x = Math.round(ring.x), y = ring.y;
			for (let k = 0; k < RING_PARTS; k++) this.water[from + k].alpha = 0;
			if (stage === 0) this.ringPart(from, x, y, 1, 0.75);
			else if (stage === 1) { this.ringPart(from, x - 1, y, 1, 0.6); this.ringPart(from + 1, x + 1, y, 1, 0.6); }
			else if (stage === 2 && !ring.wide) { this.ringPart(from, x - 1, y, 1, 0.28); this.ringPart(from + 1, x + 1, y, 1, 0.28); }
			else if (stage === 2) { this.ringPart(from, x - 2, y, 1, 0.42); this.ringPart(from + 1, x + 2, y, 1, 0.42); this.ringPart(from + 2, x - 1, y - 1, 3, 0.2); this.ringPart(from + 3, x - 1, y + 1, 3, 0.36); }
		}
		this.splashOwed = on ? this.splashOwed + i.dt * 22 * (i.width / 480) : 0;
		const base = this.rings.length * RING_PARTS;
		for (let n = 0; n < EFFECT_POOLS.splashes * 2; n++) {
			const b = this.water[base + n];
			if (b.age >= b.life) { b.alpha = 0; continue; }
			b.age += i.dt;
			b.vy += 160 * i.dt;
			b.x += b.vx * i.dt;
			b.y += b.vy * i.dt;
			b.alpha = b.age >= b.life ? 0 : 0.6;
		}
		for (; this.splashOwed >= 1; this.splashOwed--) {
			const at = this.at.splash, x = i.left + r() * i.width;
			this.at.splash = (at + 1) % EFFECT_POOLS.splashes;
			for (let k = 0; k < 2; k++) {
				const b = this.water[base + at * 2 + k];
				b.x = x; b.y = line! - 1; b.vx = (k ? 1 : -1) * (5 + r() * 8); b.vy = -16 - r() * 14; b.age = 0; b.life = 0.16 + r() * 0.08; b.w = 1; b.h = 1; b.color = 0xd6e8f8; b.alpha = 0.6;
			}
		}
	}

	private blob(slot: number, x: number, y: number, size: number, alpha: number, color: number) {
		const a = this.smoke[slot * 2], b = this.smoke[slot * 2 + 1];
		const thin = Math.max(1, size - 2), inset = size > 2 ? 1 : 0;
		a.x = x - size / 2; a.y = y - size / 2 + inset; a.w = size; a.h = size > 2 ? thin : size; a.alpha = alpha; a.color = color;
		b.x = x - size / 2 + inset; b.y = y - size / 2; b.w = thin; b.h = size; b.alpha = size > 2 ? alpha * 0.6 : 0; b.color = color;
	}

	private smoulder(i: EffectStep) {
		const r = this.random, color = i.night ? 0xf0f2ff : 0xe4e0da;
		for (const c of this.stacks) c.seen = false;
		for (let n = 0; n < i.chimneyCount; n++) {
			const x = i.chimneys[n].x + i.left, y = i.chimneys[n].y;
			let stack = this.stacks.find((c) => c.used && Math.abs(c.x - x) <= 4 && Math.abs(c.y - y) <= 6);
			if (!stack) {
				stack = this.stacks.find((c) => !c.used);
				if (!stack) continue;
				stack.used = true;
				stack.wait = r() * PUFF_EVERY;
			}
			stack.x = x; stack.y = y; stack.seen = true;
		}
		for (let n = 0; n < this.stacks.length; n++) {
			const c = this.stacks[n];
			if (!c.seen) { c.used = false; continue; }
			if ((c.wait -= i.dt) > 0) continue;
			c.wait = PUFF_EVERY * (0.8 + r() * 0.4);
			// the oldest of this chimney's own places
			const from = n * EFFECT_POOLS.puffs;
			let old = from;
			for (let k = from + 1; k < from + EFFECT_POOLS.puffs; k++) if (this.puffs[k].age > this.puffs[old].age) old = k;
			const p = this.puffs[old];
			p.x = c.x; p.y = c.y - 1; p.age = 0; p.seed = r() * 6;
		}
		for (let n = 0; n < this.puffs.length; n++) {
			const p = this.puffs[n];
			if (p.age >= PUFF_LIFE) { this.smoke[n * 2].alpha = this.smoke[n * 2 + 1].alpha = 0; continue; }
			p.age += i.dt;
			const k = Math.min(1, p.age / PUFF_LIFE);
			// it leaves the flue straight and leans into the wind higher up
			p.x += (i.wind * 13 * Math.min(1, p.age) + Math.sin(i.time * 1.3 + p.seed) * 2.5) * i.dt;
			p.y -= (10 - 5 * k) * i.dt;
			this.blob(n, p.x, p.y, 3 + Math.floor(k * 4.5), (i.night ? 0.42 : 0.55) * Math.min(1, p.age * 4) * (1 - k * k), color);
		}
	}
}
