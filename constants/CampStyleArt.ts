import type { BuildingId, StyleId } from "./Camp";
import type { PixelRect } from "./CampArt";

// The bought looks of the buildings, drawn for every level 0..6 with shapes of their own (not the classic art recoloured):
//   dark  - a gothic fortress: black stone, jagged battlements and spires, iron braziers, purple fire, red pennons and skulls;
//   frost - ice: stacked blocks, crystal spires, icicles, cyan fire, pale banners.
// Same grid as CampArt: 64 x 34, the ground is row 24, every building stays inside its own strip of the scene.

type R = PixelRect;
const B = 24;

// dark palette
const D0 = "#0A0612";
const D1 = "#241C33";
const D2 = "#3A2F4A";
const D3 = "#5A4A75";
const V1 = "#6D28D9";
const V2 = "#A855F7";
const V3 = "#E9D5FF";
const RED = "#9B1C1C";
const RED2 = "#4C0F0F";
const BONE = "#E5E7EB";
const IRON = "#4B5563";
const IRON2 = "#9CA3AF";

// frost palette
const I0 = "#0B2540";
const I1 = "#5B86B0";
const I2 = "#9CC5E8";
const I3 = "#DDF1FF";
const I4 = "#F0F9FF";
const C1 = "#0E7490";
const C2 = "#22D3EE";
const C3 = "#7DD3FC";

const box = (x: number, y: number, w: number, h: number, c: string): R => [x, y, w, h, c];

/** A pointed spire: `h` rows narrowing from the base (width 2 * halfW + 1) to a single pixel at `topY`, centred on column `cx`. */
function spire(cx: number, topY: number, h: number, halfW: number, c: string): R[] {
	const rows: R[] = [];
	for (let row = 0; row < h; row++) {
		const half = Math.min(halfW, Math.floor((row * (halfW + 1)) / h));
		rows.push(box(cx - half, topY + row, half * 2 + 1, 1, c));
	}
	return rows;
}

// ---- dark ---------------------------------------------------------------------------------------------------------------

function darkWall(level: number): R[] {
	if (level <= 0) return [box(3, B - 2, 3, 2, D1), box(6, B - 3, 3, 3, D2), box(9, B - 1, 3, 1, D1)];
	const o: R[] = [];
	if (level <= 2) {
		// a palisade of black stakes with sharpened tips
		const stakes = level === 1 ? [4, 8, 12, 16] : [3, 6, 9, 12, 15, 18];
		const h = level === 1 ? 6 : 9;
		for (const x of stakes) o.push(box(x, B - h, 2, h, D1), box(x, B - h, 1, h, D2), box(x, B - h - 2, 1, 2, D3));
		o.push(box(stakes[0] - 1, B - 3, stakes[stakes.length - 1] - stakes[0] + 4, 1, IRON));
		if (level === 2) o.push(box(2, B - 6, 19, 1, IRON));
		return o;
	}
	// two wings and a taller gatehouse between them, with jagged battlements (a merlon and a spike) on top
	o.push(box(2, B - 8, 8, 8, D2), box(2, B - 8, 8, 1, D3), box(15, B - 8, 8, 8, D2), box(15, B - 8, 8, 1, D3), box(10, B - 12, 5, 12, D2), box(10, B - 12, 5, 1, D3), box(2, B - 1, 21, 1, D1));
	for (const x of [2, 6, 16, 20]) o.push(box(x, B - 10, 2, 2, D2), box(x, B - 13, 1, 3, D1));
	for (const x of [10, 12, 14]) o.push(box(x, B - 15, 1, 3, D1));
	o.push(box(5, B - 5, 1, 3, V2), box(18, B - 5, 1, 3, V2), box(10, B - 6, 5, 6, D0), box(11, B - 5, 3, 5, "#1A1026"));
	if (level >= 4) {
		// two corner spires with purple torches at the gate
		o.push(box(2, B - 16, 4, 16, D2), box(2, B - 16, 1, 16, D3), box(19, B - 16, 4, 16, D2), box(19, B - 16, 1, 16, D3));
		o.push(...spire(4, B - 22, 6, 2, D1), ...spire(21, B - 22, 6, 2, D1));
		o.push(box(8, B - 8, 1, 2, IRON), box(8, B - 9, 1, 1, V2), box(16, B - 8, 1, 2, IRON), box(16, B - 9, 1, 1, V2));
	}
	if (level >= 5) {
		// portcullis and a skull over the gate, glowing slits in the spires
		o.push(box(11, B - 5, 1, 5, IRON), box(13, B - 5, 1, 5, IRON), box(10, B - 3, 5, 1, IRON));
		o.push(box(11, B - 9, 3, 2, BONE), box(11, B - 8, 1, 1, RED2), box(13, B - 8, 1, 1, RED2));
		o.push(box(3, B - 12, 1, 3, V2), box(20, B - 12, 1, 3, V2));
	}
	if (level >= 6) {
		// silver trim and runes floating above the wall
		o.push(box(2, B - 9, 21, 1, IRON2), box(6, B - 17, 1, 1, V3), box(10, B - 19, 1, 1, V2), box(14, B - 17, 1, 1, V3), box(12, B - 21, 1, 1, V2), box(8, B - 22, 1, 1, V3));
		o.push(box(3, B - 14, 1, 1, V3), box(20, B - 14, 1, 1, V3));
	}
	return o;
}

