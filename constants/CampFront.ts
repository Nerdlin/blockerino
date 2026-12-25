import { atom } from "jotai";
import { carrying, chaseEnd, chaseLoses, strikeThief, thiefAt, type Chase } from "./HeroHit";
import { SITE } from "./CampLayout";
import { merchantGone } from "./MerchantWood";
import { STARTER_CHEST, WORLD_W, CORE_X, RIFT_EAST, RIFT_WEST, RIFT_HP, hitRift, type Flank, type RiftHealth, type Stand } from "./CampWorld";

// Measure against the same viewport as clientX on web, including after a resize.
export function gateDestination(inset:number, offset:number, width:number) {
 if (!Number.isFinite(offset) || !Number.isFinite(width) || width <= 0) return null;
 const margin = inset + 12;
 return margin + Math.min(1,Math.max(0,offset/width)) * (WORLD_W - 2*margin);
}

export const RALLY = CORE_X + 59;
export const ASSAULT_MS = 24000;
export type Squad = { side: Flank; archers: number; knight: boolean; armour: number };
/** How many squires stand guard on a side: one for each shield on that side of the keep. */
export const SHIELDS = 2;
/** The coins a man can wear as shields: a knight in full armour carries one more than a squire. */
export const wears = (team: Pick<Squad, "knight">) => (team.knight ? 4 : 3);
/** Somebody of the camp who was robbed twice: first of his tool, then of his last coin. He sits where it happened until he is given one. */
export type Stray = { key: string; tool: Stand; x: number };
export type Assault = { charge?: boolean; lastHit?: number; origin?: number; target?: number; squad?: Squad; side: Flank; start: number; hits: number };
export type Guide="watch"|"guard"|"baker"|"groom";
export type Blessing="harvest"|"speed"|"shield"|"charge";
type Coast={regrowth?:number[];land?:Front["land"];beacon?:number;chests?:number;gates?:number;engine?:boolean;barrels?:number;day:number;
 /** what is left of the portals; a save of before this field left only a cleared island */ hp?:RiftHealth; /** its cave is blown up */ cave?:boolean; /** coins already paid into its mine */ mine?:number};
export type Front = {
 coasts?:Record<number,Coast>; credited?:number; wreck?:boolean; decay?:number;
 beacon?:number; gates?:number; dog?:boolean; steed?:string; mounts?:string[];
 guides?:Guide[]; passenger?:Guide; blessings?:Blessing[];
 horn?:Flank; boarDay?:number; grazed?:number; regrowth?:number[];
	/** the ship on the stocks: coins paid so far (SHIP_COINS in all) and when the last stage was ordered */
	ship?: number; shipAt?: number;
	/** when she began to roll down to the water */ launch?: number;
	/** when the bell called the crew aboard */ bell?: number;
	/** the island the rider has chosen on the chart */ course?: number;
	/** when he stepped off the ship here */ landed?: number;
	/** coins paid into the mine of this island; what all the mines together have taught the builders: 1 stone, 2 iron */
	mine?: number; tech?: number;
	/** who has nothing left and waits for a coin */ strays?: Stray[];
	/** the old king has nothing left to teach */ taught?: boolean;
	/** which of the first coins on the glade are in the purse already, a bit for each (CampLayout.ts, STREWN) */ gathered?: number;
	/** which of the two celebrations have been shown: 1 the last cave, 2 all five */ hailed?: number;
	/** the merchant of the first two islands: the day he was last given a coin for tomorrow, and the day his goods were poured out */ trade?: number; traded?: number;
	/** the loaves on the shelf of the bakery: when each was put there. The smell brings a vagrant to every one of them */ loaves?: number[];
	/** how far the bomb has been rolled, cells of the world */ convoy?: number;
	/** the pier of this shore lies broken: coins its repair still asks for */ pier?: number;

	land?: import("./Frontier").Clearing;
	island?: number;
	days?: number;
	pikes?: boolean;
	engine?: boolean;
	/** the engine has taken one blow; the next one breaks it */ cracked?: boolean;
	/** blows the walls have taken and the builders have not made good yet */ wounds?: Partial<Record<Flank, number>>;
	forging?: { index: number; start: number };
	deposit?: boolean;
	caravan?: boolean;
	proceeds?: number;
	mounted?: boolean;
	chase?: Chase;
	defeated?: boolean;

	squads?: Squad[];
	/** fire barrels in the stack by the workshop, one for a shot */
	barrels?: number;
	vault?: number;
	sailing?: number;
	detonated?: boolean;
	escapedAt?: number;
	chests?: number;
	bomb?: number;
	tunnel?: import("./CaveRaid").Raid;
	bankedGems?: number;
	/** wild mounts won over for a gem each */ tamed?: number;
	hermit?: "riding" | "tower";
	blessed?: boolean;
	boat?: boolean;
	assault?: Assault;
	recruits?: number[];
	hp: RiftHealth;
	fallen: Partial<Record<Flank, number>>;
};
export const freshFront: Front = { hp: { west: RIFT_HP, east: RIFT_HP }, fallen: {} };
export const frontAtom = atom(freshFront);

