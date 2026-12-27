import {
	SERVER_BUILDING_COSTS, SERVER_DISTRICT_COST, breakHeart, buildDistrict, buyHero, buyStyle, campBare, CAVE_HP, earnStones, settleCave, upgradeBuilding, wearHero, wearStyle,
	type BuildingId, type CampState, type District, type StyleId,
} from "./Camp";
import type { HeroSlot } from "./CampHero";

// The camp is played on the device: a purchase counts at once, with a connection or without. For a signed-in player each
// of them is also written down here, in order, and told to the server when it can be reached (constants/CampStore.ts).
// What the player sees is always "the camp as the server last had it, plus everything it has not heard of yet".

export type CampOp =
	/** coins earned; `gift` is the first purse of a campaign: only a bare camp takes it. `sent` is asked for again under its id */
	| { k: "add"; at: number; n: number; gift?: true; sent?: { id: string; amount: number } }
	/** coins spent one by one (hands, stalls, a run); `before` is what the server had when the last one was sent */
	| { k: "spend"; at: number; n: number; before?: number }
	/** `n`: what has been paid for it here. The server asks more; as it is given the difference, `n` grows up to its price. Without it the server's price was paid */
	| { k: "up"; at: number; id: BuildingId; to: number; n?: number; sent?: { id: string; amount: number } }
	| { k: "plot"; at: number; id: District; to: number; n?: number; sent?: { id: string; amount: number } }
	| { k: "look"; at: number; building: BuildingId; style: StyleId }
	| { k: "hero"; at: number; slot: HeroSlot; item: string }
	| { k: "heart"; at: number };

export interface Ledger {
	/** The camp without the operations below: the server's own word once `known`, until then what the device had. */
	base: CampState | null;
	known?: boolean;
	ops: CampOp[];
	/** The UTC day on which the server took no more coins: the rest waits for the next one. */
	full?: string;
	boughtToday?: number;
	buyLimit?: number;
	stonePrice?: number;
}
export const emptyLedger = (): Ledger => ({ base: null, ops: [] });

/** What the server takes for a purchase, and what it has to be given before it hears of it. */
export const serverPrice = (op: Extract<CampOp, { k: "up" | "plot" }>) => (op.k === "up" ? SERVER_BUILDING_COSTS[op.id][op.to - 1] : SERVER_DISTRICT_COST[op.to - 1]) ?? 0;
export const shortfall = (op: Extract<CampOp, { k: "up" | "plot" }>) => Math.max(0, serverPrice(op) - (op.n ?? serverPrice(op)));

/** What one operation makes of a camp. One that no longer fits (the coins went elsewhere) leaves it as it was. */
export function applyOp(was: CampState, op: CampOp): CampState {
	const camp = settleCave(was, op.at);
	switch (op.k) {
		case "add": return op.gift && !campBare(camp) ? camp : earnStones(camp, op.n);
		case "spend": return { ...camp, stones: Math.max(0, camp.stones - op.n) };
		case "up": return camp.levels[op.id] >= op.to ? camp : upgradeBuilding(camp, op.id, op.n ?? serverPrice(op)).camp;
		case "plot": return (camp.districts?.[op.id] ?? 0) >= op.to ? camp : buildDistrict(camp, op.id, op.n ?? serverPrice(op));
		case "look": return wearStyle(buyStyle(camp, op.building, op.style).camp, op.building, op.style);
		case "hero": return wearHero(buyHero(camp, op.slot, op.item).camp, op.slot, op.item);
		// the blow that brings the cave down takes whatever shields were left
		case "heart": return breakHeart({ ...camp, caveHits: CAVE_HP }, op.at);
	}
}
export const replay = (base: CampState, ops: readonly CampOp[]): CampState => ops.reduce(applyOp, base);

/** Writes an operation down. Coins that come or go one after the other are one line of the book. */
export function record(ops: readonly CampOp[], op: CampOp): CampOp[] {
	const last = ops[ops.length - 1];
	if (op.k === "add" && last?.k === "add" && !op.gift && !last.gift) return [...ops.slice(0, -1), { ...last, n: last.n + op.n }];
	if (op.k === "spend" && last?.k === "spend") return [...ops.slice(0, -1), { ...last, n: last.n + op.n }];
	return [...ops, op];
}

const count = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value > 0;
/** A book read from storage: damaged lines are left out, the rest is kept. */
export function readLedger(raw: string | null, normalize: (raw: unknown) => CampState): Ledger {
	if (!raw) return emptyLedger();
	try {
		const { base, ops, ...rest } = JSON.parse(raw) as Partial<Ledger>;
		const kinds = ["add", "spend", "up", "plot", "look", "hero", "heart"];
		return {
			...rest, base: base ? normalize(base) : null,
			ops: Array.isArray(ops) ? ops.filter((op) => !!op && kinds.includes(op.k) && count(op.at) && ((op.k !== "add" && op.k !== "spend") || count(op.n)) && ((op.k !== "up" && op.k !== "plot") || (count(op.to) && (op.n === undefined || op.n === 0 || count(op.n))))) : [],
		};
	} catch {
		return emptyLedger();
	}
}
