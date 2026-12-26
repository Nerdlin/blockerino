import type { ArtId } from "./brush";
import type { SiegeFx } from "./fx";
import type { Speck } from "./particles";
import type { Season } from "./scenery";

// What the blows, the beasts and the weather throw about: rubble, slime, splashes, rings of rain on the water, smoke of the
// chimneys. Every list is made once and used round and round, so a battle allocates nothing; a spent speck has alpha 0.
// Places are virtual pixels, x in the world, y on the screen. Whatever is larger than a crumb is a drawn strip of the brush
// (siege-engine/brush.ts); nothing here is ever half transparent: it comes apart or is gone.

export const EFFECT_POOLS = { dust: 360, glow: 200, rings: 40, splashes: 12, leap: 64, chimneys: 8, puffs: 5 } as const;
/** a ring is at most two ends and two arcs */
const RING_PARTS = 4;
/** seconds of a ring's three steps */
const RING_LIFE = 0.36;
const RINGS_PER_SECOND = 75;
/** seconds between two puffs of one chimney, and how long a puff lasts */
const PUFF_EVERY = 0.75, PUFF_LIFE = 3.4;
/** So long the open air is burnt out by the flash; then, this many seconds after it, what lived behind the portal pours out. */
export const GLARE_SECONDS = 1.9, GUSH_AT = 2.5, GUSH_SECONDS = 3.1;
/** how far and how high it goes, pixels */
const GUSH_LONG = 236, GUSH_HIGH = 50;