export function damageFront(front: Front, x: number, now: number): Front {
	const side = Math.abs(portalX(front, "west") - x) <= 9 ? "west" : Math.abs(portalX(front, "east") - x) <= 9 ? "east" : null;
	const hp = side ? hitRift(front.hp, side === "west" ? RIFT_WEST : RIFT_EAST) : front.hp;
	if (!side || hp === front.hp) return front;
	return { ...front, hp, fallen: hp[side] ? front.fallen : { ...front.fallen, [side]: now } };
}

export function orderAssault(front: Front, now: number, side: Flank = front.hp.east ? "east" : "west", origin?: number, squad?: Squad): Front {
	if (front.assault || !front.hp[side]) return front;
	return { ...front, assault: { charge:!!squad?.knight && blessing(front,"charge"), side, origin, squad, target: portalX(front, side), start: now, hits: 0 } };
}

export function resolveAssault(front: Front, now: number): Front {
	const order = front.assault;
	if (!order) return front;
	const age = now - order.start;
	const hits = Math.min(RIFT_HP, Math.floor((age - ASSAULT_MS) / 2000));
	if (hits <= order.hits && age < ASSAULT_MS * 2 + 6000) return front;
	let next = front;
	for (let i = order.hits; i < hits; i++) {
		next = damageFront(next, portalX(front, order.side), order.start + ASSAULT_MS + 2000 * (i + 1));
		if (order.squad?.knight) next = damageFront(next, portalX(front, order.side), order.start + 2000 * (i + 1) + ASSAULT_MS);
	}
	return { ...next, assault: age >= ASSAULT_MS * 2 + 6000 ? undefined : { ...order, hits } };
}

/** The gems this island has given: one for each portal, and from the second island on one in the far chest. */
const earnedHere = (front: Pick<Front, "island" | "chests" | "hp">) =>
	Number(!front.hp.west) + Number(!front.hp.east) + Number(gemsInChest(front.island) && !!((front.chests ?? 0) & 2));
/** Coins in a chest: 0 the forest one, 1 the far one, 2 the first of the campaign. */
export const chestCoins = (island = 1, index = 0) => index === 2 ? STARTER_CHEST : index === 1 ? gemsInChest(island) ? 3 : 6 : 3 + islandNumber(island);
/** The chests of the first island hold nothing but coins. */
export const gemsInChest = (island = 1) => islandNumber(island) > 1;
export const islandNumber = (island = 1) => (island - 1) % 5 + 1;
// Reset the expedition together with the crown. Cosmetic inventory belongs to CampStore.
export function gems(front: Front) {
	return earnedHere(front) - (front.credited??0) - (front.vault ?? 0) + (front.bankedGems ?? 0) + Number(!!front.recruits?.length)
		- (front.blessings?.length??Number(!!front.blessed)) - (front.guides?.length??Number(!!front.hermit)) - Number(!!front.passenger && !!front.guides) - (front.tamed ?? 0);
}
export const HERMIT_X = SITE.hermit;
export const SHRINE_X = SITE.shrine;
export const PIER_X = SITE.pier;
export type Landmark = "mount" | "treasure" | "crystal" | "purse" | "vault" | "sage" | "tower" | "shrine" | "stocks" | "bell" | "boat" | "mine" | "heart";
/** `afloat`: the ship lies at the pier, and the keeper of the gems waits beside its bell. */
export function landmark(x: number, inset = 0, afloat = false): Landmark | null {
	"worklet";
	if (Math.abs(x - SITE.forestChest) < 3.2) return "treasure";
	if (Math.abs(x - SITE.gemChest) < 6) return "crystal";
	if (Math.abs(x - SITE.wildMount) < 4) return "mount";
	if (Math.abs(x - SITE.firstChest) < 6) return "purse";
	if (Math.abs(x - SITE.stocks) < 9) return "stocks";
	if (Math.abs(x - SITE.mine) < 7) return "mine";
	if (Math.abs(x - SITE.bell - inset) < 4) return "bell";
	if (Math.abs(x - (afloat ? SITE.keeper + inset : CORE_X + 18)) < 3) return "vault";
	if (Math.abs(x - HERMIT_X) < 4) return "sage";
	if (Math.abs(x - SHRINE_X) < 5) return "shrine";
	if (Math.abs(x - PIER_X - inset) < 10) return "boat";
	if (Math.abs(x - RIFT_EAST + inset) <= 9) return "heart";
	if (Math.abs(x - CORE_X - 52) < 6) return "tower";
	return null;
}

