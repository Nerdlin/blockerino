import { seekers, VAGRANTS_MOST, type Front } from "./CampFront";
import type { BuildingId } from "./Camp";
import { freeHands, IDLE_X, RACK, spendHand, TAKES_MS, takeScythe, walkMs } from "./Farmers";
import { STANDS, type Stand } from "./CampWorld";
import { toolsOf, type Tool } from "./Works";

// The stalls of the bows and the hammers, as in Kingdom Two Crowns: a coin makes a tool and not a man. It hangs on the rack until a villager
// without a trade comes for it, and only then the village has one archer or one builder more. The scythes do the same (Farmers.ts).

type Levels = Record<BuildingId, number>;
/** Somebody on his way to the rack. */
export type Taking = { tool: Tool; since: number };

export const onRack = (front: Pick<Front, "rack">, tool: Tool) => front.rack?.[tool] ?? 0;
/** Nobody has set out for so many of them yet. */
const loose = (front: Front, tool: Tool) => onRack(front, tool) - (front.taking?.filter((it) => it.tool === tool).length ?? 0);
/** Why no tool is sold now: the rack is full. There is no other limit: the village has as many archers and builders as the king has coins and men. */
export const toolNeeds = (front: Front, tool: Tool): "rack" | null => (onRack(front, tool) >= RACK ? "rack" : null);
export const buyTool = (front: Front, tool: Tool): Front =>
	toolNeeds(front, tool) ? front : { ...front, rack: { ...front.rack, [tool]: onRack(front, tool) + 1 } };

// ---- tools that lie on the ground ----------------------------------------------------------------------------------------------
// Struck out of somebody's hands, or out of the arms of a Greed who had one. It lies there until a villager picks it up or a Greed
// does. It is kept with the expedition; an island never shows what lies on another one.

export type GroundTool = { id: number; tool: Stand; x: number; island: number };
export type Grounded = Front & { ground?: GroundTool[] };
/** More than the village can ever hold at once is nobody's loss: the oldest goes. */
export const GROUND_MOST = 24;
export const groundTools = (front: Front): GroundTool[] => (front as Grounded).ground?.filter((it) => it.island === (front.island ?? 1)) ?? [];
export function dropTool(front: Front, tool: Stand, x: number): Front {
	const was = (front as Grounded).ground ?? [], id = was.reduce((most, it) => Math.max(most, it.id), 0) + 1;
	return { ...front, ground: [...was, { id, tool, x: Math.round(x * 10) / 10, island: front.island ?? 1 }].slice(-GROUND_MOST) } as Front;
}
export function removeTool(front: Front, id: number): Front {
	const was = (front as Grounded).ground;
	if (!was?.some((it) => it.id === id)) return front;
	const left = was.filter((it) => it.id !== id);
	return { ...front, ground: left.length ? left : undefined } as Front;
}
/** A villager without a trade has reached it: he is an archer or a builder again, or sets out as a farmer. */
export function pickUpTool(front: Front, levels: Levels, mill: number, id: number, now: number): Front {
	const it = groundTools(front).find((t) => t.id === id);
	if (!it || !freeHands(front, now)) return front;
	const next = removeTool(front, id);
	if (it.tool === "scythe") return takeScythe({ ...next, scythes: Math.min(RACK, (next.scythes ?? 0) + 1) }, mill, now);
	return { ...spendHand(next, now), tools: { bow: toolsOf(front, levels, "bow"), hammer: toolsOf(front, levels, "hammer"), [it.tool]: toolsOf(front, levels, it.tool) + 1 } };
}