function darkTower(level: number): R[] {
	if (level <= 0) return [box(47, B - 2, 3, 2, D1), box(50, B - 3, 3, 3, D2)];
	const o: R[] = [];
	if (level === 1) {
		o.push(box(48, B - 10, 4, 10, D1), box(48, B - 10, 1, 10, D2), ...spire(50, B - 15, 5, 2, D2), box(49, B - 7, 2, 3, V2));
		return o;
	}
	if (level === 2) {
		o.push(box(47, B - 14, 6, 14, D1), box(47, B - 14, 1, 14, D2), ...spire(50, B - 21, 7, 3, D2), box(48, B - 10, 1, 3, V2), box(51, B - 10, 1, 3, V2));
		return o;
	}
	// a gothic tower: wide base, tall body, a long spire, an arched window
	o.push(box(46, B - 16, 8, 16, D2), box(46, B - 16, 1, 16, D3), box(45, B - 5, 10, 5, D1), ...spire(50, B - 24, 8, 4, D1));
	o.push(box(48, B - 12, 4, 5, D0), box(49, B - 11, 2, 3, V2));
	if (level >= 4) {
		o.push(box(42, B - 10, 4, 10, D2), ...spire(43, B - 15, 5, 2, D1), box(43, B - 7, 1, 2, V2));
		o.push(box(54, B - 12, 2, 2, D1), box(55, B - 12, 1, 1, V3));
	}
	if (level >= 5) {
		o.push(box(54, B - 10, 4, 10, D2), ...spire(55, B - 15, 5, 2, D1), box(56, B - 7, 1, 2, V2));
		o.push(box(48, B - 12, 4, 4, D0), box(49, B - 11, 2, 2, V3), box(47, B - 6, 1, 4, IRON), box(52, B - 6, 1, 4, IRON));
	}
	if (level >= 6) {
		o.push(box(57, B - 21, 2, 2, V2), box(58, B - 23, 1, 1, V3), box(57, B - 19, 1, 3, V3), box(44, B - 20, 1, 1, V2), box(45, B - 3, 10, 1, V1));
	}
	return o;
}

