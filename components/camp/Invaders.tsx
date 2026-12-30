import { campNow, setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { ASSAULT_MS } from "@/constants/CampFront";
import { squadPosition } from "@/constants/Frontier";
import { blessing, BOMB_FROM, bombTarget, trained as specialist, portalX, riftGuards, type Front, type Station, type Assault, type Attacker } from "@/constants/CampFront";
import { lootOf, WRATH_WAKES_MS, type Party } from "@/constants/Raids";
import { type FolkRole } from "@/constants/CampFolk";
import { holds } from "@/constants/Doctrines";
import { ALCHEMY_EVERY, resonanceAt } from "@/constants/Resonance";
import { DARK } from "@/constants/Isles";
import { marchOf } from "@/constants/Endless";
import { type HeroWear } from "@/constants/CampHero";
import { type PeopleSheet } from "@/constants/CampPeople";
import { FIRE_REACH, MONSTER_SIZE, OPEN_MS, RIFT_EAST, RIFT_WEST, SPAWN_GAP_MS, coinHeight } from "@/constants/CampWorld";
import { SITE } from "@/constants/CampLayout";
import { pikemanAt } from "@/constants/SceneScale";
import { raidGate } from "@/constants/CampFoes";
import { emitFx } from "@/siege-engine/fx";
import type { Season } from "@/siege-engine/scenery";
import { siegeTag } from "@/siege-engine/tag";
import { CarrierContext, CoinArt } from "./drops";
import { BombTrain, type Convoy, MilitaryPosts, Pikeman, Sortie } from "./military";
import { GROUND, styles } from "./parts";
import { Floater, type Talons } from "./Floater";
import { Blast, BurnPatch, CaveGuard, Greed, HeroLoot, RiftGuards, type Contact, type GreedStage } from "./raiders";
import { Volleys, type Blade, type Bow } from "./Volleys";

export type { Bow } from "./Volleys";
/** the engine shoots again so long after the wave has reached the wall */
export const SECOND_SHOT_MS = 3700;
/** the brute stops so far before the wall */
const BRUTE_STANDS = 9;
type Props = {
	/** where the people of each side hide once the last wall is lost */ cover?: { west: number; east: number };
	season: Season;
	front: Front; tier: number; /** the height of the hall, in cells */ keep?: number; stations?: Record<Station, number>; assault?: Assault;
	/** the walls that stand between the raid and the village; `Down`: the last of that side is broken */
	leftWall: number; rightWall: number; westDown?: boolean; eastDown?: boolean; /** how deep they are: the level of all of them, or of either side */ wallLevel?: number | { west: number; east: number };
	/** who comes tonight, from either side */ party: Party; /** they come to avenge a portal */ wrath?: boolean;
	night: number; burning: boolean; daylight: boolean;
	stage: GreedStage;
	hero?: HeroWear; heroX: SharedValue<number>; gallop: SharedValue<number>;
	/** a stone of a brute has struck a wall */ batter?: (side: "west" | "east") => void; /** one of them is down */ slain?: (kind: Attacker) => void; /** one of them is in the yard: true when the banker had a coin left */ plunder?: () => boolean;
	/** the men of the squads at a wall that is broken */ blades?: Blade[];
	manual?: SharedValue<number>; pickup?: (own?: boolean) => void;
	scale: number; quiet: boolean; folk: (role: FolkRole) => PeopleSheet;
	contact?: Contact; clashHit?: (side: "west" | "east") => void;
	/** where each raider is, for the archers; called without a place when he is gone */ aim: (id: number, at?: number) => void;
	disarm: (at: number, high: boolean, by?: string) => boolean | void; /** the one known as `by` is down at `x`, with whatever he had snatched */ spill?: (by: string, x: number) => void; /** what the flyers may do to the people */ talons?: Talons; /** the bomb on the road tells where it is */ convoy?: Convoy; /** the top of the wall over the ground */ deck?: number; /** where archer `i` of a side stands */ bowman?: (flank: "west" | "east", i: number) => number;
	/** every archer who may shoot now */ bows: Bow[]; alert: boolean; /** a gilded tower has earned a coin */ bounty?: (x: number) => void;
};
const noBlades: Blade[] = [];

/**
 * The coins a sent squad still wears, over the man at its head; each one a blow costs falls behind him and is lost.
 * The squad itself is drawn by the sortie (military.tsx).
 */
export function ShieldCoins({ order, scale, quiet }: { order: Assault; scale: number; quiet: boolean }) {
	const age = useSharedValue(0);
	const armour = order.squad?.armour ?? 0;
	const before = useRef(armour);
	const [lost, setLost] = useState<{ key: number; x: number }>();
	const dir = order.side === "east" ? 1 : -1;
	const still = (order.target ?? (dir === 1 ? RIFT_EAST : RIFT_WEST)) - dir * 7;
	useEffect(() => {
		const elapsed = Math.max(0, campNow() - order.start);
		const end = 2 * ASSAULT_MS + 6000;
		age.value = elapsed;
		if (!quiet) age.value = withTiming(end, { duration: Math.max(0, end - elapsed), easing: Easing.linear });
		return () => cancelAnimation(age);
	}, [order.start, age, quiet]);
	useEffect(() => {
		const was = before.current;
		before.current = armour;
		if (armour < was && !quiet) setLost({ key: armour, x: squadPosition(order, campNow()) });
	}, [armour]);
	const follow = useAnimatedStyle(() => ({ transform: [{ translateX: (quiet ? still : squadPosition(order, order.start + age.value)) * scale }] }));
	return <View style={{ position: "absolute", left: 0, top: 0 }} {...siegeTag({ siege: "units" })}>
		<Animated.View style={[styles.actor, { top: (GROUND - 4.8) * scale }, follow]}>
			{Array.from({ length: armour }, (_, i) => <View key={i} testID="squad-coin" style={[styles.actor, { left: (i * .75 - armour * .375) * scale }]}><CoinArt size={.6 * scale} /></View>)}
		</Animated.View>
		{lost && !quiet && <LostCoin key={lost.key} x={lost.x} back={-dir} scale={scale} done={() => setLost(undefined)} />}
	</View>;
}

function LostCoin({ x, back, scale, done }: { x: number; back: number; scale: number; done: () => void }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withTiming(1000, { duration: 1000, easing: Easing.linear });
		const ring = setTimeout(() => emitFx({ t: "coinBounce", x: x + back, vel: 1 }), 500);
		const end = setTimeout(done, 1000);
		return () => { clearTimeout(ring); clearTimeout(end); cancelAnimation(t); };
	}, [t]);
	const fall = useAnimatedStyle(() => {
		// from over his head to the ground, then the hops of any coin
		const ms = t.value, drop = Math.min(1, ms / 300);
		const height = ms < 300 ? 4.8 * (1 - drop * drop) : coinHeight(ms - 300);
		return { opacity: Math.min(1, (1000 - ms) / 300), transform: [{ translateX: (x + back * 1.5 * Math.min(1, ms / 787)) * scale }, { translateY: (GROUND - .6 - height) * scale }] };
	});
	return <Animated.View testID="squad-coin-lost" style={[styles.actor, fall]}><CoinArt size={.6 * scale} /></Animated.View>;
}