/** The beast of this island still runs free: from the second island on, until it is won over once. */
export const wildHere = (front: Front) => (front.island ?? 1) > 1 && !front.mounted && !front.mounts?.includes(islandOf(front).mount);
/** Two more beasts live deep in the eastern wood: a stag on the second island, a griffin on the third. */
export const beastOf = (front: Pick<Front, "island">) => ([undefined, "stag", "griffin"] as const)[islandNumber(front.island) - 1];
export const beastHere = (front: Front) => { const beast = beastOf(front); return !!beast && !front.mounts?.includes(beast); };
/** Does a place here ask for a gem the rider has not got? */
export const wantsGem = (front: Front, spot: Landmark | null) => gems(front) < 1 && (spot === "mount" ? wildHere(front) : spot === "purse" ? beastHere(front)
	: spot === "sage" ? !passenger(front) && !trained(front, islandOf(front).sage) && front.hermit !== "riding" : spot === "shrine" && !blessing(front, islandOf(front).shrine));
export function expeditionAction(front: Front, spot: Landmark | null, tower: number, ready: boolean) {
	if (front.sailing || front.forging) return null;
	switch (spot) {
		case "treasure": return (front.chests ?? 0) & 1 ? null : "treasure";
		case "crystal": return (front.chests ?? 0) & 2 ? null : "crystal";
		case "mount": return wildHere(front) && gems(front) > 0 ? "mount" : null;
		case "purse": return (front.island ?? 1) > 1 ? (beastHere(front) && gems(front) > 0 ? "beast" : null) : (front.chests ?? 0) & 4 ? null : "purse";
		case "vault": return front.vault || gems(front) > 0 ? "vault" : null;
		case "sage": return !passenger(front) && !trained(front,islandOf(front).sage) && gems(front) > 0 ? "sage" : null;
		case "tower": return tower && front.hermit === "riding" && passenger(front)!=="groom" ? "tower" : null;
		case "shrine": return !blessing(front,islandOf(front).shrine) && gems(front) > 0 ? "shrine" : null;
		// the reward of the account waits in the last cave: taking it anywhere else would end the campaign half way
		case "heart": return !front.hp.east && ready && islandNumber(front.island) === ISLANDS.length ? "heart" : null;
		case "stocks": return front.boat || front.launch || (front.ship ?? 0) >= SHIP_COINS ? null : "ship";
		case "mine": return mineOf(front) && (front.mine ?? 0) < mineOf(front)!.coins ? "mine" : null;
		case "bell": case "boat": return front.pier ? "pier" : !front.boat || front.assault || front.land?.job ? null : front.bell ? "sail" : spot === "bell" ? "bell" : null;
		default: return null;
	}
}
export function advanceExpedition(front: Front, action: ReturnType<typeof expeditionAction>, now = 0): Front {
	switch (action) {
		case "treasure": return { ...front, chests: (front.chests ?? 0) | 1 };
		case "crystal": return { ...front, chests: (front.chests ?? 0) | 2 };
		case "mount": return !expeditionAction(front,"mount",0,false) ? front : { ...front, mounted: true, tamed: (front.tamed ?? 0) + 1, steed: islandOf(front).mount, mounts: Array.from(new Set([...(front.mounts ?? ["chestnut"]), islandOf(front).mount])) };
		case "vault": return { ...front, vault: front.vault ? 0 : gems(front) };
		case "sage": return !expeditionAction(front,"sage",0,false) ? front : { ...front,guides:guides(front),passenger:islandOf(front).sage, hermit: "riding" };
		case "tower": return front.hermit === "riding" ? { ...front, guides:[...guides(front),passenger(front)!],passenger:undefined, hermit: "tower" } : front;
		case "shrine": return !expeditionAction(front,"shrine",0,false) ? front : { ...front, blessings:[...blessings(front),islandOf(front).shrine], blessed: true };
		case "beast": return !expeditionAction(front, "purse", 0, false) ? front : { ...front, tamed: (front.tamed ?? 0) + 1, steed: beastOf(front), mounts: Array.from(new Set([...(front.mounts ?? ["chestnut"]), beastOf(front)!])) };
		case "pier": return front.pier ? { ...front, pier: front.pier - 1 || undefined } : front;
		case "purse": return { ...front, chests: (front.chests ?? 0) | 4 };
		case "ship": {
			if (front.boat || shipBusy(front, now)) return front;
			const ship = Math.min(SHIP_COINS, (front.ship ?? 0) + 1);
			return { ...front, ship, wreck: false, ...(ship % 2 ? {} : { shipAt: now }) };
		}
		case "mine": {
			const mine = mineOf(front);
			if (!mine) return front;
			const paid = Math.min(mine.coins, (front.mine ?? 0) + 1);
			return { ...front, mine: paid, ...(paid === mine.coins ? { tech: Math.max(front.tech ?? 0, mine.tech) } : {}) };
		}
		case "bell": return front.boat ? { ...front, bell: now } : front;
		case "sail": return front.boat && !front.land?.job ? crossSea(front) : front;
		default: return front;
	}
}


/**
 * The five islands of the campaign. The first is the shortest: `inset` cells are missing at either end, and every next one
 * is longer. `extra` weighs on the gates (gateDamage).
 */
