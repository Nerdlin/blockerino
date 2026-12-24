import { atom } from "jotai";
import { carrying, chaseEnd, chaseLoses, strikeThief, thiefAt, type Chase } from "./HeroHit";
import { SITE } from "./CampLayout";
import { WORLD_W, CORE_X, RIFT_EAST, RIFT_WEST, RIFT_HP, hitRift, type Flank, type RiftHealth } from "./CampWorld";

// Measure against the same viewport as clientX on web, including after a resize.
export function gateDestination(inset:number, offset:number, width:number) {
 if (!Number.isFinite(offset) || !Number.isFinite(width) || width <= 0) return null;
 const margin = inset + 12;
 return margin + Math.min(1,Math.max(0,offset/width)) * (WORLD_W - 2*margin);
}

export const RALLY = CORE_X + 59;
export const ASSAULT_MS = 24000;
export type Squad = { side: Flank; archers: number; knight: boolean; armour: number };
export type Assault = { charge?: boolean; lastHit?: number; origin?: number; target?: number; squad?: Squad; side: Flank; start: number; hits: number };
export type Guide="watch"|"guard"|"baker"|"groom";
export type Blessing="harvest"|"speed"|"shield"|"charge";
type Coast={regrowth?:number[];land?:Front["land"];beacon?:number;chests?:number;gates?:number;engine?:boolean;day:number};
export type Front = {
 coasts?:Record<number,Coast>; credited?:number; wreck?:boolean; decay?:number;
 beacon?:number; gates?:number; dog?:boolean; steed?:string; mounts?:string[];
 guides?:Guide[]; passenger?:Guide; blessings?:Blessing[];
 bread?:number; horn?:Flank; boarDay?:number; grazed?:number; regrowth?:number[];

	land?: import("./Frontier").Clearing;
	island?: number;
	days?: number;
	pikes?: boolean;
	engine?: boolean;
	forging?: { index: number; start: number };
	deposit?: boolean;
	caravan?: boolean;
	proceeds?: number;
	mounted?: boolean;
	chase?: Chase;
	defeated?: boolean;

	squads?: Squad[];
	barrel?: boolean;
	vault?: number;
	sailing?: number;
	detonated?: boolean;
	escapedAt?: number;
	chests?: number;
	bomb?: number;
	tunnel?: import("./CaveRaid").Raid;
	bankedGems?: number;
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

// Reset the expedition together with the crown. Cosmetic inventory belongs to CampStore.
export function gems(front: Front) {
	return -(front.credited??0) - (front.vault ?? 0) + Number(!!((front.chests ?? 0) & 2)) + (front.bankedGems ?? 0) + Number(!!front.recruits?.length) + Number(!front.hp.west) + Number(!front.hp.east)
		- (front.blessings?.length??Number(!!front.blessed)) - (front.guides?.length??Number(!!front.hermit)) - Number(!!front.passenger && !!front.guides);
}
export const HERMIT_X = SITE.hermit;
export const SHRINE_X = SITE.shrine;
export const PIER_X = SITE.pier;
export type Landmark = "treasure" | "crystal" | "vault" | "sage" | "tower" | "shrine" | "boat" | "heart";
export function landmark(x: number, inset = 0): Landmark | null {
	"worklet";
	if (Math.abs(x - SITE.forestChest) < 6) return "treasure";
	if (Math.abs(x - SITE.gemChest) < 6) return "crystal";
	if (Math.abs(x - CORE_X - 18) < 3) return "vault";
	if (Math.abs(x - HERMIT_X) < 4) return "sage";
	if (Math.abs(x - SHRINE_X) < 8) return "shrine";
	if (Math.abs(x - PIER_X - inset) < 10) return "boat";
	if (Math.abs(x - RIFT_EAST + inset) <= 9) return "heart";
	if (Math.abs(x - CORE_X - 52) < 6) return "tower";
	return null;
}

export function expeditionAction(front: Front, spot: Landmark | null, tower: number, ready: boolean) {
	if (front.sailing || front.forging) return null;
	switch (spot) {
		case "treasure": return (front.chests ?? 0) & 1 ? null : "treasure";
		case "crystal": return (front.chests ?? 0) & 2 ? null : "crystal";
		case "vault": return front.vault || gems(front) > 0 ? "vault" : null;
		case "sage": return !passenger(front) && !trained(front,islandOf(front).sage) && gems(front) > 0 ? "sage" : null;
		case "tower": return tower && front.hermit === "riding" && passenger(front)!=="groom" ? "tower" : null;
		case "shrine": return !blessing(front,islandOf(front).shrine) && gems(front) > 0 ? "shrine" : null;
		case "heart": return !front.hp.east && ready ? "heart" : null;
		case "boat": return front.hp.west || front.hp.east || front.assault || front.land?.job ? null : front.boat ? "sail" : "boat";
		default: return null;
	}
}
export function advanceExpedition(front: Front, action: ReturnType<typeof expeditionAction>): Front {
	switch (action) {
		case "treasure": return { ...front, chests: (front.chests ?? 0) | 1 };
		case "crystal": return { ...front, chests: (front.chests ?? 0) | 2 };
		case "vault": return { ...front, vault: front.vault ? 0 : gems(front) };
		case "sage": return !expeditionAction(front,"sage",0,false) ? front : { ...front,guides:guides(front),passenger:islandOf(front).sage, hermit: "riding" };
		case "tower": return front.hermit === "riding" ? { ...front, guides:[...guides(front),passenger(front)!],passenger:undefined, hermit: "tower" } : front;
		case "shrine": return !expeditionAction(front,"shrine",0,false) ? front : { ...front, blessings:[...blessings(front),islandOf(front).shrine], blessed: true };
		case "boat": return front.hp.west || front.hp.east ? front : { ...front, boat: true, wreck:false };
		case "sail": return front.boat && !front.land?.job ? crossSea(front) : front;
		default: return front;
	}
}


export const ISLANDS = [
	{ inset: 0, extra: 0, mount: "chestnut", shrine: "harvest", sage: "watch" },
	{ inset: 40, extra: 1, mount: "wolf", shrine: "speed", sage: "guard" },
	{ inset: 24, extra: 2, mount: "fire", shrine: "shield", sage: "baker" },
 { inset: 12, extra: 3, mount: "unicorn", shrine: "charge", sage: "groom" },
 { inset: 36, extra: 4, mount: "bone", shrine: "speed", sage: "watch" },
] as const;
export const guides=(f:Front):Guide[]=>f.guides??(f.hermit==="tower"?[islandOf(f).sage]:[]);
export const passenger=(f:Front)=>f.passenger??(f.hermit==="riding"?islandOf(f).sage:undefined);
export const trained=(f:Front,id:Guide)=>guides(f).includes(id);
const blessings=(f:Front):Blessing[]=>f.blessings??(f.blessed?[islandOf(f).shrine]:[]);
export const blessing=(f:Front,id:Blessing)=>blessings(f).includes(id);
function crossSea(f:Front):Front{
 const current=((f.island??1)-1)%ISLANDS.length+1;
 const island=current%ISLANDS.length+1;
 const day=f.days??0;
 const coasts={...f.coasts,[current]:{regrowth:f.regrowth,land:f.land,beacon:f.beacon,chests:f.chests,gates:f.gates,engine:f.engine,day}};
 const prior=coasts[island];
 const protection=prior?.beacon??0;
 const decay=prior?Math.min(5,Math.ceil((1+Math.max(0,day-prior.day)/2)*(3-protection))):0;
 const land=prior?.land && {...prior.land};
 if(land)for(let n=0;n<decay;n++)land.built&=land.built-1;
 return {...freshFront,coasts,island,regrowth:prior?.regrowth,days:f.days,land,beacon:protection,decay,
  hp:prior?{east:0,west:0}:freshFront.hp,fallen:prior?{east:1,west:1}:{},
  boat:!!prior&&!!protection,wreck:!!prior&&!protection,credited:prior?2+Number(!!((prior.chests??0)&2)):0,
  gates:prior?.gates,chests:prior?.chests,engine:prior?.engine&&!decay,
  dog:f.dog,mounts:f.mounts,steed:f.steed,blessings:blessings(f),guides:guides(f),passenger:passenger(f),
  pikes:f.pikes,deposit:f.deposit,caravan:f.caravan,proceeds:f.proceeds,vault:f.vault,squads:f.squads,
  bankedGems:(f.bankedGems??0)+2+Number(!!((f.chests??0)&2))-(f.credited??0),
  recruits:f.recruits,hermit:f.hermit,blessed:f.blessed};
}
export function islandOf(front: Front) {
	return ISLANDS[((front.island ?? 1) - 1) % ISLANDS.length];
}
export function portalX(front: Front, side: Flank) {
	const inset = islandOf(front).inset;
	return side === "west" ? RIFT_WEST + inset : RIFT_EAST - inset;
}
export type Station = "engine" | "deposit" | "caravan" | "pikes" | "mounted" | "westShield" | "eastShield" | "westFlag" | "eastFlag" | "forge" | "barrel" | "bomb" | "westCoin" | "eastCoin";
export function posts(west: number, east: number): Record<Station, number> {
	const { workshop, treasury, caravan, pikes, wildMount, westShield, eastShield, anvil, barrel, bomb } = SITE;
	return { engine: workshop, deposit: treasury, caravan, pikes, mounted: wildMount, westShield, eastShield, westFlag: west + 3, eastFlag: east - 3,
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
export function teamFor(front: Front, side: Flank) {
	return front.squads?.filter(team => team.side === side) ?? [];
}
export function canPayAt(front: Front, slot: Station, tier: number, flag: number) {
	const side = slot.startsWith("west") ? "west" : "east";
	const group = teamFor(front, side);
	if (front.sailing || (front.forging && (slot.endsWith("Flag") || slot === "forge" || slot === "bomb"))) return false;
	switch (slot) {
		case "engine": return tier >= 3 && !front.engine;
		case "pikes": return tier >= 2 && !front.pikes;
		case "mounted": return (front.island ?? 1) > 1 && !front.mounted;
		case "deposit": return tier >= 2 && !front.deposit && !front.proceeds;
		case "caravan": return tier >= 2 && !front.caravan;
		case "westShield": case "eastShield": return tier >= 2 && group.length < (tier >= 5 ? 2 : 1);
		case "westCoin": case "eastCoin": return group.some(team => team.armour < (team.knight ? 6 : 3)) && !front.assault;
		case "forge": return tier >= 5 && !front.assault && !!front.squads?.some(team => !team.knight);
		case "barrel": return tier >= 4 && !front.barrel;
		case "bomb": return !front.chase && !front.sailing && !front.tunnel && tier === 6 && !front.hp.east && !front.bomb && !front.detonated && !front.assault && !!front.squads?.some(team => team.knight);
		default: return flag > 0 && group.length > 0 && !front.assault && front.hp[side] > 0;
	}
}
export function purchaseAt(front: Front, slot: Station, tier: number, flag: number, now: number, origin: number): Front {
	if (!canPayAt(front, slot, tier, flag)) return front;
	const side = slot.startsWith("west") ? "west" : "east";
	const squads = [...(front.squads ?? [])];
	switch (slot) {
		case "mounted": return {...front,mounted:true,steed:islandOf(front).mount,mounts:Array.from(new Set([...(front.mounts??["chestnut"]),islandOf(front).mount]))};
  case "engine": case "pikes": case "deposit": case "caravan": return { ...front, [slot]: true };
		case "westShield": case "eastShield":
			squads.push({ side, archers: Math.min(4, tier), knight: false, armour: 0 });
			return { ...front, squads };
		case "westCoin": case "eastCoin": {
			const index = squads.findIndex(s => s.side === side && s.armour < (s.knight ? 6 : 3));
			squads[index] = { ...squads[index], armour: squads[index].armour + 1 };
			return { ...front, squads };
		}
		case "forge": {
			const index = squads.findIndex(s => !s.knight);
			return { ...front, forging: { index, start: now } };
		}
		case "barrel": return { ...front, engine: true, barrel: true };
		case "bomb": return { ...front, bomb: now };
		default: return orderAssault(front, now, side, origin, teamFor(front, side).sort((a,b) => b.armour - a.armour)[0]);
	}
}


export type Attacker = "raider" | "mask" | "brute" | "flyer" | "hunter";
export function raiders(night: number, blood: boolean, extra: number): Attacker[] {
	const group: Attacker[] = ["raider", night >= 3 ? "mask" : "raider", "raider"];
	if (night >= 5) group.push("brute");
	if (night >= 6) group.push("flyer");
	if (night >= 9) group.push("hunter");
	for (let i = 0; i < extra + (blood ? 2 : 0); i++) group.push(i % 2 ? "raider" : "mask");
	return group;
}


export type { Chase } from "./HeroHit";
/** The thief as of now: where he is and whether he has the loot. */
export function chasePosition(chase: Chase, now: number) {
	const ms = Math.max(0, now - chase.start);
	return { x: thiefAt(chase, ms).x, carrying: carrying(chase, ms), escaped: !chase.slain && now >= chaseEnd(chase) };
}
/** Ends a chase that has run its time; with `strikeAt` the rider swings there and may cut the thief down first. */
export function resolveChase(front: Front, now: number, strikeAt?: number): Front {
	const { chase } = front;
	if (!chase || chase.paused !== undefined) return front;
	if (now >= chaseEnd(chase)) return chaseLoses(chase) ? { ...freshFront, defeated: true } : { ...front, chase: undefined };
	if (strikeAt === undefined) return front;
	const next = strikeThief(chase, now - chase.start, strikeAt);
	return next === chase ? front : { ...front, chase: next };
}

export function settleAtDawn(front: Front): Front {
	if(front.horn||front.decay) front={...front,horn:undefined,decay:Math.max(0,(front.decay??0)-1)};
 if (!front.deposit && !front.caravan) return front;
	const proceeds = (front.proceeds ?? 0) + (front.deposit ? 2 : 0) + (front.caravan ? 3 : 0);
	return { ...front, deposit: false, caravan: false, proceeds };
}


// Breaches last until the builders' morning shift. Purchased wall levels survive.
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
		...team, knight: true, archers: 4, armour: Math.min(6, team.armour + 2),
	});
	return { ...front, squads, forging: undefined };
}