function darkFire(level: number): R[] {
	if (level <= 0) return [box(39, B - 2, 6, 2, D1), box(40, B - 3, 4, 1, D2), box(38, B - 1, 8, 1, D1)];
	const o: R[] = [];
	if (level === 1) {
		o.push(box(38, B - 3, 6, 3, IRON), box(37, B - 3, 8, 1, IRON2), box(40, B - 6, 2, 3, V1), box(40, B - 5, 2, 2, V2));
		return o;
	}
	if (level === 2) {
		o.push(box(38, B - 8, 1, 8, IRON), box(43, B - 8, 1, 8, IRON), box(37, B - 8, 8, 2, IRON2), box(39, B - 13, 4, 5, V1), box(40, B - 12, 2, 4, V2), box(40, B - 10, 2, 2, V3));
		return o;
	}
	o.push(box(37, B - 2, 8, 2, D1), box(40, B - 8, 2, 6, IRON), box(36, B - 10, 10, 3, IRON2), box(37, B - 8, 8, 1, IRON), box(40, B - 7, 2, 2, BONE));
	o.push(box(38, B - 17, 6, 7, V1), box(39, B - 16, 4, 6, V2), box(40, B - 14, 2, 4, V3));
	if (level >= 4) {
		o.push(box(34, B - 4, 1, 4, BONE), box(34, B - 5, 1, 1, V2), box(47, B - 4, 1, 4, BONE), box(47, B - 5, 1, 1, V2), box(38, B - 20, 1, 1, V3), box(44, B - 19, 1, 1, V2));
	}
	if (level >= 5) {
		o.push(box(33, B - 1, 16, 1, D2), box(35, B - 2, 1, 1, V2), box(46, B - 2, 1, 1, V2), box(37, B - 19, 1, 3, V2), box(44, B - 18, 1, 2, V2));
	}
	if (level >= 6) {
		o.push(box(40, B - 24, 2, 7, V2), box(41, B - 23, 1, 5, V3), box(36, B - 21, 1, 1, V3), box(45, B - 22, 1, 1, V3), box(39, B - 22, 1, 1, V2), box(43, B - 23, 1, 1, V2));
	}
	return o;
}

function darkFlag(level: number): R[] {
	const x = 60;
	if (level <= 0) return [box(x, B - 8, 1, 8, D1)];
	const o: R[] = [box(x, B - 14, 1, 14, D1), box(x, B - 16, 1, 2, IRON2)];
	if (level === 1) return [...o, box(57, B - 13, 3, 3, RED)];
	o.push(box(55, B - 14, 5, 2, RED), box(55, B - 12, 3, 2, RED2));
	if (level >= 3) o.push(box(57, B - 13, 2, 2, BONE), box(57, B - 12, 1, 1, RED2), box(x, B - 17, 1, 1, IRON2));
	if (level >= 4) o.push(box(61, B - 12, 2, 3, RED2), box(x, B - 6, 1, 1, IRON));
	if (level >= 5) o.push(box(59, B - 9, 1, 3, IRON), box(59, B - 18, 1, 2, D1), box(61, B - 18, 1, 2, D1));
	if (level >= 6) o.push(box(59, B - 20, 3, 2, BONE), box(58, B - 22, 1, 2, D1), box(62, B - 22, 1, 2, D1), box(60, B - 23, 1, 1, V3), box(59, B - 20, 1, 1, RED2), box(61, B - 20, 1, 1, RED2));
	return o;
}

// ---- frost --------------------------------------------------------------------------------------------------------------