export const ISLANDS = [
	{ inset: 40, extra: 0, mount: "chestnut", shrine: "harvest", sage: "watch" },
	{ inset: 30, extra: 1, mount: "wolf", shrine: "speed", sage: "guard" },
	{ inset: 20, extra: 2, mount: "fire", shrine: "shield", sage: "baker" },
	{ inset: 10, extra: 3, mount: "unicorn", shrine: "charge", sage: "groom" },
	{ inset: 0, extra: 4, mount: "bone", shrine: "speed", sage: "watch" },
] as const;

// ---- the ship -------------------------------------------------------------------------------------------------------
// The wreck lies in the western wood. Every second coin sends the builders to work on her next stage; finished, she waits on
// her rollers until the western portal, which stands in the way, is gone, then rolls down to the pier.

/** Coins for the whole ship. */
export const SHIP_COINS = 8;
/** The builders' work on one stage. */
export const SHIP_WORK_MS = 9000;
/** The way from the stocks to the water. */
export const LAUNCH_MS = 15000;
export const shipBusy = (front: Front, now: number) => front.shipAt !== undefined && !(((front.ship ?? 0)) % 2) && now < front.shipAt + SHIP_WORK_MS;
/** How much of her stands: 0 the wreck, 1 the keel, 2 half a hull, 3 the hull, 4 finished. A stage shows when its work is done. */
export const shipStage = (front: Front, now: number) => Math.max(0, Math.floor((front.ship ?? 0) / 2) - Number(shipBusy(front, now)));
export const shipReady = (front: Front, now: number) => !front.boat && !front.launch && front.ship === SHIP_COINS && !shipBusy(front, now);
/** She rolls as soon as nothing stands in the way. */
export function launchShip(front: Front, now: number): Front {
	return shipReady(front, now) && !front.hp.west ? { ...front, launch: now } : front;
}
export function settleLaunch(front: Front, now: number): Front {
	return front.launch !== undefined && now >= front.launch + LAUNCH_MS ? { ...front, launch: undefined, ship: undefined, shipAt: undefined, boat: true, wreck: false } : front;
}

/** Coins for a broken pier: the first clears the wreckage, the second lays the new planks. */
export const PIER_COINS = 2;

// ---- the merchant ---------------------------------------------------------------------------------------------------
// He camps in the western wood of the first two islands. Every morning he comes to the fire of the village with his donkey;
// whoever gave him a coin the day before gets a heap of them, and he asks for the next one. The trees round his camp hide it.

/** What a coin given to him is worth the next morning, and what he brings on the very first one. */
export const TRADE_COINS = 5, TRADE_GIFT = 2;
export const merchantHere = (front: Pick<Front, "island" | "land">) => islandNumber(front.island) <= 2 && !merchantGone(front.land);
/** What he has in his cart this morning. */
export function goodsOf(front: Front): number {
	const today = front.days ?? 0;
	if (!merchantHere(front) || front.traded === today) return 0;
	return front.trade !== undefined ? front.trade < today ? TRADE_COINS : 0 : front.traded === undefined ? TRADE_GIFT : 0;
}
/** He pours out his cart; the coin that was in it is spent. */
export const pourGoods = (front: Front): Front => ({ ...front, traded: front.days ?? 0, trade: undefined });
export const wantsTrade = (front: Front) => merchantHere(front) && front.trade === undefined;
export const payTrade = (front: Front): Front => wantsTrade(front) ? { ...front, trade: front.days ?? 0 } : front;

// ---- the bakery -----------------------------------------------------------------------------------------------------

export const LOAVES_MOST = 3;
/** From the oven until a vagrant from the far end of the island has reached the shelf. */
export const LOAF_MS = 14000;
const shortOf = (front: Front) => front.squads?.findIndex(s => s !== front.assault?.squad && s.archers < 4) ?? -1;
/** Is there work for so many more people? */
const places = (front: Front) => Math.max(0, 3 - (front.recruits?.length ?? 0)) + (front.strays?.length ?? 0)
	+ (front.squads ?? []).reduce((n, s) => n + (s === front.assault?.squad ? 0 : 4 - s.archers), 0);
export const canBake = (front: Front) => trained(front, "baker") && (front.loaves?.length ?? 0) < Math.min(LOAVES_MOST, places(front));
/** Why the oven is cold: the loaves are out already, or there is nobody to bake for. */
export const bakeNeeds = (front: Front): "bread" | "full" | null => !trained(front, "baker") || canBake(front) ? null : front.loaves?.length ? "bread" : "full";
export const bake = (front: Front, now: number): Front => canBake(front) ? { ...front, loaves: [...(front.loaves ?? []), now] } : front;
/** Whoever has reached the bakery by now eats his loaf and stays: as a recruit, in the place of one who is missed, or as an archer. */
export function eatLoaves(front: Front, now: number): Front {
	const loaves = front.loaves ?? [], left = loaves.filter(t => t + LOAF_MS > now);
	let next = front;
	for (const baked of loaves) if (!left.includes(baked)) {
		const at = shortOf(next);
		// he sets out for his place from the shelf, at the hour he came to it
		if ((next.recruits?.length ?? 0) < 3) next = { ...next, recruits: [...(next.recruits ?? []), baked + LOAF_MS] };
		else if (next.strays?.length) next = { ...next, strays: next.strays.slice(1) };
		else if (at >= 0) next = { ...next, squads: next.squads!.map((s, i) => i === at ? { ...s, archers: s.archers + 1 } : s) };
	}
	return left.length === loaves.length ? front : { ...next, loaves: left.length ? left : undefined };
}

