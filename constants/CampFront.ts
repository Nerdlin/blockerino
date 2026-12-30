import { atom } from "jotai";
import { carrying, chaseEnd, chaseLoses, strikeThief, thiefAt, type Chase } from "./HeroHit";
import { SITE } from "./CampLayout";
import { remembered } from "./Cutscene";
import { merchantGone } from "./MerchantWood";
import { campsAtDawn, leftBy, seatedIn, type CampId } from "./Camps";
import { campGone } from "./Edge";
import { snowy } from "./CampCalendar";
import { taxed } from "./Edict";
import { ageRunes } from "./Runes";
import { cliffStone, isleDawn, strikeNest } from "./Isles";
import { colossusRests } from "./Colossus";
import { STARTER_CHEST, WORLD_W, CORE_X, borders, RIFT_EAST, RIFT_WEST, RIFT_HP, hitRift, type Flank, type RiftHealth, type Stand } from "./CampWorld";

// Measure against the same viewport as clientX on web, including after a resize.
export function gateDestination(inset:number, offset:number, width:number) {
 if (!Number.isFinite(offset) || !Number.isFinite(width) || width <= 0) return null;
 const margin = inset + 12;
 return margin + Math.min(1,Math.max(0,offset/width)) * (WORLD_W - 2*margin);
}

export const RALLY = SITE.banner;
export const ASSAULT_MS = 24000;
export type Squad = { side: Flank; archers: number; knight: boolean; armour: number };
/** How many squires stand guard on a side: one for each shield on that side of the keep. */
export const SHIELDS = 2;
/** The coins a man can wear as shields: a knight in full armour carries one more than a squire. */
export const wears = (team: Pick<Squad, "knight">) => (team.knight ? 4 : 3);
/** Somebody of the camp who was robbed twice: first of his tool, then of his last coin. He sits where it happened until he is given one. */
export type Stray = { key: string; tool: Stand; x: number };
export type Assault = { /** it goes to the cursed crypt and not to a portal (Isles.ts) */ crypt?: boolean; charge?: boolean; lastHit?: number; origin?: number; target?: number; squad?: Squad; side: Flank; start: number; hits: number };
export type Guide="watch"|"guard"|"baker"|"groom";
export type Blessing="harvest"|"speed"|"shield"|"charge";
type Coast={/** what the portal by its pier still bears */ dock?:number; regrowth?:number[];land?:Front["land"];heights?:Front["heights"];beacon?:number;chests?:number;gates?:number;engine?:boolean;barrels?:number;day:number;
 /** what is left of the portals; a save of before this field left only a cleared island */ hp?:RiftHealth; deep?:Front["deep"]; here?:number; tally?:Tally; /** its cave is blown up */ cave?:boolean; runes?:Front["runes"]; doctrines?:Front["doctrines"]; monolith?:number; altar?:number; crypt?:number; /** the men of its two outer farms */ farmers?:Front["farmers"]; /** coins already paid into its mine */ mine?:number};
/** What a reign has cost and brought on one island, for the board that is shown when its cave is gone. */
export type Tally = { slain?: number; spent?: number; hired?: number; lost?: number; /** 1 once the board has been shown */ told?: number };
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
	/** the short scenes that have been shown (Cutscene.ts) */ scenes?: import("./Cutscene").CutId[];
	/** what he has met on his way: the open entries of the chronicle (Chronicle.ts). It stays with him when the crown is lost */ known?: string[];
	/** which of the first coins on the glade are in the purse already, a bit for each (CampLayout.ts, STREWN) */ gathered?: number;
	/** which of the two celebrations have been shown: 1 the last cave, 2 all five */ hailed?: number;
	/** the merchant of the first two islands: the day he was last given a coin for tomorrow, and the day his goods were poured out */ trade?: number; traded?: number; /** Unclaimed coins from the last cart, one bit per coin. */ cargo?: number;
	/** the loaves on the shelf of the bakery: when each was put there. The smell brings a vagrant to every one of them */ loaves?: number[];
	/** the wait for the skill of the rider (HeroSkill.ts) */ skill?: import("./HeroSkill").Charge;
	/** what a strong sortie over the board has sent for the next night (SortieGift.ts) */ supply?: import("./SortieGift").Supply;
	/** Workshop active buff ("Temper for battle") bought for the next night: fiery arrows + braced walls */ temper?: boolean;
	/** the cards of a strong sortie that nobody has picked yet */ cards?: import("./SortieGift").Card[];
	/** shards of the runes in his purse, and the runes that are set into the buildings of this island (Runes.ts) */ shards?: import("./Runes").Shards; runes?: import("./Runes").Settings;
	/** the ways he has chosen for this island (Doctrines.ts) */ doctrines?: import("./Doctrines").Doctrine[];
	/** signs of the monolith that are lit; the day the idols of this island last gave something; blows the nests of its crypt still bear (Isles.ts) */ monolith?: number; altar?: number; crypt?: number;
	/** nights the dark gift still lasts, days the light one does, nights that are weaker since the crypt was cleared; the day the wood was last renewed */ dark?: number; light?: number; quelled?: number; renewed?: number;
	/** what the Colossus still bears, 0 once he is down (Colossus.ts) */ colossus?: number;
	/** how far the bomb has been rolled, cells of the world */ convoy?: number;
	/** the pier of this shore lies broken: coins its repair still asks for */ pier?: number;

	land?: import("./Frontier").Clearing;
	/** how high each wall and tower of this island stands (Works.ts) */ heights?: import("./Works").Heights;
	/** bows and hammers bought at the stalls by the fire */ tools?: { bow: number; hammer: number };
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
	/** coins of the banker's chest that were given to him today: he gives nothing back before the morning */ lent?: number;
	mounted?: boolean;
	chase?: Chase;
	defeated?: boolean;
	/** how many days the crown was his, kept for the plate of a lost reign */
	held?: number;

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
	/** gems the hermits have cost beyond the first of each */ dues?: number;
	/** blows the portal with the tentacles by the pier still bears; 0 once it is broken, nothing written while nobody has touched it */ dock?: number;
	/** vagrants by the fire of this island; two while nothing is written */ vagrants?: number;
	/** the same for its other camps (Camps.ts) */ camps?: Partial<Record<CampId, number>>;
	/** who came by day the last time (Guests.ts), and the morning the next one is due; the day whose night the minstrel sings for */
	guest?: import("./Guests").Visit; visit?: number; song?: number;
	/** he has won the war once: the Endless Siege is open to him (Endless.ts); the one he is in */ crowned?: true; endless?: import("./Endless").Endless;
	/** who works on which farm, and the scythes that wait on the rack for somebody (Farmers.ts) */ farmers?: import("./Farmers").Farmer[]; scythes?: number;
	/** the edict of this winter (Edict.ts) */ edict?: import("./Edict").Edict;
	/** hired men the village has no work for yet: they wait by the castle for a tool on a rack (Racks.ts) or the first place that falls free */ spare?: number;
	/** the last of them, still on their way from the coin they were given: since when, and from where */ coming?: { since: number; x: number }[];
	/** coins thrown down before the vagrants, where each lies until one of them has picked it up */ tossed?: number[];
	/** bows and hammers that hang on the racks, and who is on his way to one (Racks.ts); the people of an old camp have been counted */ rack?: { bow?: number; hammer?: number }; taking?: import("./Racks").Taking[]; folk?: 1;
	/** tools knocked loose that lie on the ground until a villager or a Greed picks them up (Racks.ts) */ ground?: import("./Racks").GroundTool[];
	/** what is paid for and waits for a builder, or is being raised by him (Builder.ts) */ works?: import("./Builder").Work[];
	hermit?: "riding" | "tower";
	/** a hermit who was set down on the way: he waits right there for a coin */ resting?: { guide: Guide; x: number };
	blessed?: boolean;
	boat?: boolean;
	assault?: Assault;
	recruits?: number[];
	/** nights lived through on this island: the longer he stays, the stronger they come (Raids.ts) */ here?: number;
	/** portals already broken on a side that had more than one: the next one stands deeper in the wood */ deep?: Partial<Record<Flank, number>>;
	/** a portal has just been broken: those behind it come out for revenge, by day or by night */ wrath?: Flank;
	tally?: Tally;
	hp: RiftHealth;
	fallen: Partial<Record<Flank, number>>;
};
export const freshFront: Front = { hp: { west: RIFT_HP, east: RIFT_HP }, fallen: {} };
export const frontAtom = atom(freshFront);

