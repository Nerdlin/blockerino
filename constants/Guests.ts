import type { Front } from "./CampFront";
import { nightsHere } from "./CampFront";
import { CORE_X, FARM_X, KEEP_X, type Flank } from "./CampWorld";
import { thaw } from "./Edict";
import { lairs, leadFlank } from "./Raids";
import { addShards, RUNES, SHARDS_MOST, shardsOf, type Rune } from "./Runes";
import { moonForNight } from "./Siege";

// Somebody comes by day, once in four or five days: a trader with a shard of a rune, a scout out of the wood who has seen where they gather,
// a minstrel. Each stays until the dusk of that day. Pure rules; components/camp/Guests.tsx draws them.

export type Guest = "trader" | "scout" | "minstrel";
export const GUESTS: readonly Guest[] = ["trader", "scout", "minstrel"];
/** `day`: the only day he is here; `rune`: what the trader has with him. */
export type Visit = { id: Guest; day: number; rune?: Rune; /** he has been paid */ paid?: true };
/** The first of them comes on this morning at the earliest, and then one every so many days. */
export const FIRST_GUEST = 3, GUEST_EVERY = [4, 5] as const;
export const TRADER_COINS = 6, SONG_COINS = 3;
/** What the song is worth on the night after it: the bows and the hammers go so much quicker. */
export const SONG = 1.15;
/** Where each of them stops: the trader before the west gate, by the field; the scout by the door of the hall; the minstrel by the great tower, inside the walls. */
export const GUEST_X: Readonly<Record<Guest, number>> = { trader: FARM_X + 41.5, scout: KEEP_X + 9, minstrel: CORE_X + 72.6 };
export const GUEST_REACH = 2.8;

type Told = Pick<Front, "guest" | "days">;
export const guestHere = (front: Told): Visit | undefined => (front.guest && front.guest.day === (front.days ?? 0) ? front.guest : undefined);
/** The day has just been counted: who comes today? */
export function callGuest(front: Front, random: () => number = Math.random): Front {
	const day = front.days ?? 0, due = front.visit ?? Math.max(FIRST_GUEST, day);
	if (day < due) return front.visit === due ? front : { ...front, visit: due };
	const roll = (n: number) => Math.min(n - 1, Math.floor(random() * n));
	// never the same one twice, a trader only with a shard there is room for, and a scout only while there is somebody to see
	const wares = RUNES.filter((rune) => shardsOf(front, rune) < SHARDS_MOST);
	const able = GUESTS.filter((id) => id !== front.guest?.id && (id !== "trader" || wares.length) && (id !== "scout" || lairs(front).length));
	const id = able[roll(able.length)];
	return { ...front, visit: day + GUEST_EVERY[roll(GUEST_EVERY.length)], guest: { id, day, ...(id === "trader" ? { rune: wares[roll(wares.length)] } : {}) } };
}
/** A new morning: the edict of a winter that is over is forgotten, and somebody may be on his way. */
export const newMorning = (front: Front, random?: () => number): Front => callGuest(thaw(front), random);

export const canTrade = (front: Front) => { const guest = guestHere(front); return guest?.id === "trader" && !guest.paid && !!guest.rune && shardsOf(front, guest.rune) < SHARDS_MOST; };
export const buyShard = (front: Front): Front => (canTrade(front) ? { ...addShards(front, [front.guest!.rune!]), guest: { ...front.guest!, paid: true } } : front);
export const canSing = (front: Front) => { const guest = guestHere(front); return guest?.id === "minstrel" && !guest.paid; };
export const orderSong = (front: Front): Front => (canSing(front) ? { ...front, song: front.days ?? 0, guest: { ...front.guest!, paid: true } } : front);
/** The night that follows a day belongs to it: the song holds until the morning. */
export const songOn = (front: Pick<Front, "song" | "days">) => front.song !== undefined && front.song === (front.days ?? 0);

/** What the scout has seen: a red moon within the next nights, or else the side of tonight's wave. `nights`: how many are quiet before it. */
export type Tidings = { side: Flank; blood: boolean; nights: number };
export const SEES_NIGHTS = 4;
export function tidings(front: Front): Tidings | null {
	if (!lairs(front).length) return null;
	const side = (n: number) => leadFlank({ ...front, wrath: undefined, here: nightsHere(front) + n });
	for (let n = 0; n < SEES_NIGHTS; n++) if (moonForNight((front.days ?? 0) + 1 + n) === "blood") return { side: side(n), blood: true, nights: n };
	// a night of truce has no wave
	const n = [0, 1].find((it) => moonForNight((front.days ?? 0) + 1 + it) !== "rest") ?? 0;
	return { side: side(n), blood: false, nights: n };
}

const whole = (n: unknown) => Number.isSafeInteger(n) && (n as number) >= 0;
export const guestsValid = (front: Pick<Front, "guest" | "visit" | "song" | "edict">) =>
	(front.guest === undefined || (!!front.guest && GUESTS.includes(front.guest.id) && whole(front.guest.day) && (front.guest.rune === undefined || RUNES.includes(front.guest.rune))))
	&& (front.visit === undefined || whole(front.visit)) && (front.song === undefined || whole(front.song)) && (front.edict === undefined || front.edict === "watch" || front.edict === "thrift");