// ---- the bomb on the road -------------------------------------------------------------------------------------------

export const BOMB_FROM = SITE.bomb;
/** Two men push it, cells a second; without the rider close by they stop and wait for him. */
export const BOMB_SPEED = 9, CONVOY_REACH = 24;
export const bombTarget = (front: Front) => portalX(front, "east") - 4;
export const convoyWaits = (x: number, rider: number) => {
	"worklet";
	return Math.abs(rider - x) > CONVOY_REACH;
};
export function convoyStep(x: number, target: number, rider: number, ms: number): number {
	"worklet";
	return convoyWaits(x, rider) ? x : Math.min(target, x + BOMB_SPEED * ms / 1000);
}

// ---- the mines ------------------------------------------------------------------------------------------------------

export type Mine = { tech: 1 | 2; coins: number };
/** Stone on the second island, iron on the fourth. */
export function mineOf(front: Pick<Front, "island">): Mine | null {
	const island = islandNumber(front.island);
	return island === 2 ? { tech: 1, coins: 6 } : island === 4 ? { tech: 2, coins: 10 } : null;
}
/** What the builders can work: 0 wood, 1 stone, 2 iron. A camp that already has a higher building keeps the skill. */
export function techOf(front: Pick<Front, "tech">, levels: Record<string, number>) {
	const best = Math.max(0, ...Object.values(levels));
	return Math.max(front.tech ?? 0, best >= 5 ? 2 : best >= 3 ? 1 : 0);
}
/** The skill the next level of a building asks for: the third is of stone, the fifth of iron. */
export const techFor = (nextLevel: number) => nextLevel >= 5 ? 2 : nextLevel >= 3 ? 1 : 0;

// ---- the chart ------------------------------------------------------------------------------------------------------