export function damageFront(front: Front, x: number, now: number): Front {
	const dock = dockLeft(front);
	if (dock && Math.abs(dockX(front) - x) <= 9) return dock > 1 ? { ...front, dock: dock - 1 } : { ...front, dock: 0, fallen: { ...front.fallen, west: now }, wrath: "west" };
	const side = Math.abs(portalX(front, "west") - x) <= 9 ? "west" : Math.abs(portalX(front, "east") - x) <= 9 ? "east" : null;
	const hp = side ? hitRift(front.hp, side === "west" ? RIFT_WEST : RIFT_EAST) : front.hp;
	if (!side || hp === front.hp) return front;
	if (hp[side]) return { ...front, hp };
	const broken = (front.deep?.[side] ?? 0) + 1, more = broken < riftsOf(front, side);
	return { ...front, hp: more ? { ...hp, [side]: RIFT_HP } : hp, ...(more ? { deep: { ...front.deep, [side]: broken } } : {}), fallen: { ...front.fallen, [side]: now }, wrath: side };
}
/** One blow on a squad: a coin off its armour first, then an archer, the sword last. */
export const hurtSquad = (team: Squad): Squad => team.armour ? { ...team, armour: team.armour - 1 } : team.archers ? { ...team, archers: team.archers - 1 } : { ...team, knight: false };
export const spentSquad = (team: Squad) => !team.armour && !team.archers && !team.knight;
/** A portal does not stand undefended: what breaking one costs the squad, in blows. */
export const riftGuards = (island?: number) => [1, 2, 2, 3, 3][islandNumber(island) - 1];
/** How many blows a squad deals before it turns home. */
export const RIFT_BLOWS = RIFT_HP;
/** They hit back between the blows of the squad, one each time until there are no more of them. The tentacle by the pier never tires. */
function strikeBack(front: Front, hit: number): Front {
	const team = front.assault?.squad;
	const lashed = dockLeft(front) > 0 && front.assault?.target === dockX(front);
	if (!team || (!lashed && hit >= riftGuards(front.island))) return front;
	const squad = hurtSquad(team);
	return { ...front, squads: front.squads?.map(t => t === team ? squad : t), assault: spentSquad(squad) ? undefined : { ...front.assault!, squad } };
}

export function orderAssault(front: Front, now: number, side: Flank = front.hp.east ? "east" : "west", origin?: number, squad?: Squad): Front {
	if (front.assault || !besieged(front, side)) return front;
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
		if (order.crypt) { next = strikeNest(next, order.squad?.knight ? 2 : 1); continue; }
		next = strikeBack(next, i);
		// nobody of them is left to go on: the portal closes its wounds by the next time (healed below)
		if (!next.assault) return next;
		const at = order.start + ASSAULT_MS + 2000 * (i + 1);
		for (let blow = next.assault.squad?.knight ? 2 : 1; blow > 0; blow--) next = damageFront(next, order.target ?? portalX(front, order.side), at);
	}
	return { ...next, assault: age >= ASSAULT_MS * 2 + 6000 ? undefined : { ...next.assault!, hits } };
}

/** Gems in the far chest of every island: enough for its hermit, before a single portal has fallen. */
export const CHEST_GEMS = 2;
/** The gems this island has given: one for each portal and for the one by the pier, and those of the far chest. */
const earnedHere = (front: Pick<Front, "island" | "chests" | "hp" | "deep" | "dock">) =>
	riftsBroken(front, "west") + riftsBroken(front, "east") + Number(front.dock === 0) + CHEST_GEMS * Number(!!((front.chests ?? 0) & 2));