function frostWall(level: number): R[] {
	if (level <= 0) return [box(3, B - 2, 3, 2, I1), box(6, B - 3, 3, 3, I2), box(9, B - 1, 3, 1, I1)];
	const o: R[] = [];
	if (level === 1) {
		o.push(box(4, B - 3, 3, 3, I2), box(4, B - 3, 3, 1, I3), box(8, B - 4, 4, 4, I2), box(8, B - 4, 4, 1, I3), box(13, B - 3, 3, 3, I2), box(13, B - 3, 3, 1, I3));
		o.push(...spire(6, B - 7, 3, 1, I3), ...spire(11, B - 8, 4, 1, I3));
		return o;
	}
	if (level === 2) {
		o.push(box(3, B - 5, 18, 5, I2), box(3, B - 3, 18, 1, I1), box(8, B - 5, 1, 2, I1), box(14, B - 5, 1, 2, I1));
		for (const x of [3, 7, 11, 15, 19]) o.push(box(x, B - 6, 2, 1, I3));
		o.push(...spire(5, B - 10, 4, 1, I3), ...spire(12, B - 11, 5, 1, I3), ...spire(19, B - 10, 4, 1, I3));
		return o;
	}
	o.push(box(2, B - 9, 21, 9, I2), box(2, B - 9, 21, 1, I4), box(2, B - 6, 21, 1, I1), box(2, B - 3, 21, 1, I1));
	for (const x of [6, 13, 19, 9]) o.push(box(x, B - 9, 1, 3, I1), box(x + 2, B - 6, 1, 3, I1));
	for (const x of [3, 8, 13, 18]) o.push(...spire(x, B - 15, 6, 1, I3));
	for (const x of [5, 10, 15, 20]) o.push(box(x, B - 8, 1, 2, I3));
	o.push(box(10, B - 5, 5, 5, I0), box(11, B - 4, 3, 4, I1));
	if (level >= 4) {
		o.push(box(2, B - 17, 3, 17, I2), box(2, B - 17, 1, 17, I3), box(20, B - 17, 3, 17, I2), box(20, B - 17, 1, 17, I3));
		o.push(...spire(3, B - 23, 6, 1, I3), ...spire(21, B - 23, 6, 1, I3));
		o.push(box(3, B - 12, 1, 3, C2), box(21, B - 12, 1, 3, C2));
	}
	if (level >= 5) {
		o.push(box(11, B - 4, 3, 4, C2), box(12, B - 3, 1, 3, I4), box(2, B - 10, 21, 1, I4), box(7, B - 7, 1, 3, I3), box(17, B - 7, 1, 3, I3));
	}
	if (level >= 6) {
		o.push(...spire(8, B - 20, 7, 2, I3), ...spire(12, B - 23, 10, 3, I4), ...spire(16, B - 20, 7, 2, I3));
		o.push(box(5, B - 19, 1, 1, C3), box(19, B - 20, 1, 1, C3), box(10, B - 24, 1, 1, C3), box(14, B - 24, 1, 1, C3));
	}
	return o;
}

function frostTower(level: number): R[] {
	if (level <= 0) return [box(47, B - 2, 3, 2, I1), box(50, B - 3, 3, 3, I2)];
	const o: R[] = [];
	if (level === 1) {
		o.push(...spire(47, B - 8, 8, 1, I2), ...spire(50, B - 12, 12, 2, I2), ...spire(54, B - 9, 9, 1, I2));
		o.push(box(50, B - 11, 1, 10, I3), box(47, B - 7, 1, 6, I3), box(54, B - 8, 1, 7, I3));
		return o;
	}
	if (level === 2) {
		o.push(box(47, B - 11, 6, 11, I2), box(47, B - 11, 6, 1, I4), box(47, B - 6, 6, 1, I1), box(49, B - 11, 1, 5, I1), ...spire(50, B - 18, 7, 3, I3));
		return o;
	}
	o.push(box(47, B - 15, 6, 15, I2), box(47, B - 15, 6, 1, I4), box(47, B - 10, 6, 1, I1), box(47, B - 5, 6, 1, I1), box(49, B - 15, 1, 5, I1), box(51, B - 10, 1, 5, I1));
	o.push(...spire(50, B - 23, 8, 3, I3), ...spire(47, B - 20, 5, 1, I3), ...spire(53, B - 20, 5, 1, I3));
	if (level >= 4) o.push(...spire(43, B - 9, 9, 2, I2), ...spire(57, B - 8, 8, 2, I2), box(43, B - 8, 1, 7, I3), box(57, B - 7, 1, 6, I3));
	if (level >= 5) o.push(box(48, B - 11, 4, 5, I0), box(49, B - 10, 2, 3, C2), box(47, B - 14, 1, 3, I3), box(50, B - 14, 1, 3, I3), box(53, B - 14, 1, 3, I3));
	if (level >= 6) o.push(box(47, B - 16, 6, 1, I4), box(58, B - 18, 1, 2, I3), box(44, B - 20, 1, 2, I3), box(55, B - 22, 1, 1, C3), box(46, B - 23, 1, 1, C3), box(49, B - 24, 2, 1, I4));
	return o;
}