export type ChartIsland = {
	id: number; here: boolean; visited: boolean; /** can be sailed to now */ open: boolean;
	beacon: number; /** portals left */ portals: number; cave: boolean; /** how much it would have decayed by now, 0..5 */ decay: number;
};
const decayAfter = (coast: Coast, day: number) => Math.min(5, Math.ceil((1 + Math.max(0, day - coast.day) / 2) * (3 - (coast.beacon ?? 0))));
/** What the chart shows of every island, and where the ship may go: any island seen before, and the first one that was not. */
export function chart(front: Front): ChartIsland[] {
	const here = islandNumber(front.island);
	const seen = (id: number) => id === here || !!front.coasts?.[id];
	const next = ISLANDS.findIndex((_, i) => !seen(i + 1)) + 1;
	return ISLANDS.map((_, i) => {
		const id = i + 1, coast = front.coasts?.[id];
		const hp = id === here ? front.hp : coast ? coast.hp ?? { west: 0, east: 0 } : { west: RIFT_HP, east: RIFT_HP };
		return {
			id, here: id === here, visited: seen(id), open: id !== here && (!!coast || id === next),
			beacon: (id === here ? front.beacon : coast?.beacon) ?? 0, portals: Number(hp.west > 0) + Number(hp.east > 0),
			cave: id === here ? !!front.detonated : !!coast?.cave, decay: id !== here && coast ? decayAfter(coast, front.days ?? 0) : 0,
		};
	});
}
export const cavesDown = (front: Front) => chart(front).filter((c) => c.cave).length;
/** Which celebration is due: 1 when the cave of the last island is gone, 2 when all five are. */
export function triumph(front: Front): 0 | 1 | 2 {
	const caves = chart(front);
	const due = caves.every((c) => c.cave) ? 2 : caves[ISLANDS.length - 1].cave ? 1 : 0;
	return due > (front.hailed ?? 0) ? due : 0;
}
/** One mount for each island, the stag and the griffin. */
export const MOUNTS_ALL = ISLANDS.length + 2;
/** The campaign in numbers, for the end of it. */
export function campaignStats(front: Front) {
	const islands = chart(front);
	return {
		days: (front.days ?? 0) + 1, caves: cavesDown(front), portals: 10 - islands.reduce((n, c) => n + c.portals, 0), beacons: islands.filter((c) => c.beacon > 0).length,
		guides: guides(front).length, shrines: blessings(front).length, mounts: Math.min(MOUNTS_ALL, new Set(["chestnut", ...(front.mounts ?? [])]).size),
	};
}
export const guides=(f:Front):Guide[]=>f.guides??(f.hermit==="tower"?[islandOf(f).sage]:[]);
export const passenger=(f:Front)=>f.passenger??(f.hermit==="riding"?islandOf(f).sage:undefined);
export const trained=(f:Front,id:Guide)=>guides(f).includes(id);
const blessings=(f:Front):Blessing[]=>f.blessings??(f.blessed?[islandOf(f).shrine]:[]);
export const blessing=(f:Front,id:Blessing)=>blessings(f).includes(id);
function crossSea(f:Front):Front{
 const current=islandNumber(f.island);
 const goal=chart(f).find(c=>c.id===f.course&&c.open);
 const island=goal?.id??current%ISLANDS.length+1;
 const day=f.days??0;
 const coasts:Record<number,Coast>={...f.coasts,[current]:{regrowth:f.regrowth,land:f.land,beacon:f.beacon,chests:f.chests,gates:f.gates,engine:f.engine,barrels:f.barrels,day,hp:f.hp,cave:f.detonated,mine:f.mine}};
 const prior=coasts[island] as Coast|undefined;
 const protection=prior?.beacon??0;
 const decay=prior?decayAfter(prior,day):0;
 const land=prior?.land && {...prior.land};
 if(land)for(let n=0;n<decay;n++)land.built&=land.built-1;
 if(land?.manor)land.manor&=land.built;
 // a portal that was hit but not broken has healed since
 const left=prior?prior.hp??{east:0,west:0}:freshFront.hp;
 const hp={west:left.west&&RIFT_HP,east:left.east&&RIFT_HP};
 return {...freshFront,coasts,island,regrowth:prior?.regrowth,days:f.days,land,beacon:protection,decay,
  hp,fallen:{...(hp.east?{}:{east:1}),...(hp.west?{}:{west:1})},
  // without a lighthouse she runs onto the rocks: half of her can be saved
  boat:!!prior&&!!protection,wreck:!!prior&&!protection,...(prior&&!protection?{ship:SHIP_COINS/2}:{}),
  credited:prior?earnedHere({island,chests:prior.chests,hp}):0,
  gates:prior?.gates,chests:prior?.chests,engine:prior?.engine&&!decay,barrels:decay?undefined:prior?.barrels,detonated:prior?.cave,mine:prior?.mine,
  // nobody has looked after the pier of a new shore, nor of one left alone for long
  ...(!prior||decay?{pier:PIER_COINS}:{}),
  dog:f.dog,tamed:f.tamed,mounts:f.mounts,steed:f.steed,blessings:blessings(f),guides:guides(f),passenger:passenger(f),
  pikes:f.pikes,deposit:f.deposit,caravan:f.caravan,proceeds:f.proceeds,vault:f.vault,squads:f.squads,
  bankedGems:(f.bankedGems??0)+earnedHere(f)-(f.credited??0),
  recruits:f.recruits,hermit:f.hermit,blessed:f.blessed,tech:f.tech,taught:f.taught,hailed:f.hailed};
}
export function islandOf(front: Front) {
	return ISLANDS[((front.island ?? 1) - 1) % ISLANDS.length];
}
export function portalX(front: Front, side: Flank) {
	const inset = islandOf(front).inset;
	return side === "west" ? RIFT_WEST + inset : RIFT_EAST - inset;
}
export type Station = "engine" | "deposit" | "caravan" | "pikes" | "westShield" | "eastShield" | "westFlag" | "eastFlag" | "forge" | "barrel" | "bomb" | "westCoin" | "eastCoin";
export function posts(west: number, east: number): Record<Station, number> {
	const { workshop, treasury, caravan, pikes, westShield, eastShield, anvil, barrel, bomb } = SITE;
	return { engine: workshop, deposit: treasury, caravan, pikes, westShield, eastShield, westFlag: west - 1.5, eastFlag: east + 1.5,
		forge: anvil, barrel, bomb, westCoin: west + 10, eastCoin: east - 10 };
}
export function stationAt(x: number, locations: Record<Station, number>): Station | null {
	"worklet";
	let best: Station | null = null;
	let distance = 3.4;
	for (const slot of Object.keys(locations) as Station[]) {
		const d = Math.abs(x - locations[slot]);
		if (d < distance) { best = slot; distance = d; }
	}
	return best;
}
/**
 * The great shops come late, as the camp grows from a tent to a castle and its walls move outward: the stall of the pikemen, the
 * workshop of the engine behind the outer western wall, the forge with either of the outer walls.
 */
