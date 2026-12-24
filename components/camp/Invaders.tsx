import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { ASSAULT_MS } from "@/constants/CampFront";
import { plots, squadPosition } from "@/constants/Frontier";
import { blessing, manned, trained as specialist, raiders, islandOf, portalX, type Front, type Station, type Assault } from "@/constants/CampFront";
import { type FolkRole } from "@/constants/CampFolk";
import { type HeroWear } from "@/constants/CampHero";
import { type PeopleSheet } from "@/constants/CampPeople";
import { BREAK_MS, FIRE_REACH, MONSTER_SIZE, RAID_RUN, OPEN_MS, RIFT_EAST, RIFT_WEST, SPAWN_GAP_MS, coinHeight, type RiftHealth } from "@/constants/CampWorld";
import { emitFx } from "@/siege-engine/fx";
import type { Season } from "@/siege-engine/scenery";
import { siegeTag } from "@/siege-engine/tag";
import { CoinArt } from "./drops";
import { BombTrain, EastPike, FishingGuard, MilitaryPosts, PIKE_POST, Sortie } from "./military";
import { GROUND, styles } from "./parts";
import { Blast, BurnPatch, CaveGuard, CounterWave, Greed, HeroLoot, type Contact, type GreedStage } from "./raiders";

/** the engine shoots again so long after the wave has reached the wall */
export const SECOND_SHOT_MS = 3700;
export type Bow = { x: number; row: number; side: "west" | "east"; delay: number; /** how far he shoots, when that is less than the archers on the wall */ reach?: number };
type Props = {
	/** where the people of each side hide once the last wall is lost */ cover?: { west: number; east: number };
	/** a wall lost this night, and how long the raiders run to the next */ fell?: Partial<Record<"west" | "east", number>>;
	/** an outer wall that cannot be held tonight: the last of the wave live to break it */ stubborn?: Partial<Record<"west" | "east", boolean>>;
	season: Season;
	front: Front; tier: number; stations?: Record<Station, number>; assault?: Assault;
	/** the walls that stand between the raid and the village, and what is left of them */
	leftWall: number; rightWall: number; westDown?: boolean; eastDown?: boolean; westWear: number; eastWear: number;
	rifts?: RiftHealth; fallen?: Partial<Record<"west" | "east", number>>;
	night: number; blood: boolean; burning: boolean; daylight: boolean;
	stage: GreedStage; /** the wall the raid hits first */ side: "left" | "right";
	hero?: HeroWear; heroX: SharedValue<number>; gallop: SharedValue<number>; strike?: number;
	manual?: SharedValue<number>; pickup?: (own?: boolean) => void;
	scale: number; quiet: boolean; folk: (role: FolkRole) => PeopleSheet;
	contact?: Contact; clashHit?: (side: "west" | "east") => void;
	/** where each raider is, for the archers; called without a place when he is gone */ aim: (id: number, at?: number) => void;
	disarm: (at: number, flyer: boolean) => void;
	/** every archer who may shoot now, and whom each side shoots at */ bows: Bow[]; westTarget?: number; eastTarget?: number; alert: boolean;
};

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
		const elapsed = Math.max(0, Date.now() - order.start);
		const end = 2 * ASSAULT_MS + 6000;
		age.value = elapsed;
		if (!quiet) age.value = withTiming(end, { duration: Math.max(0, end - elapsed), easing: Easing.linear });
		return () => cancelAnimation(age);
	}, [order.start, age, quiet]);
	useEffect(() => {
		const was = before.current;
		before.current = armour;
		if (armour < was && !quiet) setLost({ key: armour, x: squadPosition(order, Date.now()) });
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
export function Invaders({ cover, fell, stubborn, season, front, tier, stations, assault, leftWall, rightWall, westDown, eastDown, westWear, eastWear, rifts, fallen, night, blood, burning, daylight, stage, side, hero, heroX, gallop, strike, manual, pickup, scale, quiet, folk, contact, clashHit, aim, disarm, bows, alert }: Props) {
	const drops = { quiet, manual, pickup, heroX, scale };
	const pikemen = front.pikes || specialist(front,"guard");
	const swift = blessing(front,"speed");
	const wave = raiders(night, blood, front.island);
	const crewed = manned(front);
	// the last of the wave outlive the wall
	const lasting = Math.max(0, wave.length - 4);
	/** the watchtower the raiders run past once the wall before it is lost: it goes on shooting, and brings down the first of them */
	const passed = (flank: "west" | "east") => {
		const at = flank === "west" ? 1 : 4;
		return fell?.[flank] && (front.land?.built ?? 0) & (1 << at) ? bows.find(b => b.reach && b.side === flank) : undefined;
	};
	const guardTime = (i: number, flank: "left" | "right") => {
		const way = flank === "left" ? "west" as const : "east" as const;
		if (wave[i] !== "flyer") {
			const run = fell?.[way];
			if (run) return i === lasting && passed(way) ? BREAK_MS + 3700 : run + Math.min(6300, 900 + (i - lasting + 4) * 620);
			if (stubborn?.[way] && i >= lasting && !(pikemen && !i)) return 6500 + (i - lasting) * 60;
		}
		if (pikemen && !i) return 710;
		if (wave[i] === "hunter") return 6100;
		if (crewed && flank === "left" && i < 2) return 820 + i * 140;
		// the second stone
		if (crewed && flank === "left" && i === 2) return SECOND_SHOT_MS + 720;
		const delay = side === flank ? 1400 + i * 1100 : 3400 + i * 1300;
		const guards = front.squads?.filter(team => (front.horn??team.side) === (flank === "left" ? "west" : "east") && team !== assault?.squad) ?? [];
		const strength = guards.reduce((n, g) => n + g.archers + (g.knight ? 3 : 1) + Number(g.armour > 0), 0);
		return Math.round(delay * (swift ? .75 : 1) / (1 + strength * .08 + ((front.land?.built??0)&(flank==="left"?2:16)?.35:0)));
	};
	// Who is seen to kill raider `i` standing at `x`: the nearest free archer who can reach it. The pike, the hunter's end and the
	// catapult's work have no arrow.
	const bowFor = (i: number, flank: "west" | "east", x: number) => {
		if ((pikemen && !i) || wave[i] === "hunter" || (crewed && !fell?.west && flank === "west" && i < 3)) return undefined;
		if (fell?.[flank] && i === lasting && passed(flank)) return passed(flank);
		return bows.filter(b => b.side === flank && Math.abs(b.x - x) < (b.reach ?? 34)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
	};
	// what flies has taken off with its prey before the wall falls: it keeps to its way
	const held = useRef({ left: leftWall, right: rightWall });
	if (stage !== "attack") held.current = { left: leftWall, right: rightWall };
	const westEnd = (kind: string, i: number) => kind === "flyer" && fell?.west ? held.current.left + 1 : westDown ? leftWall + 10 + i : kind === "flyer" ? leftWall + 1 : kind === "hunter" ? leftWall + 5 : leftWall - MONSTER_SIZE - i * 2.65;
	const eastEnd = (kind: string, i: number) => kind === "flyer" && fell?.east ? held.current.right - 4 : eastDown ? rightWall - 12 - i : kind === "flyer" ? rightWall - 4 : kind === "hunter" ? rightWall - 7 : rightWall + i * 2.65;
	return <>
		<HeroLoot chase={front.chase} bows={bows} {...drops} />
		{burning && <View testID="camp-fire-line" style={[styles.actor, { width: FIRE_REACH * scale, height: 3.5 * scale, left: (leftWall - FIRE_REACH) * scale, top: (GROUND - 3.5) * scale }]}>
			{Array.from({ length: 11 }, (_, i) => <BurnPatch key={i} scale={scale} quiet={quiet} index={i} />)}
		</View>}
		{burning && !quiet && <Blast x={leftWall - FIRE_REACH / 2} scale={scale} />}
		{front.bomb && <CaveGuard key={front.bomb} start={front.bomb} heart={portalX(front, "east")} {...drops} strike={strike} contact={contact}/>}
		{front.bomb && <BombTrain escorts={Math.min(2, front.squads?.filter(team => team.knight).length ?? 0)} start={front.bomb} target={portalX(front, "east") - 4} scale={scale} quiet={quiet} sheet={folk("builder")} />}
		{stations && <MilitaryPosts {...{ front, stations, scale, tier, quiet, alert, season }} sheet={folk("archer")} villager={folk("villager")} />}
		{pikemen && <>
			<FishingGuard {...drops} gate={leftWall} post={westDown ? cover?.west ?? leftWall + 10 : leftWall + PIKE_POST} daylight={daylight} alert={alert} />
			<EastPike scale={scale} gate={rightWall} post={eastDown ? cover?.east ?? rightWall - 10 : rightWall - PIKE_POST} daylight={daylight} alert={alert} quiet={quiet} />
		</>}
		{assault && <Sortie scale={scale} order={assault} quiet={quiet} />}
		{assault?.squad && <ShieldCoins key={assault.start} order={assault} scale={scale} quiet={quiet} />}
		{rifts?.west === 0 && <CounterWave portal={portalX(front,"west")} since={fallen?.west} west end={leftWall} {...{ quiet, manual, pickup, strike, heroX, scale }} />}
		{rifts?.east === 0 && <CounterWave portal={portalX(front,"east")} since={fallen?.east} west={false} end={rightWall} {...{ quiet, manual, pickup, strike, heroX, scale }} />}
		{stage !== "away" && (wave.map((kind, i) => (
				<React.Fragment key={i}>
					{rifts?.west !== 0 && <Greed fireMount={hero?.legend==="none"&&hero.mount==="fire"} galloping={gallop} disarm={disarm} aim={aim} combat={{front,side:"west",hit:clashHit,gate:leftWall,pikes:!!pikemen,night,down:westDown}} contact={contact} kind={kind} burning={burning && !westDown && kind !== "hunter" && i * 2.65 + MONSTER_SIZE / 2 <= FIRE_REACH} quiet={quiet} manual={manual} pickup={pickup} strike={strike} heroX={hero ? heroX : undefined} stage={stage} scale={scale} delay={OPEN_MS + i * SPAWN_GAP_MS} dieAfter={guardTime(i, "left")} startAt={portalX(front,"west") - MONSTER_SIZE / 2} bow={bowFor(i, "west", westEnd(kind, i) + MONSTER_SIZE / 2)} endAt={westEnd(kind, i)} />}
					{rifts?.east !== 0 && <Greed fireMount={hero?.legend==="none"&&hero.mount==="fire"} galloping={gallop} disarm={disarm} aim={aim} combat={{front,side:"east",hit:clashHit,gate:rightWall,pikes:!!pikemen,night,down:eastDown}} contact={contact} kind={kind} quiet={quiet} manual={manual} pickup={pickup} strike={strike} heroX={hero ? heroX : undefined} stage={stage} scale={scale} delay={OPEN_MS + i * SPAWN_GAP_MS + 300} dieAfter={guardTime(i, "right")} startAt={portalX(front,"east") - MONSTER_SIZE / 2} bow={bowFor(i, "east", eastEnd(kind, i) + MONSTER_SIZE / 2)} endAt={eastEnd(kind, i)} />}
				</React.Fragment>
			)))}
	</>;
}
