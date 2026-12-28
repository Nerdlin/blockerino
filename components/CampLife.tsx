import { campNow, setTimeout, clearTimeout } from "@/constants/CampTime";
import type { Season } from "@/siege-engine/scenery";
import { siegeTag, useSiegeEngineOn } from "@/siege-engine/tag";
import { bowmanAt, engineFloor, riderPpc, SIZE, towerFloor, towerMiddle, towerRoofed, wallDepth } from "@/constants/SceneScale";
import { LOAF_MS, blessing, shopStands, vagrantsHere, passenger as riderGuide, islandOf, beastHere, beastOf, wildHere, type Front, type Station, freshFront, type Assault, type Stray } from "@/constants/CampFront";
import { farmYield, runeAt } from "@/constants/Runes";
import { masterExtra } from "@/constants/Doctrines";
import { taxed } from "@/constants/Edict";
import { SONG, songOn, type Guest } from "@/constants/Guests";
import { resonanceAt } from "@/constants/Resonance";
import { DayGuest } from "./camp/Guests";
import { cropOf, FARMS, farmersOf, farmLevel, farmX, type Farm } from "@/constants/Farmers";
import { DEN, enclosedTrees, roadOf, warrensOf } from "@/constants/Axe";
import { CUT_MS, BUILD_MS, frontier, plots, sheltered, treeOf } from "@/constants/Frontier";
import { kinOf, PLOT_TREES, WOOD } from "@/constants/Wildwood";
import type { Plant } from "@/constants/ForestArt";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { TOWER_ARCHERS, farmExtra, towerPace, type CampState, type StyleId } from "@/constants/Camp";
import { TOWER_SITES, TOWER_REACH, onWatch, catchesOf, activeFarm, activeLevels, FARM_TIER, frontWalls, heightsOf, innerWalls, plotOf, toolsOf, type Site } from "@/constants/Works";
import { archerCount, knightCount, monsterCount, residentCount, towerPerchRow } from "@/constants/CampLife";
import { type HeroWear, heroSheets } from "@/constants/CampHero";
import { PEOPLE, type PeopleSheet } from "@/constants/CampPeople";
import { FOLK, type FolkLook, type FolkRole } from "@/constants/CampFolk";
import { folkLookFor, useFolkLook } from "@/constants/CampFolkStore";
import { DROP_MS, borders, FARM_X, keepFor, type RiftHealth, TENT_X, CORE_X, WALL_DECK, STANDS, YARD, hireRoute, type Stand } from "@/constants/CampWorld";
import { FORT_CELL, WALL_ROWS } from "@/constants/BuildingArt";
import { SITE } from "@/constants/CampLayout";
import { FOLK_RUN, strideOf } from "@/constants/Stride";
import { campSprite } from "@/constants/CampSprites";
import { GROUND, inBox, RESTING, seeded, SheetView, Mover, Perch, styles } from "./camp/parts";
import { Arrow } from "./camp/arrow";
import { type GreedStage, Monster, type Contact } from "./camp/raiders";
import { Merchant } from "./camp/Merchant";
import { BreadRun } from "./camp/Bakery";
import { Ballista } from "./camp/Ballista";
import { TowerMan, TowerTop } from "./camp/TowerMan";
import { Zzz, Recruit, Recruitee, Farmhand, reaperKey, reaperOf, Knocker, trainingMs, Walker, WallArcher, WinterBush, Refugee, refugeeX, RosterContext, type Loss, type Roster, WorkCrew, Mate, Meadow, Wildlife, Hunt, FelledTree, Neglect } from "./camp/people";
import { ForestDeer } from "./camp/Deer";
import { MountPowers } from "./camp/MountPowers";
import { Rider } from "./camp/rider";
import { CoinDrop, LitterContext, Wages, WAGES_MOST } from "./camp/drops";
import { emitFx } from "@/siege-engine/fx";
import { Invaders, type Bow } from "./camp/Invaders";
import type { Blade } from "./camp/Volleys";
import { squadPostX, fileX } from "./camp/military";
import { BOW_REACH, raidParty, type Party } from "@/constants/Raids";
import { teamFor, type Attacker } from "@/constants/CampFront";
import { Falling, type Talons } from "./camp/Floater";
import { pickPrey, type Prey } from "@/constants/Floater";
import { CampDayContext, type Convoy } from "./camp/military";
import type { Sweep } from "@/constants/CampFoes";
import { covered, HARES_A_DAY, type Aegis } from "@/constants/MountPowers";
import { BarrelStack, Catapult } from "./camp/Catapult";

const nobody: Stray[] = [];
/** How far the archer of a tower shoots, cells. */

/** Where a new man waits for the coin of one who was carried off: between the stands and the caravan. */
const HOPEFUL = 412;
const TRADE: Record<Stand, FolkRole> = { bow: "archer", hammer: "builder", scythe: "farmer" };
/** the archers a raider can catch on the ground, by their keys in Front.strays */
const BOWMEN = { west: { key: "west", tool: "bow" }, east: { key: "east", tool: "bow" }, hunter: { key: "hunter", tool: "bow" } } as const;
/** where the tall grass of a warren grows (constants/Axe.ts) */
const TUFT = [DEN];

/** The campfire's glow and a few sparks climbing from it. */
function FireLife({ scale, level, dx = 0 }: { scale: number; level: number; dx?: number }) {
	const glow = useSharedValue(0);
	useEffect(() => {
		glow.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(glow);
	}, [glow]);
	const glowStyle = useAnimatedStyle(() => {
		const a = glow.value * Math.PI * 2;
		const k = 0.5 + 0.3 * Math.sin(a * 3) + 0.15 * Math.sin(a * 7 + 1) + 0.08 * Math.sin(a * 13 + 2); // quick and uneven, like a flame
		return { opacity: 0.6 + k * 0.4, transform: [{ scale: 1 + k * 0.035 }] };
	});
	const sparks = Math.min(4, 1 + level);
	// the renderer lights the fire and throws the sparks itself
	if (useSiegeEngineOn()) return null;
	return (
		<>
			<Animated.View style={[styles.actor, { left: (28 + dx) * scale, top: 6 * scale, width: 28 * scale, height: 24 * scale }, glowStyle]}>
				<Svg width={28 * scale} height={24 * scale}>
					<Defs>
						<RadialGradient id="fireglow" cx="50%" cy="62%" r="50%">
							<Stop offset="0" stopColor="#FFB04A" stopOpacity="0.5" />
							<Stop offset="0.45" stopColor="#FF8A1F" stopOpacity="0.2" />
							<Stop offset="1" stopColor="#FF6A00" stopOpacity="0" />
						</RadialGradient>
					</Defs>
					<Rect x="0" y="0" width="100%" height="100%" fill="url(#fireglow)" />
				</Svg>
			</Animated.View>
			{Array.from({ length: sparks }, (_, i) => (
				<Spark key={i} index={i} scale={scale} dx={dx} />
			))}
		</>
	);
}

function Spark({ index, scale, dx = 0 }: { index: number; scale: number; dx?: number }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = 0;
		t.value = withDelay(index * 520, withRepeat(withTiming(1, { duration: 1900 + seeded(index, 4) * 700, easing: Easing.out(Easing.quad) }), -1, false));
		return () => cancelAnimation(t);
	}, [t, index]);
	const x0 = 40 + dx + index * 1.6;
	const style = useAnimatedStyle(() => ({ opacity: 1 - t.value, transform: [{ translateX: (x0 + Math.sin(t.value * 6 + index) * 1.2) * scale }, { translateY: (17 - t.value * 9) * scale }] }));
	return <Animated.View style={[styles.actor, { width: scale * 0.5, height: scale * 0.5, backgroundColor: index % 2 ? "#FFE066" : "#FFA62B" }, style]} />;
}