export type Shop = "pikes" | "workshop" | "forge";
export const SHOP_TIER: Record<Shop, number> = { pikes: 3, workshop: 4, forge: 5 };
export function shopStands(front: Pick<Front, "land">, shop: Shop, tier: number) {
	const rings = (front.land?.built ?? 0) | (front.land?.fallen ?? 0);
	return tier >= SHOP_TIER[shop] && !!(rings & (shop === "forge" ? 36 : 4));
}
/** It sells only while the wall before it is whole. */
export const shopOpen = (front: Pick<Front, "land">, shop: Shop, tier: number) => shopStands(front, shop, tier) && (shop === "forge" || !!(front.land!.built & 4));
/** as many barrels as the stack holds */
export const BARRELS_MOST = 6;
/** The two builders who serve the engine, by the keys of whoever is robbed. */
export const GUNNERS = ["gunner0", "gunner1"] as const;
/** Is there an engine that can shoot: whole, and with a man at it? */
export const manned = (front: Pick<Front, "engine" | "strays">) => !!front.engine && GUNNERS.some(key => !front.strays?.some(s => s.key === key));
/** Two blows break the engine; the crew mends one by the morning. */
export function engineBlow(front: Front): Front {
	if (!front.engine) return front;
	return front.cracked ? { ...front, engine: undefined, cracked: undefined } : { ...front, cracked: true };
}
export function teamFor(front: Front, side: Flank) {
	return front.squads?.filter(team => team.side === side) ?? [];
}
export type BombNeed = "hall" | "portal" | "knight";
/** What is still missing before the smith builds the bomb; empty when it can be bought. */
export const bombNeeds = (front: Front, tier: number): BombNeed[] => [
	...(tier < 6 ? ["hall" as const] : []), ...(front.hp.east ? ["portal" as const] : []), ...(front.squads?.some(team => team.knight) ? [] : ["knight" as const])];
/** Why a shop that stands has nothing to sell to the rider before it. */
export function shopNeeds(front: Front, slot: Station | null, tier: number): "squire" | "armed" | "forging" | "wall" | null {
	if (slot === "forge" && shopStands(front, "forge", tier))
		return front.forging ? "forging" : !front.squads?.length ? "squire" : front.squads.every(team => team.knight) ? "armed" : null;
	if ((slot === "pikes" && !front.pikes && shopStands(front, "pikes", tier) && !shopOpen(front, "pikes", tier))
		|| ((slot === "engine" || slot === "barrel") && shopStands(front, "workshop", tier) && !shopOpen(front, "workshop", tier))) return "wall";
	return null;
}
export function canPayAt(front: Front, slot: Station, tier: number, flag: number) {
	const side = slot.startsWith("west") ? "west" : "east";
	const group = teamFor(front, side);
	if (front.sailing || (front.forging && (slot.endsWith("Flag") || slot === "forge" || slot === "bomb"))) return false;
	switch (slot) {
		case "engine": return shopOpen(front, "workshop", tier) && !front.engine;
		case "pikes": return shopOpen(front, "pikes", tier) && !front.pikes;
		case "deposit": return tier >= 2 && !front.deposit && !front.proceeds;
		case "caravan": return tier >= 2 && !front.caravan;
		case "westShield": case "eastShield": return tier >= 2 && group.length < SHIELDS;
		case "westCoin": case "eastCoin": return group.some(team => team.armour < wears(team)) && !front.assault;
		case "forge": return shopOpen(front, "forge", tier) && !front.assault && !!front.squads?.some(team => !team.knight);
		case "barrel": return shopOpen(front, "workshop", tier) && !!front.engine && (front.barrels ?? 0) < BARRELS_MOST;
		case "bomb": return !front.chase && !front.sailing && !front.tunnel && !bombNeeds(front, tier).length && !front.bomb && !front.detonated && !front.assault;
		default: return flag > 0 && group.length > 0 && !front.assault && front.hp[side] > 0;
	}
}
export function purchaseAt(front: Front, slot: Station, tier: number, flag: number, now: number, origin: number): Front {
	if (!canPayAt(front, slot, tier, flag)) return front;
	const side = slot.startsWith("west") ? "west" : "east";
	const squads = [...(front.squads ?? [])];
	switch (slot) {
  case "engine": case "pikes": case "deposit": case "caravan": return { ...front, [slot]: true };
		case "westShield": case "eastShield":
			squads.push({ side, archers: Math.min(4, tier), knight: false, armour: 0 });
			return { ...front, squads };
		case "westCoin": case "eastCoin": {
			const index = squads.findIndex(s => s.side === side && s.armour < wears(s));
			squads[index] = { ...squads[index], armour: squads[index].armour + 1 };
			return { ...front, squads };
		}
		case "forge": {
			const index = squads.findIndex(s => !s.knight);
			return { ...front, forging: { index, start: now } };
		}
		case "barrel": return { ...front, barrels: (front.barrels ?? 0) + 1 };
		case "bomb": return { ...front, bomb: now, convoy: BOMB_FROM };
		default: return orderAssault(front, now, side, origin, teamFor(front, side).sort((a,b) => b.armour - a.armour)[0]);
	}
}


export type Attacker = "raider" | "mask" | "brute" | "flyer" | "hunter";
/** Nights of the first island on which the crown is safe and only a few come. */
export const GRACE_NIGHTS = 2;
/** A rider without a coin loses his crown to the next blow; not in the first nights of a campaign. */
export const crownSafe = (front: Front) => (front.island ?? 1) === 1 && (front.days ?? 0) < GRACE_NIGHTS;
const WAVES: Record<number, { base: Attacker[]; later: [night: number, kind: Attacker][] }> = {
	1: { base: ["raider"], later: [[3, "raider"], [7, "mask"], [11, "raider"]] },
	2: { base: ["raider", "mask", "raider"], later: [[7, "mask"], [11, "raider"], [17, "flyer"]] },
	3: { base: ["raider", "mask", "flyer", "mask"], later: [[7, "raider"], [11, "flyer"], [17, "brute"]] },
	4: { base: ["raider", "mask", "brute", "flyer", "hunter", "raider"], later: [[11, "mask"], [20, "brute"]] },
	5: { base: ["raider", "mask", "brute", "flyer", "hunter", "mask", "brute"], later: [[11, "flyer"], [20, "mask"]] },
};
/**
 * Who comes to either gate. Every island brings its own kind: plain raiders on the first, masks on the second, flyers and
 * more masks on the third, brutes and the hunter of crowns on the fourth, all of them at once on the last.
 */
