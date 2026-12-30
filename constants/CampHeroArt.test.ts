// The hero's painted sheets: no stray specks away from the body (a yellow pixel once sat under the wolf), and no walking
// animal with a transparent line cut across its legs.
import { HERO_ITEMS, HERO_SLOTS } from "./CampHero";

const fs = require("fs") as typeof import("fs");
const path = require("path") as typeof import("path");
const { PNG } = require("pngjs");

type Frame = { size: number; on: (x: number, y: number) => boolean };

function framesOf(file: string): Frame[] {
	const png = PNG.sync.read(fs.readFileSync(path.join(__dirname, "..", "assets", file)));
	const size = png.height;
	return Array.from({ length: png.width / size }, (_, k) => ({
		size,
		on: (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && png.data[(y * png.width + k * size + x) * 4 + 3] > 0,
	}));
}

/** The 8-connected pieces of a frame, biggest first. */
function pieces({ size, on }: Frame): [number, number][][] {
	const seen = new Set<number>();
	const out: [number, number][][] = [];
	for (let y = 0; y < size; y++)
		for (let x = 0; x < size; x++) {
			if (!on(x, y) || seen.has(y * size + x)) continue;
			const piece: [number, number][] = [[x, y]];
			seen.add(y * size + x);
			for (let i = 0; i < piece.length; i++)
				for (let dx = -1; dx <= 1; dx++)
					for (let dy = -1; dy <= 1; dy++) {
						const u = piece[i][0] + dx, v = piece[i][1] + dy;
						if (on(u, v) && !seen.has(v * size + u)) { seen.add(v * size + u); piece.push([u, v]); }
					}
			out.push(piece);
		}
	return out.sort((a, b) => b.length - a.length);
}

const sheets: string[] = [];
for (const slot of HERO_SLOTS)
	for (const item of HERO_ITEMS[slot]) {
		if (slot === "legend" && (item === "none" || item === "silver")) continue;
		sheets.push(`camp/people-hero_${slot}_${item}.png`);
		if (slot === "legend") sheets.push(`camp/people-hero_legend_${item}_run.png`);
	}
const walkers = [...sheets.filter((s) => /_(mount|legend)_/.test(s)), "kingdom/monarch-walk.png", "kingdom/monarch-run.png"];

describe("the hero's sheets", () => {
	it.each(["fire", "frost", "sun", "void", "toxic"])("registers the %s idle and graze to the walk", item => {
		const poses = (name: string) => framesOf("camp/people-hero_" + name + ".png");
		const base = "legend_" + item;
		const bounds = (f: Frame) => {
			const rows = pieces(f).flat().map(([, y]) => y);
			return [Math.min(...rows), Math.max(...rows)];
		};
		const [top, ground] = bounds(poses(base)[0]);
		const idle = poses(base + "_idle").map(bounds);
		expect(idle[0]).toEqual([top, ground]);
		expect(new Set(idle.map(([y]) => y)).size).toBeGreaterThan(1);
		idle.forEach(([y, foot], i) => {
			expect(foot).toBe(ground);
			expect(Math.abs(y - idle[(i + 1) % idle.length][0])).toBeLessThanOrEqual(1);
		});
		expect(bounds(poses("graze_" + base)[0])).toEqual([top, ground]);
	});

	it.each(["silver", "fire", "frost", "sun", "void", "toxic"])("holds one leap of the %s legend in a gallop, not two", item => {
		const frames = framesOf(`camp/people-hero_legend_${item}_run.png`);
		const n = frames.length;
		// how much the lower part of two pictures differs
		const apart = (a: Frame, b: Frame) => {
			let count = 0;
			for (let y = 52; y < 76; y++) for (let x = 0; x < 76; x++) if (a.on(x, y) !== b.on(x, y)) count++;
			return count;
		};
		const mean = (step: number) => frames.reduce((sum, frame, k) => sum + apart(frame, frames[(k + step) % n]), 0) / n;
		// half a turn later the legs are as far from where they were as they get; two strides in a sheet would be back there
		expect([item, mean(Math.floor(n / 2)) > mean(1)]).toEqual([item, true]);
	});

	it.each(sheets)("has no stray pixels: %s", (file) => {
		// a race is a head and two hands: they hold on to the sleeves of whatever he wears
		const clothes = file.includes("hero_body_") ? HERO_ITEMS.outfit.map((outfit) => framesOf(`camp/people-hero_outfit_${outfit}.png`)) : [];
		framesOf(file).forEach((frame, k) => {
			const all = pieces(frame);
			const beside = (x: number, y: number) => clothes.length > 0 && clothes.every((outfit) => outfit[k].on(x, y));
			for (const piece of all.filter((p) => p.length < 6)) {
				const own = new Set(piece.map(([x, y]) => y * frame.size + x));
				const near = piece.some(([x, y]) => {
					for (let u = x - 2; u <= x + 2; u++) for (let v = y - 2; v <= y + 2; v++) if ((frame.on(u, v) && !own.has(v * frame.size + u)) || beside(u, v)) return true;
					return false;
				});
				expect([k, piece[0], near]).toEqual([k, piece[0], true]);
			}
		});
	});

	it.each(walkers)("keeps the legs in one piece, with no line cut across them: %s", (file) => {
		framesOf(file).forEach((frame, k) => {
			const { size, on } = frame;
			const painted = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => on(x, y)).some(Boolean));
			const last = painted.lastIndexOf(true);
			for (let y = Math.max(painted.indexOf(true), Math.floor(size * 0.6)); y < last; y++) expect([k, y, painted[y]]).toEqual([k, y, true]);
			// a sliced leg falls apart from the body: nothing of any size may hang loose in the lower part
			const loose = pieces(frame).slice(1).filter((p) => p.length >= 6 && p.some(([, y]) => y > size * 0.7));
			expect([k, loose.map((p) => p[0])]).toEqual([k, []]);
		});
	});
});
