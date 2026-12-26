import type { Speck } from "./particles";

// The cave comes down behind the rider: grit and small stones rain from the vault in thin streaks, more of them the nearer
// the flash is, and dust jumps where they strike. The great stones are camp's own (components/camp/CaveArt.tsx), the flash
// is in siege-engine/shaders/atmosphere.ts. Sixths of a cell of the world.

type Bit = Speck & { floor: number };
const MOST = 150;
const STONE = [0x8d84a4, 0x6a6282, 0x4b4560, 0xb7afc8];

export class CaveFall {
	readonly bits: Bit[] = [];
	private owed = 0;
	constructor(private random: () => number = Math.random) {}

	out() { this.bits.length = 0; }
	/** `near` 0..1: how close the flash is. */
	step(dt: number, near: number, left: number, width: number, ground: number) {
		const r = this.random;
		for (this.owed += (26 + 95 * near) * dt; this.owed >= 1; this.owed--) {
			if (this.bits.length >= MOST) continue;
			const big = r() < 0.14;
			this.bits.push({ x: left + r() * width, y: -4 - r() * 20, vx: (r() - 0.5) * 8, vy: 60 + r() * 120, age: 0, life: 2, w: big ? 2 : 1, h: big ? 2 : 2 + Math.floor(r() * 4), color: STONE[Math.floor(r() * STONE.length)], alpha: 1, floor: ground - (r() < 0.7 ? 1 : 0) });
		}
		let kept = 0;
		for (const b of this.bits) {
			b.age += dt;
			if (b.age >= b.life) continue;
			b.vy += (b.art ? 0 : 330) * dt;
			b.x += b.vx * dt;
			b.y += b.vy * dt;
			if (!b.art && b.y >= b.floor) {
				// where it strikes the road, a spit of dust
				if (r() < 0.45) { b.art = "scuff7"; b.y = ground; b.vx = b.vy = 0; b.age = 0; b.life = 0.35; b.flip = r() < 0.5; }
				else continue;
			}
			this.bits[kept++] = b;
		}
		this.bits.length = kept;
	}
}