export function raiders(night: number, blood: boolean, island = 1): Attacker[] {
	const { base, later } = WAVES[islandNumber(island)];
	const group = [...base, ...later.filter(([from]) => night >= from).map(([, kind]) => kind)];
	if (blood) group.push("mask", "raider");
	return group;
}


export type { Chase } from "./HeroHit";
/** The thief as of now: where he is and whether he has the loot. */
export function chasePosition(chase: Chase, now: number) {
	const ms = Math.max(0, now - chase.start);
	return { x: thiefAt(chase, ms).x, carrying: carrying(chase, ms), escaped: !chase.slain && now >= chaseEnd(chase) };
}
/** Nothing is left but what the old king has taught. */
export const lostFront = (front: Front): Front => ({ ...freshFront, ...(front.taught ? { taught: true } : {}), defeated: true });
/** Ends a chase that has run its time; with `strikeAt` the rider swings there and may cut the thief down first. */
export function resolveChase(front: Front, now: number, strikeAt?: number): Front {
	const { chase } = front;
	if (!chase || chase.paused !== undefined) return front;
	if (now >= chaseEnd(chase)) return chaseLoses(chase) ? lostFront(front) : { ...front, chase: undefined };
	if (strikeAt === undefined) return front;
	const next = strikeThief(chase, now - chase.start, strikeAt);
	return next === chase ? front : { ...front, chase: next };
}

/** What a breach costs the men behind it: a coin off the first one's armour, then his archers, then the heavy armour itself. */
export function guardBlow(front: Front, side: Flank): Front {
	const at = front.squads?.findIndex(s => (front.horn ?? s.side) === side && s !== front.assault?.squad && (s.armour || s.archers || s.knight)) ?? -1;
	if (at < 0 || front.forging) return front;
	return { ...front, squads: front.squads!.map((s, i) => i !== at ? s : s.armour ? { ...s, armour: s.armour - 1 } : s.archers ? { ...s, archers: s.archers - 1 } : { ...s, knight: false }) };
}
/** Archers of the village take the places of the fallen, one a night. */
const refill = (front: Front): Front => {
	const short = (s: Squad) => s !== front.assault?.squad && s.archers < (s.knight ? 4 : 2);
	return front.squads?.some(short) ? { ...front, squads: front.squads.map(s => short(s) ? { ...s, archers: s.archers + 1 } : s) } : front;
};
/** The banker pays no interest on more than this. */
export const BANK_MOST = 8;
export function settleAtDawn(was: Front): Front {
	let front = refill(was);
	if(front.cracked) front={...front,cracked:undefined};
	if(front.horn||front.decay) front={...front,horn:undefined,decay:Math.max(0,(front.decay??0)-1)};
	// what is left with the banker grows by a coin a night
	const interest = Number(!!front.proceeds && front.proceeds < BANK_MOST);
	if (!front.deposit && !front.caravan && !interest) return front;
	const proceeds = (front.proceeds ?? 0) + interest + (front.deposit ? 2 : 0) + (front.caravan ? 3 : 0);
	return { ...front, deposit: false, caravan: false, proceeds };
}


// A breach stays until the builders have mended it, blow by blow. Purchased wall levels survive.
export function gateDamage(front: Front, side: Flank, level: number, night: number, blood: boolean, hits: number) {
	if (!front.hp[side] || !level || !hits) return 0;
	const guard = (front.horn?(front.horn===side?front.squads??[]:[]):teamFor(front, side)).filter(g => g !== front.assault?.squad);
	const armour = guard.reduce((v, g) => v + g.armour + Number(g.knight), 0);
	const reinforced = blessing(front,"shield");
	const health = Math.max(2,3 + level * 2 + armour + Number(!!front.pikes) + (reinforced ? 4 : 0) - (front.decay??0));
	const pressure = 1 + islandOf(front).extra + Number(night >= 5) + Number(blood);
	return Math.min(1, pressure * hits / health);
}


export const SMITH_MS = 3500;
export function finishSword(front: Front, now: number): Front {
	if (!front.forging || now - front.forging.start < SMITH_MS) return front;
	const { index } = front.forging;
	const squads = front.squads?.map((team, i) => i !== index ? team : {
		...team, knight: true, archers: 4, armour: Math.min(wears({ knight: true }), team.armour + 2),
	});
	return { ...front, squads, forging: undefined };
}