/** Coins in a chest: 0 the forest one, 1 the far one, 2 the first of the campaign. */
export const chestCoins = (island = 1, index = 0) => index === 2 ? STARTER_CHEST : index === 1 ? islandNumber(island) > 1 ? 3 : 6 : 3 + islandNumber(island);
export const islandNumber = (island = 1) => (island - 1) % 5 + 1;
// Reset the expedition together with the crown. Cosmetic inventory belongs to CampStore.
export function gems(front: Front) {
	return earnedHere(front) - (front.credited??0) - (front.vault ?? 0) + (front.bankedGems ?? 0) + Number(!!front.recruits?.length)
		- (front.blessings?.length??Number(!!front.blessed)) - (front.guides?.length??Number(!!front.hermit)) - Number((!!front.passenger || !!front.resting) && !!front.guides) - (front.tamed ?? 0) - (front.dues ?? 0);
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
	if (Math.abs(x - (afloat ? SITE.keeper + inset : SITE.gems)) < 3) return "vault";
	if (Math.abs(x - HERMIT_X) < 4) return "sage";
	if (Math.abs(x - SHRINE_X) < 5) return "shrine";
	if (Math.abs(x - PIER_X - inset) < 10) return "boat";
	if (Math.abs(x - RIFT_EAST + inset) <= 9) return "heart";
	if (Math.abs(x - SITE.tower) < 6) return "tower";
	return null;
}

/** The beast of this island still runs free: from the second island on, until it is won over once. */
export const wildHere = (front: Front) => (front.island ?? 1) > 1 && !front.mounted && !front.mounts?.includes(islandOf(front).mount);
/** Two more beasts live deep in the eastern wood: a stag on the second island, a griffin on the third. */
export const beastOf = (front: Pick<Front, "island">) => ([undefined, "stag", "griffin"] as const)[islandNumber(front.island) - 1];
export const beastHere = (front: Front) => { const beast = beastOf(front); return !!beast && !front.mounts?.includes(beast); };
/** Gems a hermit asks for before he leaves his hut. It is paid once: after that a coin is enough to take him into the saddle again. */
export const SAGE_GEMS = 2;
export type Mission = NonNullable<ReturnType<typeof expeditionAction>>;
/** What a deed costs in gems, 0 when gems are not asked for. */
export const gemCost = (deed: Mission | null) => (deed === "sage" ? SAGE_GEMS : deed === "mount" || deed === "beast" || deed === "shrine" ? 1 : 0);
/** How many gems the rider is short of at a place that asks for them; 0 when it does not, or he has enough. */
export function gemsShort(front: Front, spot: Landmark | null): number {
	const cost = spot === "sage" ? (sageHome(front) ? SAGE_GEMS : 0) : Number(spot === "mount" ? wildHere(front) : spot === "purse" ? beastHere(front) : spot === "shrine" && !blessing(front, islandOf(front).shrine));
	return Math.max(0, cost - gems(front));
}
export const wantsGem = (front: Front, spot: Landmark | null) => gemsShort(front, spot) > 0;
/** The deed that waits here for gems the rider does not have: its price is shown all the same, and so is what it is for. */
export function wantedDeed(front: Front, spot: Landmark | null): Mission | null {
	if (front.sailing || front.forging || !wantsGem(front, spot)) return null;
	return spot === "purse" ? "beast" : spot === "sage" || spot === "mount" || spot === "shrine" ? spot : null;
}
export function expeditionAction(front: Front, spot: Landmark | null, tower: number, ready: boolean) {
	if (front.sailing || front.forging) return null;
	switch (spot) {
		case "treasure": return (front.chests ?? 0) & 1 ? null : "treasure";
		case "crystal": return (front.chests ?? 0) & 2 ? null : "crystal";
		case "mount": return wildHere(front) && gems(front) > 0 ? "mount" : null;
		case "purse": return (front.island ?? 1) > 1 ? (beastHere(front) && gems(front) > 0 ? "beast" : null) : (front.chests ?? 0) & 4 ? null : "purse";
		case "vault": return front.vault || gems(front) > 0 ? "vault" : null;
		case "sage": return sageHome(front) && gems(front) >= SAGE_GEMS ? "sage" : null;
		case "tower": return tower && withRider(front, SITE.tower) && brought(front)!=="groom" ? "tower" : null;
		case "shrine": return !blessing(front,islandOf(front).shrine) && gems(front) > 0 ? "shrine" : null;
		// the reward of the account waits in the last cave: taking it anywhere else would end the campaign half way
		case "heart": return !front.hp.east && ready && islandNumber(front.island) === ISLANDS.length ? "heart" : null;
		case "stocks": return front.boat || front.launch || (front.ship ?? 0) >= SHIP_COINS ? null : "ship";
		case "mine": return mineOf(front) && (front.mine ?? 0) < mineOf(front)!.coins ? "mine" : null;
		case "bell": case "boat": return front.pier ? "pier" : !front.boat || front.assault || front.land?.job || front.land?.axe || front.works?.length ? null : front.bell ? "sail" : spot === "bell" ? "bell" : null;
		default: return null;
	}
}
export function advanceExpedition(front: Front, action: ReturnType<typeof expeditionAction>, now = 0): Front {
	switch (action) {
		case "treasure": return { ...front, chests: (front.chests ?? 0) | 1 };
		case "crystal": return { ...front, chests: (front.chests ?? 0) | 2 };
		case "mount": return !expeditionAction(front,"mount",0,false) ? front : { ...front, mounted: true, tamed: (front.tamed ?? 0) + 1, steed: islandOf(front).mount, mounts: Array.from(new Set([...(front.mounts ?? ["chestnut"]), islandOf(front).mount])) };
		case "vault": return { ...front, vault: front.vault ? 0 : gems(front) };
		case "sage": return !expeditionAction(front,"sage",0,false) ? front : { ...front,guides:guides(front),passenger:islandOf(front).sage, hermit: "riding", dues: (front.dues ?? 0) + SAGE_GEMS - 1 };
		case "tower": return brought(front) ? { ...front, guides:[...guides(front),brought(front)!],passenger:undefined, resting: undefined, hermit: "tower" } : front;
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
		case "sail": return front.boat && !front.land?.job && !front.land?.axe ? crossSea(front) : front;
		default: return front;
	}
}


/**
 * The five islands of the campaign. The first is the shortest: `inset` cells are missing at either end, and every next one
 * is longer. `rifts`: portals in the west and in the east, one behind the other.
 */