/** From the door of the hall until the tool is in his hands. */
export const fetchMs = (tool: Tool) => walkMs(IDLE_X, STANDS[tool].x) + TAKES_MS;
/** One villager without a trade sets out for a tool: a hammer when there is no builder at all, then a bow, a hammer, or (by day) a scythe. */
export function takeTool(front: Front, levels: Levels, mill: number, now: number, day = true): Front {
	// what lies on the ground comes first: nobody walks to the rack past it (components/CampLife.tsx sends him there)
	if (!freeHands(front, now) || groundTools(front).length) return front;
	const none = !toolsOf(front, levels, "hammer") && !front.taking?.some((it) => it.tool === "hammer");
	const tool = (none ? ["hammer", "bow"] as const : ["bow", "hammer"] as const).find((it) => loose(front, it) > 0);
	return tool ? { ...spendHand(front, now), taking: [...(front.taking ?? []), { tool, since: now }] } : day ? takeScythe(front, mill, now) : front;
}
/** Whoever has reached the rack by now has the tool off it, and is an archer or a builder. */
export function settleTools(front: Front, levels: Levels, now: number): Front {
	const there = front.taking?.filter((it) => now >= it.since + fetchMs(it.tool)) ?? [];
	if (!there.length) return front;
	const got = (tool: Tool) => there.filter((it) => it.tool === tool).length, left = front.taking!.filter((it) => !there.includes(it));
	const held = (tool: Tool) => toolsOf(front, levels, tool) + got(tool), hangs = (tool: Tool) => Math.max(0, onRack(front, tool) - got(tool));
	const rack = { bow: hangs("bow"), hammer: hangs("hammer") };
	return { ...front, taking: left.length ? left : undefined, rack: rack.bow || rack.hammer ? rack : undefined, tools: { bow: held("bow"), hammer: held("hammer") } };
}

/**
 * His tool is gone with a raider. "villager": he has no trade now, and waits for the next tool on a rack. "vagrant": his last coin went as
 * well, and he is back among those who look for work. "taken": a flyer has carried him off.
 */
export function disarmed(front: Front, levels: Levels, tool: Tool, how: "villager" | "vagrant" | "taken"): Front {
	const held = { bow: toolsOf(front, levels, "bow"), hammer: toolsOf(front, levels, "hammer") };
	if (!held[tool]) return front;
	const next: Front = { ...front, tools: { ...held, [tool]: held[tool] - 1 } };
	return how === "villager" ? { ...next, spare: (front.spare ?? 0) + 1 } : how === "vagrant" ? { ...next, vagrants: Math.min(VAGRANTS_MOST, seekers(front) + 1) } : next;
}

/**
 * A camp from when the first two who were hired became an archer and a builder for nothing keeps them, and its third man waits for a tool.
 * Of `recruits` only the first is left: he stands for "somebody has been hired" (CampFront.gems).
 */
export function settleFolk(front: Front, levels: Levels): Front {
	if (front.folk) return front;
	const n = front.recruits?.length ?? 0;
	if (!n) return { ...front, folk: 1 };
	return {
		...front, folk: 1, recruits: front.recruits!.slice(0, 1),
		tools: { bow: toolsOf(front, levels, "bow") + 1, hammer: Math.max(toolsOf(front, levels, "hammer"), Number(n > 1)) },
		...(n > 2 ? { spare: (front.spare ?? 0) + 1 } : {}),
	};
}

const whole = (n: unknown, most = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) <= most;
export const racksValid = (front: Pick<Front, "rack" | "taking" | "folk">) => (front.folk === undefined || front.folk === 1)
	&& (front.rack === undefined || (!!front.rack && whole(front.rack.bow ?? 0, RACK) && whole(front.rack.hammer ?? 0, RACK)))
	&& (front.taking === undefined || (Array.isArray(front.taking) && front.taking.length <= 2 * RACK && front.taking.every((it) => !!it && (it.tool === "bow" || it.tool === "hammer") && whole(it.since))));
export const groundValid = (front: Pick<Grounded, "ground">, at: (x: number) => boolean) => {
	const items = front.ground;
	if (items === undefined) return true;
	return Array.isArray(items) && items.length <= GROUND_MOST
		&& new Set(items.map((it) => it?.id)).size === items.length
		&& items.every((it) => !!it && whole(it.id) && it.id > 0 && (it.tool === "bow" || it.tool === "hammer" || it.tool === "scythe") && at(it.x) && whole(it.island, 5) && it.island >= 1);
};