/** The night itself: raiders of both flanks, the men and the arrows that meet them, the sortie, the bomb and the thief. */
export function Invaders({ cover, season, front, tier, keep, stations, assault, leftWall, rightWall, westDown, eastDown, wallLevel = 4, party, wrath = false, night, burning, daylight, stage, hero, heroX, gallop, manual, pickup, scale, quiet, folk, contact, clashHit, batter, slain, plunder, blades = noBlades, aim, disarm, spill, talons, convoy, deck = 0, bowman, bows, alert, bounty }: Props) {
	/** the bomb that is close to the cave by now */
	const [closing, setClosing] = React.useState<number>();
	const drops = { quiet, manual, pickup, heroX, scale };
	const pikemen = front.pikes || specialist(front,"guard");
	const swift = blessing(front,"speed");
	// what flies has set out before the wall falls: it keeps to its way
	const held = useRef({ left: leftWall, right: rightWall });
	if (stage !== "attack") held.current = { left: leftWall, right: rightWall };
	/** how far from the wall he stops: the brute throws from a distance, the hunter needs a run-up, the others crowd before it so that every one of them can strike */
	const back = (kind: string, i: number) => kind === "brute" ? BRUTE_STANDS + i % 3 * 1.5 : kind === "hunter" ? 6 : i % 4 * 2.3 + Math.floor(i / 4) * .9;
	// with the last wall broken nothing stands between them and the castle: they come up to its very door
	const westEnd = (kind: string, i: number) => westDown ? SITE.keep - 7 - i % 6 * 1.7 - MONSTER_SIZE / 2 : leftWall - MONSTER_SIZE - back(kind, i);
	const eastEnd = (kind: string, i: number) => eastDown ? SITE.keep + 7 + i % 6 * 1.7 - MONSTER_SIZE / 2 : rightWall + back(kind, i);
	// after a portal breaks the ground shakes first: they pour out of the ruins a little later
	const wakes = wrath ? WRATH_WAKES_MS : 0, march = marchOf(front) + wakes;
	const mount = hero?.legend === "none" ? hero.mount : "", rider = hero ? heroX : undefined, level = party.level;
	// gold and an element together: every third of them who falls on that side leaves a coin where he lies
	const golden = { west: resonanceAt(front, "west") === "alchemy", east: resonanceAt(front, "east") === "alchemy" }, falls = useRef({ west: 0, east: 0 });
	const fell = (flank: "west" | "east") => (kind: Attacker, x?: number) => {
		slain?.(kind);
		if (golden[flank] && ++falls.current[flank] % ALCHEMY_EVERY === 0 && x !== undefined) { bounty?.(x); emitFx({ t: "rune", kind: "gold", x }); }
	};
	const raider = (kind: Attacker, i: number, flank: "west" | "east") => {
		const west = flank === "west", down = west ? westDown : eastDown, gate = west ? leftWall : rightWall;
		// a long train of them sets out closer together, or the last would never get there in time
		const gap = Math.min(SPAWN_GAP_MS, 9000 / Math.max(1, party[flank].length));
		const delay = Math.round(OPEN_MS + wakes + i * gap) + (west ? 0 : 300);
		if (kind === "flyer") return <Floater flank={flank} stage={stage} portal={portalX(front, flank)} hover={west ? held.current.left - 7 : held.current.right + 7} heroX={rider} slain={fell(flank)} {...{ delay, march, level, talons, manual, pickup, scale, quiet }} />;
		const by = flank + i, slain = fell(flank);
		return <CarrierContext.Provider value={by}><Greed combat={{ front, side: flank, hit: clashHit, gate: raidGate(flank, gate, !!down, SITE.keep), pikes: !!pikemen, night, down, deck, archer: bowman?.(flank, 0), batter }} galloping={gallop} heroX={rider} loot={lootOf(kind, i)}
			burning={west && burning && !westDown && back(kind, i) + MONSTER_SIZE / 2 <= FIRE_REACH} startAt={portalX(front, flank) - MONSTER_SIZE / 2} endAt={west ? westEnd(kind, i) : eastEnd(kind, i)}
			slain={(who, x) => { if (x !== undefined) spill?.(by, x); slain(who, x); }} disarm={(at, high) => disarm(at, high, by)} {...{ kind, delay, march, level, mount, aim, contact, quiet, manual, pickup, stage, scale, plunder }} /></CarrierContext.Provider>;
	};
	return <>
		<HeroLoot chase={front.chase} bows={bows} {...drops} />
		<Volleys {...{ bows, blades, stage, swift, scale, quiet }} fiery={(!wrath && front.supply === "arrows") || !!front.temper} rhythm={holds(front, "rhythm") ? heroX : undefined} blow={front.dark ? DARK.bows : 1} bounty={bounty} />
		{assault && !assault.crypt && stage === "away" && <RiftGuards portal={assault.target ?? portalX(front, assault.side)} dir={assault.side === "west" ? 1 : -1} n={riftGuards(front.island)} hits={assault.hits} scale={scale} quiet={quiet} />}
		{burning && <View testID="camp-fire-line" style={[styles.actor, { width: FIRE_REACH * scale, height: 3.5 * scale, left: (leftWall - FIRE_REACH) * scale, top: (GROUND - 3.5) * scale }]}>
			{Array.from({ length: 11 }, (_, i) => <BurnPatch key={i} scale={scale} quiet={quiet} index={i} />)}
		</View>}
		{burning && !quiet && <Blast x={leftWall - FIRE_REACH / 2} scale={scale} />}
		{front.bomb && <CaveGuard key={front.bomb} near={closing === front.bomb} heart={portalX(front, "east")} {...drops} contact={contact}/>}
		{front.bomb && <BombTrain key={"train" + front.bomb} escorts={Math.min(2, front.squads?.filter(team => team.knight).length ?? 0)} at={front.convoy ?? BOMB_FROM} target={bombTarget(front)} heroX={manual ? heroX : undefined} scale={scale} quiet={quiet} sheet={folk("builder")} {...convoy} near={() => setClosing(front.bomb)} />}
		{stations && <MilitaryPosts {...{ front, stations, scale, tier, quiet, alert }} sheet={folk("archer")} villager={folk("villager")} />}
		{pikemen && <>
			<Pikeman side="west" {...drops} gate={leftWall} post={westDown ? cover?.west ?? leftWall + 10 : leftWall + pikemanAt(typeof wallLevel === "number" ? wallLevel : wallLevel.west)} daylight={daylight} alert={alert} />
			<Pikeman side="east" {...drops} gate={rightWall} post={eastDown ? cover?.east ?? rightWall - 10 : rightWall - pikemanAt(typeof wallLevel === "number" ? wallLevel : wallLevel.east)} daylight={daylight} alert={alert} />
		</>}
		{assault && <Sortie scale={scale} order={assault} quiet={quiet} />}
		{assault?.squad && <ShieldCoins key={assault.start} order={assault} scale={scale} quiet={quiet} />}
		{stage !== "away" && (["west", "east"] as const).flatMap(flank => party[flank].map((kind, i) => <React.Fragment key={flank + i}>{raider(kind, i, flank)}</React.Fragment>))}
	</>;
}