export const ISLANDS = [
	{ inset: 40, rifts: [1, 1], mount: "chestnut", shrine: "harvest", sage: "watch" },
	{ inset: 30, rifts: [1, 1], mount: "wolf", shrine: "speed", sage: "guard" },
	{ inset: 20, rifts: [1, 2], mount: "fire", shrine: "shield", sage: "baker" },
	{ inset: 10, rifts: [2, 2], mount: "unicorn", shrine: "charge", sage: "groom" },
	{ inset: 0, rifts: [2, 2], mount: "bone", shrine: "speed", sage: "watch" },
] as const;
/** Every portal of the campaign, those by the piers too. */
export const RIFTS_ALL = ISLANDS.reduce((n, { rifts }) => n + rifts[0] + rifts[1] + 1, 0);
/** Cells between two portals of one side. */
export const RIFT_GAP = 26;
export const riftsOf = (front: Pick<Front, "island">, side: Flank): number => ISLANDS[islandNumber(front.island) - 1].rifts[side === "west" ? 0 : 1];
/** How many of them are gone. */
export const riftsBroken = (front: Pick<Front, "island" | "hp" | "deep">, side: Flank) => front.hp[side] ? Math.min(riftsOf(front, side) - 1, front.deep?.[side] ?? 0) : riftsOf(front, side);
// ---- the portal by the pier ------------------------------------------------------------------------------------------
// A living thing at the water's edge where the lighthouse will be, with one long tentacle (Lash.ts). While it lives raiders come from the
// side of the ship as well, even when the western wood is clean; a squad goes for it once the portal of the wood is broken, the
// rider may strike it at any time. On its ruins the lighthouse is built, without which the ship runs onto the rocks.

export const DOCK_HP = 6;
type Shore = Pick<Front, "dock" | "beacon" | "boat">;
/** What it still bears. A shore with a lighthouse or a ship of before it was there has none. */
export const dockLeft = (front: Shore) => front.dock ?? (front.beacon || front.boat ? 0 : DOCK_HP);
export const dockX = (front: Pick<Front, "island">) => SITE.dock + ISLANDS[islandNumber(front.island) - 1].inset;
/** Is there a portal left on this side for a squad to go to? */
export const besieged = (front: Pick<Front, "hp"> & Shore, side: Flank) => front.hp[side] > 0 || (side === "west" && dockLeft(front) > 0);

/** The mouth of the cave, in the foot of the rock the island ends in: no portal stands before it. */
export const caveX = (front: Pick<Front, "island">) => RIFT_EAST - ISLANDS[islandNumber(front.island) - 1].inset;
/** Cells of wood between the last portal of the road and the rock. */
export const CAVE_GAP = 34;

export type RiftSite = { side: Flank; x: number; open: boolean; /** it is the one that can be struck */ next: boolean; /** the one with the tentacles by the pier */ dock?: boolean };
/** Every portal of the island: where it stood, and whether it is still open. The outer ones first, the one by the pier last. */
export function riftSites(front: Pick<Front, "island" | "hp" | "deep"> & Shore): RiftSite[] {
	return [...(["west", "east"] as const).flatMap(side => Array.from({ length: riftsOf(front, side) }, (_, i) => {
		const broken = riftsBroken(front, side);
		return { side, x: riftSite(front, side, i), open: i >= broken, next: i === broken };
	})), { side: "west" as const, x: dockX(front), open: dockLeft(front) > 0, next: dockLeft(front) > 0, dock: true }];
}
const riftSite = (front: Pick<Front, "island">, side: Flank, i: number) => {
	const inset = ISLANDS[islandNumber(front.island) - 1].inset, back = (riftsOf(front, side) - 1 - i) * RIFT_GAP;
	return side === "west" ? RIFT_WEST + inset + back : RIFT_EAST - inset - CAVE_GAP - back;
};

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
export const TRADE_COINS = 5, TRADE_GIFT = TRADE_COINS;
export const merchantHere = (front: Pick<Front, "island" | "land">) => islandNumber(front.island) <= 2 && !merchantGone(front.land);
/** The road is under snow: in winter he stays in his camp, and a coin given to him before it waits for the spring. */
/** On the first morning he waits until the fire burns: his cart would stand right before the hearth the king is led to. */
const FIRST_FIRE = 3;
export const merchantTravels = (front: Pick<Front, "island" | "land" | "days" | "endless" | "tally" | "coasts" | "chests">) =>
	merchantHere(front) && !snowy(front) && ((front.days ?? 0) > 0 || !!front.coasts || !!front.chests || (front.tally?.spent ?? 0) >= FIRST_FIRE);
/** What he has in his cart this morning. */
export function goodsOf(front: Front): number {
	const today = front.days ?? 0;
	if (!merchantTravels(front) || front.traded === today) return 0;
	return front.trade !== undefined ? front.trade < today ? TRADE_COINS : 0 : front.traded === undefined ? TRADE_GIFT : 0;
}
/** He pours out his cart; the coin that was in it is spent. */
export function pourGoods(front: Front): Front {
	if (!merchantTravels(front) || front.traded === (front.days ?? 0) || front.trade === (front.days ?? 0)) return front;
	const n = goodsOf(front);
	return { ...front, traded: front.days ?? 0, trade: undefined, cargo: n ? (1 << n) - 1 : front.cargo };
}
export function collectGoods(front: Front, slot: number): Front {
	const cargo = front.cargo ?? 0;
	return cargo & (1 << slot) ? { ...front, cargo: (cargo & ~(1 << slot)) || undefined } : front;
}
export const wantsTrade = (front: Front) => merchantTravels(front) && front.trade === undefined;
export const payTrade = (front: Front): Front => wantsTrade(front) ? { ...front, trade: front.days ?? 0 } : front;

// ---- the bakery -----------------------------------------------------------------------------------------------------