/** A speck with a fall of its own: gravity, the air's drag, the floor it lands on. */
export type Bit = Speck & {
	g: number; drag: number; floor: number;
	/** share of the fall it comes back up with; below 0 it is gone when it lands */ bounce: number;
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
export type Flood = { x: number; dir: 1 | -1; /** below 0: it is still to come */ age: number; long: number; on: boolean };

const bit = (): Bit => ({ x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 0, w: 1, h: 1, color: 0xffffff, alpha: 0, g: 0, drag: 0, floor: 1e9, bounce: 0 });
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
const LEAF: Record<Season, readonly number[]> = { spring: [0xf6c6d8, 0x9cc46a, 0xfbe4ec], summer: [0x7fae4a, 0xa8c65a, 0x5d8c3e], autumn: [0xd9822b, 0xb9502a, 0xe0b040], winter: [0xf2f7ff, 0xc9d8ea] };

export class Effects {
	readonly dust = bits(EFFECT_POOLS.dust);
	readonly glow = bits(EFFECT_POOLS.glow);
	/** rings first, then the splashes on the bank line */
	readonly water = bits(EFFECT_POOLS.rings * RING_PARTS + EFFECT_POOLS.splashes * 2);
	/** what comes out of the water: drawn over it, for nothing of the world is seen below the line */
	readonly leap = bits(EFFECT_POOLS.leap);
	readonly smoke = bits(EFFECT_POOLS.chimneys * EFFECT_POOLS.puffs);
	/** seconds since the flash broke out of the cave */
	private flashed = 99;
	readonly flood: Flood = { x: 0, dir: 1, age: 0, long: 0, on: false };
	private slab: Bit[] = [];
	private rings = Array.from({ length: EFFECT_POOLS.rings }, () => ({ x: 0, y: 0, age: RING_LIFE, wide: false }));
	private puffs = Array.from({ length: EFFECT_POOLS.chimneys * EFFECT_POOLS.puffs }, () => ({ x: 0, y: 0, age: PUFF_LIFE, seed: 0 }));
	/** every chimney that smokes: its place in the world and the wait for its next puff */
	private stacks = Array.from({ length: EFFECT_POOLS.chimneys }, () => ({ x: 0, y: 0, wait: 0, seen: false, used: false }));
	private gust = { x: 0, dir: 0, age: 9, power: 0 };
	private owed = 0;
	private splashOwed = 0;
	private at = { dust: 0, glow: 0, leap: 0, ring: 0, splash: 0 };
	constructor(private random: () => number = Math.random) {}

	private launch(list: Bit[], key: "dust" | "glow" | "leap", x: number, y: number, vx: number, vy: number, life: number, w: number, h: number, color: number, g = 0, floor = 1e9, bounce = 0, drag = 0, delay = 0) {
		const b = list[this.at[key]];
		this.at[key] = (this.at[key] + 1) % list.length;
		b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.age = -delay; b.life = life; b.w = w; b.h = h; b.color = color;
		b.art = undefined; b.flip = false; b.turn = 0;
		b.alpha = delay > 0 ? 0 : 1; b.g = g; b.floor = floor; b.bounce = bounce; b.drag = drag;
		return b;
	}
	private dirt(x: number, y: number, vx: number, vy: number, life: number, size: number, color: number, g = 0, floor = 1e9, bounce = 0, drag = 0, delay = 0) {
		this.launch(this.dust, "dust", x, y, vx, vy, life, size, size, color, g, floor, bounce, drag, delay);
	}
	private spark(x: number, y: number, vx: number, vy: number, life: number, size: number, color: number, g = 0, floor = 1e9, bounce = 0, drag = 0, delay = 0) {
		this.launch(this.glow, "glow", x, y, vx, vy, life, size, size, color, g, floor, bounce, drag, delay);
	}
	/** A bit of a splash: it falls back and is gone at its own floor. */
	private drop(x: number, y: number, vx: number, vy: number, w: number, h: number, color: number, floor: number, delay = 0, life = 1.2) {
		this.launch(this.leap, "leap", x, y, vx, vy, life, w, h, color, 190, floor, -1, 0, delay);
	}
	private pick<T>(list: readonly T[]): T { return list[Math.floor(this.random() * list.length) % list.length]; }
	private span(a: number, b: number) { return a + this.random() * (b - a); }

	/** A drawn thing in the lit world (`dust`) or shining by itself (`glow`). */
	private draw(where: "dust" | "glow", art: ArtId, x: number, y: number, vx: number, vy: number, life: number, { color = 0xffffff, g = 0, floor = 1e9, bounce = 0, drag = 0, delay = 0, flip = false, turn = 0 as 0 | 1 | 2 | 3 } = {}) {
		const b = this.launch(this[where], where, x, y, vx, vy, life, 1, 1, color, g, floor, bounce, drag, delay);
		b.art = art; b.flip = flip; b.turn = turn;
	}
	/** Earth torn off the ground, flying the way of `vx`; `size` is about how high it goes. */
	private scuff(x: number, ground: number, vx: number, life: number, size: number, color: number, delay = 0) {
		const art: ArtId = size < 5 ? "scuff7" : size < 8 ? "scuff12" : size < 12 ? "scuff20" : "scuff34";
		this.draw("dust", art, x, ground, vx, 0, life, { color, drag: 2.2, delay, flip: vx < 0 });
	}
	/** A stone with the light on its upper left and shade under it, all of it falling as one. */
	private rock(x: number, y: number, vx: number, vy: number, life: number, size: number, floor: number, bounce: number, delay = 0) {
		const [body, lit, shade] = this.pick(ROCK), top = Math.ceil(size / 2), high = size - (size > 3 ? 1 : 0), stop = floor - size;
		if (size > 1) this.launch(this.dust, "dust", x + 1, y + 1, vx, vy, life, size, high, shade, 190, stop + 1, bounce, 0, delay);
		this.launch(this.dust, "dust", x, y, vx, vy, life, size, high, body, 190, stop, bounce, 0, delay);
		if (size > 1) this.launch(this.dust, "dust", x, y, vx, vy, life, top, Math.max(1, top - 1), lit, 190, stop, bounce, 0, delay);
	}
	private cloud(x: number, ground: number, wide: number, n: number, color: number, delay = 0) {
		for (let i = 0; i < n; i++) {
			const at = (this.random() - 0.5) * wide;
			this.scuff(x + at, ground, (at / Math.max(8, wide / 2)) * this.span(8, 30), this.span(0.45, 0.85), this.span(3, 10), color, delay + this.random() * 0.12);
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
				if (e.t === "bolt") for (let i = 0; i < 5; i++) this.dirt(x + way * 6, ground - this.span(14, 22), way * this.span(20, 70), this.span(-20, 10), this.span(0.2, 0.45), 1, this.pick(WOOD), 90, ground);
				return e.t === "bolt" ? 1 : 0;
			}
			case "stoneHit": {
				const x = e.x * 6, y = e.row === undefined ? ground - 4 : e.row * 6;
				this.cloud(x, Math.min(ground, y + 6), 26, 7, earth);
				for (const way of [-1, 1]) this.scuff(x + way * 3, Math.min(ground, y + 6), way * 26, 0.7, 13, earth);
				for (let i = 0; i < 8; i++) this.draw("dust", "clod", x + this.span(-5, 5), y - 4, this.span(-60, 60), -this.span(40, 110), this.span(0.8, 1.4), { color: this.pick(ROCK)[1], g: 190, floor: ground - 1, bounce: 0.25 });
				for (let i = 0; i < 12; i++) this.rock(x + this.span(-4, 4), y - this.span(2, 8), this.span(-75, 75), -this.span(30, 110), this.span(0.8, 1.6), 2 + Math.floor(this.random() * this.random() * 4), ground, 0.3);
				return 2.5;
			}
			case "spit": {
				const x = e.x * 6;
				for (let i = 0; i < 26; i++) {
					const side = i % 2 ? 1 : -1, size = i % 5 ? 2 : 3;
					this.dirt(x + side * this.span(2, 8), ground - this.span(22, 32), side * this.span(8, 62), -this.span(10, 75), this.span(0.8, 1.6), size, this.pick(SLIME), 180, ground - size, 0);
				}
				for (let i = 0; i < 6; i++) this.launch(this.dust, "dust", x + this.span(-22, 20), ground - 1, 0, 0, this.span(1.2, 2), 3 + Math.floor(this.random() * 4), 1, SLIME[i % 3], 0, 1e9, 0, 0, 0.35 + this.random() * 0.2);
				return 0;
			}
			case "grab": {
				const x = e.x * 6, y = e.row * 6;
				for (let i = 0; i < 14; i++) {
					const turn = (i / 14) * Math.PI * 2;
					this.dirt(x + Math.cos(turn) * 5, y + Math.sin(turn) * 5, Math.cos(turn) * this.span(14, 34), Math.sin(turn) * this.span(10, 24), this.span(0.3, 0.7), i % 3 ? 2 : 3, i % 2 ? 0x8a5cc0 : 0xf6e6c8, 60, ground, 0, 2);
				}
				return 0;
			}
			case "wingBeat": {
				const x = e.x * 6;
				this.gust.x = x; this.gust.dir = e.dir; this.gust.age = 0; this.gust.power = 1;
				for (let i = 0; i < 12; i++) {
					this.scuff(x + this.span(-30, 30), ground, e.dir * this.span(45, 130), this.span(0.4, 0.8), this.span(3, 9), earth, this.random() * 0.15);
				}
				const leaves = LEAF[stage.season];
				for (let i = 0; i < 24; i++) this.draw("dust", "leaf", x + this.span(-60, 60), ground - this.span(2, 60), e.dir * this.span(50, 150), this.span(-35, 10), this.span(0.7, 1.5), { color: this.pick(leaves), g: 45, floor: ground - 1, drag: 0.9, flip: i % 2 > 0 });
				// the air itself: a few strokes that run out and roll themselves up, the low ones first
				for (const [i, [art, up, far]] of ([["gust36", 7, 16], ["gust24", 17, 26], ["gust36", 30, 34], ["gust14", 24, 58], ["gust24", 41, 48]] as const).entries())
					this.draw("dust", art, x + e.dir * far, ground - up, e.dir * this.span(105, 135), 0, 0.62, { color: 0xf2f6fc, drag: 1.4, delay: i * 0.055, flip: e.dir < 0 });
				// and it rolls the dust of the road before it
				for (let i = 0; i < 6; i++) this.scuff(x + e.dir * (8 + i * 7), ground, e.dir * this.span(110, 190), this.span(0.45, 0.8), i % 2 ? 9 : 6, earth, i * 0.03);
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
					this.launch(this.dust, "dust", x, ground - this.span(14, 24), this.span(-60, 60), -this.span(10, 80), this.span(0.6, 1.2), long ? 4 : 2, 1, this.pick(WOOD), 200, ground - 1, 0.3, 0);
				}
				this.draw("glow", "flash12", x, ground - 19, 0, 0, 0.16);
				for (let i = 0; i < 4; i++) this.spark(x + this.span(-2, 2), ground - 19, this.span(-30, 30), this.span(-30, 10), 0.18, 1, 0xfff0c0);
				return 0.8;
			}
			case "caveBlast": {
				const x = e.x * 6;
				this.flashed = 0;
				Object.assign(this.flood, { x, dir: e.dir, age: -GUSH_AT, long: 0, on: true });
				this.gust.x = x; this.gust.dir = e.dir; this.gust.age = 0; this.gust.power = 2;
				// the shock drives dust and leaves along the ground, stones after them
				for (let i = 0; i < 18; i++) this.scuff(x + e.dir * this.span(4, 40), ground, e.dir * this.span(90, 330), this.span(0.6, 1.3), i % 2 ? 14 : 8, earth, 0.15 + (i / 18) * 0.5);
				for (let i = 0; i < 26; i++) this.rock(x + e.dir * this.span(0, 12), ground - this.span(6, 34), e.dir * this.span(30, 190), -this.span(30, 150), this.span(1.4, 2.4), 2 + Math.floor(this.random() * this.random() * 5), ground, 0.35, this.random() * 0.15);
				const leaves = LEAF[stage.season];
				for (let i = 0; i < 40; i++) {
					const out = i % 3 ? e.dir : -e.dir, far = this.span(20, 210);
					this.draw("dust", "leaf", x + out * far, ground - this.span(20, 90), out * this.span(40, 130), this.span(-40, 0), this.span(1.1, 2.2), { color: this.pick(leaves), g: 38, floor: ground - 1, drag: 0.8, delay: far / 320, flip: i % 2 > 0 });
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
				for (let i = 0; i < 4; i++) this.dirt(x + this.span(-3, 3), ground - this.span(2, 5), this.span(-12, 12), -this.span(10, 30), this.span(0.35, 0.7), 1, this.pick(green), 110, ground - 1);
				return 0;
			}
			case "aegis": {
				const x = e.x * 6;
				this.draw("glow", "glint4", x, ground - 45, 0, 0, 0.4);
				for (let i = 0; i < 36; i++) {
					const turn = (i / 36) * Math.PI, star = i % 4 === 0;
					const bx = x + Math.cos(turn) * this.span(24, 34), by = ground - Math.sin(turn) * this.span(26, 44), vx = Math.cos(turn) * this.span(4, 26), vy = -this.span(8, 34), wait = this.random() * 0.25;
					if (star) this.draw("glow", "glint2", bx, by, vx, vy, this.span(0.35, 0.7), { color: this.pick(GOLD), drag: 0.8, delay: wait });
					else this.spark(bx, by, vx, vy, this.span(0.6, 1.4), 1, this.pick(GOLD), 12, 1e9, 0, 0.8, wait);
				}
				return 0.8;
			}
			case "breath": {
				const x = e.x * 6, long = (e.toX - e.x) * 6, way = Math.sign(long) || 1, time = e.ms / 1000;
				for (let i = 0; i < 60; i++) {
					const u = this.random();
					this.spark(x + long * u, ground - this.span(2, 6 + 22 * u), way * this.span(10, 90), -this.span(10, 60), this.span(0.5, 1.4), i % 4 ? 1 : 2, this.pick(FLAME), 40, ground - 1, 0.2, 0.9, u * time);
				}
				// tongues of fire shoot along the jet, longer the further they get, and leave soot
				for (let i = 0; i < 22; i++) {
					const u = (i + this.random()) / 22, art = u < 0.25 ? "gout18" : u < 0.7 ? (i % 2 ? "gout30" : "gout30b") : "gout52";
					this.draw("glow", art, x + long * u * 0.9, ground - 12 - this.span(-4, 4 + 6 * u), way * this.span(60, 140), -this.span(-4, 12), this.span(0.3, 0.55), { drag: 1.8, delay: u * time, flip: way < 0 });
				}
				for (let i = 0; i < 9; i++) {
					const u = this.span(0.2, 1);
					this.draw("dust", u > 0.6 ? "soot30" : "soot16", x + long * u, ground - this.span(20, 32), way * this.span(4, 24), -this.span(10, 24), this.span(0.9, 1.7), { drag: 0.6, delay: u * time + 0.4, flip: i % 2 > 0 });
				}
				return 1.6;
			}
			case "pounce": {
				const x = e.x * 6;
				for (let i = 0; i < 8; i++) {
					this.scuff(x - e.dir * this.span(6, 22), ground, -e.dir * this.span(14, 50), this.span(0.4, 0.8), this.span(4, 10), earth);
				}
				for (let i = 0; i < 3; i++) this.launch(this.dust, "dust", x + e.dir * (6 + i * 3), ground - 16 + i * 5, e.dir * this.span(30, 50), 30, 0.16, 5, 1, 0xf2f6fa, 0, 1e9, 0, 0, 0.1);
				return 1.2;
			}
			case "hoofFire": {
				const x = e.x * 6;
				for (let i = 0; i < 4; i++) this.spark(x + this.span(-14, 12), ground - this.span(0, 3), -e.dir * this.span(20, 80), -this.span(14, 62), this.span(0.3, 0.8), i % 3 ? 1 : 2, this.pick(FLAME), 130, ground - 1, 0.35, 0.6);
				if (this.random() < 0.55) this.draw("glow", this.random() < 0.6 ? "lick12" : "lick20", x - e.dir * this.span(4, 14), ground, -e.dir * 14, 0, this.span(0.25, 0.45), { flip: e.dir > 0 });
				return 0;
			}
			default: return 0;
		}
	}

	/** A spark off the torch in the rider's hand. */
	ember(x: number, y: number) {
		this.spark(x + this.span(-1, 1), y, this.span(-7, 7), -this.span(12, 30), this.span(0.35, 0.8), 1, this.random() < 0.5 ? 0xffc24a : 0xff8a2a, 6, 1e9, 0, 1);
	}

	/** How far the picture is burnt out, 1 is white: it stays white for a moment and comes back like a photograph in its bath. */
	get glare() { return this.flashed < 0.4 ? 1 : Math.max(0, 1 - (this.flashed - 0.4) / (GLARE_SECONDS - 0.4)) ** 1.5; }

	/** The violet flood out of a dying portal, as columns of the screen's own pixels: out in a blink, it stands, then it runs back. */
	gush(ground: number): readonly Bit[] {
		const f = this.flood, t = f.age, list = this.slab;
		for (const b of list) b.alpha = 0;
		if (t < 0) { f.long = 0; return list; }
		const out = Math.min(1, t / 0.28), back = Math.max(0, Math.min(1, (t - 1.25) / 0.95));
		f.long = GUSH_LONG * (1 - (1 - out) ** 3) * (1 - 0.94 * back ** 1.4);
		let n = 0;
		const put = (x: number, y: number, w: number, h: number, color: number) => {
			const b = (list[n++] ??= bit());
			b.x = f.dir > 0 ? f.x + x : f.x - x - w; b.y = y; b.w = w; b.h = h; b.color = color; b.alpha = 1;
		};
		for (let x = 0; x < f.long; x += 2) {
			const k = x / Math.max(1, f.long), nose = Math.sqrt(Math.max(0, 1 - Math.max(0, (k - 0.93) / 0.07) ** 2)) * Math.min(1, 0.3 + x / 26) ** 0.6;
			// while it stands the top of it heaves; as it goes the far end sinks first
			const high = Math.round((GUSH_HIGH + 2.4 * Math.sin(x * 0.045 - t * 5) + 1.4 * Math.sin(x * 0.11 + t * 8)) * nose * Math.max(0.05, 1 - back * (0.55 + 0.9 * k)));
			if (high < 1) continue;
			put(x, ground - high, 2, high, 0x57288f);
			put(x, ground - high, 2, Math.min(high, 2), 0x8a34b4);
		}
		// bright veins that run through it with the stream
		for (let i = 0; i < 16; i++) {
			const at = ((i * 61 + t * (70 + (i % 5) * 26)) % GUSH_LONG), wide = 8 + ((i * 13) % 26);
			if (at + wide < f.long * 0.94 && back < 0.75) put(at, ground - 4 - ((i * 17) % Math.max(6, Math.round((GUSH_HIGH - 9) * (1 - back)))), wide, 1, i % 3 ? 0xb02ab4 : 0xf060dc);
		}
		return list;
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
		this.flood.on = false;
		this.flashed = 99;
		this.gust.power = 0;
		for (let c = 0; c < Math.min(count, EFFECT_POOLS.chimneys); c++)
			for (let i = 0; i < 3; i++) this.blob(c * EFFECT_POOLS.puffs + i, chimneys[c].x + left + [0, 1, 3][i], chimneys[c].y - 3 - i * 5, 0.4, i ? "wisp11" : "wisp7", 0xc9c6c0);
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
			b.alpha = 1;
			// a crumb wears down to a pixel before it is gone
			if (!b.art && b.age > b.life * 0.7) { if (b.w === b.h) b.w = b.h = 1; else if (b.w > 2) b.w = 2; }
		}
		this.gust.age += i.dt;
		if (this.gust.age > 1.6) this.gust.power = 0;
		this.flashed += i.dt;
		const f = this.flood;
		if (f.on) {
			const before = f.age;
			f.age += i.dt;
			if (f.age > GUSH_SECONDS) f.on = false;
			// as it draws back the last of it is flung out of the mouth in a few arms that break into drops
			if (before < 2.05 && f.age >= 2.05 && i.line !== null) for (let arm = 0; arm < 5; arm++) for (let n = 0; n < 9; n++) {
				const far = 1 - n / 9, up = 40 + arm * 34;
				this.dirt(f.x, i.line - 18 - 20, f.dir * (150 - arm * 24) * far, -up * far * 1.5, this.span(0.7, 1.1), n < 3 ? 3 : 2, n % 3 ? 0x8a2a9a : 0xe04ad0, 150, i.line - 19, 0, 0.3, n * 0.012);
			}
		}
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

	private blob(slot: number, x: number, y: number, k: number, art: ArtId, color: number) {
		const b = this.smoke[slot];
		b.x = x; b.y = y; b.alpha = 1; b.color = color; b.art = art; b.life = 1; b.age = Math.min(0.999, k); b.flip = slot % 2 > 0;
	}

	private smoulder(i: EffectStep) {
		const r = this.random, color = i.night ? 0x8f98b8 : 0xc9c6c0;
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
			if (p.age >= PUFF_LIFE) { this.smoke[n].alpha = 0; continue; }
			p.age += i.dt;
			const k = Math.min(1, p.age / PUFF_LIFE);
			// it leaves the flue straight and leans into the wind higher up
			p.x += (i.wind * 13 * Math.min(1, p.age) + Math.sin(i.time * 1.3 + p.seed) * 2.5) * i.dt;
			p.y -= (10 - 5 * k) * i.dt;
			this.blob(n, p.x, p.y, k, p.seed < 2 ? "wisp7" : p.seed < 4.4 ? "wisp11" : "wisp16", color);
		}
	}
}