function frostFire(level: number): R[] {
	if (level <= 0) return [box(39, B - 2, 6, 2, I1), box(38, B - 1, 8, 1, I2)];
	const o: R[] = [];
	if (level === 1) {
		o.push(box(38, B - 3, 6, 3, I2), box(38, B - 3, 6, 1, I3), box(40, B - 6, 2, 3, C1), box(40, B - 5, 2, 2, C2));
		return o;
	}
	o.push(box(37, B - 4, 8, 1, I3), box(38, B - 3, 6, 1, I2), box(39, B - 2, 4, 2, I1));
	if (level === 2) {
		o.push(box(39, B - 10, 4, 6, C1), box(40, B - 9, 2, 5, C2), box(40, B - 7, 2, 3, I4));
		return o;
	}
	o.push(box(38, B - 15, 6, 11, C1), box(39, B - 14, 4, 10, C2), box(40, B - 12, 2, 8, I4), ...spire(36, B - 11, 7, 1, I3), ...spire(46, B - 11, 7, 1, I3));
	if (level >= 4) o.push(box(34, B - 6, 1, 1, C3), box(47, B - 8, 1, 1, C3), box(38, B - 17, 1, 1, I4), box(43, B - 16, 1, 1, C3), box(35, B - 14, 1, 1, I4));
	if (level >= 5) o.push(...spire(35, B - 16, 9, 2, I2), ...spire(47, B - 16, 9, 2, I2), box(35, B - 15, 1, 8, I3), box(47, B - 15, 1, 8, I3));
	if (level >= 6) o.push(box(40, B - 24, 2, 8, C2), box(41, B - 23, 1, 6, I4), box(37, B - 21, 1, 1, C3), box(44, B - 22, 1, 1, I4), box(39, B - 22, 1, 1, C3));
	return o;
}

function frostFlag(level: number): R[] {
	const x = 60;
	if (level <= 0) return [box(x, B - 8, 1, 8, I1)];
	const o: R[] = [box(x, B - 14, 1, 14, I2), box(x, B - 16, 1, 2, I3)];
	if (level === 1) return [...o, box(57, B - 13, 3, 3, C3)];
	o.push(box(55, B - 14, 5, 5, C3), box(55, B - 14, 5, 1, I4));
	if (level >= 3) o.push(box(57, B - 12, 1, 3, I4), box(56, B - 11, 3, 1, I4));
	if (level >= 4) o.push(box(61, B - 12, 2, 4, C1), box(55, B - 8, 1, 2, I3), box(57, B - 8, 1, 2, I3), box(59, B - 8, 1, 2, I3));
	if (level >= 5) o.push(...spire(x, B - 20, 4, 1, I3));
	if (level >= 6) o.push(box(x, B - 23, 1, 3, I4), box(58, B - 21, 1, 1, C3), box(62, B - 19, 1, 1, C3), box(57, B - 17, 1, 1, I4));
	return o;
}

const DARK: Record<BuildingId, (level: number) => R[]> = { wall: darkWall, tower: darkTower, fire: darkFire, flag: darkFlag };
const FROST: Record<BuildingId, (level: number) => R[]> = { wall: frostWall, tower: frostTower, fire: frostFire, flag: frostFlag };

/** The art of a building in a bought look at a level (0..6). Classic is drawn by CampArt itself. */
export function styledBuildingRects(building: BuildingId, style: Exclude<StyleId, "classic">, level: number): R[] {
	const clamped = Math.max(0, Math.min(6, Math.floor(Number.isFinite(level) ? level : 0)));
	return (style === "dark" ? DARK : FROST)[building](clamped);
}