export const LOAVES_MOST = 3;
/** From the oven until a vagrant from the far end of the island has reached the shelf. */
export const LOAF_MS = 23000;
const shortOf = (front: Front) => front.squads?.findIndex(s => s !== front.assault?.squad && s.archers < 4) ?? -1;
export const canBake = (front: Front) => trained(front, "baker") && (front.loaves?.length ?? 0) < LOAVES_MOST;
/** Why the oven is cold: the loaves are out already. */
export const bakeNeeds = (front: Front): "bread" | null => (trained(front, "baker") && !canBake(front) ? "bread" : null);
export const bake = (front: Front, now: number): Front => canBake(front) ? { ...front, loaves: [...(front.loaves ?? []), now] } : front;
/** Whoever has reached the bakery by now eats his loaf and stays as a villager. */
export function eatLoaves(front: Front, now: number): Front {
	const loaves = front.loaves ?? [], left = loaves.filter(t => t + LOAF_MS > now);
	let next = front;
	// he sets out from the shelf, at the hour he came to it
	for (const baked of loaves) if (!left.includes(baked)) next = welcome(next, baked + LOAF_MS, SITE.bakery);
	return left.length === loaves.length ? front : { ...next, loaves: left.length ? left : undefined };
}

// ---- the vagrants ----------------------------------------------------------------------------------------------------
// Two of them at most sit by the fire in the eastern wood, and every morning one more comes, for as long as the trees that hide
// their camp stand (Edge.ts). Whoever is hired takes the first work there is; with none to do he waits by the castle.