/** A firefly drifting in a slow loop over the grass, blinking. */
function Firefly({ index, scale }: { index: number; scale: number }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withDelay(index * 700, withRepeat(withTiming(1, { duration: 7000 + index * 1300, easing: Easing.linear }), -1, false));
		return () => cancelAnimation(t);
	}, [t, index]);
	const cx = 8 + index * 11;
	const style = useAnimatedStyle(() => ({
		opacity: 0.25 + 0.75 * Math.abs(Math.sin(t.value * Math.PI * 6 + index)),
		transform: [{ translateX: (cx + Math.sin(t.value * Math.PI * 2) * 4) * scale }, { translateY: (21 + Math.cos(t.value * Math.PI * 4 + index) * 1.6) * scale }],
	}));
	return <Animated.View style={[styles.actor, { width: scale * 0.36, height: scale * 0.36, backgroundColor: "#D7F36B" }, style]} />;
}

/** The banner's cloth catching the wind: a lighter strip that sweeps along it. */

/** The sky, the grass and the banner: the scenery that moves on its own, whatever the camp holds. */
function Ambient({ scale, flag }: { scale: number; flag: number }) {
	if (useSiegeEngineOn()) return null;
	return (
		<>
			{Array.from({ length: 4 }, (_, i) => (
				<Firefly key={i} index={i} scale={scale} />
			))}
		</>
	);
}

/**
 * The people and the monsters over a camp scene. `threat` is how close the night is (0..1, constants/CampLife.threatOf);
 * `surge` goes up by one every time a night falls and sends the monsters at the wall. `lively` false draws nothing (weak devices).
 */
const VILLAGER_ROLES: readonly FolkRole[] = ["villager", "poor", "farmer", "villager", "poor", "farmer"];

export default function CampLife({ wide = false, towerReady = true, towerLook = "classic", camp, scale, threat = 0, surge = 0, lively = true, ambient = true, hero, fireDx = 0, crew }: { wide?: boolean; towerReady?: boolean; towerLook?: StyleId; camp: Pick<CampState, "earned" | "levels">; scale: number; threat?: number; surge?: number; lively?: boolean; ambient?: boolean; hero?: HeroWear; /** how far the fire has been moved from its place in the old scene (cells) */ fireDx?: number; /** workers hired with the coins of a Siege run: they walk about the camp */ crew?: { farmers: number; builders: number } }) {
	const [chosen] = useFolkLook();
	const look: FolkLook = folkLookFor(chosen, camp.earned);
	const folk = (role: FolkRole): PeopleSheet => FOLK[look][role];
	if (!lively) return null;
	// the wide camp has its own people (CampWorldLife), the archer of the tower too: only the hired crew is drawn here then
	const villagers = wide ? 0 : residentCount(camp);
	const knights = wide ? 0 : knightCount(camp);
	const archers = wide || !towerReady ? 0 : archerCount(camp);
	const monsters = monsterCount(threat) + (surge > 0 ? 1 : 0);
	const alert = !wide && monsters>0 && threat > 0.6;
	// the archer stands in the middle of the lookout of the tower sprite, on its floor
	const tw = campSprite("tower", "classic", camp.levels.tower);
	const perchX = tw.x + tw.w * 0.52;
	// the platform of the tower art sits near the top of it; the art is bottom-aligned in its sprite box
	const tier = camp.levels.tower;
 const perch=tier?towerFloor(tier,towerLook):towerPerchRow(0);
	return (
		<View style={StyleSheet.absoluteFill} pointerEvents="none" testID="camp-life" {...siegeTag({ siege: "units" })}>
			{ambient && <Ambient scale={scale} flag={camp.levels.flag} />}
			{camp.levels.fire > 0 && (!wide || Object.values(camp.levels).reduce((n,v)=>n+v,0)<=4) && <FireLife scale={scale} level={camp.levels.fire} dx={fireDx} />}
			{Array.from({ length: villagers }, (_, i) => (
				<Mover key={`v${i}`} sheet={folk(VILLAGER_ROLES[i % VILLAGER_ROLES.length])} scale={scale} from={22 + i * 3} to={32 + i * 4} speed={2.2 + i * 0.25} delay={i * 1400} />
			))}
			{Array.from({ length: knights }, (_, i) => (
				<Mover key={`k${i}`} sheet={folk("builder")} scale={scale} from={3 + i * 8} to={10 + i * 8} speed={1.8} delay={i * 2200} />
			))}
			{Array.from({ length: archers }, (_, i) => (
				<Perch key={`a${i}`} sheet={folk("archer")} left={perchX - 1.8 + i * 3} row={perch} scale={scale} delay={i * 500} alert={alert} />
			))}
			{alert && archers > 0 && <Arrow fromX={perchX} row={perch - 3} scale={scale} delay={200} />}
			{Array.from({ length: Math.min(4, crew?.farmers ?? 0) }, (_, i) => (
				<Mover key={`cf${i}`} sheet={folk("farmer")} scale={scale} from={4 + i * 5} to={14 + i * 5} speed={1.5} delay={i * 900} />
			))}
			{Array.from({ length: Math.min(4, crew?.builders ?? 0) }, (_, i) => (
				<Knocker key={`cb${i}`} sheet={folk("builder")} scale={scale} x={30 + i * 4.5} phase={i * 0.3} silent />
			))}
			{hero && <Mover sprite={heroSheets(hero)} scale={scale} from={3} to={52} speed={4.5} delay={600} stride={strideOf(heroSheets(hero)[0]).walk} />}
			{Array.from({ length: monsters }, (_, i) => (
				<Monster key={`m${i}`} index={i} scale={scale} threat={Math.max(threat, 0.6)} surge={surge} />
			))}
		</View>
	);
}

/**
 * The life of the whole wide camp (CampScene `wide`), in world cells: vagrants and recruiting at the stands outside the walls,
 * farmers in the field, archers on both walls, monsters pouring out of both portals, and the hero riding the length of it all.
 */
