import { SIEGE_CONFIG } from "./config";
import type { Season } from "./scenery";

// Sparks, dust, fireflies and weather, in virtual pixels of the world, stepped by the fixed clock.

export type Speck = { x: number; y: number; vx: number; vy: number; age: number; life: number; w: number; h: number; color: number; alpha: number };
/** Where a list is drawn: lit by the lamps, shining by itself, or in front of everything. */
export type Air = { dust: Speck[]; glow: Speck[]; front: Speck[] };
export type AirInput = {
	dt: number; time: number; /** left edge of the view */ left: number; width: number; ground: number;
	day: number; dark: boolean; season: Season; weather: "clear" | "rain" | "snow"; wind: number; cave: boolean;
	fires: { x: number; y: number; rate: number }[];
	hoof?: { x: number; speed: number };
};
const EMBERS = [0xfff0a0, 0xffc24a, 0xff8a2a, 0xe0521c];
const LEAVES: Record<Season, number[]> = { spring: [0xf6c6d8, 0xfbe4ec], summer: [0x7fae4a, 0xa8c65a], autumn: [0xd9822b, 0xb9502a, 0xe0b040], winter: [] };

export class Particles {
	private sparks: Speck[] = [];
	private dust: Speck[] = [];
	private drops: (Speck & { deep: number })[] = [];
	private floats: (Speck & { seed: number })[] = [];
	private leaves: (Speck & { seed: number })[] = [];
	private rain = 0;
	private owed = 0;
	private gait = 0;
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
			s.color = EMBERS[Math.min(3, Math.floor(k * 4))];
			s.alpha = k < 0.7 ? 1 : (1 - k) / 0.3;
		}
		this.sparks = this.sparks.filter((s) => s.age < s.life);

		if (i.hoof && i.hoof.speed > SIEGE_CONFIG.hero.trotFrom) {
			this.gait += Math.min(i.hoof.speed, 14) * i.dt * 1.6;
			while (this.gait > 1) {
				this.gait--;
				const way = -Math.sign(i.hoof.speed);
				this.dust.push({ x: i.hoof.x + way * (4 + r() * 8), y: i.ground - 1, vx: way * (4 + r() * 10), vy: -5 - r() * 9, age: 0, life: 0.4 + r() * 0.4, w: r() < 0.4 ? 2 : 1, h: 1, color: i.season === "winter" || i.weather === "snow" ? 0xe8f0fa : i.cave ? 0x6d5a78 : 0xb59a72, alpha: 0.8 });
			}
		}
		for (const d of this.dust) {
			d.age += i.dt;
			d.vy += 26 * i.dt;
			d.x += d.vx * i.dt;
			d.y = Math.min(i.ground, d.y + d.vy * i.dt);
			d.alpha = 0.8 * (1 - d.age / d.life);
		}
		this.dust = this.dust.filter((d) => d.age < d.life);

		// weather comes on gently
		this.rain += ((i.weather === "clear" || i.cave ? 0 : 1) - this.rain) * Math.min(1, i.dt * 0.8);
		const snow = i.weather === "snow";
		const count = i.cave ? 0 : Math.round((snow ? C.snow : C.rain) * this.rain);
		while (this.drops.length < count) this.drops.push({ x: i.left + r() * i.width, y: r() * 270, vx: 0, vy: 0, age: r() * 9, life: 0, w: 1, h: 1, color: 0xffffff, alpha: 1, deep: r() });
		if (this.drops.length > count) this.drops.length = count;
		for (const d of this.drops) {
			d.age += i.dt;
			const near = 0.5 + d.deep * 0.7;
			d.vy = (snow ? C.snowSpeed : C.rainSpeed) * near;
			d.vx = snow ? i.wind * 12 + Math.sin(d.age * 1.4 + d.deep * 20) * 7 : d.vy * 0.16 * (0.5 + i.wind);
			d.x += d.vx * i.dt;
			d.y += d.vy * i.dt;
			if (d.y > 272) { d.y = -6; d.x = i.left + r() * i.width; }
			d.x = inView(d.x);
			d.w = snow && d.deep > 0.78 ? 2 : 1;
			d.h = snow ? d.w : 2 + Math.round(d.deep * 5);
			d.color = snow ? 0xf2f7ff : 0xa9c4e4;
			d.alpha = snow ? 0.45 + d.deep * 0.5 : 0.16 + d.deep * 0.26;
		}

		const wanted = i.cave ? 0 : i.dark ? C.fireflies : C.motes;
		while (this.floats.length < wanted) this.floats.push({ x: i.left + r() * i.width, y: i.ground - 4 - r() * 60, vx: 0, vy: 0, age: r() * 20, life: 0, w: 1, h: 1, color: 0, alpha: 0, seed: r() });
		if (this.floats.length > wanted) this.floats.length = wanted;
		for (const f of this.floats) {
			f.age += i.dt;
			const s = f.seed * 40;
			f.x = inView(f.x + (Math.sin(f.age * 0.7 + s) * 6 + (i.dark ? 0 : i.wind * 5)) * i.dt);
			f.y += Math.cos(f.age * 0.9 + s * 2) * 5 * i.dt;
			f.y = Math.max(i.ground - (i.dark ? 40 : 90), Math.min(i.ground - 3, f.y));
			f.color = i.dark ? 0xe6ff7a : 0xfff3cc;
			f.alpha = i.dark ? (i.season === "winter" ? 0 : Math.max(0, Math.sin(f.age * 1.7 + s))) : 0.42 * Math.max(0, Math.sin(f.age * 0.6 + s)) * i.day;
		}

		const colors = LEAVES[i.season];
		const falling = i.cave || !colors.length ? 0 : i.season === "autumn" ? C.leaves : Math.round(C.leaves / 3);
		while (this.leaves.length < falling) this.leaves.push({ x: i.left + r() * i.width, y: r() * i.ground, vx: 0, vy: 0, age: r() * 9, life: 0, w: 2, h: 1, color: 0, alpha: 0.95, seed: r() });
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

	get air(): Air {
		return { dust: [...this.dust, ...this.leaves], glow: [...this.sparks, ...this.floats], front: this.drops };
	}
}
