import { FOE_EYES } from "@/constants/FoeEyes";

// By night a raider is a black shape on black with one bright dot at the height of his head; his body and his mask are seen only
// where the light of a flame falls on them. The place of the dot in every picture is measured from the art (scripts/grid_folk.py).

/** Its size, pixels of the grid. */
export const EYE = { w: 2, h: 3 };

const SHEET = new RegExp(`grid(?:[\\\\/_]|%2F)(${Object.keys(FOE_EYES).sort((a, b) => b.length - a.length).join("|")})(?:\\.[0-9a-f]+)?\\.png`, "i");
const names = new Map<string, string | null>();
/** The sheet of a raider behind this address. */
export function foeSheet(url: string): string | null {
	let name = names.get(url);
	if (name === undefined) names.set(url, (name = url.startsWith("data:") ? null : SHEET.exec(url)?.[1] ?? null));
	return name;
}

/** Left and top of the dot in the part `crop` of a sheet, drawn one to one; undefined when it lies outside of that part. */
export function eyeIn(url: string, crop: { x: number; y: number; w: number; h: number }): [number, number] | undefined {
	const name = foeSheet(url);
	if (!name) return undefined;
	const { w, at } = FOE_EYES[name], frame = Math.max(0, Math.min(at.length - 1, Math.floor((crop.x + crop.w / 2) / w)));
	const x = frame * w + at[frame][0] - crop.x, y = at[frame][1] - crop.y;
	return x < 0 || y < 0 || x + EYE.w > crop.w || y + EYE.h > crop.h ? undefined : [Math.round(x), Math.round(y)];
}