export function CampWorldLife({ heights: built, bowsHeld, hammersHeld, mill = 0, party: coming, wrath = false, batter, slain, plunder, aegis = null, breath = null, eating = false, flap = 0, trader, pour, convoy, loose, guest, dusk = false, raising = null, towerReady = true, shot: volley, engineHit, engineReady, towerLook="classic", clashHit, rob, unscythe, repair, westWear = 0, eastWear = 0, westDown, eastDown, contact, night = 1, blood = false, season = "summer", burning = false, front = freshFront, tier = 0, stations, passenger, blessed, trained, assault, recruits = [], daylight = true, harvest = false, rifts, hasEngine = false, crew, skyRows = 0, quiet = false, manual, pickup, camp, scale, threat = 0, hero, heroX, gallop, stage = "away", side = "left", payment, sites = [], swinging }: { /** how high every wall and tower stands (Works.ts); without it all are as high as the best */ heights?: Record<Site, number>; /** bows and hammers in the village */ bowsHeld?: number; hammersHeld?: number; /** the farm by the castle */ mill?: number; /** who comes tonight; without it an ordinary raid of that night */ party?: Party; /** they come to avenge a portal */ wrath?: boolean; batter?: (side: "west" | "east") => void; slain?: (kind: Attacker) => void; plunder?: () => boolean; /** the golden shield is up */ aegis?: Aegis | null; /** the crocodile has breathed fire */ breath?: Sweep | null; /** the mount has its head down in the grass */ eating?: boolean; /** changes with every beat of the griffin's wings */ flap?: number;
	/** a guest of the day has reached his place, or left it */ guest?: (id: Guest | null) => void; /** the merchant has come to the fire, or left it */ trader?: (here: boolean) => void; /** he has poured out his cart */ pour?: () => void; /** how the bomb on the road is told of (camp/military.tsx) */ convoy?: Convoy; /** the ballista has loosed a bolt */ loose?: (sweep: Sweep) => void;
	/** the night is a few seconds away: whoever is outside the walls runs for them */ dusk?: boolean;
	/** what stands in its scaffold, and how high it was before: nobody is up there */ raising?: { site?: Site; from: number } | null; /** the picture of the great tower has come */ towerReady?: boolean;

	/** the last shot of the engine; none of these for a camp that is only looked at */ shot?: { time: number; fire: boolean }; engineHit?: () => void; engineReady?: { current: boolean }; towerLook?:StyleId; /** somebody without a tool was hit again */ rob?: (stray: Stray) => void; /** a farmer has lost his scythe for good (constants/Farmers.ts) */ unscythe?: (id: number, how: "villager" | "vagrant" | "taken") => void; clashHit?: (side:"west"|"east")=>void; repair?: (side: "west" | "east") => void; westWear?: number; eastWear?: number; westDown?: boolean; eastDown?: boolean; contact?: Contact;  night?: number; season?: Season; blood?: boolean; burning?: boolean; tier?: number; front?: Front; stations?: Record<Station, number>; passenger?: boolean; blessed?: boolean; trained?: boolean; assault?: Assault; recruits?: number[]; daylight?: boolean; harvest?: boolean; rifts?: RiftHealth; hasEngine?: boolean; crew?: { farmers: number; builders: number }; skyRows?: number; quiet?: boolean; manual?: SharedValue<number>; pickup?: () => void; swinging?: boolean; camp: Pick<CampState, "earned" | "levels">; scale: number; threat?: number; surge?: number; hero?: HeroWear; heroX: SharedValue<number>; /** 1 while he gallops */ gallop: SharedValue<number>; /** where the raid is: set by the scene, which also sends the monarch to the wall that is attacked */ stage?: GreedStage; /** the wall the raid hits */ side?: "left" | "right"; sites?: number[]; payment?: { id: Stand; from: number; time: number }; }) {
	const winter = season === "winter";
	const [chosen] = useFolkLook();
	const look: FolkLook = folkLookFor(chosen, camp.earned);
	const folk = (role: FolkRole): PeopleSheet => FOLK[look][role];
	const heights = built ?? heightsOf(front, camp.levels), low = innerWalls(heights), high = frontWalls(heights);
	/** 0 while there is no wall on either side */
	const wallLevel = Math.max(high.west, high.east);
	const wallRows = (WALL_DECK[wallLevel] ?? 0) / FORT_CELL;
	/** how far over the bows of the archers behind it the wall ends */
	const wallTop = { west: (WALL_ROWS[high.west] ?? 0) / FORT_CELL, east: (WALL_ROWS[high.east] ?? 0) / FORT_CELL };
	const hammers = hammersHeld ?? toolsOf(front, camp.levels, "hammer");
	// what the towers and the farms give while none of them lags behind (constants/Works.ts)
	const towerSpeed = towerPace(activeLevels(front, camp.levels).tower), bounty = farmExtra(activeFarm(front, mill));
	const line = frontier(low, front.land?.built);
	const { west: leftWall, east: rightWall } = line;
	/** where the people of each side hide: behind the outermost whole wall, and by the keep once there is none */
	const cover = { west: westDown || !high.west ? SITE.keep - 4 : leftWall + 10, east: eastDown || !high.east ? SITE.keep + 4 : rightWall - 6 };
	const wallSlots = wallLevel >= 5 ? 3 : 2;
	/** archer `i` of a side: on the ground behind his wall; by the keep once it is lost */
	const bowman = (flank: "west" | "east", i: number) => flank === "west"
		? westDown ? SITE.keep - 9 - i * 2 : leftWall + bowmanAt(high.west, i)
		: eastDown ? SITE.keep + 9 + i * 2 : rightWall - bowmanAt(high.east, i);
	const trainedArchers = bowsHeld ?? toolsOf(front, camp.levels, "bow");
	// where each of the hired ends up: on the east wall, by the hammer stall. The third has no trade and keeps by the hall until there is a scythe for him.
	const posts = [high.east > 0 ? rightWall - bowmanAt(high.east, Math.min(wallSlots - 1, trainedArchers)) : STANDS.bow.x - 6, STANDS.hammer.x - 6, SITE.keep + 5];
	const [ready, setReady] = React.useState(() => recruits.filter((time, i) => campNow() >= time + trainingMs(i, posts[i])).length);
	const postKey = posts.join();
	useEffect(() => {
		const at = postKey.split(",").map(Number);
		const refresh = () => setReady(recruits.filter((time, i) => campNow() >= time + trainingMs(i, at[i])).length);
		refresh();
		const timers = recruits.map((time, i) => time + trainingMs(i, at[i]) - campNow()).filter(ms => ms > 0).map(ms => setTimeout(refresh, ms + 10));
		return () => timers.forEach(timer => clearTimeout(timer));
	}, [recruits, postKey]);
	const archers = Math.min(4, trainedArchers + Number(ready > 0));
	const bowSlots = wallLevel > 0 ? Math.max(0, Math.min(wallSlots, archers)) : 0;
	// the new archer has reached his place: from then on he is one of the wall's own
	const onWall = wallLevel > 0 && ready > 0 && Math.min(wallSlots, trainedArchers + 1) > Math.min(wallSlots, trainedArchers);
	const [targets,setTargets]=React.useState<Record<number,number>>({});
  const aim=React.useCallback((id:number,at?:number)=>setTargets(prev=>{
    const next={...prev};
    if(at===undefined) delete next[id]; else next[id]=at;
    return next;
  }),[]);
  const live=stage==="attack"?Object.values(targets):[];
  const westTarget=live.find(x=>Math.abs(x-leftWall)<32);
  const eastTarget=live.find(x=>Math.abs(x-rightWall)<32);
  const alert=live.length>0;
	/** a tower by its site: how high it is, whether the builders are at it, and where its archer is, up there or on the ground beside it */
	const towerAt = (site: Site) => {
		const level = Math.max(1, heights[site]), x = site === "tower" ? SITE.tower : plots[plotOf(site)].x, busy = raising?.site === site;
		const spot = x + (x < SITE.keep ? 5.6 : -5.6);
		return { site, level, x, busy, was: busy ? raising!.from : level, spot, manX: busy ? spot : x + towerMiddle(level, towerLook), row: busy ? GROUND : towerFloor(level, towerLook) };
	};
	const lookouts = TOWER_SITES.filter(site => heights[site] > 0).map(towerAt);
 const still = useSharedValue(0);
 const drops = { quiet, manual, pickup, heroX, scale };
	// whoever is not there when the scene opens walks in from where he comes from, never out of thin air
	const posted = React.useRef(new Map<string, SharedValue<number>>());
	const born = React.useRef(false);
	// whoever came for a loaf starts his new life at the shelf
	const smelt = React.useRef(new Set<number>());
	for (const baked of front.loaves ?? []) smelt.current.add(baked + LOAF_MS);
	useEffect(() => { born.current = true; }, []);
	const asleep = stage !== "away" || !daylight || dusk;
	const routine = { stage, dusk, hero: heroX, gallop };
	const [roster] = React.useState<Roster>(() => new Map());
	const bedtime = (i: number) => CORE_X + 10 + i * 3;
	const workerX=useSharedValue(rightWall-6);
	const hasCrew = !front.bomb && (hammers > 0 || sites.length > 0 || !!crew?.builders || !!front.land?.job || !!front.land?.axe);
	const hadCrew = React.useRef(hasCrew);
	React.useLayoutEffect(() => {
		if (hasCrew && !hadCrew.current) workerX.value = SITE.keep;
		hadCrew.current = hasCrew;
	}, [hasCrew, workerX]);
	const standX = {
		scythe: useSharedValue(asleep ? bedtime(0) : STANDS.scythe.x - 11),
		hammer: useSharedValue(asleep ? bedtime(1) : STANDS.hammer.x - 11),
		bow: useSharedValue(asleep ? bedtime(2) : STANDS.bow.x - 11),
	};
	const standWho = React.useMemo(() => ({ scythe: { key: "hand0", tool: "scythe" }, hammer: { key: "hand1", tool: "hammer" }, bow: { key: "hand2", tool: "bow" } }) as const, []);
	// the man who was hired at a stand stands where the handover ended
	useEffect(() => {
		if (payment && holders(payment.id) <= 1) standX[payment.id].value = hireRoute(payment.id, payment.from).job;
	}, [payment?.time]);
	/** how many of the village hold the tool of this stall */
	const holders = (id: Stand) => id === "bow" ? trainedArchers : id === "hammer" ? hammers : 0;
	const vagrantX = [useSharedValue(TENT_X - 13), useSharedValue(TENT_X - 1)];
	/** who sits by their fire now: whoever is new there comes out of the wood behind it */
	const beggars = vagrantsHere(front), sat = React.useRef(beggars);
	React.useLayoutEffect(() => {
		for (let i = sat.current; i < beggars; i++) vagrantX[1 - i].value = TENT_X + 14 + i * 3;
		sat.current = beggars;
	}, [beggars]);
 const [fleeing,setFleeing]=React.useState<Record<string,Loss>>({});
 // robbed twice: he sits where it happened, and works again as soon as somebody gives him a coin
 const strays=front.strays??nobody;
 const [spilled,setSpilled]=React.useState<{id:number;x:number;at:number}[]>([]);
 const coinNo=React.useRef(0);
 const litter=React.useCallback((x:number)=>setSpilled(prev=>[...prev.filter(c=>campNow()-c.at<DROP_MS+500),{id:++coinNo.current,x,at:campNow()}]),[]);
 const waiting=React.useRef(strays);
 useEffect(()=>{
  const was=waiting.current;
  waiting.current=strays;
  const helpedUp=was.filter(s=>!strays.some(t=>t.key===s.key));
  if(!helpedUp.length)return;
  helpedUp.forEach(s=>emitFx({t:"spark",x:s.x}));
  setFleeing(prev=>({...prev,...Object.fromEntries(helpedUp.map(s=>[s.key,{x:s.x,tool:s.tool,since:campNow()}]))}));
 },[strays]);
 // off their feet: in the claws of a flyer, or falling out of them
 const [lifted,setLifted]=React.useState<Record<string,Prey>>({});
 const [falling,setFalling]=React.useState<Prey[]>([]);
 const claimed=React.useRef(new Set<string>());
 useEffect(()=>{if(stage==="away")claimed.current.clear();},[stage]);
 /** who is not at his work */
 const gone:Record<string,Loss|Stray|Prey>={...fleeing,...Object.fromEntries(strays.map(s=>[s.key,s])),...lifted,...Object.fromEntries(falling.map(p=>[p.key,p]))};
	// One roster drives drawing, targeting and Volleys. Keep the first seat's old save key.
	const [moving, setMoving] = React.useState<ReadonlySet<string>>(() => new Set());
	const travel = React.useCallback((id: string, underway: boolean) => setMoving(old => {
		if (old.has(id) === underway) return old;
		const next = new Set(old);
		if (underway) next.add(id); else next.delete(id);
		return next;
	}), []);
	const guards = trained || quiet ? [] : lookouts.flatMap(at => {
		const {site, busy, x, level, was} = at;
		if (site === "tower" && !towerReady && !busy) return [];
		const rear = !onWatch(x, line);
		const spot = rear ? (x < SITE.keep ? leftWall + 6 : rightWall - 6) : at.spot;
		const n = TOWER_ARCHERS[busy ? Math.max(1, was) : level] ?? 1;
		const seats = Array.from({length:n}, (_,seat) => ({
			id: "tower" + plotOf(site) + (seat ? ":" + seat : ""), offset: (seat - (n - 1) / 2) * (n === 3 ? 1.4 : 1.9), compact: n === 3,
		})).filter(({id}) => !gone[id]);
		return seats.map(({id, offset, compact}, i) => ({...at, spot, id, offset, compact, rear, top: i === seats.length - 1, manX: at.manX + offset}));
	});
	const postedGuards = guards.filter(g => !g.rear && !g.busy && !moving.has(g.id));
 const back=React.useRef<Record<string,number>>({});
 const returned=(key:string,tool:Stand)=>{
  back.current[key]=STANDS[tool].x;
  if(key==="crew")workerX.value=STANDS[tool].x;
  setFleeing(prev=>{const next={...prev};delete next[key];return next;});
  // a farmer without his scythe is a villager again, and waits for the next one like everybody without a trade
  const reaper=reaperOf(key);
  if(reaper!==undefined&&pricedTool.current.has(key)&&unscythe){pricedTool.current.delete(key);idleFrom.current=STANDS[tool].x;unscythe(reaper,"villager");return;}
  // the tool is gone with the raider, and a new one is not given for nothing: he stands by the stall until somebody pays
  if(pricedTool.current.has(key)&&rob){pricedTool.current.delete(key);rob({key,tool,x:STANDS[tool].x+3+strays.length%4*1.2});}
 };
 /** where the last of those has come to a stop */
 const idleFrom=React.useRef<number>(undefined);
 /** whose tool was carried off, not only knocked out of his hands */
 const pricedTool=React.useRef(new Set<string>());
 const spawn=(key:string,from:number)=>born.current?back.current[key]??from:undefined;
 const disarm=(at:number,high:boolean):boolean=>{
  // the golden shield takes it
  if(covered(aegis,at,campNow()))return false;
  let took=false;
  const hit=(key:string,x:number,tool:Stand)=>{
   // one of them robs one man: his hands are full then
   if(took||gone[key]||robbedNow.current.has(key)||Math.abs(at-x)>=2.5)return;
   took=!high;
   if(!high)pricedTool.current.add(key);
   robbedNow.current.add(key);
   setTimeout(()=>robbedNow.current.delete(key),400);
   setFleeing(prev=>prev[key]?prev:{...prev,[key]:{x,tool,since:campNow()}});
  };
  // a blow to a man with empty hands takes his last coin
  const now=campNow();
  if(rob)for(const [key,loss] of Object.entries(fleeing)){
   const where=refugeeX(loss,now);
   if(took||now-loss.since<900||Math.abs(at-where)>=2||strays.some(s=>s.key===key))continue;
   took=true;
   pricedTool.current.delete(key);
   setFleeing(prev=>{const next={...prev};delete next[key];return next;});
   const reaper=reaperOf(key);
   if(reaper!==undefined)unscythe?.(reaper,"vagrant");
   else rob({key,tool:loss.tool,x:where});
  }
  // only a thrown stone reaches the men behind the walls and on the towers
  if(high){
   if(archers && wallLevel){
    hit("west",bowman("west",0),"bow");
    hit("east",bowman("east",0),"bow");
   }
   for (const g of postedGuards) if (g.site !== "tower") hit(g.id, g.manX, "bow");
   return false;
  }
  if(!front.bomb && hammers)hit("crew",workerX.value,"hammer");
  for(const [key,{x,tool}] of roster)hit(key,x(),tool);
  return took;
 };
 /** just robbed: the picture has not caught up with it yet, and nobody else may rob him again */
 const robbedNow=React.useRef(new Set<string>());
	/** everybody a flyer could take on this side, with his height over the ground */
	const inTheOpen = (flank: "west" | "east"): Prey[] => {
		const people = new Map<string, Prey>();
		const add = (key: string, tool: Stand, x: number, h = 0) => { if (!gone[key] && !people.has(key) && (x < SITE.keep) === (flank === "west")) people.set(key, { key, tool, x, h }); };
		for (const g of postedGuards) if (g.site !== "tower") add(g.id, "bow", g.manX, GROUND - g.row);
		if (bowSlots && !quiet) {
			add("west", "bow", bowman("west", 0));
			if (bowSlots > 1) add("hunter", "bow", bowman("west", bowSlots - 1));
			add("east", "bow", bowman("east", 0));
		}
		if (hasCrew && !front.bomb) add("crew", "hammer", workerX.value);
		for (const [key, { x, tool }] of roster) add(key, tool, x());
		return [...people.values()];
	};
	const without = <T,>(prev: Record<string, T>, key: string) => { const next = { ...prev }; delete next[key]; return next; };
	const talons: Talons = {
		pick: flank => {
			const prey = pickPrey(inTheOpen(flank), flank === "west" ? leftWall : rightWall, flank === "west" ? 1 : -1, claimed.current);
			if (prey) claimed.current.add(prey.key);
			return prey;
		},
		take: prey => {
			if (gone[prey.key] || covered(aegis, prey.x, campNow())) return false;
			setLifted(prev => ({ ...prev, [prey.key]: prey }));
			return true;
		},
		drop: (prey, x, h) => { setLifted(prev => without(prev, prey.key)); setFalling(prev => [...prev, { ...prey, x, h }]); },
		// his trade stands empty until somebody new is given a coin for it
		lose: prey => { setLifted(prev => without(prev, prey.key)); const reaper = reaperOf(prey.key); if (reaper !== undefined) unscythe?.(reaper, "taken"); else rob?.({ key: prey.key, tool: prey.tool, x: HOPEFUL + strays.length % 3 * 1.2 }); },
	};
	const landed = (prey: Prey) => {
		setFalling(prev => prev.filter(p => p !== prey));
		setFleeing(prev => ({ ...prev, [prey.key]: { x: prey.x, tool: prey.tool, since: campNow() } }));
	};
	const today = front.days ?? 0;
	// two hare coins a day, one more for every clearing with its tall grass left and for each of the first two levels of the archers' tower
	const [hunt, setHunt] = React.useState({ day: today, n: 0 });
	const shot = hunt.day === today ? hunt.n : 0;
	const open = plots.flatMap(({ x }, i) => x < SITE.keep && ((front.land?.cleared ?? 0) & (1 << i)) && !((front.land?.built ?? 0) & (1 << i)) ? [x] : []);
	// the workshop of the engine takes the place of the second clearing
	const workshop = shopStands(front, "workshop", tier);
	// the hares keep to the wood: never between the walls, nor where the last tree is gone. A cleared plot feeds one more of them, but nothing grows on it
	const spots = warrensOf(front, line, workshop);
	const catches = catchesOf(open.length, heights.tower), bag = taxed(front, catches + masterExtra(front, catches, today));
	// the light gift of the altar: the hares and the deer are back in the wood the same day (constants/Isles.ts)
	const renewed = front.renewed;
	useEffect(() => {
		if (renewed === undefined || renewed !== today) return;
		setHunt({ day: today, n: 0 });
		setBag({ day: today, at: [] });
		setMarked(undefined);
		setEastMarked(undefined);
		setSpent(undefined);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- once for one gift
	}, [renewed]);
	/** when every place has given its hare, he goes round them again */
	const quarry = (shot: number) => spots[shot % spots.length];
	const hunting = spots.length > 0 && archers > 0 && !winter && !asleep && stage === "away" && threat <= .45 && shot < bag;
	const [marked, setMarked] = React.useState<number>(), [eastMarked, setEastMarked] = React.useState<number>();
	const [spent, setSpent] = React.useState<number>();
	/** the clearing whose hare is being shot at is empty for the time */
	const [bag2, setBag] = React.useState<{ day: number; at: number[] }>({ day: today, at: [] });
	const bitten = bag2.day === today ? bag2.at : [];
	const out = (x: number) => !asleep && !quiet && !(hunting && quarry(shot) === x) && !bitten.includes(x);
	const wolf = !!pickup && !quiet && hero?.legend === "none" && hero.mount === "wolf";
	/** what he brings down on the run leaves its coin, so many hares a day */
	const preyAt = (home: number) => wolf && bitten.length < HARES_A_DAY && heroX ? { heroX, gallop, caught: (x: number) => {
		setBag(was => ({ day: today, at: [...(was.day === today ? was.at : []), home] }));
		litter(x);
	} } : undefined;
	const deerPrey = React.useMemo(() => wolf && heroX && marked !== today ? { heroX, gallop, caught: () => { setMarked(today); setSpent(today); } } : undefined, [wolf, heroX, gallop, marked, today]);
	const deer = marked === today && spent !== today && !asleep;
	const errand = deer ? FARM_X + 10 : hunting ? quarry(shot) + 11 : undefined;
	const [atMark, setAtMark] = React.useState<number>();
	// he has left that mark: an old arrival must not count for the next errand
	if (atMark !== undefined && atMark !== errand) setAtMark(undefined);
	const inPlace = errand !== undefined && atMark === errand;
	const roused = marked === today && (spent === today || quiet || inPlace);
	useEffect(() => {
		if (!deer || !(quiet || inPlace)) return;
		const timer = setTimeout(() => setSpent(today), 1800);
		return () => clearTimeout(timer);
	}, [deer, quiet, inPlace, today]);
	// ---- the farmers (constants/Farmers.ts), and what the harvest of each farm comes to: a coin for every man who is there when it is ripe
	const farmers = farmersOf(front, mill);
	const [crops, setCrops] = React.useState<Partial<Record<Farm, number>>>({});
	useEffect(() => {
		if (!harvest) { setCrops({}); return; }
		const now = campNow();
		setCrops(Object.fromEntries(FARMS.map(farm => [farm, cropOf(front, mill, farm, now, id => !!gone[reaperKey(id)])])));
		// eslint-disable-next-line react-hooks/exhaustive-deps -- counted once, when the crop is cut
	}, [harvest]);
	const cropping = !winter && !!harvest;
	/** the coins of a farm: its men, what the level of the farms adds by the castle, and the gifts of gold and of the doctrine */
	const yieldOf = (farm: Farm) => { const men = crops[farm] ?? 0, n = men + (farm === "mill" && men ? bounty : 0); return !cropping || !men ? 0 : taxed(front, farmYield(front, farm, n) + masterExtra(front, n, today)); };
	/** who keeps the coins nobody came for */
	const steward = FARMS.find(farm => farmers.some(it => it.farm === farm && !gone[reaperKey(it.id)]));
	// coins nobody came for stay with the one who earned them, until the rider passes by
	const [owed, setOwed] = React.useState({ field: 0, wall: 0 });
	const keep = (who: "field" | "wall") => setOwed(was => ({ ...was, [who]: Math.min(WAGES_MOST, was[who] + 1) }));
	/** the berries of the winter: by the farm, and before the wall once it has closed the farm in */
	const road = roadOf(line, front.land), bush = FARM_X + 18 > road.west - 3 ? road.west - 8 : FARM_X + 18;
	const [berries, setBerries] = React.useState(false);
	useEffect(() => { if (!harvest) setBerries(false); }, [harvest]);
	const cleared = front.land?.cleared ?? 0;
	const island = front.island ?? 1;
	const gone4good = front.land?.felled, [felled, setFelled] = React.useState<{ key: string; plant: Plant; x: number; coin?: boolean }[]>([]);
	const known = React.useRef({ cleared, island, edge: gone4good?.length ?? 0, road });
	useEffect(() => {
		const was = known.current;
		known.current = { cleared, island, edge: gone4good?.length ?? 0, road };
		if (was.island !== island) { setFelled([]); setOwed({ field: 0, wall: 0 }); }
		else {
			const new4 = [...plots.flatMap((_, i) => (cleared & ~was.cleared) & (1 << i) ? [{ key: "p" + i, plant: PLOT_TREES[i], x: treeOf(i) }] : []), ...(gone4good ?? []).slice(was.edge).map(tree => ({ key: "e" + tree, plant: WOOD[tree].plant, x: WOOD[tree].x })),
				// a new outer wall takes the trees behind it
				...(road.west < was.road.west || road.east > was.road.east ? enclosedTrees(front, was.road, road).map(({ tree, x }) => ({ key: "w" + tree, plant: WOOD[tree].plant, x, coin: false })) : [])];
			if (new4.length) setFelled(list => [...list, ...new4]);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps -- when the land changes, and not with every coin
	}, [cleared, island, gone4good, road.west, road.east]);
	// a second pair of hands comes to everything that is built, and to the other wall when both go up
	const building = front.land?.job && cleared & (1 << front.land.job.index) ? plots[front.land.job.index].x + 3.5 : undefined;
	const helped = building !== undefined ? [building] : sites.length ? [sites[sites.length - 1] + (sites.length > 1 ? 3 : 8)] : [];
	// nobody walks out to a plot beyond the walls by night; what is nearly done he finishes first
	const plotJob = front.land?.job, axe = front.land?.axe;
	/** the work he is paid for: a tree to cut, on a plot or at the edge of the wood, or something to build */
	const work = axe ? { x: axe.x, tree: true, due: axe.due } : plotJob ? { x: cleared & (1 << plotJob.index) ? plots[plotJob.index].x : treeOf(plotJob.index), tree: !(cleared & (1 << plotJob.index)), due: plotJob.due } : undefined;
	const reachable = !!work && (!asleep || sheltered(work.x, line) || work.due - campNow() < (work.tree ? CUT_MS : BUILD_MS));
	const decay = front.decay ?? 0;
	const wildMount = islandOf(front).mount;
 const animal = PEOPLE["hero_mount_" + wildMount];
 const beast = PEOPLE["hero_mount_"+beastOf(front)];
 // the size he will have under the saddle
 const wild = beast && {...beast,ppc:riderPpc("hero_mount_"+beastOf(front))};
 const local = animal && {...animal,ppc:riderPpc("hero_mount_"+wildMount)};
	const gunnerBack = (key: string) => back.current[key];
	const hunterKey = bowSlots > 1 ? "hunter" : "west";
	const inner = borders(low);
	/** the next whole wall behind an outer farm: its men sleep behind that one, not between it and the enemy */
	const refuge = { west: !low.west || (westDown && leftWall === inner.west) ? SITE.keep - 4 : inner.west + 6, east: !low.east || (eastDown && rightWall === inner.east) ? SITE.keep + 4 : inner.east - 8 };
	const mountUp = hero?.legend === "none" ? hero.mount : "";
	const sleepers = asleep && !front.sailing ? [...(beggars > 0 ? [SITE.hearth + 2.5] : []), ...(beggars > 1 ? [SITE.hearth - 2.5] : []), ...strays.map(s => s.x)] : [];
	const economy = <>
  {pour&&<Merchant front={front} day={!asleep} season={season} pour={pour} present={trader} {...drops}/>}
  {guest && <DayGuest front={front} day={!asleep && !dusk} scale={scale} quiet={quiet} here={guest} />}
  {!!front.loaves?.length&&<BreadRun loaves={front.loaves} scale={scale} quiet={quiet} sheet={folk("poor")}/>}
  {sleepers.map((x,i)=><Zzz key={"zzz"+i} x={x} scale={scale} quiet={quiet}/>)}
  {trained&&loose&&lookouts.map(({x,level,busy},i)=>busy?null:<React.Fragment key={"ballista"+x}>
   <Ballista x={x+towerMiddle(level,towerLook)} delay={i*430} row={engineFloor(level,towerLook)} roofed={towerRoofed(level,towerLook)} battle={stage==="attack"} sheet={folk("builder")} season={season} scale={scale} quiet={quiet} loose={loose}/>
   <TowerTop x={x} level={level} look={towerLook} from={engineFloor(level,towerLook)} scale={scale}/>
  </React.Fragment>)}
  {guards.map(({id,offset,compact,top,rear,x,spot,level,was,busy},i)=>
   <TowerMan key={island+id} id={id} travel={travel} compact={compact} offset={offset} top={top} rear={rear} x={x} spot={spot+offset} level={level} was={was} busy={busy||rear} fresh={born.current} look={towerLook} sheet={folk("archer")} scale={scale} delay={i*317} faceLeft={x<SITE.keep} alert={live.some(at=>Math.abs(x-at)<TOWER_REACH)}/>)}
  {!!pickup&&<Wildlife dusk={dusk} eating={eating} key={`${island}-${!!front.dog}`} front={front} day={daylight} stage={stage} side={side} winter={winter} gate={rightWall} mount={hero?.legend==="none"?hero.mount:""} gallop={gallop} archer={folk("archer")} canShoot={archers>0} {...drops}/>}
		{!asleep && steward && <Wages {...drops} x={steward === "mill" ? FARM_X + 20 : farmX(steward)} coins={owed.field} onPaid={() => setOwed(was => ({ ...was, field: 0 }))} />}
		{!asleep && archers > 0 && !gone[hunterKey] && <Wages {...drops} x={bowman("west", 0)} coins={owed.wall} onPaid={() => setOwed(was => ({ ...was, wall: 0 }))} />}
  {spilled.map(({id,x})=><CoinDrop key={id} {...drops} x={x} onLost={()=>setSpilled(prev=>prev.filter(c=>c.id!==id))}/>)}
  {strays.map(s=><Walker key={"stray-"+s.key} testID="camp-stray" sheet={folk("poor")} scale={scale} from={s.x} to={s.x} roam={asleep?0:1.5} speed={2} pause={2600} quiet={quiet}/>)}
  {falling.map(p=><Falling key={"fall-"+p.key} x={p.x} h={p.h} sheet={folk(TRADE[p.tool])} scale={scale} quiet={quiet} landed={()=>landed(p)}/>)}
  {Object.entries(fleeing).map(([key,loss])=><Refugee key={key} x={loss.x} tool={loss.tool} sheet={folk("villager")} scale={scale} quiet={quiet} returned={()=>returned(key,loss.tool)}/>)}
		{decay > 0 && <>
			{camp.levels.flag > 0 && stations && [stations.westFlag, stations.eastFlag].map(x => <Neglect key={x} torn x={x} w={3} h={SIZE.banner(camp.levels.flag)} scale={scale} amount={decay} />)}
			{(Object.keys(STANDS) as Stand[]).filter(id => id !== "scythe" || tier >= FARM_TIER).map(id => <Neglect key={id} x={STANDS[id].x} w={3} h={SIZE.stand} scale={scale} amount={decay} />)}
			{workshop && <Neglect x={SITE.workshop} w={8} h={5} scale={scale} amount={decay} />}
		</>}
		{!winter && spots.map(x => <Meadow key={"warren" + x} since={0} x={x} scale={scale} season={season} dens={TUFT} hare={out(x)} prey={preyAt(x)} />)}
		{felled.map(({ key, plant, x, coin }) => <FelledTree key={island + "-" + key} {...drops} coin={coin} plant={kinOf(plant, island)} x={x} season={season} over={() => setFelled(list => list.filter(it => it.key !== key))} />)}
		{plots.map(({type,x},i)=>{
			if(!((front.land?.built??0)&(1<<i)))return null;
			// the farms carry the village, until the snow
			if(type==="farm") return <React.Fragment key={x}>
				{Array.from({ length: yieldOf(("p" + i) as Farm) }, (_, n) => <CoinDrop key={"crop" + n} {...drops} x={x-4+n%6*2.2+Math.floor(n/6)*1.1} onLost={()=>keep("field")}/>)}
			</React.Fragment>;
			return null;
		})}
		{wildHere(front) && local &&
			<View testID="wild-mount" {...siegeTag({ siegeGlow: "yes" })} style={[styles.actor, { left: (158 - local.w / (local.ppc ?? 6) / 2) * scale, top: (GROUND - local.h / (local.ppc ?? 6)) * scale }]}>
				<SheetView full sheet={local} scale={scale} frame={still}/>
			</View>}
		{beastHere(front) && wild &&
			<View testID="wild-beast" {...siegeTag({ siegeGlow: "yes" })} style={[styles.actor, { left: (SITE.firstChest - wild.w / wild.ppc / 2) * scale, top: (GROUND - wild.h / wild.ppc) * scale }]}>
				<SheetView full sheet={wild} scale={scale} frame={still}/>
			</View>}
		{archers > 0 && daylight && !winter && <ForestDeer lure={mountUp === "stag"} prey={deerPrey} key={today} start={born.current ? 150 : 171} west={105} east={FARM_X - 3} mark={FARM_X - 3} bow={FARM_X + 10} loose={roused} onMarked={() => setMarked(today)} {...drops} />}
		{/* a second one grazes before the eastern wall: driven up to it he stands under the bows of those who guard it */}
		{archers > 0 && high.east > 0 && daylight && !winter && <ForestDeer lure={mountUp === "stag"} key={"east" + today} start={576} west={rightWall + 11} east={598} mark={rightWall + 12} bow={bowman("east", 0)} loose={eastMarked === today} onMarked={() => setEastMarked(today)} {...drops} />}
		{winter && mill > 0 && <WinterBush x={bush} picked={quiet ? harvest : berries} scale={scale} />}
		{winter && !!crops.mill && harvest && (quiet || berries) && <CoinDrop {...drops} x={bush - 2} />}
		{recruits.map((time, i) => !(i === 0 && onWall) && <Recruitee key={recruits.indexOf(time) === i ? time : `${time}-${i}`} time={time} index={i} post={posts[i]} home={bedtime(6 + i)}
			start={() => smelt.current.has(time) ? SITE.bakery : vagrantX[beggars === 1 ? 0 : 1].value} night={asleep} poor={folk("villager")} role={folk((["archer", "builder", "villager"] as const)[i])} scale={scale} quiet={quiet} />)}
		{!front.bomb && !gone.crew && (hammers > 0 || sites.length > 0 || !!crew?.builders || !!work) &&
			<WorkCrew x={workerX} island={island} season={season} logging={!((front.land?.cleared??0)&24) && !work} {...drops} sheet={folk("builder")} sites={sites} stage={stage} side={side}
				westOnly={rifts?.east === 0 && !!rifts.west && !!front.detonated} dusk={asleep} cover={cover} mendAt={{ west: leftWall + wallDepth(high.west) + 1.4, east: rightWall - wallDepth(high.east) - 1 }} repairWall={repair} westWear={westWear} eastWear={eastWear}
				marked={reachable && work ? { x: work.x, tree: work.tree } : undefined} />}
		{!front.bomb && !quiet && hammers > 0 && helped.map(at => <Mate key={at} sheet={folk("builder")} scale={scale} at={at} quiet={quiet} cover={asleep && !(reachable && at === building) ? (at < SITE.keep ? cover.west : cover.east) + 3 : undefined} />)}
		{cropping && !!crops.mill && blessing(front,"harvest") && <CoinDrop {...drops} x={FARM_X + 22} onLost={() => keep("field")} />}
		{Array.from({ length: yieldOf("mill") }, (_, n) => <CoinDrop key={"mill" + n} {...drops} x={FARM_X + 19 - n * 1.6} onLost={() => keep("field")} />)}
		{front.barrels ? <BarrelStack n={front.barrels} scale={scale} /> : null}
		{engineHit && high.west > 0 && <Catapult front={front} line={leftWall} shelter={cover.west + 3} battle={stage === "attack"} asleep={asleep} shot={volley?.time ?? 0} incendiary={!!volley?.fire} scale={scale} quiet={quiet}
			sheet={folk("builder")} season={season} gone={gone} back={gunnerBack} blow={engineHit} ready={engineReady} />}
		{hunting && !deer && <Hunt key={today + "-" + shot} {...drops} onLost={() => keep("wall")} patch={quarry(shot)} ready={quiet || inPlace} onDone={() => setHunt({ day: today, n: shot + 1 })} />}
	</>;
	const gateOf = { west: leftWall, east: rightWall }, downOf = { west: !!westDown, east: !!eastDown };
	/** as far as a bow at `x` carries beyond the wall of its side; with that broken, as far around the castle */
	const reach = (side: "west" | "east", x: number) => BOW_REACH + (downOf[side] ? 10 : Math.abs(x - gateOf[side]));
	const resonances = { west: resonanceAt(front, "west"), east: resonanceAt(front, "east") }, sung = songOn(front);
	const bows: Bow[] = stage === "away" ? [] : (["west", "east"] as const).flatMap(side => [
		// the keys of whoever is robbed: the first of the west and of the east, and the hunter, the last of the west
		...Array.from({ length: wallLevel > 0 ? bowSlots : Math.min(1, archers) }, (_, i) => i).filter(i => !gone[side === "east" ? i ? "" : "east" : i === 0 ? "west" : i === bowSlots - 1 ? "hunter" : ""])
			.map(i => ({ id: side + i, side, x: bowman(side, i), row: GROUND - 1.9, over: downOf[side] ? 0 : wallTop[side], reach: reach(side, bowman(side, i)) })),
		// the archers of the squads shoot over the heads of the others
		...(front.squads ?? []).flatMap((team, n) => (front.horn ?? team.side) !== side || team === front.assault?.squad || !stations ? [] : Array.from({ length: team.archers }, (_, i) => {
			const x = squadPostX(front, stations, n) + (side === "west" ? 1 : -1) * fileX(i);
			return { id: "squad" + n + ":" + i, side, x, row: GROUND - 2.3, over: downOf[side] ? 0 : wallTop[side], reach: reach(side, x) };
		})),
	]).concat(postedGuards.map(({ id, site, x, manX, row }) => ({ id, side: x < SITE.keep ? "west" as const : "east" as const, x: manX, row: row - 1.9, over: 0, reach: TOWER_REACH, rune: runeAt(front, site), pace: towerSpeed })))
		// the runes of a side that answer one another, and the song of the minstrel
		.map((bow: Bow) => ({ ...bow, resonance: resonances[bow.side], ...(sung ? { pace: (bow.pace ?? 1) / SONG } : {}) }));
	const blades: Blade[] = !stations ? [] : (["west", "east"] as const).flatMap(side => !downOf[side] ? [] : teamFor(front, side).flatMap((team, i) => team === front.assault?.squad ? [] : [{ id: "blade" + side + i, side, x: squadPostX(front, stations, front.squads!.indexOf(team)), power: team.knight ? 2 : 1 }]));
	const party = coming ?? raidParty({ ...front, here: night - 1 }, blood ? "blood" : "ordinary");
	const doings = <LitterContext.Provider value={litter}>{economy}<CampDayContext.Provider value={{ day: !asleep, live: posted.current }}><Invaders {...{ cover, season, front, tier, keep: keepFor(camp.levels).h, stations, assault, leftWall, rightWall, westDown, eastDown, wallLevel: high, party, wrath, night, burning, daylight: !asleep, stage, hero, heroX, gallop, manual, pickup, scale, quiet, folk, contact, clashHit, batter, slain, plunder, blades, aim, disarm, talons, convoy, deck: wallRows, bowman, bows, alert, bounty: litter }} /></CampDayContext.Provider></LitterContext.Provider>;
	if (quiet) {
		const resident = (role: FolkRole, x: number, floor = GROUND) => {
			const sheet = RESTING.get(folk(role)) ?? folk(role);
			return (
				<View key={role + x} testID={`camp-still-${role}`} style={[styles.actor, { left: (x + inBox(sheet)) * scale, top: (floor - sheet.h / (sheet.ppc ?? 6)) * scale }]}>
					<SheetView sheet={sheet} frame={still} scale={scale} />
				</View>
			);
		};
		return (
			<View style={StyleSheet.absoluteFill} pointerEvents="none" testID="camp-quiet" {...siegeTag({ siege: "units" })}>
				{FARMS.flatMap(farm => farmers.filter(it => it.farm === farm).map((it, i) => <React.Fragment key={it.id}>{resident("farmer", farmX(farm) - 4 + i * 2.6)}</React.Fragment>))}
				{hammers > 0 && resident("builder", leftWall + 9)}
				{archers > 0 && resident("archer", bowman("west", 0) - 1.5)}
				{archers > 0 && resident("archer", bowman("east", 0) - 1.5)}
				{resident("villager", CORE_X + 12)}
				{beggars > 1 && resident("poor", TENT_X - 11)}
				{beggars > 0 && resident("poor", TENT_X + 4)}
				{Array.from({ length: Math.min(4, crew?.farmers ?? 0) }, (_, i) => resident("farmer", CORE_X + 4 + i * 5))}
				{Array.from({ length: Math.min(4, crew?.builders ?? 0) }, (_, i) => resident("builder", CORE_X + 31 + YARD + i * 5))}
				{doings}
				{hero && <Rider eating={eating && stage !== "attack"} guide={riderGuide(front)} uncrowned={front.chase?.crown} passenger={passenger} quiet sprite={heroSheets(hero)} scale={scale} x={heroX} gallop={gallop} fighting={false} />}
			</View>
		);
	}
	return (
		<RosterContext.Provider value={roster}>
		<View style={StyleSheet.absoluteFill} pointerEvents="none" testID="camp-world-life" {...siegeTag({ siege: "units" })}>
			{/* the night closes in while the raid is on */}
			<Dusk top={-skyRows * scale} on={stage !== "away"} />
			{/* the two by the tent sit by its fire at night */}
			{beggars > 0 && <Walker key="vag1" testID="camp-vagrant" x={vagrantX[1]} sheet={folk("poor")} scale={scale} to={asleep ? SITE.hearth + 2.5 : TENT_X - 1} roam={asleep ? 0 : 3} speed={2} />}
			{Array.from({ length: front.spare ?? 0 }, (_, i) => <Walker key={"spare" + i} testID="camp-spare" quiet={quiet} routine={{ ...routine, order: i + 3 }} face={asleep && i < 2 ? (i ? -1 : 1) : undefined} sheet={folk("villager")} scale={scale} from={(i === (front.spare ?? 0) - 1 ? idleFrom.current : undefined) ?? SITE.keep + 7 + i * 2.4} to={asleep ? (i < 2 ? SITE.hearth + (i ? 5 : -5) : bedtime(9 + i)) : SITE.keep + 7 + i * 2.4} roam={asleep ? 0 : 2} speed={asleep ? FOLK_RUN : 5} roamSpeed={1.3} pause={3200 + i * 700} />)}
			{beggars > 1 && <Walker key="vag0" testID="camp-vagrant" x={vagrantX[0]} sheet={folk("poor")} scale={scale} to={asleep ? SITE.hearth - 2.5 : TENT_X - 13} roam={asleep ? 0 : 3} speed={2} roamSpeed={1.3} pause={2200} />}

			{FARMS.flatMap(farm => farmers.filter(it => it.farm === farm).map((it, hand) => gone[reaperKey(it.id)] ? null : <Farmhand bush={bush} key={reaperKey(it.id)} man={it} hand={hand} housed={farmLevel(front, mill, farm) === 2} night={asleep}
				shelter={farmX(farm) > SITE.keep ? refuge.east : refuge.west} harvest={harvest} winter={winter} from={back.current[reaperKey(it.id)]} villager={folk("villager")} sheet={folk("farmer")} scale={scale} onBush={() => setBerries(true)} />))}
			{Array.from({ length: bowSlots }, (_, i) => {
				const hunter = i === bowSlots - 1;
				const west = bowman("west", i), east = bowman("east", i);
				const key = i ? hunter ? "hunter" : undefined : "west";
				return <React.Fragment key={i}>
					{!(key && gone[key]) && <WallArcher who={key ? BOWMEN[key] : undefined} sheet={folk("archer")} scale={scale} spot={west} inward={1} faceLeft
						from={spawn(key ?? "west", SITE.keep)} night={stage !== "away" || dusk} errand={hunter ? errand : undefined} onErrand={setAtMark} delay={i * 450} alert={westTarget!=null} />}
					{(i>0||!gone.east) && <WallArcher who={i ? undefined : BOWMEN.east} sheet={folk("archer")} scale={scale} spot={east} inward={-1} faceLeft={false}
						from={spawn("east", ready > 0 && i === Math.min(wallSlots - 1, trainedArchers) ? east : SITE.keep)} night={stage !== "away" || dusk} delay={i * 450 + 200} alert={eastTarget!=null} />}
				</React.Fragment>;
			})}
			{/* without a wall the one who hunts waits by the keep */}
			{wallLevel === 0 && archers > 0 && <WallArcher sheet={folk("archer")} scale={scale} spot={CORE_X - 1} inward={1} faceLeft
				night={stage !== "away" || dusk} errand={errand} onErrand={setAtMark} delay={0} alert={false} />}
			{doings}
			{payment && <Recruit key={payment.time} id={payment.id} rider={payment.from} poor={folk("villager")} worker={folk(STANDS[payment.id].role)} scale={scale}
				start={holders(payment.id) <= 1 ? () => standX[payment.id].value : undefined} />}
			{(["hammer", "bow"] as const).map((id, n) => {
				const { role } = STANDS[id], level = holders(id), i = n + 1, x = STANDS[id].x;
				// a first purchase turns the vagrant himself into the worker; a better tool leaves the old hand at his work
				if (payment?.id === id && level <= 1) return null;
				if (gone[standWho[id].key]) return null;
				return <Walker key={id} testID={"camp-worker-" + id} quiet={quiet} routine={{ ...routine, order: i, task: level ? id : undefined }} face={asleep ? (i === 1 ? -1 : 1) : undefined} who={level ? standWho[id] : undefined} x={standX[id]} sheet={folk(level ? role : "villager")} scale={scale}
					to={asleep ? bedtime(i) : level ? x - 11 : x - 4.5} roam={asleep ? 0 : level ? 3 : 2.5} speed={asleep ? FOLK_RUN : 6} roamSpeed={1.4} pause={id === "hammer" ? 2350 : 1700} />;
			})}
			{hero && heroX && !!mountUp && <MountPowers mount={mountUp} dark={!daylight || stage !== "away"} walls={{ west: leftWall, east: rightWall }} {...{ aegis, breath, heroX, gallop, front, scale, quiet }} />}
			{hero && <Rider eating={eating && stage !== "attack"} flap={flap} guide={riderGuide(front)} uncrowned={front.chase?.crown} passenger={passenger} sprite={heroSheets(hero)} scale={scale} x={heroX} gallop={gallop} fighting={!!swinging} />}
		</View>
		</RosterContext.Provider>
	);
}

/** The scene dims while night is on it. */
function Dusk({ on, top }: { on: boolean; top: number }) {
	const o = useSharedValue(0);
	useEffect(() => {
		o.value = withTiming(on ? 0.38 : 0, { duration: 1800 });
	}, [on, o]);
	const style = useAnimatedStyle(() => ({ opacity: o.value }));
	if (useSiegeEngineOn()) return null;
	return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { top, backgroundColor: "#060A28" }, style]} />;
}

// the cave and the tests take these from here
export { Arrow } from "./camp/arrow";
export { Guard, Perch, SheetView } from "./camp/parts";
export { type GreedStage } from "./camp/raiders";
export { Rider } from "./camp/rider";
