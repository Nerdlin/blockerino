import type { Front } from "./CampFront";

// What one deed of a guest changed in the camp, small enough to send. The one who runs the camp puts it into the camp as it
// stands with him by then: his own coins and buildings of the last second are not lost under it.
export type Patch =
	/** a number: how much it went up or down, and what it became for whoever had none */ | { d: number; to: number }
	/** a mask of bits: which were set and which were cleared */ | { on: number; off: number }
	| { set: unknown } | { gone: 1 }
	| { in: Record<string, Patch> }
	/** a list that grew or shrank */ | { less: unknown[]; more: unknown[] }
	/** a list as long as before */ | { at: Record<string, Patch> };

/** Numbers that are a bit for each thing: two riders who take the same coin must not add it twice. */
const MASKS = new Set(["gathered", "built", "cleared", "monolith", "hailed"]);
const plain = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** Null when nothing differs. */
export function diff(before: unknown, after: unknown, key = ""): Patch | null {
	if (same(before, after)) return null;
	if (after === undefined) return { gone: 1 };
	if (typeof before === "number" && typeof after === "number")
		return MASKS.has(key) ? { on: after & ~before, off: before & ~after } : { d: after - before, to: after };
	if (MASKS.has(key) && before === undefined && typeof after === "number") return { on: after, off: 0 };
	if (Array.isArray(before) && Array.isArray(after)) {
		if (before.length === after.length) {
			const at: Record<string, Patch> = {};
			after.forEach((value, i) => { const p = diff(before[i], value); if (p) at[i] = p; });
			return { at };
		}
		const less = [...before], more: unknown[] = [];
		for (const value of after) {
			const i = less.findIndex((it) => same(it, value));
			if (i >= 0) less.splice(i, 1);
			else more.push(value);
		}
		return { less, more };
	}
	if (plain(before) && plain(after)) {
		const into: Record<string, Patch> = {};
		for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
			const p = diff(before[name], after[name], name);
			if (p) into[name] = p;
		}
		return Object.keys(into).length ? { in: into } : null;
	}
	return { set: after };
}

export function apply(now: unknown, p: Patch): unknown {
	if ("d" in p) return typeof now === "number" ? now + p.d : p.to;
	if ("on" in p) return ((typeof now === "number" ? now : 0) | p.on) & ~p.off;
	if ("set" in p) return p.set;
	if ("gone" in p) return undefined;
	if ("at" in p) return Array.isArray(now) ? now.map((value, i) => (p.at[i] ? apply(value, p.at[i]) : value)) : now;
	if ("less" in p) {
		const list = Array.isArray(now) ? [...now] : [];
		for (const value of p.less) { const i = list.findIndex((it) => same(it, value)); if (i >= 0) list.splice(i, 1); }
		return [...list, ...p.more];
	}
	const next: Record<string, unknown> = plain(now) ? { ...now } : {};
	for (const [name, part] of Object.entries(p.in)) {
		if (name === "__proto__") continue;
		const value = apply(next[name], part);
		if (value === undefined) delete next[name];
		else next[name] = value;
	}
	return next;
}

/** The squad on the march has to be the very object that stands in the list (siege-engine/phone/bridge.ts). */
export function applyFront(front: Front, p: Patch): Front {
	const next = apply(front, p) as Front, squad = next.assault?.squad;
	const twin = squad && next.squads?.find((it) => it === squad || same(it, squad));
	return twin && twin !== squad ? { ...next, assault: { ...next.assault!, squad: twin } } : next;
}