export const VAGRANTS_MOST = 2;
/** Those who look for work today, by their fire or at the house that stands there later. */
export const seekers = (front: Pick<Front, "vagrants">) => Math.min(VAGRANTS_MOST, front.vagrants ?? VAGRANTS_MOST);
export const vagrantsHere = (front: Pick<Front, "vagrants" | "land">) => (campGone(front.land) ? 0 : seekers(front));
/** Somebody there who has not been thrown a coin yet. The village never says that it is full. */
export const hireable = (front: Front) => seekers(front) > (front.tossed?.length ?? 0);
/** Whoever set out so long ago has come in, from any end of the island. */
const CAME_MS = 120000;
/** One more villager without a trade, on his way to the castle from `x`. */
const welcome = (front: Front, since: number, x: number): Front => ({
	...front, recruits: front.recruits?.length ? front.recruits : [since], spare: (front.spare ?? 0) + 1, coming: [...(front.coming ?? []).filter((it) => since - it.since < CAME_MS), { since, x: Math.round(x * 10) / 10 }],
});
/** The men who wait take the places that have fallen free. */
export function fillPlaces(front: Front): Front {
	let next = front;
	while (next.spare) {
		const at = shortOf(next), spare = next.spare - 1 || undefined;
		if (next.strays?.length) next = { ...next, spare, strays: next.strays.slice(1) };
		else if (at >= 0) next = { ...next, spare, squads: next.squads!.map((s, i) => (i === at ? { ...s, archers: s.archers + 1 } : s)) };
		else break;
	}
	return next;
}
/** The king throws a coin on the ground at `x`. Nobody is hired by that alone: somebody has to see it, run there and pick it up. */
export const tossCoin = (front: Front, x: number): Front => (hireable(front) ? { ...front, tossed: [...(front.tossed ?? []), Math.round(x * 10) / 10] } : front);
/** One of them has picked it up: he is a villager now, and comes along. */
export function joinForGold(front: Front, x: number, now: number, key?: string, camp?: CampId): Front {
	if (key !== undefined) {
		const stray = front.strays?.find(s => s.key === key);
		if (!stray) return front;
		return count({ ...front, strays: front.strays?.filter(s => s !== stray),
			...(stray.tool === "scythe" ? { spare: (front.spare ?? 0) + 1 } : {}) }, { hired: 1 });
	}
	if (camp) return seatedIn(front, camp) ? count(welcome({ ...front, camps: leftBy(front, camp) }, now, x), { hired: 1 }) : front;
	if (!hireable(front)) return front;
	return count(welcome({ ...front, vagrants: seekers(front) - 1 }, now, x), { hired: 1 });
}
export function pickCoin(front: Front, x: number, now: number): Front {
	const at = front.tossed?.indexOf(x) ?? -1;
	if (at < 0) return front;
	const left = front.tossed!.filter((_, i) => i !== at);
	return welcome({ ...front, vagrants: Math.max(0, seekers(front) - 1), tossed: left.length ? left : undefined }, now, x);
}
/** The morning has brought one more to the fire. */
const arrive = (front: Front): Front => (front.vagrants === undefined || front.vagrants >= VAGRANTS_MOST ? front : { ...front, vagrants: front.vagrants + 1 });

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
/** A step for every second day away; each level of the lighthouse keeps two days off. */
const decayAfter = (coast: Coast, day: number) => Math.max(0, Math.min(5, Math.floor(Math.max(0, day - coast.day) / 2) - (coast.beacon ?? 0)));
/** What the chart shows of every island, and where the ship may go: any island seen before, and the first one that was not. */
export function chart(front: Front): ChartIsland[] {
	const here = islandNumber(front.island);
	const seen = (id: number) => id === here || !!front.coasts?.[id];
	const next = ISLANDS.findIndex((_, i) => !seen(i + 1)) + 1;
	return ISLANDS.map((_, i) => {
		const id = i + 1, coast = front.coasts?.[id];
		const hp = id === here ? front.hp : coast ? coast.hp ?? { west: 0, east: 0 } : { west: RIFT_HP, east: RIFT_HP };
		const own = id === here ? front : coast, shore = { island: id, hp, deep: own?.deep, dock: own?.dock, beacon: own?.beacon, boat: id === here ? front.boat : undefined };
		return {
			id, here: id === here, visited: seen(id), open: id !== here && (!!coast || id === next),
			beacon: (id === here ? front.beacon : coast?.beacon) ?? 0, portals: riftSites(shore).filter(r => r.open).length,
			cave: id === here ? !!front.detonated : !!coast?.cave, decay: id !== here && coast ? decayAfter(coast, front.days ?? 0) : 0,
		};
	});
}
export const cavesDown = (front: Front) => chart(front).filter((c) => c.cave).length;
/** The cave of this island is gone, and the board of the reign has not been read yet. An old save has no book to show. */
export const reignDue = (front: Front) => !!front.detonated && !!front.tally && !front.tally.told;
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
		days: (front.days ?? 0) + 1, caves: cavesDown(front), portals: RIFTS_ALL - islands.reduce((n, c) => n + c.portals, 0), beacons: islands.filter((c) => c.beacon > 0).length,
		guides: guides(front).length, shrines: blessings(front).length, mounts: Math.min(MOUNTS_ALL, new Set(["chestnut", ...(front.mounts ?? [])]).size),
	};
}
export const guides=(f:Front):Guide[]=>f.guides??(f.hermit==="tower"?[islandOf(f).sage]:[]);
export const passenger=(f:Front)=>f.passenger??(f.hermit==="riding"?islandOf(f).sage:undefined);
export const trained=(f:Front,id:Guide)=>guides(f).includes(id);
/** The hermit who has left his hut and has no house in the village yet: in the saddle, or set down on the way. */
export const brought=(f:Front)=>passenger(f)??f.resting?.guide;
/** The hermit of this island sits in his hut, and there is nobody else to look after. */
export const sageHome=(f:Front)=>!brought(f)&&!trained(f,islandOf(f).sage);
/** Is he at hand for whoever stops at `x`: behind the rider, or waiting beside the place? */
export const withRider=(f:Front,x:number)=>!!passenger(f)||(!!f.resting&&Math.abs(f.resting.x-x)<12);
/** He gets off the horse where the rider stands, and waits there. */
export function setDown(f:Front,x:number):Front{
 const guide=passenger(f);
 return guide?{...f,guides:guides(f),passenger:undefined,hermit:undefined,resting:{guide,x:Math.round(x*10)/10}}:f;
}
/** What he asks for to get up behind the rider again. */
export const SEAT_COINS=1;
export const seat=(f:Front):Front=>f.resting?{...f,guides:guides(f),passenger:f.resting.guide,resting:undefined,hermit:"riding"}:f;
const blessings=(f:Front):Blessing[]=>f.blessings??(f.blessed?[islandOf(f).shrine]:[]);
export const blessing=(f:Front,id:Blessing)=>blessings(f).includes(id);
export function crossSea(f:Front):Front{
 const current=islandNumber(f.island);
 const goal=chart(f).find(c=>c.id===f.course&&c.open);
 const island=goal?.id??current%ISLANDS.length+1;
 const day=f.days??0;
 const coasts:Record<number,Coast>={...f.coasts,[current]:{regrowth:f.regrowth,land:f.land,heights:f.heights,beacon:f.beacon,chests:f.chests,gates:f.gates,engine:f.engine,barrels:f.barrels,day,hp:f.hp,cave:f.detonated,mine:f.mine,...(dockLeft(f)?{}:{dock:f.dock??0}),
  ...(f.deep?{deep:f.deep}:{}),...(f.here!==undefined?{here:f.here}:{}),...(f.tally?{tally:f.tally}:{}),...(f.farmers?{farmers:f.farmers.filter(it=>it.farm!=="mill")}:{}),...only(f,ISLE_OWN)}};
 const prior=coasts[island] as Coast|undefined;
 const protection=prior?.beacon??0;
 const decay=prior?decayAfter(prior,day):0;
 const land=prior?.land && neglect(prior.land,decay);
 // a portal that was hit but not broken has healed since
 const left=prior?prior.hp??{east:0,west:0}:freshFront.hp;
 const hp={west:left.west&&RIFT_HP,east:left.east&&RIFT_HP}, deep=prior?.deep;
 // the castle comes along as it is: a wall that lagged behind there lags behind here
 const own=Object.entries(f.heights??{}).filter(([site])=>site[0]!=="p"), heights=prior?prior.heights:own.length?Object.fromEntries(own):undefined;
 const aboard=brought(f);
 return {...freshFront,coasts,island,...(heights?{heights}:{}),...(f.tools?{tools:f.tools}:{}),regrowth:prior?.regrowth,days:f.days,land,beacon:protection,decay,
  here:prior?prior.here??3:0,...(deep?{deep}:{}),...(prior?.tally?{tally:prior.tally}:{}),
  // the walls have stood without a hand on them: the builders have to mend them first
  ...(decay?{wounds:{west:decay*4,east:decay*4}}:{}),
  hp,fallen:{...(hp.east?{}:{east:1}),...(hp.west?{}:{west:1})},
  // without a lighthouse she runs onto the rocks: half of her can be saved
  boat:!!prior&&!!protection,wreck:!!prior&&!protection,...(prior&&!protection?{ship:SHIP_COINS/2}:{}),
  credited:prior?earnedHere({island,chests:prior.chests,hp,deep,dock:prior.dock}):0,...(prior?.dock!==undefined?{dock:prior.dock}:{}),
  gates:prior?.gates,chests:prior?.chests,engine:prior?.engine&&!decay,barrels:decay?undefined:prior?.barrels,detonated:prior?.cave,mine:prior?.mine,
  // nobody has looked after the pier of a new shore, nor of one left alone for long
  ...(!prior||decay?{pier:PIER_COINS}:{}),
  dog:f.dog,tamed:f.tamed,mounts:f.mounts,steed:f.steed,blessings:blessings(f),guides:guides(f),passenger:aboard,
  pikes:f.pikes,deposit:f.deposit,caravan:f.caravan,proceeds:f.proceeds,lent:f.lent,vault:f.vault,squads:f.squads,
  bankedGems:(f.bankedGems??0)+earnedHere(f)-(f.credited??0),
  // the men of the farm by the castle come along with it, those of the outer farms stay at their fields
  ...(f.farmers?{farmers:[...f.farmers.filter(it=>it.farm==="mill"),...(prior?.farmers??[])].map((it,id)=>({...it,id}))}:{}),
  recruits:f.recruits,hermit:aboard?"riding":f.hermit,blessed:f.blessed,tech:f.tech,taught:f.taught,hailed:f.hailed,...only(f,KINGS_OWN),
  // what he has made of this shore before: its runes, its doctrines, its stones. A wall that has fallen meanwhile has lost its rune
  ...(prior?only(prior,ISLE_OWN):{}),...(prior?.runes?{runes:standing(prior.runes,land)}:{})};
}
/** What stays behind on an island, and what goes along with him over the sea, beside all that is named above. */
const ISLE_OWN=["runes","doctrines","monolith","altar","crypt"] as const, KINGS_OWN=["scenes","skill","supply","cards","shards","dark","light","colossus","dues","spare","known","guest","visit","song","edict","crowned","endless","scythes","rack","taking","folk"] as const;
function only<T extends object,K extends keyof T>(from:T,keys:readonly K[]):Pick<T,K>{
 return Object.fromEntries(keys.filter(key=>from[key]!==undefined).map(key=>[key,from[key]])) as Pick<T,K>;
}
function standing(runes:NonNullable<Front["runes"]>,land:Front["land"]):Front["runes"]{
 const left=Object.entries(runes).filter(([site])=>site[0]!=="p"||(land?.built??0)&(1<<Number(site.slice(1))));
 return left.length?Object.fromEntries(left):undefined;
}
/** What time takes from an island nobody looks after: first one outer wall, then the other, and at last the houses of the farmers. Clearings, farms and towers stay. */
function neglect(land:NonNullable<Front["land"]>,decay:number):NonNullable<Front["land"]>{
 const gone=((decay>=2?4|256:0)|(decay>=3?32|4096:0))&land.built;
 const {manor=0,...rest}=land, houses=decay>=4?0:manor, fallen=(land.fallen??0)|gone;
 return {...rest,built:land.built&~gone,...(fallen?{fallen}:{}),...(houses?{manor:houses}:{})};
}
export function islandOf(front: Front) {
	return ISLANDS[((front.island ?? 1) - 1) % ISLANDS.length];
}
/** Where the last portal of a side stood: its ruins, and the teleport that is built on them. */
export const ruinX = (front: Pick<Front, "island">, side: Flank) => riftSite(front, side, riftsOf(front, side) - 1);
/** The portal of a side that can be struck now, and where the raiders of it come from. With all of the wood gone that is the portal by the pier in the west, and in the east the mouth of the cave. */
export function portalX(front: Pick<Front, "island" | "hp" | "deep"> & Shore, side: Flank) {
	if (!front.hp[side]) return side === "east" ? caveX(front) : dockLeft(front) ? dockX(front) : ruinX(front, side);
	return riftSite(front, side, Math.min(riftsBroken(front, side), riftsOf(front, side) - 1));
}
export type Station = "engine" | "deposit" | "caravan" | "pikes" | "westShield" | "eastShield" | "westFlag" | "eastFlag" | "forge" | "barrel" | "bomb" | "westCoin" | "eastCoin";
/** The banner of the attack stands so far outside the outermost wall of its side, and moves out with it; before there is a wall, where the first one will be. */
export const BANNER_OUT = 3.4;
export function posts(west: number, east: number): Record<Station, number> {
	const { workshop, treasury, caravan, pikes, westShield, eastShield, anvil, barrel, bomb } = SITE, first = borders(1);
	return { engine: workshop, deposit: treasury, caravan, pikes, westShield, eastShield, westFlag: Math.min(west, first.west) - BANNER_OUT, eastFlag: Math.max(east, first.east) + BANNER_OUT,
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
 * workshop of the engine behind the outer western wall, the forge in the yard of the iron castle.
 */
export type Shop = "pikes" | "workshop" | "forge";
export const SHOP_TIER: Record<Shop, number> = { pikes: 3, workshop: 4, forge: 5 };
/** The shields of the squires hang by the castle from its stone walls on; the iron one has the forge, where they become knights. */
export const SHIELD_TIER = 4;
export function shopStands(front: Pick<Front, "land">, shop: Shop, tier: number) {
	const rings = (front.land?.built ?? 0) | (front.land?.fallen ?? 0);
	return tier >= SHOP_TIER[shop] && (shop === "forge" || !!(rings & (4 | 256)));
}
/** It sells only while the wall before it is whole. */
export const shopOpen = (front: Pick<Front, "land">, shop: Shop, tier: number) => shopStands(front, shop, tier) && (shop === "forge" || !!(front.land!.built & (4|256)));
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
export type BombNeed = "hall" | "portal" | "knight" | "colossus";
/** What is still missing before the smith builds the bomb; empty when it can be bought. */
export const bombNeeds = (front: Front, tier: number): BombNeed[] => [
	...(tier < 6 ? ["hall" as const] : []), ...(front.hp.east ? ["portal" as const] : []), ...(front.squads?.some(team => team.knight) ? [] : ["knight" as const]),
	// the last cave has a keeper: he falls before anybody rolls a bomb past him
	...(islandNumber(front.island) === ISLANDS.length && front.colossus !== 0 ? ["colossus" as const] : [])];
/** Why a shop that stands has nothing to sell to the rider before it. */
export function shopNeeds(front: Front, slot: Station | null, tier: number): "squire" | "armed" | "forging" | "wall" | null {
	if (slot === "forge" && shopStands(front, "forge", tier))
		return front.forging ? "forging" : !front.squads?.length ? "squire" : front.squads.every(team => team.knight) ? "armed" : null;
	if ((slot === "pikes" && !front.pikes && shopStands(front, "pikes", tier) && !shopOpen(front, "pikes", tier))
		|| ((slot === "engine" || slot === "barrel") && shopStands(front, "workshop", tier) && !shopOpen(front, "workshop", tier))) return "wall";
	return null;
}
/** What each of them asks for, coins. */
export const STATION_COST: Record<Station, number> = { deposit: 1, caravan: 1, westCoin: 1, eastCoin: 1, westFlag: 4, eastFlag: 4, barrel: 2, westShield: 6, eastShield: 6, pikes: 3, engine: 6, forge: 4, bomb: 18 };
/** The three levels of the lighthouse, and the gate that is built on the ruins of a portal. */
export const BEACON_COST = [3, 6, 9] as const, GATE_COST = 3;
export function canPayAt(front: Front, slot: Station, tier: number) {
	const side = slot.startsWith("west") ? "west" : "east";
	const group = teamFor(front, side);
	if (front.sailing || (front.forging && (slot.endsWith("Flag") || slot === "forge" || slot === "bomb"))) return false;
	switch (slot) {
		case "engine": return shopOpen(front, "workshop", tier) && !front.engine;
		case "pikes": return shopOpen(front, "pikes", tier) && !front.pikes;
		case "deposit": return tier >= 2 && (front.proceeds ?? 0) < BANK_ROOM;
		case "caravan": return tier >= 2 && !front.caravan && !snowy(front);
		case "westShield": case "eastShield": return tier >= SHIELD_TIER && group.length < SHIELDS && (front.squads?.length ?? 0) < 2 * SHIELDS;
		case "westCoin": case "eastCoin": return group.some(team => team.armour < wears(team)) && !front.assault;
		case "forge": return shopOpen(front, "forge", tier) && !front.assault && !!front.squads?.some(team => !team.knight);
		case "barrel": return shopOpen(front, "workshop", tier) && !!front.engine && (front.barrels ?? 0) < BARRELS_MOST;
		case "bomb": return !front.chase && !front.sailing && !front.tunnel && !bombNeeds(front, tier).length && !front.bomb && !front.detonated && !front.assault;
		default: return group.length > 0 && !front.assault && besieged(front, side);
	}
}
export function purchaseAt(front: Front, slot: Station, tier: number, now: number, origin: number): Front {
	if (!canPayAt(front, slot, tier)) return front;
	const side = slot.startsWith("west") ? "west" : "east";
	const squads = [...(front.squads ?? [])];
	switch (slot) {
		case "engine": case "pikes": case "caravan": return { ...front, [slot]: true };
		case "deposit": return { ...front, proceeds: (front.proceeds ?? 0) + 1, lent: (front.lent ?? 0) + 1 };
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


export type Attacker = "raider" | "mask" | "brute" | "flyer" | "hunter" | "colossus";

export type { Chase } from "./HeroHit";
/** The thief as of now: where he is and whether he has the loot. */
export function chasePosition(chase: Chase, now: number) {
	const ms = Math.max(0, now - chase.start);
	return { x: thiefAt(chase, ms).x, carrying: carrying(chase, ms), escaped: !chase.slain && now >= chaseEnd(chase) };
}
/** Nothing is left but what the old king has taught. */
export const lostFront = (front: Front): Front => ({ ...freshFront, ...remembered(front), ...(front.defeated ? (front.held ? { held: front.held } : {}) : { held: (front.days ?? 0) + 1 }), defeated: true });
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
	const at = front.squads?.findIndex(s => (front.horn ?? s.side) === side && s !== front.assault?.squad && !spentSquad(s)) ?? -1;
	if (at < 0 || front.forging) return front;
	return { ...front, squads: front.squads!.map((s, i) => i !== at ? s : hurtSquad(s)) };
}
/** Archers of the village take the places of the fallen, one a night. */
const refill = (front: Front): Front => {
	const short = (s: Squad) => s !== front.assault?.squad && s.archers < (s.knight ? 4 : 2);
	return front.squads?.some(short) ? { ...front, squads: front.squads.map(s => short(s) ? { ...s, archers: s.archers + 1 } : s) } : front;
};
/**
 * The banker keeps what is given to him, winter and summer: a coin of interest a night on every four, three at the most. That
 * is what a winter is lived through on. A full chest takes no more from the purse.
 */
export const BANK_ROOM = 24, BANK_SHARE = 4, BANK_PAYS = 3;
export const interestOn = (kept = 0) => Math.min(BANK_PAYS, Math.floor(kept / BANK_SHARE));
export function settleAtDawn(was: Front): Front {
	let front: Front = { ...refill(fillPlaces(isleDawn(colossusRests(ageRunes(campsAtDawn(arrive(was))))))), here: nightsHere(was) + 1 };
	if(front.lent) front={...front,lent:undefined};
	if(front.cracked) front={...front,cracked:undefined};
	if(front.horn||front.decay) front={...front,horn:undefined,decay:Math.max(0,(front.decay??0)-1)};
	const interest = taxed(front, interestOn(front.proceeds));
	if (!front.deposit && !front.caravan && !interest) return front;
	// `deposit`: a save from when he was lent a single coin for a day
	const proceeds = (front.proceeds ?? 0) + interest + (front.deposit ? 2 : 0) + (front.caravan ? 3 : 0);
	return { ...front, deposit: false, caravan: false, proceeds };
}
/** Nights he has lived through on this island. A save of before they were counted has seen a few of them. */
export const nightsHere = (front: Pick<Front, "here" | "days" | "island" | "coasts">) =>
	front.here ?? ((front.island ?? 1) === 1 && !front.coasts ? front.days ?? 0 : 3);
/** What the banker can give back now. */
export const inBank = (front: Pick<Front, "proceeds" | "lent">) => Math.max(0, (front.proceeds ?? 0) - (front.lent ?? 0));
/** One of them has got as far as the banker: a coin is gone from his chest. */
export const robBank = (front: Front): Front => front.proceeds ? { ...front, proceeds: front.proceeds - 1 } : front;
/** What this island has cost and brought, a little more of it. A book begun when its cave was already gone is not read out. */
export const count = (front: Front, more: Tally): Front => ({ ...front, tally: { ...front.tally, ...(front.detonated && !front.tally ? { told: 1 } : {}), slain: (front.tally?.slain ?? 0) + (more.slain ?? 0), spent: (front.tally?.spent ?? 0) + (more.spent ?? 0), hired: (front.tally?.hired ?? 0) + (more.hired ?? 0), lost: (front.tally?.lost ?? 0) + (more.lost ?? 0) } });


/** What a wall of each level bears before it breaks (Raids.WALL_BLOW is what a raider does to it). */
export const WALL_HEALTH = [0, 14, 24, 40, 60, 84, 110] as const;
/** The men behind a wall hold it up, every coin on their shields too; the blessing of the builders makes it a quarter stronger, neglect weaker. */
export function gateHealth(front: Front, side: Flank, level: number, /** what the walls of the whole camp add (Camp.wallStrength) */ might = 1) {
	const guard = (front.horn?(front.horn===side?front.squads??[]:[]):teamFor(front, side)).filter(g => g !== front.assault?.squad);
	const held = guard.reduce((v, g) => v + g.armour * 2 + (g.knight ? 5 : 1), 0) + (front.pikes ? 4 : 0);
	return Math.max(6, (WALL_HEALTH[level] * might + held) * (blessing(front,"shield") ? 1.25 : 1) * (level >= 3 ? cliffStone(front) : 1) * (1 - .08 * (front.decay ?? 0)));
}
// A breach stays until the builders have mended it, blow by blow. Purchased wall levels survive.
export function gateDamage(front: Front, side: Flank, level: number, wounds: number, might = 1) {
	return !level || wounds <= 0 ? 0 : Math.min(1, wounds / gateHealth(front, side, level, might));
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
