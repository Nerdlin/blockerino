import { brought, guides, ISLANDS, islandNumber, type Front } from "./CampFront";
import { DOCTRINES } from "./Doctrines";
import { cleansed } from "./Isles";
import { resonanceAt } from "./Resonance";
import { RUNES } from "./Runes";

// The chronicle: what the king has met on his way, the open entries of the bestiary. An entry is "<section>:<id>". Pure rules;
// the page of it is components/CampChronicle.tsx, its words are constants/i18n/chronicle.ts.

const ENTRIES = {
	foe: ["raider", "mask", "flyer", "brute", "hunter", "colossus"],
	rune: RUNES,
	resonance: ["shock", "conductor", "spark", "alchemy"],
	/** the doctrines, and the two edicts of the winter */
	way: [...DOCTRINES[3], ...DOCTRINES[5], "watch", "thrift"],
	hermit: ["watch", "guard", "baker", "groom"],
	place: ["altar", "crypt", "monolith", "healer", "dock", "beacon"],
	isle: ["1", "2", "3", "4", "5"],
} as const;
export type ChronicleSection = keyof typeof ENTRIES;
export type ChronicleId = `${ChronicleSection}:${string}`;
export const CHRONICLE: readonly { id: ChronicleSection; entries: readonly ChronicleId[] }[] = (Object.keys(ENTRIES) as ChronicleSection[])
	.map((id) => ({ id, entries: ENTRIES[id].map((it): ChronicleId => `${id}:${it}`) }));
export const CHRONICLE_IDS: readonly ChronicleId[] = CHRONICLE.flatMap((it) => it.entries);
export const CHRONICLE_ALL = CHRONICLE_IDS.length;

type Told = Pick<Front, "known">;
export const knows = (front: Told, id: string) => !!front.known?.includes(id);
export const openCount = (front: Told) => CHRONICLE_IDS.filter((id) => knows(front, id)).length;
/** The same front when nothing of it is new. What the chronicle has no page for is passed over. */
export function learn(front: Front, ...ids: string[]): Front {
	if (!ids.some((id) => (CHRONICLE_IDS as readonly string[]).includes(id) && !knows(front, id))) return front;
	return { ...front, known: CHRONICLE_IDS.filter((id) => knows(front, id) || ids.includes(id)) };
}
export const knownValid = (list: string[] | undefined) => list === undefined || (Array.isArray(list) && new Set(list).size === list.length
	&& list.every((id) => (CHRONICLE_IDS as readonly string[]).includes(id)));

/** What a save of before the chronicle has plainly met already, read off its own fields. It may be called again and again. */
export function backfill(front: Front): Front {
	const coasts = Object.values(front.coasts ?? {}), shores = [front, ...coasts];
	const seen: ChronicleId[] = [];
	// the islands come one after another, so all before the farthest one have been seen
	const farthest = Math.max(islandNumber(front.island), ...Object.keys(front.coasts ?? {}).map(Number));
	for (let i = 1; i <= ((front.island ?? 1) > ISLANDS.length ? ISLANDS.length : farthest); i++) seen.push(`isle:${i}`);
	// the first nest of a crypt sends raiders and a mask out
	const crypt = shores.some((it) => it.crypt !== undefined);
	if (crypt || (front.days ?? 0) > 0 || shores.some((it) => it.tally?.slain)) seen.push("foe:raider");
	if (crypt) seen.push("foe:mask", "place:crypt");
	if (front.colossus !== undefined) seen.push("foe:colossus");
	for (const rune of RUNES) if (front.shards?.[rune] || shores.some((it) => Object.values(it.runes ?? {}).some((set) => set?.kind === rune))) seen.push(`rune:${rune}`);
	for (const it of shores) for (const way of it.doctrines ?? []) seen.push(`way:${way}`);
	if (front.edict) seen.push(`way:${front.edict}`);
	for (const side of ["west", "east"] as const) { const both = resonanceAt(front, side); if (both) seen.push(`resonance:${both}`); }
	const met = brought(front);
	for (const guide of [...guides(front), ...(met ? [met] : [])]) seen.push(`hermit:${guide}`);
	if (shores.some((it) => it.altar !== undefined)) seen.push("place:altar");
	if (shores.some((it) => it.monolith !== undefined)) seen.push("place:monolith");
	// `crypt` of a coast is the crypt of that island, so the healer moved in wherever one was emptied
	if (cleansed(front) || coasts.some((it) => it.crypt === 0)) seen.push("place:healer");
	// nothing is written of the portal by the pier until somebody has struck it
	if (shores.some((it) => it.dock !== undefined)) seen.push("place:dock");
	if (shores.some((it) => (it.beacon ?? 0) > 0)) seen.push("place:beacon");
	return learn(front, ...seen);
}
