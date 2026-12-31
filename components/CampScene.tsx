import { campNow, campStopped, holdCamp, openCampClock, setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import {SIZE,mirrorScene,buildingCell,buildingRows} from "@/constants/SceneScale";
import { inPhoneShell, onGlass } from "@/siege-engine/phone/shell";
import { AEGIS_MS, AEGIS_REACH, BREATH_MS, BREATH_REACH, POWERS, powerReady, rideStats, type Aegis, type Power } from "@/constants/MountPowers";
import { CoopContext, seenX, useCoop, type FoeSeen } from "@/constants/CoopLink";
import { REDEEM } from "@/constants/DuoSession";
import { FallenCrown, PeerRiders, Puppets, TheirCoins } from "./camp/CoopRiders";
import { FoesContext, foeInReach, placesOf, SpellContext, STONE_REACH, SweepContext, swordFinds, wardPace, WardsContext, type Foes, type Sweep, type Ward } from "@/constants/CampFoes";
import { campSeason, campWeather, FIRST_WINTER, winterDays } from "@/constants/CampCalendar";
import { marchOf, nextRound, roundDone } from "@/constants/Endless";
import { CALM_MS, menace as menaceOf, lairs, leadFlank, RAID_MS, raidParty, STONE_BLOW, WALL_BLOW, WRATH_WAKES_MS, type Moon } from "@/constants/Raids";
import { count, gateHealth, inBank, reignDue, riftSites, riftsBroken, robBank, STATION_COST, caveX, dockLeft, dockX, gemCost, gemsShort, wantedDeed, type Mission, hireable, pickCoin, joinForGold, type Tally } from "@/constants/CampFront";
import { HudHint, HudLink, HudStamina, HudStats, PixelButton, PixelFrame, SteerButton, PixelIcon, AT_ONCE } from "./camp/PixelHud";
import { Chimney } from "./camp/Bakery";
import { MERCHANT_X, lastShelter } from "@/constants/MerchantWood";
import { beastHere, beastOf, eatLoaves, LOAF_MS, merchantHere, PIER_COINS, collectGoods, wears, pourGoods } from "@/constants/CampFront";
import { canGraze, GRAZE_AFTER, GRAZE_S, onGrass } from "@/constants/CampWorld";
import { farmGrows } from "@/constants/Frontier";
import { ActionButton, KeyCap, type ActionIcon } from "./camp/ActionButton";
import { eyeJumps, heroSafe, jolt, lootGaze, peersAt, peersSafe, setPeer } from "./camp/HeroLoot";
import { Cutscene, cutSinks } from "./camp/Cutscene";
import { BLOOD_WAITS_MS, bloodCut, bruteCut, bruteSteps, caveCut, colossusCut, crownCut, freedCut, cutSeen, isleCut, markCut, remembered, type Cut } from "@/constants/Cutscene";
import { SkillGlow } from "./camp/SkillGlow";
import { RIM_STEPS, SkillButton, SupplyMark } from "./camp/SkillButton";
import { castSpell, chargeAt, DAWN_MENDS, PUSH, RALLY, SHADE_MS, SHADE_SAFE_MS, skillOf, skillReady, spellBite, spellPace, spendSkill, type Spell, type Skill } from "@/constants/HeroSkill";
import { BRACED, FREE_BARRELS, TEMPER_BRACED, TEMPER_COST, pickCard, spendSupply } from "@/constants/SortieGift";
import { frontRune, frontSite, runesFor, setRune, shocks, SHOCK, STAKES, RUNES, shardsOf, type Rune, type RuneSite, runeKind } from "@/constants/Runes";
import { backfill, learn } from "@/constants/Chronicle";
import { decree, edictDue, EDICTS, hirePrice, nightMend, type Edict } from "@/constants/Edict";
import { buyShard, canSing, canTrade, GUEST_REACH, GUEST_X, guestHere, newMorning, orderSong, SONG, SONG_COINS, songOn, tidings, TRADER_COINS, type Guest } from "@/constants/Guests";
import { nearTower, resonanceAt, type Resonance } from "@/constants/Resonance";
import { SHIFT_COINS, SHIFT_X, shiftAt, shiftIndex, shiftSquad } from "@/constants/Shift";
import { dropWork, HALL, handsOff, handsOn, nextDue, orderWork, progressOf, settleWork, workAt, WORK_MS, type Progress, type Work } from "@/constants/Builder";
import { buyTool, disarmed, fetchMs, onRack, settleFolk, settleTools, takeTool, toolNeeds } from "@/constants/Racks";
import { atScythes, buyScythe, farmersOf, freeHands, loseScythe, SCYTHE_COST, scytheNeeds, settleFarmers } from "@/constants/Farmers";
import { chooseDoctrine, doctrineDue, DOCTRINES, FLASH, flashes, holds, rhythmSkill, THORNS, type Doctrine } from "@/constants/Doctrines";
import { COLOSSUS_HP, CALL, colossusComes, colossusLeft, deepBlow } from "@/constants/Colossus";
import { Colossus, ColossusBar } from "./camp/Colossus";
import { acceptPact, altarAwake, ambush, caveStrength, charged, cryptX, cursed, DARK, darkPrice, fillSign, foggy, healerHere, healerX, monolithX, IDOLS_REST, isleSkill, LIGHT, nestsLeft, placesOn, ripening, sendToCrypt, SIGN_COINS, SIGNS, stormy, strikeNest, VOLLEY, wantsSign, type Pact, type Place } from "@/constants/Isles";
import { Pack } from "./camp/Pack";
import { Places } from "./camp/Places";
import { DockPortal } from "./camp/Dock";
import { CARD_ART } from "@/constants/CardArt";
import { ChoiceCards, giftChoices } from "./camp/ChoiceCards";
import { RuneDress, RuneOffer, ShardPurse } from "./camp/RuneArt";
import {Shore,Disc,Water} from "./Shore";
import { BUILD_MS, CUT_MS, marksOf, RING, fallWall, frontier, sheltered as behindWalls, squadPosition, plots, overlapsPlot, plotAt, plotCost, orderPlot, emptyLand, houseStands, takeBlow, treeOf, type Clearing } from "@/constants/Frontier";
import { campsOf } from "@/constants/Camps";
import { yardThings } from "@/constants/YardArt";
import { campGone, lastGuard } from "@/constants/Edge";
import { afterAxe, bareGround, clearOfThings, edgeTrees, enclosedTrees, goneGrowth, openPlots, orderAxe, roadOf, TREE_REACH, yardGlades } from "@/constants/Axe";
import { glowTargets } from "@/constants/Glow";
import { activeLevels, atHall, FARM_TIER, farmed as anyFarm, frontWalls, heightsOf, innerWalls, kindOf, MANOR_TIER, nextStep, pinHeights, plotOf, raiseSite, SITE_REACH, siteX, SITES, TOOL_COST, standsOf as standingOf, toolsOf, towerX, type Site, type Tool } from "@/constants/Works";
import type { Outline } from "@/constants/RaiseArt";
import { Raise, Scaffold, usePast } from "./camp/Raise";
import { GridArt, GridThing } from "./camp/GridArt";
import { Shop } from "./camp/Makers";
import { BANNER_ROWS, GRID, GRID_CELL } from "@/constants/GridArt";
import { Spot, SpotArt, spotSize } from "./camp/Spot";
import type { Season } from "@/siege-engine/scenery";
import { backdropOf, BLOSSOMS, PLOT_TREES, WOOD, kinOf, plantSize, trunkShift, gladesOf, standsOf, type Backdrop } from "@/constants/Wildwood";
import { UNDERGROWTH } from "@/constants/Undergrowth";
import { Growing } from "./camp/Wood";
import { IslandArt, Detail, Swallow } from "./IslandArt";
import { useLanguage } from "@/constants/Localization";
import Svg, { Path } from "react-native-svg";
import { useAtom, useStore } from "jotai";
import { onFlush, stayAtom, stayHere } from "@/constants/CampStay";
import CampExpedition from "./CampExpedition";
import { bombNeeds, shopNeeds, PIER_X, engineBlow, manned, shopStands, guardBlow, type Stray, SHRINE_X, finishSword, SMITH_MS, gateDamage, settleAtDawn, resolveChase, portalX, advanceExpedition, expeditionAction, gems, landmark, type Landmark, ASSAULT_MS, canPayAt, posts, purchaseAt, stationAt, islandOf, type Station, resolveAssault, frontAtom, damageFront, freshFront } from "@/constants/CampFront";
import { armOf, SAFE_MS, chaseEnd, chaseLoses, lossOf, newChase, occupied, thiefAt, type Attack } from "@/constants/HeroHit";
import { CrownPlate } from "./camp/CrownPlate";
import { chestCoins, ISLANDS, islandNumber, SHIP_COINS, mineOf, triumph } from "@/constants/CampFront";
import { ASHORE, CREW_MS, DOCK_MS, LANDING_MS, landingX } from "@/constants/CampLayout";
import { HEARTH_X } from "@/constants/CampWorld";
import { FOLK_RUN } from "@/constants/Stride";
import { riderPpc } from "@/constants/SceneScale";
import { heroSheets, saddleOffset } from "@/constants/CampHero";
import { strideOf } from "@/constants/Stride";
import { goalX, islandGoal, lesson } from "@/constants/Mentor";
import { FOLK } from "@/constants/CampFolk";
import { folkLookFor, useFolkLook } from "@/constants/CampFolkStore";
import CampMap from "./CampMap";
import CampFinale from "./CampFinale";
import { Crossing } from "./camp/Crossing";
import { Ghost, GhostWords } from "./camp/Ghost";
import { Reign } from "./camp/Reign";
import { Bell, Crew, crewOf, MineSite, Shipyard, useShipyard } from "./camp/Shipyard";
import CampPayment from "./CampPayment";
import VillageOrdersScene, { type VillageActivity } from "./game/VillageOrdersScene";
import { BoardBattle, boardBows, NIGHT_MS, type Strike } from "./camp/BoardBattle";
import { boardFront } from "@/constants/BoardCamp";
import { bowmanAt, towerFloor } from "@/constants/SceneScale";
import { moonForNight, siegeSeason } from "@/constants/Siege";
import SiegePurse from "./SiegePurse";
import React, { useEffect } from "react";
import Animated, { Easing, runOnJS, cancelAnimation, useAnimatedReaction, useAnimatedStyle, useFrameCallback, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { StyleSheet, View } from "react-native";
import { Image } from "react-native";
import type { ImageSourcePropType, ViewStyle } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import { DISTRICT_X } from "@/constants/DistrictArt";
import { WAITS, BOARD_MS, CAMERA_WEST, DECK, deckDrop, OPEN_SEA, RIDER_WEST, SHORE_X, SITE, VOYAGE_MS, voyageX } from "@/constants/CampLayout";
import { District, districtWidth } from "./camp/Districts";
import { emitFx, fxSeen } from "@/siege-engine/fx";
import { Rampart, rampartWidth } from "./camp/Rampart";
import { Fence } from "./camp/Fence";
import { SECOND_SHOT_MS } from "./camp/Invaders";
import { Flame } from "./camp/Flame";
import { useHitFlash } from "./camp/useHitFlash";
import { RiftRuins } from "./camp/RiftRuins";
import { Cliff } from "./camp/Cliff";
import { Caption, CleanContext, ReinMark, Reins, useClean } from "./camp/Reins";
import { PurseSlide, SavingCrown } from "./camp/CleanHud";
import { offered, onRein, tellRein } from "@/constants/Reins";
import { buttonsSetting } from "@/constants/SiegeButtons";
import { StallCoins } from "./camp/StallCoins";
import { CoinDrop, StrewnCoins } from "./camp/drops";
import { squadPostX } from "./camp/military";
import { Neglect, Walker } from "./camp/people";
import { castleTier, wallStrength, DISTRICT_COST, DISTRICTS, type District as DistrictId, type Districts, STYLE_IDS, type BuildingId, type CampStyles, type StyleId } from "@/constants/Camp";
import { CAMP_GRID_H, CAMP_GRID_W, WATER_TOP } from "@/constants/CampArt";
import { campSprite } from "@/constants/CampSprites";
import { CAMP_TENTS } from "@/constants/CampTents";
import { campFlame, type FlameSheet } from "@/constants/CampFlames";
import { useReducedFx } from "./SkinFx";
import CampTreesSway from "./CampTreesSway";
import type { HeroWear } from "@/constants/CampHero";
import CampLife, { CampWorldLife, type GreedStage } from "./CampLife";
import { BOOTHS, type Booth, DUSK_MS, pursuitMs, RIFT_EAST, IMPACT_MS, borders, RIFT_HP, RIFT_WIDTH, type RiftHealth, type Flank, TENT_X, VILLAGE, VILLAGE_OFFSET, MARCH_MS, OPEN_MS, FIRE_REACH, SCAFFOLD, HIRE_MS, TOWER_SCALE, WALL_SCALE, WALL_DECK, standAt, type Stand, CAMERA_MARGIN, CORE_X, mountStats, coast, freshRide, rideStep, HERO_RUN, HERO_TROT, keepFor, START, GROUND_Y, WORLD_MID, WORLD_PROPS, WORLD_W, cameraStops, KEEP_X, STANDS, DAY_MS } from "@/constants/CampWorld";
import { Platform, Pressable, Text } from "react-native";
import { withDelay, withSequence } from "react-native-reanimated";
import { defaultHero } from "@/constants/CampHero";

/** How far the fire moves left to stand in the gate of the keep: the keep's middle, less the fire's own (cell 42 of the old scene). */
const FIRE_SHIFT = KEEP_X - CORE_X - 42;

/** A new move may update threat but must not cancel a wave already in progress. */
export function useBoardWave(active: boolean, surge: number, threat: number): GreedStage {
	// how dark it is over the strip and whether its people hide; the raiders of the board are camp/BoardBattle.tsx
	const [wave, setWave] = React.useState<GreedStage | null>(null);
	useEffect(() => {
		if (!active || !surge) {
			setWave(null);
			return;
		}
		setWave("attack");
		const fall = setTimeout(() => setWave("die"), NIGHT_MS - 700);
		const clear = setTimeout(() => setWave(null), NIGHT_MS + 700);
		return () => { clearTimeout(fall); clearTimeout(clear); };
	}, [active, surge]);
	return wave ?? (threat >= 0.8 ? "attack" : threat >= 0.2 ? "walk" : "away");
}

/** Share of the picture above the waterline. */
const WATER_LINE = 0.66;
/** the row of the line that is said over a rider who has lost his crown */
const LOSS_ROW = 14.5;
/** how far into the rock from the place of the portal its opening is, cells */
const CLIFF_IN = 3;
/** the level of the walls from which the camp is of stone and its bank a quay */
const STONE = 3;
const DRAW_ORDER: readonly BuildingId[] = ["wall", "fire", "tower", "flag"];

/** The buildings as built so far, back to front, each its baked sprite (constants/CampSprites.ts) on the scene grid. */
const SKY = require("../assets/images/camp-sky.png");
const SKY_TILE_CELLS = 424 / 8; // the width of the seamless sky strip, in cells
const SKY_ROWS = 96 / 8;

/** The clouds of the backdrop drifting sideways: the sky strip repeats, so its loop has no seam. */
function SkyDrift({ skyRows = 0, scale, animate, tiles = 3 }: { skyRows?: number; scale: number; animate: boolean; tiles?: number }) {
	const x = useSharedValue(0);
	const tile = SKY_TILE_CELLS * scale;
	useEffect(() => {
		if (!animate) return;
		x.value = 0;
		x.value = withRepeat(withTiming(-tile, { duration: 170000, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(x);
	}, [animate, tile, x]);
	const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
	const h = (SKY_ROWS + skyRows) * scale;
	return (
		<Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: -skyRows * scale, width: tile * tiles, height: h, flexDirection: "row" }, style]}>
			{Array.from({ length: tiles }, (_, i) => i).map((i) => (
				<Image key={i} source={SKY} resizeMode="stretch" style={[{ width: tile, height: h }, PIXELATED]} />
			))}
		</Animated.View>
	);
}

/** The canvas tents behind the buildings. */
function Tents({ scale, wide = false }: { scale: number; wide?: boolean }) {
	return (
		<>
			{CAMP_TENTS.map((t, i) => (wide ? null : (
				<Image key={i} source={t.src} resizeMode="stretch" style={[{ position: "absolute", left: t.x * scale, top: t.y * scale, width: t.w * scale, height: t.h * scale }, PIXELATED]} />
			)))}
		</>
	);
}

function BuildingImage({world=false,waves=false,id,look,level,k,x,ground,onLoad}:{/** the wind is in the banner */waves?:boolean;world?:boolean;id:BuildingId;look:StyleId;level:number;k:number;x:number;ground:number;onLoad?:()=>void}){
 const art=campSprite(id,look,level);
 const rows=buildingRows(id,look,level);
 // a banner drawn one to one; on a card it stands as high as the old ones did
 const drawn=id==="flag"?BANNER_ROWS[level]:undefined;
 if(drawn){
  const name=`flag-${look}-${level}`,unit=world?k/GRID_CELL:k*rows/6/drawn,{w}=GRID[name]!;
  return <View style={{position:"absolute",left:x-w*unit/2,top:ground-drawn*unit}}><GridArt name={name} k={unit} ms={waves?260:0}/></View>;
 }
 if(world && rows && (id==="flag"||id==="tower")) k*=buildingCell(id)*(id==="tower"?SIZE.tower(level):SIZE.banner(level))/rows;
 const width=art.w*k,height=art.h*k;
 const visible=rows?rows*k/buildingCell(id):height;
 return <View {...siegeTag(id==="tower"?{siegeLight:"window"}:{})} style={{position:"absolute",left:x-width/2,top:ground-visible,width,height:visible,overflow:"hidden"}}>
  <Image source={art.src} onLoad={onLoad} resizeMode="stretch" style={[PIXELATED,{position:"absolute",bottom:0,width,height}]}/>
 </View>;
}
/** The flame of the first hearth with its foot `lift` cells over the ground, in the middle of `x`. */
function CampFlame({ x, size, lift, scale, animate, near }: { near?: boolean; x: number; size: number; lift: number; scale: number; animate: boolean }) {
	const sheet = campFlame("classic", 1);
	// on the sheet the flame stands two cells over its last row, a hair right of the middle (43 of 84 pixels)
	return sheet ? <View style={{ position: "absolute", left: 0, top: (GROUND_Y - lift - (GROUND_Y - 2) * size) * scale }}>
		<Flame near={near} sheet={sheet} scale={scale * size} animate={animate} dx={x / size - sheet.x - 43 / 6} />
	</View> : null;
}
/** The camp fire of the world, drawn one to one: a ring of stones and its flame, on one canvas. */
function Hearth({ level, look, x, scale, animate }: { level: number; look: StyleId; x: number; scale: number; animate: boolean }) {
	return <>
		<GridThing name={`hearth-${look}-${level}`} x={x} scale={scale} />
		<GridThing name={`flame-${look}-${level}`} x={x} scale={scale} ms={animate ? 100 : 0} tag={siegeTag({ siege: "fire", siegeLight: "fire" })} />
	</>;
}
/** The size at which the ring of the first level and its flame (84 x 108, fourteen cells) are drawn a pixel to a pixel. */
const OPEN_FIRE = .75;
/** its stones lie in the grass and not on the tips of it, cells */
const FIRE_SINKS = 5 / GRID_CELL;
/** A fire on the bare ground, nearer than the road: whoever rides by passes behind it. */
function Campfire({ x, scale, animate }: { x: number; scale: number; animate: boolean }) {
	return <View style={StyleSheet.absoluteFill} pointerEvents="none" {...siegeTag({ siege: "front" })}>
		<BuildingImage id="fire" look="classic" level={1} k={scale * OPEN_FIRE} x={x * scale} ground={(GROUND_Y + FIRE_SINKS) * scale} />
		<CampFlame near x={x} size={OPEN_FIRE} lift={1.125 - FIRE_SINKS} scale={scale} animate={animate} />
	</View>;
}
/** rows of the pikemen's stall above its counter */
const COUNTER = 32;
const NO_HEIGHTS: Record<Site, number> = { west: 0, east: 0, tower: 0, yard: 0, p1: 0, p2: 0, p4: 0, p5: 0, p6: 0, p8: 0, p9: 0, p10: 0, p12: 0, p13: 0 };
/** A building going up: which one, how the camp stood before, and when the hammers begin and end. Of the walls and the towers only the one at `site` grows, from `from`. */
export type Rise = { id: BuildingId; site?: Site; from: number; before: Record<BuildingId, number> } & Progress;
/** What is paid for on this island and not done yet, as the picture needs it: a scaffold that waits, or one with a builder before it. */
const risesOf = (works: readonly Work[], levels: Record<BuildingId, number>): Rise[] => works.filter(({ id }) => !isDistrict(id as Lot)).map((it) => {
	const [wall, tower, fire, flag] = it.was ?? [], before = it.was ? { wall: wall!, tower: tower!, fire: fire!, flag: flag! } : levels;
	return { ...(it.id === HALL ? { id: "fire" as const } : { id: kindOf(it.id as Site), site: it.id as Site }), from: it.from, before, ...progressOf(it, WORK_MS) };
});
/** One level lower than what was paid for, or bare ground, until a hammer has touched it. */
const untouched = (it: Progress) => it.start === undefined && !it.done;
const nothing: readonly Work[] = [];
const lineOf = (inner: { west: number; east: number }, built = 0) => { const { west, east } = frontier(inner, built); return [west, east] as const; };
/** The outer edge of a wall, wherever it stands. */
const wallEdge = (site: Site, h: Record<Site, number>) => plotOf(site) >= 0 ? plots[plotOf(site)].x + (plots[plotOf(site)].x < SITE.keep ? -4 : 4) : borders(innerWalls(h))[site as "west" | "east"];
/** The middle, the width and the height of what is raised, in cells of the world. */
/** The castle as the scaffold sees it: its whole outline. */
const keepBox = (levels: Record<BuildingId, number>) => {
	const { w, h } = keepFor(levels), built = levels.wall + levels.tower + levels.fire + levels.flag;
	return { x: KEEP_X, w, h, shape: built ? ("keep-" + Math.min(6, Math.floor((built - 1) / 4) + 1)) as Outline : undefined };
};
function raisedBox({ id, site }: Pick<Rise, "id" | "site">, levels: Record<BuildingId, number>, heights: Record<Site, number>): { x: number; w: number; h: number; shape?: Outline } {
	if (id === "wall" && site) {
		const w = rampartWidth(heights[site]);
		return { x: wallEdge(site, heights) + (site === "west" || site === "p2" || site === "p8" ? w / 2 : -w / 2), w, h: SIZE.wall(heights[site]) };
	}
	if (id === "tower" && site) return { x: towerX(site), w: 9, h: SIZE.tower(heights[site]) };
	return keepBox(levels);
}
/** What stands before the rider and can be raised: a wall, a tower, or one of the three yards of the village. */
type Lot = Site | DistrictId;
const isDistrict = (lot: Lot): lot is DistrictId => (DISTRICTS as readonly string[]).includes(lot);

function Buildings({ onTower, levels, styles, scale, animate = true, wide = false, rises = [] }: { rises?: readonly Rise[]; levels: Record<BuildingId, number>; styles?: CampStyles; scale: number; animate?: boolean; wide?: boolean; onTower?: (key: string) => void }) {
	// in the wide camp the fire burns in the gate of the keep
	const factor = wide ? 0.38 : 1;
	const fireDx = wide ? (FIRE_SHIFT + 42) / factor - 42 : 0;
	return (
		<>
			{DRAW_ORDER.filter((id) => !(wide && (id === "wall" || id === "flag" || (id === "tower" && !levels.tower) || (id==="fire" && levels.wall+levels.tower+levels.fire+levels.flag>4)))).map((id) => {
				const sprite = campSprite(id, styles?.[id] ?? "classic", levels[id]);
				const flame = id === "fire" ? campFlame(styles?.fire ?? "classic", levels.fire) : undefined;
				if (flame && wide) return <Hearth key={id} level={levels.fire} look={styles?.fire ?? "classic"} x={(sprite.x + fireDx + sprite.w / 2) * factor} scale={scale} animate={animate} />;
				if (flame) return (
					<View key={id} style={{ position: "absolute", top: GROUND_Y * (1 - factor) * scale, left: 0 }}>
						<BuildingImage id={id} look={styles?.fire??"classic"} level={levels.fire} k={scale*factor} ground={24*scale*factor} x={(sprite.x+fireDx+sprite.w/2)*scale*factor}/>
						<Flame sheet={flame} scale={scale * factor} animate={animate} dx={fireDx} />
					</View>
				);
				// in the wide camp the tower has a place of its own, and the banner stands outside the walls (WorldSides)
				const x = wide && id === "tower" ? SITE.tower - CORE_X : sprite.x + sprite.w / 2;
				const whole = (level: number) => <BuildingImage world={wide} waves={animate} key={id} id={id} look={styles?.[id]??"classic"} level={level} k={scale} ground={24*scale} x={x*scale} onLoad={id==="tower"&&onTower&&level===levels.tower?()=>onTower((styles?.tower??"classic")+levels.tower):undefined}/>;
				const rise = rises.find(it => it.id === id && (!it.site || it.site === "tower"));
				if (!rise) return whole(levels[id]);
				const box = raisedBox(rise, levels, { ...NO_HEIGHTS, tower: levels.tower });
				return <React.Fragment key={id}>
					{rise.from > 0 && whole(rise.from)}
					<Raise x={x} w={box.w} h={box.h} start={rise.start} done={rise.done} ms={rise.ms} scale={scale} quiet={!animate}>{whole(levels[id])}</Raise>
				</React.Fragment>;
			})}
		</>
	);
}

// the sprites are scaled by whole-ish factors: keep their pixels hard on the web
const PIXELATED = { imageRendering: "pixelated" } as object;

/**
 * The whole camp at night: the tent, the fire, the wall, the tower and the banner, each as built so far, with its
 * villagers, guards and archers moving about (and the monsters, when `threat` says the night is near). `width` should
 * be a whole multiple of the grid so every pixel is the same size. `rows` crops the scene to a strip (from the top row
 * `top`), as the game does above the board.
 */
import {CoastActions} from "./Coast";
import { DAWN, dawnLength, roman, type DawnMoment } from "@/constants/DawnCounter";
import { DawnCounter } from "./DawnCounter";
import {brought,seat,SEAT_COINS,setDown,teamFor,trained,blessing,passenger} from "@/constants/CampFront";
import CaveTunnel from "./CaveTunnel";
import { useCalm } from "./camp/calm";
import { SiegeStage, useSiegeEngine } from "@/siege-engine/SiegeStage";
import { PhoneCamp, usePhoneCamp } from "@/siege-engine/phone/PhoneCamp";
import { SiegeEngineContext, siegeTag, useSiegeEngineOn } from "@/siege-engine/tag";
import { fitView } from "@/siege-engine/sim";
import { SIEGE_CONFIG } from "@/siege-engine/config";
import { PixelRatio, useWindowDimensions } from "react-native";
import {enterTunnel} from "@/constants/CaveRaid";

type SceneProps=Omit<React.ComponentProps<typeof SurfaceScene>,"zoom">;
/** ms the camp of the hub goes on after the reins were let go */
const HUB_REST=8000;
/**
 * The wide camp and the cave are drawn by the WebGL renderer (siege-engine) where there is one, on whole screen pixels.
 * A phone has it in a WebView (siege-engine/phone); inside that page this is the web again.
 */
export default function CampScene(props:SceneProps){
 const engine=useSiegeEngine(!!props.wide);
 const phone=usePhoneCamp(!!props.wide);
 useWindowDimensions(); // another browser zoom is another pixel size
 // the island stands still while nobody is looking at the app; on a phone the page inside keeps its own clock
 const awake=!!props.wide&&props.raids!==false&&props.lively!==false&&!!props.shop&&!phone;
 useEffect(()=>awake?openCampClock(inPhoneShell()):undefined,[awake]);
 const {held,hub}=props;
 const visit=!!props.coop; // the village for two holds its hour by itself
 useEffect(()=>{if(phone||visit)return;holdCamp("menu",!!held);return ()=>holdCamp("menu",false);},[held,phone,visit]);
 // In the hub nobody plays until he takes the reins: the hour stands still while he reads the menu, and again soon after he lets go.
 useEffect(()=>{
  if(!hub||phone||!awake)return;
  let rest:ReturnType<typeof globalThis.setTimeout>|undefined;
  const sleep=()=>{rest=globalThis.setTimeout(()=>holdCamp("hub",true),HUB_REST);};
  const wake=(busy:boolean)=>{globalThis.clearTimeout(rest);holdCamp("hub",false);if(!busy)sleep();};
  holdCamp("hub",true);
  const off=onRein(rein=>wake(rein.t==="ride"?rein.dir!==0:rein.t==="pull"&&rein.on));
  const down=(e:KeyboardEvent)=>{if(/^(Key[ADSQF]|Arrow(Left|Right)|Space)$/.test(e.code)&&!(e.target as HTMLElement)?.closest?.("input, textarea, [contenteditable=true]"))wake(true);};
  const up=()=>{if(!campStopped())wake(false);};
  const web=Platform.OS==="web"&&typeof window!=="undefined";
  if(web){window.addEventListener("keydown",down,true);window.addEventListener("keyup",up,true);}
  return ()=>{off();globalThis.clearTimeout(rest);if(web){window.removeEventListener("keydown",down,true);window.removeEventListener("keyup",up,true);}holdCamp("hub",false);};
 },[hub,phone,awake]);
 if(phone)return <PhoneCamp {...props} Plain={PlainScene as never}/>;
 if(props.coop){
  // behind its door: nobody else has a need of the rooms
  const {CoopScene}=require("./camp/CoopScene") as typeof import("./camp/CoopScene");
  return <CoopScene {...props} coop={props.coop} Scene={engine?DrawnScene:PlainScene}/>;
 }
 return engine?<DrawnScene {...props}/>:<PlainScene {...props}/>;
}
function DrawnScene(props:SceneProps){
 const {width,rows=CAMP_GRID_H,worldScale}=props;
 const fit=fitView(width,rows*(worldScale??width/CAMP_GRID_W),PixelRatio.get());
 return <SiegeEngineContext.Provider value={true}>
  <PlainScene {...props} width={fit.width} worldScale={fit.scale} rows={fit.height/fit.scale} zoom={fit.zoom}/>
 </SiegeEngineContext.Provider>;
}
function PlainScene(props:React.ComponentProps<typeof SurfaceScene>){
 const [front]=useAtom(frontAtom);
 const quiet=useReducedFx();
 const {shop,width,worldScale,rows=CAMP_GRID_H,hero,earned}=props;
 if(props.wide&&shop?.expedition&&front.tunnel&&!front.defeated){
  if(props.lively===false)return <View style={{width,height:rows*(worldScale??width/CAMP_GRID_W)}}/>;
  return <CaveTunnel zoom={props.zoom} width={width} scale={worldScale??width/CAMP_GRID_W} rows={rows} quiet={quiet} earned={earned}
   hero={front.mounted||front.steed?{...(hero??defaultHero()),legend:"none",mount:front.steed??islandOf(front).mount}:hero??defaultHero()}
   finish={shop.expedition.finish} defeat={shop.defeat} sound={shop.sound}/>;
 }
 return <SurfaceScene {...props}/>;
}
function SurfaceScene({
	levels,
	earned,
	styles,
	width,
	threat = 0,
	surge = 0,
	lively,
	hubHidden,
	hero,
	top = 0,
	rows = CAMP_GRID_H,
	wide = false,
	worldScale,
	districts, cavern,
	crew, activity, volley: strikes,
	raids = true,
	shop, zoom = 0, pad = false,
}: {
	/** a menu lies over the scene: the hour stands still */
	held?: boolean;
	/** the village for two instead of his own camp (components/camp/CoopScene.tsx) */
	coop?: import("./camp/CoopScene").DuoEntry;
	/** the small window of the hub */
	hub?: boolean;
	/** Another hub tab covers the scene, but still owns its music. */
	hubHidden?: boolean;
	/** big buttons under the thumbs of a phone held on its side */
	pad?: boolean;
	/** screen pixels to a pixel of the WebGL picture; 0 when the scene draws itself */
	zoom?: number;
	levels: Record<BuildingId, number>;
	earned: number;
	/** The look of each building (constants/Camp.STYLE_IDS); classic by default. */
	styles?: CampStyles;
	width: number;
	threat?: number;
	surge?: number;
	/** Force the animation on or off; by default it is off on weak devices. */
	lively?: boolean;
	/** The look of the hero riding along the bank (constants/CampHero); none by default. */
	hero?: HeroWear;
	top?: number;
	rows?: number;
	/** The whole wide camp (walls on both sides, fields, portals) with a camera panning over it, `width` being the view. */
	wide?: boolean;
	worldScale?: number;
	/** workers hired in a Siege run, walking about the camp */
	activity?: VillageActivity;
	/** the last move of the board that cleared something */ volley?: Strike;
	crew?: { farmers: number; builders: number };
	/** The scene stages its own raids and takes the reins; off, the raid follows `threat` (the night nearing on the board) and nothing can be steered. */
	raids?: boolean;
	/** Called when you pay at a stand yourself: the stones are spent there. */
	districts?: Districts; cavern?: boolean;
	shop?: { /** why the builders cannot raise this building further yet */ locked?: Partial<Record<Booth, string>>; owned?:string[]; defeat?: () => Promise<void>; defeatText?: string; retryText?: string; expedition?: { pier: string; cave: string; victory?: string; ready: boolean; finish: () => Promise<boolean>; labels: Record<Landmark | "sail" | "ship" | "withdraw", string> }; hire?: (coins?: number) => Promise<boolean>; recruitLabel?: string; stationLabels?: Record<Station, string>; districts?: Districts; cavern?: boolean; coins: number; pickup?: (own?: boolean) => void; price: (stand: Booth) => number | null; /** the next level of the mill, the workshop or the range */ grow?: (yard: DistrictId, /** the price the player saw */ price: number) => Promise<boolean>; sound?: (cue: "bowLoose" | "woodHit" | "coinOut" | "caveBlast" | "dawnBell" | "dogBark") => void; buy: (stand: Booth, /** the price the player saw */ price?: number) => Promise<boolean>; label: (stand: Booth) => string | null };
}) {
	// the light profile and the system's reduced-motion setting both keep the residents still
	const reduced = useReducedFx();
	const scale = worldScale ?? width / CAMP_GRID_W;
	// a low strip on whole pixels shows fewer rows: the sky gives way, never the ground and the water's edge
	// where the renderer draws it, the open water is a good third of the picture: half of the beauty of the place is upside down in it
	const skyRows = zoom ? (rows < WATER_TOP + 1 ? Math.floor(rows - WATER_TOP - 1) : Math.round(rows * WATER_LINE) - WATER_TOP) : Math.max(0, Math.round((rows - CAMP_GRID_H) * 0.56));
	const depth = Math.max(CAMP_GRID_H, rows - skyRows);
	const active = lively !== false;
	const engine = zoom > 0;
	// only the scene that has to move everything by itself can be too much for a phone
	const calm = useCalm(wide && active && !engine && !reduced);
	const light = reduced || calm;
	const animate = active && !light;
	// An explicitly suspended scene sits behind a fullscreen instance. Only the
	// foreground hub accepts input, including when ambient motion is reduced.
	const expedition = useAtom(frontAtom);
	// The strip over the board shows the camp as it is, on a copy: nothing that happens there marches off with a squad or burns a barrel.
	const copy = React.useState(() => boardFront(expedition[0]));
	const [front, setFront] = raids ? expedition : copy;
	// a camp for two (constants/CoopLink.ts). On the guest's side `setFront` changes nothing: whatever the camp does by itself, the host's
	// scene does. What the rider does goes through `act`.
	const coop = React.useContext(CoopContext), hosting = coop?.role === "host" ? coop : null, visiting = coop?.role === "guest" ? coop : null;
	const act = visiting ? visiting.act : setFront;
	useEffect(() => { if (!raids) copy[1](boardFront(expedition[0])); }, [raids, expedition[0]]);
	const lost = !!shop && !!front.defeated;
	const interactive = wide && raids && lively !== false && !lost;
	// The loss of the crown, told before it is written down: the thief is through the portal with it, the eye comes back to the rider,
	// a line is said over him, the plate of the reign comes up (constants/HeroHit.ts, lossOf). The reins are out of his hands.
	const [ending, setEnding] = React.useState<"taken" | "words" | "plate" | null>(null);
	useEffect(() => {
		const chase = front.chase;
		if (!interactive || !chase?.crown || chase.slain || chase.paused !== undefined) { setEnding(null); return; }
		const at = lossOf(chase), age = campNow() - chase.start;
		const steps = ([["taken", at.gone], ["words", at.words], ["plate", at.plate]] as const).map(([part, when]) => setTimeout(() => setEnding(part), Math.max(0, when - age)));
		return () => steps.forEach(clearTimeout);
	}, [interactive, front.chase]);
	// a few seconds of cinema (constants/Cutscene.ts): each is shown once, on the whole screen only, and while it lasts nothing can hurt him or his walls
	const [cut, setCut] = React.useState<Cut | null>(null);
	const cutNow = React.useRef<Cut | null>(null);
	cutNow.current = cut;
	/** the reins are out of his hands, and no words or buttons lie over the picture */
	const staged = !!ending || !!cut;
	const own = !!shop || !raids;
	// every wall and every tower by itself; somebody else's camp is drawn as high as its owner's best
	const works = own ? front.works ?? nothing : nothing;
	const heights = React.useMemo(() => heightsOf(own ? front : freshFront, levels), [own, front.heights, front.land, levels]);
	/** the same as it stands today, without what is still in its scaffold: this is what holds the enemy */
	const stands = React.useMemo(() => standingOf(own ? front : freshFront, levels), [own, front.heights, front.land, works, levels]);
	const inner = React.useMemo(() => innerWalls(stands), [stands]), outward = React.useMemo(() => frontWalls(stands), [stands]);
	/** the banner outside the outermost wall of either side */
	const flags = React.useMemo(() => { const at = posts(...lineOf(inner, own ? front.land?.built : 0)); return [at.westFlag, at.eastFlag] as const; }, [inner, own, front.land?.built]);
	const bows = toolsOf(own ? front : freshFront, levels, "bow"), hammers = toolsOf(own ? front : freshFront, levels, "hammer");
	const yards = districts ?? shop?.districts;
	/** the farm by the castle as it stands: a level in its scaffold gives nothing yet */
	const mill = workAt({ works }, "mill")?.from ?? yards?.mill ?? 0;
	/** what is in its scaffold (constants/Builder.ts) */
	const rises = React.useMemo(() => risesOf(works, levels), [works, levels]);
	const jotai = useStore();
	/** what was left here the last time: the hour of this day and the place of the rider */
	const leftHere = () => (shop && raids ? stayHere(jotai.get(stayAtom), islandNumber(front.island), front.days ?? 0) : null);
	const placed = !!front.sailing || !!front.landed && campNow() < front.landed + LANDING_MS || !!front.detonated && campNow() - (front.escapedAt ?? 0) < 1500;
	// the first fire is lit at the hearth itself
	const cold = !levels.fire;
	// a new reign begins between the hearth and the stall of the bows and at neither: the first coins belong to the fire
	const heroX = useSharedValue(shop && front.detonated && campNow()-(front.escapedAt??0)<1500 ? portalX(front,"east")+1 : placed ? CORE_X + 24 : leftHere()?.x ?? CORE_X + 24 + (visiting ? 4 + visiting.seat * 6 : 0));
	const manual = useSharedValue(1);
	const [near, setNear] = React.useState<Booth | null>(null);
	const [linked, setLinked] = React.useState(false);
	const lastStand = useSharedValue<Booth | null>(null);
	const spending = React.useRef(false);
	const afloat = !!front.boat;
	const pay = async (id: Booth, cost: number) => {
		const from = heroX.value;
		if (!shop || spending.current || standAt(from, cold) !== id || !manual.value || dir.value) return;
		spending.current = true;
		// the first fire is lit by the king himself; whatever makes the hall larger is the work of a builder
		const built = own && id === "hall" && !cold;
		try {
			if (built) {
				const box = keepBox(levels);
				act(prev => orderWork(prev, { id: HALL, x: box.x, from: levels.fire, was: [levels.wall, levels.tower, levels.fire, levels.flag] }));
			}
			if (!await shop.buy(id, cost)) { if (built) act(prev => dropWork(prev, HALL)); return; }
			if (built) emitFx({ t: "raise", x: KEEP_X, w: keepFor(levels).w });
			if (own) act(prev => count(prev, { spent: cost }));
		} finally {
			spending.current = false;
		}
	};
	/** A bow or a hammer for the rack of its stall. */
	const arm = async (tool: Tool) => {
		if (spending.current || standAt(heroX.value, cold) !== tool || !manual.value || dir.value) return;
		spending.current = true;
		try {
			if (!await spend(hirePrice(front, TOOL_COST[tool]))) return;
			// it hangs on the rack until a villager without a trade comes for it (constants/Racks.ts)
			act(prev => buyTool(prev, tool));
			shop?.sound?.("woodHit");
		} finally {
			spending.current = false;
		}
	};
	const dir = useSharedValue(0);
	const gallop = useSharedValue(0);
	const [side, setSide] = React.useState<"left" | "right">("left");
	// a raid: the creatures walk out of the dark to the walls, hit them while the archers loose arrows, and are struck down;
	// Raids change guard priorities without taking control of the rider.
	const [raidStage, setStage] = React.useState<GreedStage>("away");
	const boardStage = useBoardWave(wide && active && !raids, surge, threat);
	const phase = lost ? "away" : raids ? raidStage : boardStage;
	// Keep the same attack window without the automatic camera ride or long march.

	const hubEngine = interactive && !!shop && !!front.engine;
	const hasEngine = activity?.charge !== undefined || hubEngine;
	/** the last seconds of the day before a raid */
	const [nightfall, setDusk] = React.useState(false);
	const heardNight = React.useRef(-1);
	/** the raid that is on is the revenge for a portal, not a night: the day goes on after it */
	const [wrath, setWrath] = React.useState(false);
	const [visitDay, setVisitDay] = React.useState(0);
	const cycle = own ? front.days ?? 0 : visitDay;
	const day = raids ? cycle : surge;
	const night = raids ? (raidStage === "die" && !wrath ? cycle : cycle + 1) : Math.max(1, boardStage === "attack" && surge ? surge : surge + 1);
	const moon: Moon = wrath ? "wrath" : moonForNight(night);
	const stage = !active || moon === "rest" || (!animate && phase === "walk") ? "away" : phase;
	useEffect(() => {
		if (!interactive || raidStage !== "walk") return;
		if (moon === "wrath") { emitFx({ t: "wrath" }); return; }
		if (heardNight.current === night) return;
		heardNight.current = night;
		if (moon !== "rest") emitFx({ t: "nightFalls", night, blood: moon === "blood" });
	}, [interactive, raidStage, night, moon]);
	// the strip over the board goes by the short year of the board
	/** how long the snow lies in this reign, and how long they are on their way to the walls */
	const snowDays = own ? winterDays(front) : undefined, march = own ? marchOf(front) : MARCH_MS;
	const season = raids ? campSeason(day, snowDays) : siegeSeason(day);
	/** the third island has its thunder at night, whatever the day was like */
	const storm = own && raids && stormy(front) && season !== "winter" && (raidStage !== "away" || nightfall);
	const weather = storm ? "rain" : raids ? campWeather(day, snowDays) : season === "winter" ? "snow" : season === "summer" || day % 2 ? "clear" : "rain";
	const dark = moon !== "rest" && (phase !== "away" || threat > 0.45);
	// One daylight clock drives both the sprites and the reflected field.
	const [harvest, setHarvest] = React.useState(false);
	const growthMs = (season === "summer" ? 21000 : season === "autumn" ? 30000 : 26000) * (own ? ripening(front) : 1);
	// a field without a man to work it lies as it is
	const grow = wide && active && anyFarm(own ? front : freshFront, mill) && farmersOf(own ? front : freshFront, mill).length > 0 && !dark;
	useEffect(() => {
		setHarvest(false);
		if (!grow) return;
		const cut = setTimeout(() => setHarvest(true), growthMs);
		return () => clearTimeout(cut);
	}, [grow, day, growthMs]);
	const crop = useSharedValue(1);
	useEffect(() => {
		if (season === "winter") crop.value = .04;
		else if (grow && animate && !harvest) {
			crop.value = .24;
			crop.value = withTiming(1, { duration: growthMs - 1100, easing: Easing.linear });
		} else crop.value = animate && harvest ? withTiming(.24, { duration: 420 }) : grow && !harvest ? 1 : .24;
		return () => cancelAnimation(crop);
	}, [grow, harvest, animate, crop, day, season, growthMs]);
	// A visit to somebody else's camp must never damage our own gates.
	const [visit, setVisit] = React.useState(freshFront);
	const here = own ? front : visit;
	const { assault, hp: rifts, recruits = [] } = here;
	const setRifts = own ? setFront : setVisit;
	const portals = React.useMemo(() => riftSites(here), [here.island, here.hp, here.deep, here.dock, here.beacon, here.boat]);
	const dockHp = dockLeft(here);
	// who comes tonight. Reckoned from what matters for it, or every coin paid would draw the whole raid anew
	const lair = lairs(here).join();
	// every rider of a common village makes the night harder; who comes or goes in the middle of it changes only the next one
	const riders = useCoop(coop, it => it.riders) ?? 1;
	const expected = React.useMemo(() => raidParty(here, moon, riders), [riders, moon, cycle, here.island, here.hp.west > 0, here.hp.east > 0, lair, here.wrath, here.here]);
	// the morning is counted while the last of them are still falling: they stay who they were
	// and a portal that falls in the middle of a fight does not change who has already come
	const met = React.useRef(expected), metIn = React.useRef<GreedStage>("away");
	if (phase === "away" || metIn.current === "away") met.current = expected;
	metIn.current = phase;
	const party = met.current;
	const leading = leadFlank(here);
	const [atRift, setAtRift] = React.useState<Flank | null>(null);
	const [underRock, setUnderRock] = React.useState(false);
	const sheltered = useSharedValue(false);
	const [spot, setSpot] = React.useState<Landmark | null>(null);
	const lastSpot = useSharedValue<Landmark | null>(null);
	// the hour the picture is drawn for: moved on by the effects that wait for something (the compiler keeps a campNow() of a render)
	const [now, setNow] = React.useState(() => campNow());
	// every blow on a portal is heard, the rider's own and those of a squad; the last one brings it down
	const portalsWere = React.useRef({ island: here.island, hp: rifts, deep: here.deep, dock: dockHp });
	useEffect(() => {
		const was = portalsWere.current;
		portalsWere.current = { island: here.island, hp: rifts, deep: here.deep, dock: dockHp };
		if (!interactive || was.island !== here.island) return;
		if (dockHp < was.dock) emitFx(dockHp ? { t: "riftHit", x: dockX(here) } : { t: "collapse", x: dockX(here), w: 9 });
		for (const side of ["west", "east"] as const) {
			const broken = riftsBroken(here, side) > riftsBroken({ ...here, hp: was.hp, deep: was.deep }, side);
			const x = portalX({ ...here, hp: { ...was.hp, [side]: was.hp[side] || 1 }, deep: was.deep }, side);
			if (broken) emitFx({ t: "collapse", x, w: 8 });
			else if (rifts[side] < was.hp[side]) emitFx({ t: "riftHit", x });
		}
	}, [interactive, here.island, rifts, here.deep, dockHp]);
	const tick = React.useCallback(() => setNow(campNow()), []);
	const yard = useShipyard(front, setFront, own && wide && active && !lost);
	const found = expeditionAction(front, spot, levels.tower, !!shop?.expedition?.ready && !!front.detonated);
	// the crew needs a moment to come aboard; a ship needs builders, and they finish one stage before the next
	const boarding = own && !!front.bell && !front.sailing && now < front.bell + CREW_MS;
	const mission = (found === "ship" && (!hammers || yard.busy)) || (found === "sail" && boarding) ? null : found;
	const paid = mission === "ship" || mission === "mine" || mission === "bell" || mission === "pier";
	/** paid in gems: a hermit, a beast, the statue */
	const jewels = gemCost(mission);
	/** the same with too few of them, or with none: he sees the price and for what, and is told when he pulls */
	const wanted = own && !mission ? wantedDeed(front, spot) : null;
	const [mapOpen, openMap] = React.useState(false);
	const [wonHere, setWonHere] = React.useState(!!front.detonated && campNow()-(front.escapedAt??0)<1500);
 // He is out, blinded: the day comes back out of the white, and the portal in the rock behind him is dead stone.
 const [collapse,setCollapse]=React.useState<false|"fuse"|"blast">(wonHere && animate ? "fuse" : false);
 useEffect(()=>{
  if(!collapse)return;
  const x=portalX(front,"east"),marks:number[]=[];
  const blow=()=>{
   setCollapse("blast");
   emitFx({t:"caveBlast",x,dir:-1});
   marks.push(setTimeout(()=>setCollapse(false),3400),setTimeout(()=>emitFx({t:"victory"}),1700));
  };
  // the renderer of the surface has only just woken up
  const from=campNow(),wait=setInterval(()=>{if(campNow()-from<350||(engine&&!fxSeen()&&campNow()-from<4000))return;clearInterval(wait);blow();},60);
  return ()=>{clearInterval(wait);marks.forEach(clearTimeout);};
 },[!!collapse]);
	// the coins of a chest leap into the rider's hands (CampExpedition), and the purse counts each as it lands
	const unload = (index: number) => {
		const n = chestCoins(front.island, index);
		for (let i = 0; i < n; i++) setTimeout(() => latest.current.shop?.pickup?.(true), animate ? 1500 + i * 75 : 0);
	};
	const actHere = async () => {
		if (!mission || spending.current || !shop?.expedition || !manual.value || landmark(heroX.value, inset, afloat) !== spot) return;
		spending.current = true;
		try {
			if (mission === "sail") {
				openMap(true);
				return;
			}
			if (mission === "heart") {
				if (await shop.expedition.finish()) {
					setWonHere(true);
					emitFx({ t: "victory" });
					shop.sound?.("coinOut");
				}
				return;
			}
			if ((mission === "shrine" || paid) && !(await spend(1))) return;
			const now = campNow();
			act(prev => advanceExpedition(prev, mission, now));
			if (mission === "treasure" || mission === "crystal" || mission === "purse") unload(["treasure", "crystal", "purse"].indexOf(mission));
			// the last coin of a mine or of a pier: it is done
			const whole = (mission === "mine" && (front.mine ?? 0) + 1 >= (mineOf(front)?.coins ?? 0)) || (mission === "pier" && front.pier === 1);
			const cue = mission === "bell" ? "bell" as const : mission === "shrine" ? "bless" as const : mission === "sage" || mission === "tower" ? "seat" as const : mission === "vault" ? "coinPick" as const : whole ? "built" as const : null;
			if (cue && engine) emitFx({ t: cue, x: heroX.value });
			else if (engine && (mission === "mount" || mission === "beast" || mission === "treasure" || mission === "crystal" || mission === "purse")) { /* the beast and the chest have voices of their own */ }
			else shop.sound?.(mission === "bell" ? "dawnBell" : "woodHit");
		} finally {
			spending.current = false;
		}
	};
	// a castle in its scaffold is as great as it was
	const tier = castleTier(rises.find(it => it.before !== levels)?.before ?? levels);
	const land = own ? front.land ?? emptyLand : emptyLand;
	const boundary = frontier(inner, land.built);
	/** all the ground its walls have closed in: no wood and no bushes there (constants/Axe.ts) */
	const walled = roadOf(boundary, land);
	const clearings = React.useMemo(() => [...(land.felled ?? []).map(tree => WOOD[tree].x), ...enclosedTrees(own ? front : freshFront, borders(inner), walled).map(({ x }) => x), ...yardGlades(walled)],
		// eslint-disable-next-line react-hooks/exhaustive-deps -- of the front only what the trees stand by
		[own, front.island, land.felled, land.cleared, walled.west, walled.east]);
	const withered = React.useMemo(() => goneGrowth(own ? front : freshFront, boundary),
		// eslint-disable-next-line react-hooks/exhaustive-deps -- the same
		[own, front.island, front.hp, front.deep, front.dock, front.beacon, front.boat, land.felled, land.cleared, walled.west, walled.east]);
	const opened = openPlots(land.cleared, walled);
	const glades = React.useMemo(() => gladesOf(islandNumber(own ? front.island : 1), opened, plots, clearings), [own, front.island, opened, clearings]);
	const closed = React.useMemo(() => standsOf(islandOf(own ? front : freshFront).inset, opened, plots, (land.felled ?? []).map(tree => WOOD[tree].x)), [own, front.island, opened, land.felled]);
	const { t,language } = useLanguage();
	const [plot,setPlot] = React.useState(-1);
	const lastPlot = useSharedValue(-1);
	const job = land.job, axe = land.axe;
	// the work goes on only while a builder stands before it (camp/people.tsx, WorkCrew): he is the one who starts and stops the clock
	const due = own ? nextDue(front) : undefined;
	useEffect(()=>{
		if (due === undefined || !active) return;
		const timer = setTimeout(()=>setFront(prev=>settleWork(prev,campNow())),Math.max(0,due-campNow())+25);
		return ()=>clearTimeout(timer);
	},[due,works,job,axe,active,setFront]);
	const hammer = React.useCallback((key?: string) => setFront(prev => key ? handsOn(prev, campNow(), key, hammers) : handsOff(prev, campNow())), [hammers, setFront]);
	// nobody has been at it while the camp was closed
	useEffect(() => { if (own && interactive) setFront(prev => handsOff(prev, campNow())); }, [own, interactive, setFront]);
	// the trees at the edge of the wood that may be marked now (constants/Axe.ts), and the one he has stopped at
	const brink = React.useMemo(() => own && !!shop ? edgeTrees(front, boundary) : [], [own, !!shop, front.island, front.hp, front.deep, front.dock, front.beacon, front.boat, land.cleared, land.felled, land.axe, land.queue, boundary.west, boundary.east]);
	const [trunk, setTrunk] = React.useState(-1);
	const lastTrunk = useSharedValue(-1);
	const plotPrice = plot>=0 ? plotCost(land,plot,own ? front.heights?.[("p"+plot) as Site] : 1) : 1;
	/** the plot before him wants something, and what is missing for it */
	const plotOpen = own && plot>=0 && !job && (!(land.built & (1<<plot)) || farmGrows(land,plot)) && !front.sailing && !front.assault && !front.bomb;
	const plotNeeds = !plotOpen ? null
		: land.cleared & (1<<plot) && plots[plot].type==="farm" && tier<(land.built & (1<<plot) ? MANOR_TIER : FARM_TIER) ? (land.built & (1<<plot) ? "manor" as const : "farm" as const)
		: land.cleared & (1<<plot) && plots[plot].type==="wall" && !inner[plots[plot].x<SITE.keep ? "west" : "east"] ? "inner" as const : null;
	const plotAvailable = plotOpen && !plotNeeds;
	// what stands before the rider and can be raised by itself
	const lots = React.useMemo((): { id: Lot; x: number }[] => !own || !shop ? [] : [
		...SITES.filter(id => plotOf(id) < 0 || heights[id] > 0).map(id => ({ id, x: siteX(id, inner) })),
		...DISTRICTS.map(id => ({ id, x: DISTRICT_X[id] })),
	], [own, !!shop, heights, inner]);
	const [lot, setLot] = React.useState<Lot | null>(null);
	const lastLot = useSharedValue<Lot | null>(null);
	type Offer = { price: number; label: string; to: number; lead: boolean; temper?: boolean };
	/** What the next level of a lot costs, or why there is none yet; null when it is finished. */
	const waiting = hammers ? null : t("camp.need.hammer");
	const offerOf = (id: Lot): Offer | string | null => {
		if (!shop) return null;
		if (isDistrict(id)) {
			const now = yards?.[id] ?? 0, price = DISTRICT_COST[now];
			if (tier < FARM_TIER) return id === "mill" ? t("camp.need.farm") : null;
			// Once the Workshop reaches Lv 3, players can order a 1-night "Temper for battle" buff (fiery arrows + braced walls).
			if (id === "forge" && !price && now >= DISTRICT_COST.length && !front.temper)
				return { price: TEMPER_COST, label: t("camp.forge.temper"), to: now, lead: false, temper: true };
			if (!price || !shop.grow) return null;
			return workAt(front, id) ? waiting : { price, label: t("camp.lot", { name: t("camp.district." + id), n: now + 1 }), to: now + 1, lead: true };
		}
		const step = nextStep(front, levels, id), kind = kindOf(id), booth = kind === "wall" ? "hammer" as const : "bow" as const;
		if (workAt(front, id)) return waiting;
		if (!step) return null;
		if (step === "first") return t("camp.need.tower");
		if (step.lead && shop.locked?.[booth]) return shop.locked[booth]!;
		return { ...step, label: t("camp.lot", { name: t("camp.building." + kind), n: step.to }) };
	};
	const lotOffer = lot && !front.sailing && !front.bomb ? offerOf(lot) : null;
	const raising = lotOffer && typeof lotOffer === "object" ? lotOffer : null;
	/** The timber for a scaffold is thrown down: the place is marked out for a builder. */
	const mark = (work: Omit<Work, "left">, w: number) => {
		act(prev => orderWork(prev, work));
		emitFx({ t: "raise", x: work.x, w });
	};
	const raiseLot = async (id: Lot, offer: Offer) => {
		if (!shop || spending.current || !manual.value || dir.value) return;
		spending.current = true;
		try {
			if (isDistrict(id)) {
				if (offer.temper) {
					if (await spend(offer.price)) {
						act(prev => count({ ...prev, temper: true }, { spent: offer.price }));
						emitFx({ t: "spark", x: DISTRICT_X.forge });
						shop.sound?.("woodHit");
					}
					return;
				}
				mark({ id, x: DISTRICT_X[id], from: offer.to - 1 }, 10);
				if (await shop.grow?.(id, offer.price)) act(prev => count(prev, { spent: offer.price }));
				else act(prev => dropWork(prev, id));
				return;
			}
			// first everything is written down as it stands: the best of a kind must not lift the others along
			act(prev => pinHeights(prev, levels));
			// and marked out at once, or the finished building would flash up for a moment ahead of its scaffold
			const box = raisedBox({ id: kindOf(id), site: id }, levels, { ...heights, [id]: offer.to });
			const order = { id, x: box.x, from: offer.to - 1, ...(offer.lead ? { was: [levels.wall, levels.tower, levels.fire, levels.flag] as Work["was"] } : {}) };
			if (offer.lead) {
				mark(order, box.w);
				if (!await shop.buy(kindOf(id) === "wall" ? "hammer" : "bow", offer.price)) { act(prev => dropWork(prev, id)); return; }
				act(prev => count(raiseSite(prev, levels, id, offer.to), { spent: offer.price }));
			} else if (await spend(offer.price)) {
				act(prev => orderWork(raiseSite(prev, levels, id, offer.to), order));
				emitFx({ t: "raise", x: box.x, w: box.w });
				shop.sound?.("woodHit");
			}
		} finally {
			spending.current = false;
		}
	};
	/** Coins out of the purse, and into the book of this reign. */
	const spend = async (coins: number, more?: Tally) => {
		if (!await shop?.hire?.(coins)) return false;
		if (own) act(prev => count(prev, { spent: coins, ...more }));
		return true;
	};
	const develop = async () => {
		if (!plotAvailable || spending.current || !shop?.hire || plotAt(heroX.value)!==plot || dir.value) return;
		spending.current=true;
		try {
			if (await spend(plotPrice)) {
				// paid at any hour; but nobody goes to work beyond the walls by night (CampLife.tsx)
				act(prev=>orderPlot(prev,plot));
				shop.sound?.("woodHit");
			}
		} finally {spending.current=false;}
	};
	const marked = trunk >= 0 && plot < 0 && !lot && !front.sailing && !front.assault && !front.bomb ? brink.find(it => it.tree === trunk) : undefined;
	const fellable = !!marked && !!shop?.hire;
	const markTree = async () => {
		if (!marked || !fellable || spending.current || dir.value || Math.abs(heroX.value - marked.x) > TREE_REACH) return;
		spending.current = true;
		try {
			if (!await spend(1)) return;
			act(prev => orderAxe(prev, marked.tree, marked.x));
			shop?.sound?.("woodHit");
		} finally { spending.current = false; }
	};
	const clashHit = React.useCallback((side: Flank) => {
		const now=campNow();
		// the golden shield goes with the squad it was raised over
		if(cutNow.current||(aegisNow.current?.squad&&now<aegisNow.current.until))return;
		setFront(prev=>takeBlow(prev,side,now));
	},[setFront]);
	const stations = React.useMemo(() => posts(boundary.west, boundary.east), [boundary.west, boundary.east]);


	/** the rider stands by the hermit he has set down: where that one waits, or -999 */
	const [restX, setRestX] = React.useState(-999);
	const lastRest = useSharedValue(-999), restsAt = own ? front.resting?.x : undefined;
	/** he has just been taken up again: he does not climb down before they have ridden off */
	const seated = React.useRef(false);
	const takeUp = async () => {
		if (spending.current || !front.resting || !manual.value || dir.value) return;
		spending.current = true;
		try {
			if (!await spend(SEAT_COINS)) return;
			seated.current = true;
			act(seat);
			emitFx({ t: "seat", x: heroX.value });
		} finally {
			spending.current = false;
		}
	};
	// He does not sit behind the rider for ever: where they stop before the hall, or at a tower he could serve, he gets down by himself.
	const carried = own && interactive && !!passenger(front) && !front.sailing;
	useEffect(() => {
		if (!carried) return;
		let still = 0;
		const look = setInterval(() => {
			const x = heroX.value, tower = heights.tower > 0 && Math.abs(x - SITE.tower) < 6, home = tower || atHall(x);
			if (!home) seated.current = false;
			still = home && !seated.current && !dir.value && !velocity.value && !latest.current.front.chase ? still + 200 : 0;
			if (still >= GET_DOWN_MS) { act(prev => setDown(prev, tower ? WAITS.tower : WAITS.hall)); emitFx({ t: "seat", x: x + 1.6 }); }
		}, 200);
		return () => clearInterval(look);
	}, [carried, heights.tower, heroX, dir, setFront]);
	const rob = React.useCallback((stray: Stray) => {
		if (cutNow.current) return;
		setFront(prev => prev.strays?.some(s => s.key === stray.key) ? prev : { ...prev, strays: [...(prev.strays ?? []), stray] });
	}, [setFront]);
	/** a bow or a hammer is gone with a raider: one man less of that trade (constants/Racks.ts) */
	const unarm = React.useCallback((tool: Tool, how: "villager" | "vagrant" | "taken") => { if (!cutNow.current) setFront(prev => disarmed(prev, levels, tool, how)); }, [levels, setFront]);
	const [slot, setSlot] = React.useState<Station | null>(null);
	const previousSlot = useSharedValue<Station | null>(null);
	// the banker throws the coins out before the rider; one that is not taken stays in his book
	const [poured, setPoured] = React.useState<{ id: number; at: number; n: number }>();
	const withdraw = () => {
		if (spending.current || poured || !shop?.pickup || !inBank(front) || stationAt(heroX.value, stations) !== "deposit") return;
		setPoured({ id: campNow(), at: heroX.value, n: Math.min(inBank(front), POUR_MOST) });
	};
	useEffect(() => {
		if (!poured) return;
		const over = setTimeout(() => setPoured(undefined), 4300);
		return () => clearTimeout(over);
	}, [poured]);
	const takeProceeds = () => {
		act(prev => inBank(prev) ? { ...prev, proceeds: prev.proceeds! - 1 } : prev);
		latest.current.shop?.pickup?.();
	};
	const purchasable = !!slot && !!shop?.stationLabels && canPayAt(front, slot, tier);
	const stationPrice = !slot ? 1 : slot.endsWith("Shield") ? hirePrice(front, STATION_COST[slot]) : STATION_COST[slot];
	const buyStation = async (id: Station) => {
		if (spending.current || !shop?.hire || !purchasable || !manual.value || dir.value || stationAt(heroX.value, stations) !== id) return;
		spending.current = true;
		try {
			if (!await spend(stationPrice)) return;
			const now = campNow();
			act(prev => {
				// a squad sets out from where it stands, not from the flag
				const team = teamFor(prev, id.startsWith("west") ? "west" : "east").sort((a, b) => b.armour - a.armour)[0];
				return purchaseAt(prev, id, tier, now, id.endsWith("Flag") && team ? squadPostX(prev, stations, prev.squads!.indexOf(team)) : stations[id]);
			});
			shop.sound?.(id.endsWith("Flag") ? "bowLoose" : "woodHit");
		} finally {
			spending.current = false;
		}
	};

	const island = islandOf(own ? front : freshFront);
	const islandId = islandNumber(own ? front.island : 1);
	const missionName = nameOf(mission), deedName = nameOf(wanted);
	function nameOf(mission: Mission | null): string { return !mission || !shop?.expedition ? "" : mission==="pier" ? t("camp.pier") : mission==="beast" ? t("camp.hero.item.mount."+(beastOf(front) ?? "stag")) : mission==="shrine"?t("camp.statue."+island.shrine):
     mission==="sage"||mission==="tower"?(language==="ru"?{watch:"Баллиста",guard:"Рог сбора",baker:"Пекарня",groom:"Конюшня"}:{watch:"Ballista",guard:"Rally horn",baker:"Bakery",groom:"Stable"})[mission==="tower"?brought(front)??island.sage:island.sage]:shop.expedition.labels[mission]; }
	const inset = island.inset;
	// the crossing runs on one clock: the ship and the rider on her deck both move by voyageX
	const voyage = useSharedValue(0);
	useAnimatedReaction(() => voyage.value, (age) => { if (age > BOARD_MS) heroX.value = voyageX(age, inset); }, [inset]);
	useEffect(() => {
		if (!own || !wide || !active || !front.sailing) return;
		manual.value = 1;
		const age = Math.max(0, campNow() - front.sailing);
		cancelAnimation(heroX);
		if (!animate || age >= BOARD_MS) heroX.value = voyageX(animate ? age : 0, inset);
		else heroX.value = withTiming(voyageX(0, inset), {duration: BOARD_MS - age});
		if (animate) {
			voyage.value = age;
			voyage.value = withTiming(VOYAGE_MS, {duration: Math.max(0, VOYAGE_MS - age), easing: Easing.linear});
		}
		const timer = setTimeout(() => {
			setFront(prev => prev.sailing ? { ...advanceExpedition(prev, "sail"), landed: campNow() } : prev);
			cancelAnimation(voyage);
			voyage.value = 0;
		}, Math.max(0, front.sailing + VOYAGE_MS - campNow()));
		// the lines are cast off once the rider is aboard
		const lines = age < BOARD_MS ? setTimeout(() => emitFx({ t: "castOff", x: heroX.value }), BOARD_MS - age) : undefined;
		return () => { clearTimeout(timer); clearTimeout(lines); cancelAnimation(voyage); voyage.value = 0; };
	}, [active, own, wide, front.sailing, setFront, heroX, manual, inset, animate]);
	// The landing: the rider comes in on her deck and steps ashore. The wood ahead is his to explore from the first minute.
	const fresh = (ms: number) => own && !!front.landed && !front.sailing && now < front.landed + ms;
	const landing = fresh(LANDING_MS), arrived = fresh(LANDING_MS + 5600);
	const approach = useSharedValue(-1);
	useAnimatedReaction(() => approach.value, (age) => { if (age >= 0 && age < DOCK_MS) heroX.value = landingX(age, inset); }, [inset]);
	useEffect(() => {
		if (!own || !wide || !active || front.sailing || !front.landed) return;
		tick();
		const age = campNow() - front.landed;
		const marks = [DOCK_MS, LANDING_MS, LANDING_MS + 5600, 60000].filter((ms) => ms > age).map((ms) => setTimeout(tick, ms - age + 20));
		if (age < LANDING_MS) {
			cancelAnimation(heroX);
			manual.value = 1;
			dir.value = velocity.value = lead.value = gallop.value = 0;
			if (!animate) heroX.value = SITE.pier + inset + ASHORE;
			else {
				heroX.value = landingX(age, inset);
				approach.value = age;
				approach.value = withTiming(DOCK_MS, { duration: Math.max(0, DOCK_MS - age), easing: Easing.linear });
				marks.push(setTimeout(() => {
					approach.value = -1;
					heroX.value = withTiming(SITE.pier + inset + ASHORE, { duration: LANDING_MS - Math.max(DOCK_MS, age), easing: Easing.inOut(Easing.quad) });
				}, Math.max(0, DOCK_MS - age)));
			}
		}
		return () => { marks.forEach(clearTimeout); cancelAnimation(approach); approach.value = -1; };
	}, [own, wide, active, front.landed, front.sailing, animate, inset, tick]);
	// aboard he stands inside her, behind the side that is turned to us; under way she goes with him
	const sink = React.useCallback((x: number) => {
		if (!own) return 0;
		const time = campNow(), landed = front.landed ?? -1e9;
		if (front.sailing ? time >= front.sailing + BOARD_MS : time < landed + DOCK_MS) return DECK.waist;
		return front.boat || time < landed + LANDING_MS + 5600 ? deckDrop(x - SITE.pier - inset) : 0;
	}, [own, front.boat, front.sailing, front.landed, inset]);
	// the chart unrolls by itself once the last of the crew is aboard
	useEffect(() => {
		if (!interactive || !own || !front.bell || front.sailing) { openMap(false); return; }
		tick();
		const left = front.bell + CREW_MS - campNow();
		if (left <= 0) return;
		const unroll = setTimeout(() => {
			tick();
			const at = landmark(heroX.value, inset, afloat);
			if (at === "bell" || at === "boat") openMap(true);
		}, left + 20);
		return () => clearTimeout(unroll);
	}, [interactive, own, front.bell, front.sailing, inset, heroX, tick]);
	const setSail = (course: number) => {
		openMap(false);
		cancelAnimation(heroX);
		dir.value = velocity.value = lead.value = gallop.value = 0;
		act(prev => prev.boat && !prev.sailing ? { ...prev, course, sailing: campNow() } : prev);
	};
	// the bomb rolls while its rider is near it, and goes into the cave with him
	const mayEnter = interactive && !!shop?.expedition;
	const convoy = React.useMemo(() => !mayEnter ? undefined : {
		stand: (x: number) => setFront(prev => prev.bomb ? { ...prev, convoy: x } : prev),
		arrive: () => setFront(prev => prev.bomb && !prev.chase ? { ...prev, bomb: undefined, convoy: undefined, tunnel: enterTunnel(prev.island ?? 1, caveStrength(prev)) } : prev),
	}, [mayEnter, setFront]);
	const [stoneShot, setStoneShot] = React.useState(0);
	const [ignited, setIgnited] = React.useState(false);
	const [burning, setBurning] = React.useState(0);
	const engineReady = React.useRef(false);
	useEffect(() => {
		if (!own || !active || !wide || !front.forging) return;
		const complete = front.forging.start + SMITH_MS;
		const timer = setTimeout(() => {
			setFront(prev => finishSword(prev, Math.max(campNow(), complete)));
		}, Math.max(0, complete - campNow()));
		return () => clearTimeout(timer);
	}, [own, active, wide, front.forging, setFront]);
	// what the walls have suffered, in blows. In the hub it stays until a builder has mended it; a strip over the board forgets it.
	const kept = own && interactive;
	const [bruises, setBruises] = React.useState<Partial<Record<Flank, number>>>({});
	const wounds = kept ? front.wounds ?? noWounds : bruises;
	const forgeLevel = own ? yards?.forge ?? 0 : 0;
	// Subtle spatialized daytime craft foley by zone (Workshop anvil, active farms scythe swish, bow stall check)
	useEffect(() => {
		if (!active || !animate || dark || stage === "attack" || lost) return;
		const farmSpots = [
			...(mill > 0 ? [SITE.mill + 6.4] : []),
			...plots.flatMap(({ x, type }, i) => type === "farm" && land.built & (1 << i) ? [x + 9] : []),
		];
		const sources: { x: number; kind: "anvil" | "scythe" | "bow" }[] = [];
		if (forgeLevel > 0) sources.push({ x: SITE.forge, kind: "anvil" });
		if (harvest && grow) for (const x of farmSpots) sources.push({ x, kind: "scythe" });
		if (bows > 0) sources.push({ x: STANDS.bow.x, kind: "bow" });
		if (!sources.length) return;
		const timer = setInterval(() => {
			const pick = sources[Math.floor(Math.random() * sources.length)];
			if (Math.abs(pick.x - heroX.value) <= 45) emitFx({ t: "craft", x: pick.x, kind: pick.kind });
		}, 4800);
		return () => clearInterval(timer);
	}, [active, animate, dark, stage, lost, forgeLevel, mill, land.built, harvest, grow, bows, heroX]);
	// what the whole camp gives while no wall and no tower of it lags behind (constants/Works.ts); Workshop Lv 2 adds +10% wall strength
	const might = React.useMemo(() => (own ? wallStrength(activeLevels(front, levels).wall) : 1) * (forgeLevel >= 2 ? 1.1 : 1), [own, front.land, front.heights, levels, forgeLevel]);
	const health = (side: Flank) => gateHealth(here, side, outward[side], might);
	const strength = React.useRef({ west: 1, east: 1 });
	strength.current = { west: health("west"), east: health("east") };
	/** what a sortie has sent serves in the night, not in the revenge for a portal */
	const supply = own && !wrath ? front.supply : undefined;
	const braced = React.useRef(false);
	braced.current = supply === "walls";
	const tempered = React.useRef(false);
	tempered.current = own && !!front.temper;
	const wound = React.useCallback((by: Partial<Record<Flank, number>>) => {
		if (cutNow.current && Object.values(by).some(n => n > 0)) return;
		const next = (was: Partial<Record<Flank, number>> = noWounds) => {
			const now = { ...was };
			const shield = (braced.current ? BRACED : 1) * (tempered.current ? TEMPER_BRACED : 1);
			for (const side of ["west", "east"] as const) if (by[side]) now[side] = Math.max(0, Math.min(strength.current[side], (was[side] ?? 0) + by[side]! * (by[side]! > 0 ? shield : 1)));
			return now;
		};
		if (kept) setFront(prev => ({ ...prev, wounds: next(prev.wounds) }));
		else setBruises(next);
	}, [kept, setFront]);
	// one man cannot keep pace with a whole wave: a swing of his hammer mends a little, more on a great wall than on a palisade; Workshop Lv 1 adds +15% mend speed
	const [spell, setSpell] = React.useState<Spell | null>(null);
	const daily = (hammers > 1 ? 1.6 : 1) * (spell?.kind === "cry" ? RALLY.hammer : 1) * (forgeLevel >= 1 ? 1.15 : 1);
	// by night the edict of the winter and the song of the minstrel are in their arms
	const lateHands = own && raidStage !== "away" ? nightMend(front) * (songOn(front) ? SONG : 1) : 1, mending = daily * lateHands;
	const repair = React.useCallback((side: Flank) => wound({ [side]: -mending * Math.max(.7, strength.current[side] * .025) }), [wound, mending]);
	const batter = React.useCallback((side: Flank) => wound({ [side]: STONE_BLOW }), [wound]);
	// the outer walls that were lost this night: when the raiders will be at the next one
	const [fell, setFell] = React.useState<Partial<Record<Flank, number>>>({});
	const [foes] = React.useState<Foes>(() => new Map());
	// what the walls themselves do: rime at the gate, and a light that blinds (constants/Runes.ts, Doctrines.ts)
	const [stunned, setStunned] = React.useState<Partial<Record<Flank, number>>>({});
	const rimed = { west: own && frontRune(front, "west") === "ice", east: own && frontRune(front, "east") === "ice" };
	const wards = React.useMemo((): Record<Flank, Ward> => ({
		west: { gate: boundary.west, out: -1, ice: rimed.west, stunned: stunned.west ?? 0 }, east: { gate: boundary.east, out: 1, ice: rimed.east, stunned: stunned.east ?? 0 },
	}), [boundary.west, boundary.east, rimed.west, rimed.east, stunned]);
	const ringed = (side: Flank) => own && interactive && !!(land.built & RING[side]);
	/** Everybody who has got to a wall strikes it, so many blows a second as there are of them. */
	const besiege = React.useRef(() => {});
	besiege.current = () => {
		const by: Partial<Record<Flank, number>> = {};
		for (const side of ["west", "east"] as const) {
			if (!levels.wall || (fell[side] ?? 0) > campNow() || (side === "west" ? westWear : eastWear) === 1) continue;
			const out = side === "west" ? -1 : 1;
			let blows = 0;
			for (const foe of foes.values()) {
				const x = foe.at();
				if (x !== null && !foe.urgent?.() && (x - boundary[side]) * out > -2 && (x - boundary[side]) * out < STRIKERS) blows += WALL_BLOW[foe.kind] * spellPace(spell, foe.kind, x, campNow()) * wardPace(wards[side], foe.kind, x, campNow(), 0);
			}
			if (blows) by[side] = blows * SIEGE_BEAT_MS / 1000;
		}
		if (by.west || by.east) wound(by);
	};
	useEffect(() => {
		if (stage !== "attack") { setBruises({}); setFell({}); return; }
		const beat = setInterval(() => besiege.current(), SIEGE_BEAT_MS);
		return () => clearInterval(beat);
	}, [stage]);
	// without a wall there is nothing to break: the way to the castle lies open
	const westWear = outward.west ? gateDamage(here, "west", outward.west, wounds.west ?? 0, might) : 1, eastWear = outward.east ? gateDamage(here, "east", outward.east, wounds.east ?? 0, might) : 1;
	// An outer wall is lost for good: the fence behind it comes down, everybody runs for the next wall and the raiders after them.
	const extend = React.useRef<(ms: number) => void>(undefined);
	const lose = (side: Flank) => {
		const next = frontier(inner, fallWall(front, side).land?.built)[side], run = pursuitMs(boundary[side], next);
		setFront(prev => ({ ...fallWall(prev, side), wounds: { ...prev.wounds, [side]: 0 } }));
		setFell(prev => ({ ...prev, [side]: campNow() + run }));
		extend.current?.(run + 9000);
		emitFx({ t: "shake", px: 4 });
	};
	useEffect(() => {
		if (stage !== "attack") return;
		if (westWear === 1 && ringed("west") && (fell.west ?? 0) <= campNow()) lose("west");
		if (eastWear === 1 && ringed("east") && (fell.east ?? 0) <= campNow()) lose("east");
	}, [stage, westWear, eastWear]);
	// ---- the Siege Colossus of the last island (constants/Colossus.ts): with which raid he comes, and from which side
	const [giant, setGiant] = React.useState<{ id: number; side: Flank; left: number } | null>(null), giantHp = React.useRef(COLOSSUS_HP);
	const [guests, setGuests] = React.useState<{ id: number; x: number }[]>([]);
	/** his heap lies where he fell until the next evening */
	const [ruin, setRuin] = React.useState<number>();
	const giantDue = own && interactive && colossusComes(front, moon);
	useEffect(() => {
		if (raidStage === "walk") {
			setRuin(undefined);
			setGuests([]);
			setGiant(giantDue ? { id: campNow(), side: leading, left: colossusLeft(front) } : null);
			giantHp.current = colossusLeft(front);
		}
		if (raidStage !== "away") return;
		const clear = setTimeout(() => { setGiant(was => giantHp.current > 0 ? null : was); setGuests([]); }, 1500);
		return () => clearTimeout(clear);
	}, [raidStage]);
	// what he has lost is written down a few times a second, and at once when he falls
	const giantDirty = React.useRef(false);
	const noteGiant = React.useCallback(() => {
		if (!giantDirty.current) return;
		giantDirty.current = false;
		const left = giantHp.current;
		setFront(prev => prev.colossus === left ? prev : { ...prev, colossus: left });
	}, [setFront]);
	const giantHurt = React.useCallback((left: number) => { giantHp.current = left; giantDirty.current = true; if (!left) noteGiant(); }, [noteGiant]);
	useEffect(() => {
		if (!giant) return;
		const write = setInterval(noteGiant, 300);
		return () => { clearInterval(write); noteGiant(); };
	}, [giant, noteGiant]);
	// the night waits for him, but not for ever
	useEffect(() => {
		if (!giant || stage !== "attack") return;
		const since = campNow(), keep = setInterval(() => { if (giantHp.current > 0 && campNow() - since < 95000) extend.current?.(9000); }, 3000);
		return () => clearInterval(keep);
	}, [giant, stage]);
	const giantBlow = React.useCallback((side: Flank, much: number) => wound({ [side]: much }), [wound]);
	const giantCall = React.useCallback((x: number) => setGuests(list => [...list, { id: campNow(), x }]), []);
	const giantFell = React.useCallback((x: number) => { setRuin(x); emitFx({ t: "victory" }); }, []);
	// Burning stakes and iron thorns: whoever stands at such a wall is hurt, each by his own clock.
	const pricks = own && interactive && (holds(front, "thorns") || (["west", "east"] as const).some(side => frontRune(front, side) === "fire"));
	const prick = React.useRef((_last: Map<string, number>) => {});
	prick.current = last => {
		const now = campNow();
		for (const side of ["west", "east"] as const) {
			const fire = frontRune(front, side) === "fire", thorns = holds(front, "thorns");
			if ((!fire && !thorns) || !outward[side] || (side === "west" ? westWear : eastWear) === 1) continue;
			for (const [key, foe] of [...foes]) {
				const x = foe.at(), out = x === null || foe.kind === "flyer" ? -9 : (x - boundary[side]) * (side === "west" ? -1 : 1);
				for (const [kind, on, { ms, blow, reach }] of [["fire", fire, STAKES], ["thorns", thorns, THORNS]] as const) {
					if (!on || out < -2 || out > (foe.kind === "colossus" ? 12 : reach) || now - (last.get(key + kind) ?? 0) < ms) continue;
					last.set(key + kind, now);
					foe.hurt(kind === "fire" && foe.kind === "colossus" ? deepBlow(blow, "fire") : blow);
					emitFx(kind === "fire" ? { t: "rune", kind, x: x! } : { t: "clash", x: x!, by: "spear" });
				}
			}
		}
	};
	useEffect(() => {
		if (!pricks || stage !== "attack") return;
		const last = new Map<string, number>(), beat = setInterval(() => prick.current(last), 300);
		return () => clearInterval(beat);
	}, [pricks, stage]);
	// What a wall does as it loses its strength: lightning throws them back at each quarter, the light of the doctrine blinds them once a night.
	const wearWas = React.useRef({ west: 0, east: 0 }), flared = React.useRef(new Set<string>());
	useEffect(() => { if (stage === "away") { flared.current.clear(); setStunned({}); } }, [stage]);
	useEffect(() => {
		const was = wearWas.current;
		wearWas.current = { west: westWear, east: eastWear };
		if (!own || !interactive || stage !== "attack") return;
		for (const side of ["west", "east"] as const) {
			const wear = side === "west" ? westWear : eastWear, gate = boundary[side], out = side === "west" ? -1 : 1, site = frontSite(front.land, side);
			if (!outward[side]) continue;
			if (frontRune(front, side) === "bolt" && wear < 1 && shocks(was[side], wear)) {
				setSweep({ id: campNow(), kind: "gust", x: gate - out * 2, to: gate, ms: 0, reach: SHOCK.reach, cells: SHOCK.cells });
				emitFx({ t: "thunder", x: gate + out * 3 });
				for (const foe of [...foes.values()]) { const x = foe.at(); if (x !== null && (x - gate) * out > -2 && (x - gate) * out <= SHOCK.reach) foe.hurt(foe.kind === "colossus" ? deepBlow(SHOCK.blow, "bolt") : SHOCK.blow); }
			}
			if (holds(front, "flash") && !flared.current.has(site) && flashes(was[side], wear)) {
				flared.current.add(site);
				setStunned(prev => ({ ...prev, [side]: campNow() + FLASH.ms }));
				emitFx({ t: "flare", x: gate + out });
			}
		}
	}, [westWear, eastWear]);
	// The monolith of the fourth island, once its three signs are lit: strokes of lightning on whoever is nearest to the gates.
	const volleys = own && interactive && charged(front) && stage === "attack";
	useEffect(() => {
		if (!volleys) return;
		const strokes = Array.from({ length: VOLLEY.strokes }, (_, i) => setTimeout(() => {
			const near = [...foes.values()].flatMap(foe => { const x = foe.air?.()?.x ?? foe.at(); return x === null ? [] : [{ foe, x, d: Math.min(Math.abs(x - boundary.west), Math.abs(x - boundary.east)) }]; }).sort((a, b) => a.d - b.d).slice(0, VOLLEY.most);
			near.forEach(({ foe, x }, n) => setTimeout(() => { emitFx({ t: "thunder", x }); foe.hurt(foe.kind === "colossus" ? deepBlow(VOLLEY.blow, "bolt") : VOLLEY.blow); }, n * 130));
		}, VOLLEY.first + i * VOLLEY.gap));
		return () => strokes.forEach(clearTimeout);
	}, [volleys, foes]);
	// far thunder over the third island: the clouds light up now and then
	useEffect(() => {
		if (!storm || !interactive || !animate) return;
		let next: number;
		const roll = () => { emitFx({ t: "thunder" }); next = setTimeout(roll, 7000 + Math.random() * 8000); };
		next = setTimeout(roll, 2500);
		return () => clearTimeout(next);
	}, [storm, interactive, animate]);
	// a wall gives way: somebody cries out
	const down = stage === "attack" && (westWear === 1 && !!outward.west ? "west" : eastWear === 1 && !!outward.east ? "east" : null);
	useEffect(() => {
		if (!down || !interactive || !own) return;
		emitFx({ t: "shout", x: boundary[down], who: "alarm" });
	}, [down, interactive, own]);
	// who has been brought down, written into the book in the morning
	const downed = React.useRef(0);
	const slain = React.useCallback(() => { downed.current++; }, []);
	/** a raider in the yard puts his hand into the banker's chest */
	const plunder = React.useCallback(() => {
		if (!latest.current.front.proceeds || cutNow.current) return false;
		latest.current.front = robBank(latest.current.front);
		setFront(prev => count(robBank(prev), { lost: 1 }));
		emitFx({ t: "coinPick", x: SITE.treasury });
		return true;
	}, [setFront]);
	// a breach is held by the men behind it, and it costs them their shields one by one
	const breach = !own || !interactive || stage !== "attack" ? undefined : westWear === 1 && party.west.length ? "west" : eastWear === 1 && party.east.length ? "east" : undefined;
	useEffect(() => {
		if (!breach) return;
		const press = setInterval(() => { if (!cutNow.current) setFront(prev => guardBlow(prev, breach)); }, 1800);
		return () => clearInterval(press);
	}, [breach, setFront]);
	// The engine shoots only when it stands at the wall with a man at it. On the raid at the wall a barrel first, if one is left, then
	// stones, one after the other for as long as there is somebody in its reach; and already at those who are still on their way.
	const lastShot = React.useRef(0);
	useEffect(() => {
		if (!own || !active || !wide || !party.west.length || (stage !== "walk" && stage !== "attack")) return;
		const since = campNow(), target = boundary.west - FIRE_REACH / 2;
		let shots = 0;
		const look = () => {
			const at = campNow(), camp = latest.current.front;
			if (!manned(camp) || !engineReady.current) return;
			const near = placesOf(foes).some(x => x !== null && Math.abs(x - target) < STONE_REACH + 1.5);
			if (!near && ![...foes.values()].some(foe => foe.kind !== "flyer")) return;
			// barrels that a sortie has sent go first, and nobody pays for them; the second waits until the first has burnt down
			const gift = stage === "attack" && supply === "volley" && shots < FREE_BARRELS;
			if (stage === "attack" && shots < 2) { if (at < since + shots * (gift ? BURNS_MS : SECOND_SHOT_MS)) return; }
			else if (!near || at < lastShot.current + SECOND_SHOT_MS || (stage === "walk" && at > since + march - 2600)) return;
			lastShot.current = at;
			if (stage === "attack" && (!shots++ && camp.barrels || gift)) {
				setBurning(at);
				if (!gift) setFront(prev => ({ ...prev, barrels: prev.barrels ? prev.barrels - 1 : prev.barrels }));
				return;
			}
			setStoneShot(at);
			setSweep({ id: at, kind: "stone", x: target, to: target, ms: IMPACT_MS });
		};
		look();
		const watch = setInterval(look, 200);
		return () => clearInterval(watch);
	}, [active, own, wide, stage, party.west.length, boundary.west, foes, setFront, supply]);
	const engineHit = React.useCallback(() => { if (!cutNow.current) setFront(engineBlow); }, [setFront]);
	useEffect(() => {
		if (!burning) return;
		const impact = setTimeout(() => { setIgnited(true); emitFx({ t: "shake", px: 3 }); }, IMPACT_MS);
		const end = setTimeout(() => { setIgnited(false); setBurning(0); }, BURNS_MS - 200);
		return () => { clearTimeout(impact); clearTimeout(end); };
	}, [burning]);
	useEffect(() => {
		if (!active || !wide || !assault) return;
		const next = assault.hits < RIFT_HP ? ASSAULT_MS + (assault.hits + 1) * 2000 : ASSAULT_MS * 2 + 6000;
		const timer = setTimeout(() => {
			const now = campNow();
			setRifts(value => resolveAssault(value, now));
		}, Math.max(0, next + assault.start - campNow()) + 10);
		return () => clearTimeout(timer);
	}, [active, wide, assault, setRifts]);
	/** the first morning of an empty fire: nobody is there to be hired */
	const deserted = own && !campGone(front.land) && !front.tossed?.length && !hireable(front);
	const [atTent, setAtTent] = React.useState(false);
	const house = own && houseStands(front.land);
	/** the vagrants are still there: with the last trees around their fire they are gone, and nobody is hired out of thin air */
	const camped = !own || !campGone(front.land);
	/** where he has stopped of what this island has of its own; the monolith comes before the vagrants beside it */
	const [place, setPlace] = React.useState<Place | null>(null);
	const lastTent = useSharedValue(false);
	// ---- the farmers (constants/Farmers.ts): a scythe is paid for at its stall, and a villager without a trade comes for it by himself
	const [byScythes, setByScythes] = React.useState(false), lastScythes = useSharedValue(false);
	const fieldsOpen = own && !!shop && tier >= FARM_TIER, noScythe = fieldsOpen ? scytheNeeds(front, mill) : null, scythePrice = hirePrice(front, SCYTHE_COST);
	const orderScythe = async () => {
		if (spending.current || noScythe || !manual.value || dir.value || !atScythes(heroX.value)) return;
		spending.current = true;
		try {
			if (!await spend(scythePrice)) return;
			act(prev => buyScythe(prev, mill));
			shop?.sound?.("woodHit");
		} finally { spending.current = false; }
	};
	// the book of the farmers is opened once for every campaign, and read again when a farm changes
	useEffect(() => { if (own && shop && interactive && !front.defeated) setFront(prev => settleFolk(settleFarmers(prev, mill), levels)); }, [own, !!shop, interactive, front.defeated, !front.farmers, !front.folk, land.built, land.manor, mill, setFront]);
	// Bows and hammers hang inside the camp walls so villagers claim them day or night; scythes wait for daylight (farms lie outside)
	const dayForTools = stage === "away" && !nightfall;
	const calling = own && !!shop && interactive && !!front.spare && !front.sailing && (!!front.rack || (!!front.scythes && dayForTools));
	useEffect(() => {
		if (!calling) return;
		const call = setInterval(() => setFront(prev => { const now = campNow(); return freeHands(prev, now) ? takeTool(prev, levels, mill, now, dayForTools) : prev; }), 900);
		return () => clearInterval(call);
	}, [calling, dayForTools, levels, mill, setFront]);
	// whoever has reached the rack is an archer or a builder from then on
	const fetching = own && interactive ? front.taking : undefined;
	useEffect(() => {
		if (!fetching?.length) return;
		const there = setTimeout(() => setFront(prev => settleTools(prev, levels, campNow())), Math.max(0, Math.min(...fetching.map(it => it.since + fetchMs(it.tool))) - campNow()) + 20);
		return () => clearTimeout(there);
	}, [fetching, levels, setFront]);
	const unscythe = React.useCallback((id: number, how: "villager" | "vagrant" | "taken") => { if (!cutNow.current) setFront(prev => loseScythe(prev, mill, id, how)); }, [mill, setFront]);
	// ---- before the hall a squad can be sent over to the other flank (constants/Shift.ts)
	const [shiftTo, setShiftTo] = React.useState<Flank | null>(null);
	const lastShift = useSharedValue<Flank | null>(null);
	const shifting = own && interactive && !!shiftTo && tier >= 2 && stage === "away" && !front.sailing && !front.bomb && shiftIndex(front, shiftTo) >= 0;
	const sendOver = async (to: Flank) => {
		if (spending.current || !shifting || dir.value || shiftAt(heroX.value) !== to) return;
		spending.current = true;
		try {
			if (!await spend(SHIFT_COINS)) return;
			act(prev => shiftSquad(prev, to));
			emitFx({ t: "shout", x: heroX.value, who: "archers" });
		} finally { spending.current = false; }
	};
	// ---- the guest of the day (constants/Guests.ts)
	const [guest, setGuest] = React.useState<Guest | null>(null), [byGuest, setByGuest] = React.useState(false);
	const lastGuest = useSharedValue(false), guestX = guest ? GUEST_X[guest] : -999;
	const dealing = own && interactive && byGuest && stage === "away" && (guest === "trader" ? canTrade(front) : guest === "minstrel" && canSing(front));
	const dealPrice = guest === "trader" ? TRADER_COINS : SONG_COINS;
	const deal = async () => {
		if (spending.current || !dealing || dir.value) return;
		spending.current = true;
		try {
			if (!await spend(dealPrice)) return;
			const rune = guestHere(front)?.rune;
			act(guest === "trader" ? buyShard : orderSong);
			emitFx(guest === "trader" && rune ? { t: "rune", kind: rune, x: heroX.value, up: 3, set: true } : { t: "bless", x: heroX.value });
		} finally { spending.current = false; }
	};
	/** the scout tells his news once he has caught his breath, and again to whoever stops beside him */
	const news = own && interactive && guest === "scout" && stage === "away" ? tidings(front) : null, [newsAt, setNews] = React.useState(0);
	const hasNews = !!news;
	useEffect(() => {
		if (!hasNews) { setNews(0); return; }
		setNews(campNow());
		const over = setTimeout(() => setNews(0), 9000);
		return () => clearTimeout(over);
	}, [hasNews, byGuest]);
	const pick = React.useCallback((x: number) => act(prev => pickCoin(prev, x, campNow())), [setRifts]);
	const lastRift = useSharedValue<Flank | null>(null);
	// ---- what an island has of its own (constants/Isles.ts)
	const places = React.useMemo(() => own && !!shop ? placesOn(front) : [], [own, !!shop, front.island]);
	/** he is near the crypt */
	const [haunted, setHaunted] = React.useState(false);
	const lastPlace = useSharedValue<Place | null>(null), wasHaunted = useSharedValue(false);
	/** those whom the first blow has thrown out of the crypt */
	const [pack, setPack] = React.useState<number>();
	/** a nest of the crypt within reach of a blow at `x`, whoever of the riders strikes it */
	const nestAt = (x: number) => own && cursed(front) && stage === "away" && places.some(it => it.id === "crypt" && Math.abs(it.x - x) < it.reach);
	const nestNear = haunted && own && cursed(front) && stage === "away";
	const canSwing = nestNear || pack !== undefined || !!front.bomb || !!front.chase || stage === "walk" || stage === "attack" || !!atRift;
	const [swinging, setSwinging] = React.useState(false);
	const swings = React.useRef(0);
	const immuneUntil = React.useRef(0);
	const [settling, setSettling] = React.useState(false);
	const latest = React.useRef({ shop, interactive, swinging, front });
	latest.current = { shop, interactive, swinging, front };
	const contact = React.useCallback(async (x: number, side: Flank, who?: Attack) => {
		const view = latest.current;
		const market = view.shop;
		// another rider: a coin of his own purse falls on the road, and with none left his crown
		if (who?.peer !== undefined) {
			if (!hosting?.village || cutNow.current || view.front.defeated || view.front.sailing) return;
			const rich = hosting.village.coinsOf(who.peer) > 0, coin = rich && !!await hosting.asRider(who.peer, () => market?.hire?.(1));
			if (!rich) hosting.village.unseat(who.peer, who.land ?? x);
			hosting.strikeGuest(who.peer, x, coin);
			return coin;
		}
		if (cutNow.current || !market?.defeat || !view.interactive || !manual.value || view.swinging || (view.front.chase && occupied(view.front.chase)) || view.front.defeated || view.front.sailing || view.front.bomb || spending.current || campNow() < immuneUntil.current || view.front.landed! + LANDING_MS > campNow()) return;
		if (Math.abs(heroX.value - x) > armOf(who?.kind) || (Platform.OS === "web" && typeof document !== "undefined" && document.hidden)) return;
		spending.current = true;
		immuneUntil.current = campNow() + SAFE_MS - 60;
		try {
			const coins = market.coins;
			if (coins > 0 && !await market.hire?.(1)) return false;
			// while there are other crowns in the village his falls on the road; the last of them is run off with, and the village with it
			if (coins < 1 && hosting && (hosting.bare || hosting.crowns > 0)) {
				if (hosting.village?.unseat(hosting.seat, who?.land ?? x)) { jolt(heroX.value < x ? -1 : 1); market.sound?.("woodHit"); }
				return false;
			}
			const chase = { now: campNow(), rider: heroX.value, from: x, coins, who };
			market.sound?.("woodHit");
			// one thief is told of at a time: the next coin just falls on the road (LitterContext)
			if (coins > 0 && latest.current.front.chase) return true;
			setFront(prev => (prev.chase && occupied(prev.chase)) || prev.defeated ? prev : { ...prev, chase: newChase({ ...chase, portal: portalX(prev, side) }) });
			return false;
		} finally {
			spending.current = false;
		}
	}, [setFront, heroX, manual, hosting]);
	useEffect(() => {
		const chase = front.chase;
		if (!interactive || !chase || chase.paused !== undefined) return;
		const finish = chaseEnd(chase);
		const timer = setTimeout(() => {
			if (latest.current.front.chase !== chase || !latest.current.interactive) return;
			setFront(prev => resolveChase(prev, Math.max(campNow(), finish)));
			if (chaseLoses(chase)) {
				setSettling(true);
				void latest.current.shop?.defeat?.().finally(() => setSettling(false));
			}
		}, Math.max(0, finish - campNow()) + 20);
		return () => clearTimeout(timer);
	}, [interactive, front.chase, setFront]);
	// The button shows only while a blow would land: on a raider, on the thief, on a portal that still stands. The space bar swings all night long.
	const [foeNear, setFoeNear] = React.useState(false);
	useEffect(() => {
		if (!interactive || !canSwing) { setFoeNear(false); return; }
		const look = setInterval(() => {
			const { chase } = latest.current.front;
			const thief = chase && !chase.slain && chase.paused === undefined ? thiefAt(chase, campNow() - chase.start).x : null;
			setFoeNear(was => foeInReach([thief, ...placesOf(foes)], heroX.value, was));
		}, 100);
		return () => clearInterval(look);
	}, [interactive, canSwing, foes, heroX]);
	const atPortal = !front.chase && !!atRift;
	const canStrike = foeNear || atPortal || nestNear;
	const hitNest = React.useCallback((blow: number) => {
		const x = cryptX(front.island), next = strikeNest(front, blow);
		if (next === front) return;
		const burst = nestsLeft(next) < nestsLeft(front);
		emitFx({ t: "riftHit", x });
		emitFx({ t: "curse", x, up: 3, loud: burst });
		// the first blow wakes it: they pour out, and a knight sets out after his king
		if (front.crypt === undefined) setPack(campNow());
		act(prev => { const struck = strikeNest(prev, blow); return prev.crypt === undefined ? sendToCrypt(struck, campNow()) : struck; });
	}, [front, setFront]);
	// the last nest is gone: the light comes back into the wood, and the healer pitches his tent
	const wasCursed = React.useRef(cursed(front)), [freed, setFreed] = React.useState(false);
	useEffect(() => {
		const was = wasCursed.current;
		wasCursed.current = own && cursed(front);
		if (!was || !own || !interactive || !healerHere(front)) return;
		emitFx({ t: "bless", x: cryptX(front.island) });
		emitFx({ t: "built", x: healerX });
		setFreed(true);
		const told = setTimeout(() => setFreed(false), 6500);
		return () => clearTimeout(told);
	}, [front.crypt, front.island]);
	const swing = React.useCallback(() => {
		if (swinging || !canSwing) return;
		swings.current++;
		if (visiting) {
			visiting.strike(heroX.value);
			shop?.sound?.("woodHit");
			setSwinging(true);
			return;
		}
		strikeAt.current(heroX.value);
		shop?.sound?.("woodHit");
		setSwinging(true);
	}, [canSwing, swinging, shop, heroX, visiting]);
	const strikeAt = React.useRef<(x: number) => void>(() => undefined);
	strikeAt.current = x => {
		if (front.chase) {
			const next = resolveChase(front, campNow(), x);
			if (next !== front && !next.defeated) setFront(next);
		} else if (manual.value && portals.some(p => p.next && p.open && Math.abs(p.x - x) <= 9)) {
			const now = campNow();
			setRifts(previous => damageFront(previous, x, now));
		}
		const found = swordFinds(foes, x);
		for (const foe of found) foe.hurt(1);
		// a nest only when nobody stands between it and his sword
		if (nestAt(x) && !found.length) hitNest(1);
	};
	useEffect(() => {
		if (!hosting) return;
		hosting.onStrike = x => strikeAt.current(x);
		return () => { hosting.onStrike = null; };
	}, [hosting]);
	const reported = React.useRef<{ dusk: boolean; wrath: boolean; uncrowned: boolean; hero?: HeroWear; steed: string | 0; eating: boolean }>({ dusk: false, wrath: false, uncrowned: false, hero, steed: 0, eating: false });
	useEffect(() => {
		if (!coop || !interactive) return;
		coop.report = () => {
			const now = reported.current;
			const rider = { x: seenX(heroX.value), g: gallop.value ? 1 as const : 0 as const, e: now.eating ? 1 as const : 0 as const, s: swings.current, u: now.uncrowned ? 1 as const : 0 as const, wear: now.hero ?? null, steed: now.steed };
			if (coop.role === "guest") return { rider };
			const seen: FoeSeen[] = [...foes].flatMap(([id, foe]) => {
				const air = foe.air?.(), x = air?.x ?? foe.at(), look = foe.look?.();
				return x === null || x === undefined || !look ? [] : [[id, foe.kind, seenX(x), seenX(air?.h ?? look[3]), look[0], look[1], look[2]] as FoeSeen];
			});
			// the one who runs with a coin or the crown is no longer among them
			const chase = latest.current.front.chase;
			if (chase && !chase.slain && chase.kind && chase.paused === undefined) {
				const thief = thiefAt(chase, campNow() - chase.start);
				seen.push(["thief", chase.kind, seenX(thief.x), 0, thief.face < 0 ? -1 : 1, thief.phase === "run" ? "loot" : "walk", 0]);
			}
			return { rider, hour: { stage: hour.current.stage, since: hour.current.since, dusk: now.dusk, wrath: now.wrath }, foes: seen };
		};
		return () => { coop.report = null; };
	}, [coop, interactive, heroX, foes]);
	useEffect(() => {
		if (!visiting) return;
		visiting.onHit = (x, coin) => {
			jolt(heroX.value < x ? -1 : 1);
			latest.current.shop?.sound?.("woodHit");
			if (coin) emitFx({ t: "coinBounce", x: heroX.value, vel: 1 });
		};
		return () => { visiting.onHit = null; };
	}, [visiting, heroX]);
	// Match the first bow release. Keep the latest callback without restarting
	// the timer when a purchase or an audio setting changes.
	const sound = React.useRef(shop?.sound);
	sound.current = shop?.sound;
	const canShoot = levels.wall > 0 && bows > 0 && !!lair;
	useEffect(() => {
		// the renderer hears every bow by itself
		if (engine || !interactive || stage !== "attack" || !canShoot) return;
		const release = setTimeout(() => sound.current?.("bowLoose"), 1050);
		return () => clearTimeout(release);
	}, [engine, stage, interactive, canShoot]);
	useEffect(() => {
		if (!swinging) return;
		const done = setTimeout(() => setSwinging(false), SWING_MS);
		return () => clearTimeout(done);
	}, [swinging]);

	// The hour and the place of the rider are kept for whoever opens this camp next: the small window, the full screen, a new start.
	const hour = React.useRef<{ stage: GreedStage; since: number; /** the revenge for a portal is on: ms of the day it broke into */ broken?: number }>({ stage: "away", since: 0 });
	/** seconds of the day that were over when this scene took the clock */
	const [gone, setGone] = React.useState(0);
	useEffect(() => {
		if (!interactive || !own || !shop || visiting) return;
		const keep = () => {
			const { stage: now, since, broken } = hour.current, live = latest.current.front;
			if (!since || live.sailing || live.defeated) return;
			const night = broken === undefined && (now === "walk" || now === "attack");
			const stay = { x: Math.round(heroX.value * 10) / 10, island: islandNumber(live.island), day: live.days ?? 0, ms: broken ?? (now === "away" ? campNow() - since : 0), ...(night ? { night } : {}) };
			const was = jotai.get(stayAtom);
			if (was && was.x === stay.x && was.day === stay.day && was.island === stay.island && !!was.night === night && Math.abs(was.ms - stay.ms) < 900) return;
			jotai.set(stayAtom, stay);
		};
		const tick = setInterval(keep, 1000), stop = onFlush(keep);
		return () => { clearInterval(tick); stop(); keep(); };
	}, [interactive, own, !!shop, heroX, jotai]);
	// Advance only the foreground raid clock. A night lasts until the last of them is down, or until the morning finds the rest.
	const avenge = React.useRef<() => void>(undefined);
	useEffect(() => {
		if (!interactive) return;
		if (visiting) {
			// the hour is the host's: his scene says what it is, and this one only follows
			let told = "";
			const look = () => {
				const now = visiting.hour, text = JSON.stringify(now);
				if (!now || text === told) return;
				told = text;
				hour.current = { stage: now.stage, since: now.since };
				setStage(now.stage);
				// the sun stands where it stands for him
				setGone(now.stage === "away" ? Math.max(0, (campNow() - now.since) / 1000) : 0);
				setDusk(now.dusk);
				setWrath(now.wrath);
			};
			look();
			return visiting.subscribe(look);
		}
		const kept = own ? leftHere() : null;
		let end = 0, dayLeft = DAY_MS - (kept?.ms ?? 0), revenge = false, now: GreedStage = "away";
		/** the portals that had fallen when the revenge set out */
		let ruins: typeof front.fallen = {};
		const paused = () => (revenge ? { broken: DAY_MS - dayLeft } : {});
		// the scene stood behind the full screen: its rider goes to where he was left there
		if (kept && !placed) heroX.value = kept.x;
		setGone((kept?.ms ?? 0) / 1000);
		hour.current = { stage: "away", since: campNow() - (kept?.ms ?? 0) };
		let timer: number, bell: number | undefined, watch: number | undefined, calm = 0;
		const tonight = (): Moon => revenge ? "wrath" : moonForNight((own ? latest.current.front.days ?? 0 : 0) + 1);
		const enter = (stage: GreedStage, ms: number, then: () => void) => {
			now = stage;
			clearTimeout(timer);
			clearTimeout(bell);
			clearInterval(watch);
			setDusk(false);
			setStage(stage);
			timer = setTimeout(then, Math.max(50, ms));
			end = campNow() + ms;
		};
		const day = () => {
			revenge = false;
			setWrath(false);
			setGone((DAY_MS - dayLeft) / 1000);
			enter("away", dayLeft, walk);
			hour.current = { stage: "away", since: campNow() - (DAY_MS - dayLeft) };
			bell = setTimeout(() => {
				setDusk(true);
			}, Math.max(0, dayLeft - DUSK_MS));
			// a portal broken in the night is avenged as soon as it is light
			if (own && latest.current.front.wrath) timer = (clearTimeout(timer), setTimeout(() => avenge.current?.(), 2500));
		};
		const walk = () => {
			enter("walk", (own ? marchOf(latest.current.front) : MARCH_MS) + (revenge ? WRATH_WAKES_MS : 0), attack);
			hour.current = { stage: "walk", since: campNow(), ...paused() };
		};
		const attack = () => {
			let pastDawn = false;
			const lingering = () => {
				for (const f of foes.values()) if (f.kind === "flyer" || f.kind === "brute") return true;
				return false;
			};
			// In KTC, Floaters (flyers) and Breeders (brutes) do not retreat at sunrise: keep the battle live until they fall (with a safety cap).
			const onDawn = () => {
				if (!lingering()) { die(); return; }
				pastDawn = true;
				clearTimeout(timer);
				end = campNow() + 25000;
				timer = setTimeout(die, 25000);
			};
			enter("attack", RAID_MS[tonight()], onDawn);
			hour.current = { stage: "attack", since: campNow(), ...paused() };
			calm = 0;
			// nobody is left before the walls nor on the way home: why wait
			watch = setInterval(() => {
				if (pastDawn) { if (!lingering()) die(); return; }
				calm = foes.size ? 0 : calm + 200;
				if (calm >= CALM_MS) die();
			}, 200);
		};
		const die = () => {
			const slainNow = downed.current, avenged = revenge, truce = tonight() === "rest";
			downed.current = 0;
			enter("die", 1800, day);
			hour.current = { stage: "die", since: campNow(), ...paused() };
			const time = campNow(), begun = ruins;
			if (own) setFront(prev => {
				if (prev.defeated) return prev;
				const told = slainNow ? count(prev, { slain: slainNow }) : prev;
				// one more portal has been broken while they fought: its own revenge is still to come
				if (avenged) return begun.west === prev.fallen.west && begun.east === prev.fallen.east ? { ...told, wrath: undefined } : told;
				return newMorning({ ...spendSupply(settleAtDawn(told), truce), days: (prev.days ?? 0) + 1 });
			});
			else setVisitDay(n => n + 1);
			if (!revenge) dayLeft = DAY_MS;
		};
		// the raid goes on from a broken wall to the next one: the night waits for it
		extend.current = ms => {
			if (campNow() + ms <= end) return;
			clearTimeout(timer);
			end = campNow() + ms;
			timer = setTimeout(die, ms);
		};
		// Those behind a broken portal do not wait for the night: the sky goes dark at once, and the day is taken up again after them.
		avenge.current = () => {
			if (now !== "away" || revenge) return;
			dayLeft = Math.max(DUSK_MS + 6000, Math.min(DAY_MS, DAY_MS - (campNow() - hour.current.since)));
			revenge = true;
			ruins = latest.current.front.fallen;
			setWrath(true);
			walk();
		};
		// left in the night: the night comes again from its beginning, and a revenge that is due waits for its morning
		if (kept?.night) { dayLeft = DAY_MS; walk(); }
		else if (own && latest.current.front.wrath) avenge.current();
		else day();
		return () => { clearTimeout(timer); clearTimeout(bell); clearInterval(watch); setDusk(false); setWrath(false); extend.current = avenge.current = undefined; };
		// every new shore begins with a morning
	}, [interactive, own, own ? front.island : 0, setFront]);
	useEffect(() => { if (own && front.wrath) avenge.current?.(); }, [own, front.wrath]);
	const dusk = nightfall && moon !== "rest" && !!lair;
	useEffect(()=>{
    if(stage==="walk"||dusk) setSide(leading==="west"?"left":"right");
  },[stage,leading,dusk]);
	useEffect(() => { if (nightfall && interactive) emitFx({ t: "duskBell" }); }, [nightfall, interactive]);
  // you take the reins: hold the left or the right of the scene (or the arrow keys) to ride, then stop at the selected post
	const ride = useSharedValue(freshRide());
	const localMount = own && !visiting && (!!front.mounted||!!front.steed);
 const steed=localMount ? front.steed??island.mount : hero?.legend === "none" ? hero.mount : "chestnut";
	const mountBefore = React.useRef(steed);
	useEffect(() => {
		if (mountBefore.current === steed) return;
		mountBefore.current = steed;
		if (!interactive) return;
		if (steed === "griffin") emitFx({ t: "wingBeat", x: heroX.value, dir: 1 });
		else emitFx({ t: steed === "wolf" || steed === "crocodile" ? "growl" : "neigh", x: heroX.value });
	}, [steed, interactive, heroX]);
	const mourned = wide && raids && lively !== false && (lost || ending === "plate");
	const reigned = React.useRef(false);
	useEffect(() => {
		if (mourned && reigned.current) emitFx({ t: "defeat" });
		reigned.current = !mourned && !lost;
	}, [mourned, lost]);
	// The morning: yesterday's number comes up over the camp, the bell rings and it turns into today's. Coming in shows today's alone.
	const previousDay = React.useRef<number | null>(null);
	const [dawn, setDawn] = React.useState<DawnMoment | null>(null);
	useEffect(() => {
		if (!interactive) return;
		const before = previousDay.current;
		previousDay.current = cycle;
		if (before === cycle) return;
		const morning = before !== null && before < cycle;
		const moment = { from: morning ? roman(Math.min(3999, before + 1)) : null, to: roman(Math.min(3999, cycle + 1)), start: campNow() };
		setDawn(moment);
		const bell = morning ? setTimeout(() => latest.current.shop?.sound?.("dawnBell"), animate ? DAWN.bell : 0) : undefined;
		const over = setTimeout(() => setDawn(null), dawnLength(moment, !animate));
		return () => { clearTimeout(bell); clearTimeout(over); setDawn(null); };
	}, [cycle, interactive, animate]);
 useEffect(()=>{
  if(interactive&&front.dog&&(stage==="walk"||dusk)&&lair)latest.current.shop?.sound?.("dogBark");
 },[interactive,front.dog,stage,dusk]);
 useEffect(()=>{
  if(!interactive||!front.loaves?.length)return;
  // whoever smelt the first of them is there by now
  const timer=setTimeout(()=>setFront(f=>eatLoaves(f,campNow())),Math.max(0,Math.min(...front.loaves)+LOAF_MS-campNow())+20);
  return ()=>clearTimeout(timer);
 },[front.loaves,interactive,setFront]);
	const [trader, setTrader] = React.useState(false);
	const pour = React.useCallback(() => setFront(pourGoods), [setFront]);
	const horn = React.useCallback((at: Flank) => emitFx({ t: "horn", x: boundary[at] }), [boundary.west, boundary.east]);
	const nightRide = dark || stage !== "away";
	const stats = React.useMemo(() => rideStats(steed, nightRide), [steed, nightRide]);
	const velocity = useSharedValue(0);
	const lead = useSharedValue(0);
	const heading = useSharedValue<1 | -1>(1);
	// Ride beside the escort. A direction press cancels the route, leaving the crew on duty.
	const navigate = React.useCallback((destination: number, duration?: number, thrownBack = false) => {
		cancelAnimation(heroX);
		manual.value = 1;
		dir.value = velocity.value = lead.value = 0;
		gallop.value = 1;
		const ms = duration ?? Math.abs(heroX.value - destination) * 1000 / HERO_RUN;
		heroX.value = withTiming(destination, {duration: ms, easing: thrownBack ? Easing.out(Easing.quad) : Easing.linear}, finished => {
			if (finished) gallop.value = 0;
		});
	}, [manual, heroX, dir, velocity, lead, gallop]);
	/** the tentacle by the pier has caught him: he flies back towards the village and keeps his coins */
	const thrown = React.useCallback((to: number, ms: number) => { heading.value = 1; heroSafe.value = Math.max(heroSafe.value, campNow() + 900); emitFx({ t: "snort", x: heroX.value }); navigate(to, ms, true); }, [navigate, heroX, heading]);
	const shift = useSharedValue(false);
	const doubleTap = useSharedValue(false);
	const lastTap = React.useRef({ time: 0, dir: 0 });
	// Stopped on the grass a tired mount lowers his head, and is fresh again in a moment
	const [eating, setEating] = React.useState(false);
	reported.current = { dusk: nightfall, wrath, uncrowned: !!front.chase?.crown || !!coop?.bare, hero, steed: localMount ? steed : 0, eating };
	const meal = useSharedValue(0), head = useSharedValue(false), stood = useSharedValue(0);
	const grazes = canGraze(steed, season === "winter");
	/** a unicorn eats once a day even when he is not tired: that is where his coins come from */
	const craving = steed === "unicorn" && own && season !== "winter" && stage === "away" && front.grazed !== (front.days ?? 0);
	const pasture = React.useMemo(() => [Math.max(boundary.west, VILLAGE[0]), Math.min(boundary.east, VILLAGE[1])] as const, [boundary.west, boundary.east]);
	// one blow that sweeps the road: a bolt of the ballista, or a beat of the griffin's wings
	const [sweep, setSweep] = React.useState<Sweep | null>(null);
	const [flap, setFlap] = React.useState(0);
	// what this mount can do at the press of a button (constants/MountPowers.ts), and when it last did
	const power = interactive ? POWERS[steed]?.kind : undefined;
	const [ready, setReady] = React.useState(false);
	const usedPower = React.useRef(0);
	const [breath, setBreath] = React.useState<Sweep | null>(null);
	const wasAt = useSharedValue(heroX.value);
	/** the squad on the march, when it is near enough to be shielded */
	const squadNear = React.useCallback((x: number) => !!front.assault?.squad && Math.abs(squadPosition(front.assault, campNow()) - x) <= AEGIS_REACH, [front.assault]);
	// at any hour, in a fight or out of it: he only has to be rested
	useEffect(() => {
		if (!power) { setReady(false); return; }
		const look = setInterval(() => setReady(powerReady(steed, usedPower.current, ride.value, campNow())), 120);
		return () => clearInterval(look);
	}, [power, steed, ride]);
	const aegisNow = React.useRef<Aegis | null>(null);
	const [aegis, setAegis] = React.useState<Aegis | null>(null);
	useEffect(() => {
		if (!aegis) return;
		const over = setTimeout(() => { aegisNow.current = null; setAegis(null); }, aegis.until - campNow());
		return () => clearTimeout(over);
	}, [aegis]);
	const usePower = React.useCallback(() => {
		const id = campNow(), x = heroX.value;
		if (!power || !powerReady(steed, usedPower.current, ride.value, id)) return;
		usedPower.current = id;
		ride.value = { ...ride.value, stamina: ride.value.stamina - POWERS[steed]!.stamina };
		setReady(false);
		if (power === "gust") {
			setFlap(id);
		} else if (power === "aegis") heroSafe.value = Math.max(heroSafe.value, id + AEGIS_MS); // the rider is under it as well
		wield.current(power, x, heading.value);
		coop?.cast({ power, x, to: x, way: heading.value });
	}, [power, steed, ride, heroX, heading, coop]);
	/** What the power of a mount does to the world, whoever of the riders sits on it. */
	const wield = React.useRef<(power: "gust" | "aegis" | "breath", x: number, way: 1 | -1) => void>(() => undefined);
	wield.current = (power, x, way) => {
		const id = campNow();
		if (power === "gust") {
			setSweep({ id, kind: "gust", x, to: x, ms: 0 });
			emitFx({ t: "wingBeat", x, dir: 1 });
			emitFx({ t: "wingBeat", x, dir: -1 });
		} else if (power === "aegis") {
			const shield = { id, x, until: id + AEGIS_MS, squad: squadNear(x) };
			aegisNow.current = shield;
			setAegis(shield);
			emitFx({ t: "aegis", x });
		} else {
			const sweep: Sweep = { id, kind: "fire", x: x + way * 3.4, to: x + way * BREATH_REACH, ms: BREATH_MS };
			setSweep(sweep);
			setBreath(sweep);
			emitFx({ t: "breath", x: sweep.x, toX: sweep.to, ms: sweep.ms });
		}
	};
	// The skill of the rider himself (constants/HeroSkill.ts): it stays his on whatever beast he rides.
	const skill = React.useMemo(() => own ? rhythmSkill(front, isleSkill(front, skillOf(hero?.legend))) : skillOf(hero?.legend), [own, front.doctrines, front.island, hero?.legend]);
	const skilled = own && interactive && !!shop && !front.sailing && !landing && !staged && !mapOpen;
	const [charge, setCharge] = React.useState(1);
	useEffect(() => {
		if (!skilled) return;
		const look = () => setCharge(Math.floor(chargeAt(visiting ? visiting.charge : front.skill, skill, campNow()) * RIM_STEPS) / RIM_STEPS);
		look();
		const watch = setInterval(look, 200);
		return () => clearInterval(watch);
	}, [skilled, front.skill, skill, visiting]);
	const lastCast = React.useRef(0);
	const castSkill = React.useCallback(() => {
		const now = campNow(), x = heroX.value;
		if (!skilled || now < lastCast.current + 500 || !skillReady(visiting ? visiting.charge : latest.current.front.skill, skill, now)) return;
		lastCast.current = now;
		const to = skill.kind === "shade" ? Math.max(RIDER_WEST + inset + 6, Math.min(WORLD_W - CAMERA_MARGIN - 6 - inset, x + heading.value * skill.reach)) : x;
		// of several riders each waits for his own
		if (visiting) visiting.charge = spendSkill({ ...latest.current.front, skill: visiting.charge }, skill, now).skill;
		else setFront(prev => spendSkill(prev, skill, now));
		unleash.current(skill, x, to);
		coop?.cast({ skill, x, to, way: heading.value });
		if (skill.kind === "cry") setTimeout(() => emitFx({ t: "shout", x: heroX.value, who: "rider" }), 240); // his own voice after the horn
		else if (skill.kind === "shade") { heroSafe.value = Math.max(heroSafe.value, now + SHADE_SAFE_MS); navigate(to, SHADE_MS); }
	}, [skilled, skill, heroX, heading, inset, setFront, navigate, visiting, coop]);
	/** What a skill does to the world, whoever of the riders has it. */
	const unleash = React.useRef<(skill: Skill, x: number, to: number) => void>(() => undefined);
	unleash.current = (skill, x, to) => {
		const now = campNow();
		setSpell(castSpell(skill, x, to, now));
		emitFx({ t: "skill", kind: skill.kind, x, toX: to, ms: skill.lasts });
		if (nestAt(x)) hitNest(3);
		if (skill.kind === "cry") {
			setSweep({ id: now, kind: "gust", x, to: x, ms: 0, ...PUSH });
			// and the wall answers him
			setTimeout(() => emitFx({ t: "shout", x: Math.abs(x - boundary.west) < Math.abs(x - boundary.east) ? boundary.west + 8 : boundary.east - 8, who: "archers" }), 1050);
		}
		else if (skill.kind === "dawn") wound({ west: -DAWN_MENDS * (wounds.west ?? 0), east: -DAWN_MENDS * (wounds.east ?? 0) });
	};
	useEffect(() => {
		if (!coop) return;
		coop.onCast = ({ skill, power, x, to, way }, seat) => {
			if (skill) unleash.current(skill, x, to);
			if (power) wield.current(power, x, way);
			const safe = skill?.kind === "shade" ? SHADE_SAFE_MS : power === "aegis" ? AEGIS_MS : 0;
			if (safe) setPeer(peersSafe, seat, Math.max(peersSafe.value[seat], campNow() + safe));
		};
		return () => { coop.onCast = null; };
	}, [coop]);
	// what it does to the raiders, for as long as it lasts
	useEffect(() => {
		if (!spell) return;
		const bitten = new Map<string, number>();
		const bite = () => {
			const now = campNow();
			for (const [key, foe] of [...foes]) {
				const x = foe.at(), blow = x === null ? 0 : spellBite(spell, foe.kind, x, now, bitten.get(key));
				if (blow) { bitten.set(key, now); foe.hurt(blow); }
			}
		};
		bite();
		const watch = setInterval(bite, 90), over = setTimeout(() => setSpell(null), Math.max(0, spell.until - campNow()));
		return () => { clearInterval(watch); clearTimeout(over); };
	}, [spell, foes]);
	// ---- the runes of the blocks (constants/Runes.ts): what stands before him and would take one of his shards
	const runeSite: RuneSite | null = !own || !shop ? null : lot === "mill" ? mill > 0 ? "mill" : null : lot && !isDistrict(lot) ? stands[lot] > 0 && !workAt(front, lot) ? lot : null
		: plots[plot]?.type === "farm" && land.built & (1 << plot) ? ("p" + plot) as RuneSite : null;
	const runesHere = runeSite && skilled && !foeNear ? runesFor(front, runeSite) : NO_RUNES;
	const inlay = (rune: Rune) => {
		if (!runeSite || !runesHere.includes(rune)) return;
		act(prev => setRune(prev, runeSite, rune));
		emitFx({ t: "rune", kind: rune, x: heroX.value, up: 3, set: true });
	};
	// two runes that answer one another: an arc between them, and a page of the chronicle (constants/Resonance.ts)
	const chords = { west: own ? resonanceAt(front, "west") : undefined, east: own ? resonanceAt(front, "east") : undefined };
	const [chord, setChord] = React.useState<{ id: Resonance; at: number } | null>(null), heard = React.useRef(chords);
	useEffect(() => {
		const was = heard.current;
		heard.current = chords;
		if (!interactive || !own) return;
		for (const side of ["west", "east"] as const) {
			const id = chords[side];
			if (!id || id === was[side]) continue;
			const wall = boundary[side], tower = siteX(nearTower(front.land, side), inner), kinds = front.runes!;
			emitFx({ t: "arc", x: tower, toX: wall });
			emitFx({ t: "rune", kind: kinds[frontSite(front.land, side)]!.kind, x: wall, up: 5, set: true });
			emitFx({ t: "rune", kind: kinds[nearTower(front.land, side)]!.kind, x: tower, up: 5, set: true });
			setChord({ id, at: campNow() });
		}
	}, [chords.west, chords.east, interactive, own]);
	useEffect(() => {
		if (!chord) return;
		const over = setTimeout(() => setChord(null), 7000);
		return () => clearTimeout(over);
	}, [chord]);
	// the chronicle is kept while he plays: what he has touched is read off the save, whom he has met off the raid
	useEffect(() => { if (own && interactive) setFront(backfill); }, [own, interactive, front.shards, front.runes, front.doctrines, front.edict, front.guides, front.passenger, front.resting, front.altar, front.monolith, front.crypt, front.dock, front.beacon, front.colossus, front.island, front.land?.built, setFront]);
	useEffect(() => { if (own && interactive && raidStage === "attack") setFront(prev => learn(prev, ...[...party.west, ...party.east].map(kind => "foe:" + kind))); }, [own, interactive, raidStage, setFront]);
	const clock = useFrameCallback((frame) => {
		if (Math.abs(heroX.value - wasAt.value) > .002) heading.value = heroX.value > wasAt.value ? 1 : -1;
		wasAt.value = heroX.value;
		const location = manual.value && !dir.value && !velocity.value ? landmark(heroX.value, inset, afloat) : null;
		if (location !== lastSpot.value) {
			lastSpot.value = location;
			runOnJS(setSpot)(location);
		}
		const parcel = manual.value && !velocity.value && !dir.value ? plotAt(heroX.value) : -1;
		if(parcel !== lastPlot.value) {
			lastPlot.value = parcel;
			runOnJS(setPlot)(parcel);
		}
		let tree = -1, by = TREE_REACH;
		if (manual.value && !velocity.value && !dir.value) for (const it of brink) {
			const away = Math.abs(heroX.value - it.x);
			if (away < by) { tree = it.tree; by = away; }
		}
		if (tree !== lastTrunk.value) { lastTrunk.value = tree; runOnJS(setTrunk)(tree); }
		let ground: Lot | null = null, close = SITE_REACH;
		if (manual.value && !velocity.value && !dir.value) for (const it of lots) {
			const away = Math.abs(heroX.value - it.x);
			if (away < close) { ground = it.id; close = away; }
		}
		if (ground !== lastLot.value) {
			lastLot.value = ground;
			runOnJS(setLot)(ground);
		}
		const beside = restsAt !== undefined && manual.value && !velocity.value && !dir.value && Math.abs(heroX.value - restsAt) < 2.6 ? restsAt : -999;
		if (beside !== lastRest.value) {
			lastRest.value = beside;
			runOnJS(setRestX)(beside);
		}
		const service = manual.value && !velocity.value && !dir.value ? stationAt(heroX.value, stations) : null;
		if (service !== previousSlot.value) {
			previousSlot.value = service;
			runOnJS(setSlot)(service);
		}
		const tent = !!manual.value && !dir.value && !velocity.value && nearTent(heroX.value, house, camped);
		if (tent !== lastTent.value) {
			lastTent.value = tent;
			runOnJS(setAtTent)(tent);
		}
		const rack = !!manual.value && !dir.value && !velocity.value && atScythes(heroX.value);
		if (rack !== lastScythes.value) { lastScythes.value = rack; runOnJS(setByScythes)(rack); }
		const flank = manual.value && !dir.value && !velocity.value ? shiftAt(heroX.value) : null;
		if (flank !== lastShift.value) { lastShift.value = flank; runOnJS(setShiftTo)(flank); }
		const met = guestX > -900 && !!manual.value && !dir.value && !velocity.value && Math.abs(heroX.value - guestX) < GUEST_REACH;
		if (met !== lastGuest.value) { lastGuest.value = met; runOnJS(setByGuest)(met); }
		const inside = heroX.value >= RIFT_EAST - inset - 20;
		if (inside !== sheltered.value) {
			sheltered.value = inside;
			runOnJS(setUnderRock)(inside);
		}
		let here: Place | null = null, haunt = false;
		for (const it of places) {
			const away = Math.abs(heroX.value - it.x);
			if (it.id === "crypt" && away < it.reach) haunt = true;
			if (away < it.reach && manual.value && !velocity.value && !dir.value) here = it.id;
		}
		if (here !== lastPlace.value) { lastPlace.value = here; runOnJS(setPlace)(here); }
		if (haunt !== wasHaunted.value) { wasHaunted.value = haunt; runOnJS(setHaunted)(haunt); }
		let rift: Flank | null = null;
		if (manual.value) for (const p of portals) if (p.next && p.open && Math.abs(heroX.value - p.x) <= 9) rift = p.side;
		if (rift !== lastRift.value) {
			lastRift.value = rift;
			runOnJS(setAtRift)(rift);
		}
		const stand = manual.value && !dir.value && !velocity.value ? standAt(heroX.value, cold) : null;
		if (stand !== lastStand.value) {
			lastStand.value = stand;
			runOnJS(setNear)(stand);
		}
		const dt = Math.min(100, frame.timeSincePreviousFrame ?? 16) / 1000;
		// negative: he has eaten enough here, until he goes on
		if (dir.value || velocity.value || !manual.value || !grazes) meal.value = 0;
		else if (meal.value > 0 || (meal.value === 0 && (craving || ride.value.tired || ride.value.stamina < .65) && onGrass(heroX.value, glades, pasture))) {
			meal.value += dt;
			if (meal.value > GRAZE_AFTER + 2.6 && ride.value.stamina === 1) meal.value = -1;
		}
		// left standing on grass he grazes of his own accord: after a few seconds head down, up to look about, and down again
		const grassy = onGrass(heroX.value, glades, pasture) || ((heroX.value < pasture[0] || heroX.value > pasture[1]) && heroX.value > PIER_X + inset + 22 && heroX.value < RIFT_EAST - inset - 20);
		stood.value = dir.value || velocity.value || !manual.value || !grazes || !grassy ? 0 : stood.value + dt;
		const bites = meal.value > GRAZE_AFTER || (stood.value > 3 && (stood.value - 3) % 8 < 4.5);
		if (bites !== head.value) {
			head.value = bites;
			runOnJS(setEating)(bites);
		}
		if (bites && ride.value.stamina < 1) {
			const stamina = Math.min(1, ride.value.stamina + dt / GRAZE_S);
			ride.value = { ...ride.value, stamina, tired: ride.value.tired && stamina < .5 };
		}
		if (!dir.value && !velocity.value && !lead.value && !ride.value.held && ride.value.stamina === 1) return;
		const edge = CAMERA_MARGIN + 6 + inset, westEdge = front.pier ? PIER_X + inset + 8.5 : RIDER_WEST + inset; // up to the hole in a broken pier
		const moving = dir.value < 0 ? heroX.value > westEdge : dir.value > 0 && heroX.value < WORLD_W - edge;
		const next = rideStep(ride.value, moving, dt, shift.value || doubleTap.value, stats);
		ride.value = next;
		const target = dir.value * next.speed * (steed==="wolf" && (heroX.value<200||heroX.value>410)?1.35:1);
		const speed = animate ? coast(velocity.value, target, dt) : target;
		if (manual.value && (speed || velocity.value || dir.value)) {
			const x = heroX.value + speed * dt;
			heroX.value = Math.max(westEdge, Math.min(WORLD_W - edge, x));
			velocity.value = x === heroX.value ? speed : 0;
			gallop.value = Math.abs(velocity.value) > HERO_TROT + 1 ? 1 : 0;
		}
		const look = animate ? velocity.value * 0.36 : 0;
		lead.value = Math.abs(look - lead.value) < 0.01 ? look : lead.value + (look - lead.value) * dt * 7;
	}, interactive);
	// the hook remembers only the first value: a scene that opened on a lost crown would never let its rider move again
	useEffect(() => clock.setActive(interactive), [clock, interactive]);
	const steer = React.useCallback(
		(d: number) => {
			if (!interactive || (staged && d !== 0) || front.sailing || mapOpen || (front.landed && campNow() < front.landed + LANDING_MS)) return;


			if (d !== 0) manual.value = 1;
			if (d !== 0) {
				cancelAnimation(heroX);
				if (dir.value !== d) {
					const time = campNow();
					doubleTap.value = lastTap.current.dir === d && time - lastTap.current.time < 340;
					lastTap.current = { time, dir: d };
					ride.value = rideStep(ride.value, false, 0, false, stats);
				}
				dir.value = d;
			} else {
				dir.value = 0;
				gallop.value = 0;
				// The player keeps control after stopping, including during long payments.
			}
		},
		[interactive, staged, animate, heroX, dir, ride, gallop, manual, stats, doubleTap, front.sailing, front.landed, front.pier, mapOpen],
	);
	// without a crown he stands where he is
	const fated = staged;
	useEffect(() => {
		if (!fated) return;
		cancelAnimation(heroX);
		dir.value = velocity.value = lead.value = gallop.value = 0;
	}, [fated, heroX, dir, velocity, lead, gallop]);
	// nothing over the picture but the world: one finger leads the horse, pays and strikes (constants/Reins.ts)
	const buttons = buttonsSetting.useValue();
	const clean = !!engine && !!interactive && !!shop && !buttons;
	useEffect(() => {
		if (!clean) return;
		const off = onRein((rein) => {
			if (rein.t !== "ride") return;
			steer(rein.dir);
			doubleTap.value = rein.dir !== 0 && rein.fast;
		});
		return () => { off(); steer(0); };
	}, [clean, steer, doubleTap]);
	// one thing at a time: a stall or the tent under the horse's feet comes before the sword
	// but not before an enemy within reach: the shops are open all night, and the raiders are there as well
	const fighting = interactive && foeNear;
	const striking = fighting || (interactive && canStrike && !plotAvailable && !purchasable);
	/** opens the choice of the idols, while he stands before them and they are awake */
	const prayable = React.useRef<(() => void) | null>(null);
	const keys = React.useRef(new Set<string>());
	useEffect(() => {
		if (interactive) return;
		keys.current.clear();
		shift.value = doubleTap.value = false;
		velocity.value = lead.value = 0;
		lastTap.current = { time: 0, dir: 0 };
		dir.value = 0;

		gallop.value = 0;
	}, [interactive, dir, gallop, velocity, lead, shift, doubleTap]);
	useEffect(() => {
		if (Platform.OS !== "web" || !interactive || typeof window === "undefined") return;
		const held = keys.current;
		const apply = () => steer(held.has("ArrowRight") || held.has("KeyD") ? 1 : held.has("ArrowLeft") || held.has("KeyA") ? -1 : 0);
		// by the physical key, so A and D work in any keyboard layout
		const name = (e: KeyboardEvent) => (e.code === "ArrowLeft" || e.code === "KeyA" ? "left" : e.code === "ArrowRight" || e.code === "KeyD" ? "right" : "");
		const down = (e: KeyboardEvent) => {
			if (e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement)?.closest?.("input, textarea, [contenteditable=true]")) return;
			if (e.key === "Shift") { shift.value = true; return; }

			if (e.code === "Space" && canSwing && (foeNear || (!plotAvailable && !purchasable))) {
				// Handle the attack before the focused fullscreen button consumes Space.
				e.preventDefault();
				e.stopPropagation();
				if (!e.repeat) swing();
				return;
			}
			if ((e.code === "KeyS" || e.code === "ArrowDown") && freeAct.current) { e.preventDefault(); if (!e.repeat) freeAct.current(); return; }
			if (e.code === "KeyS" && prayable.current) { e.preventDefault(); if (!e.repeat) prayable.current(); return; }
			// nothing to pay for under the horse: the coin goes on the ground, as from a tap (drops.tsx, FreeGold)
			if (e.code === "KeyS" && !e.repeat && !offered()) { tellRein({ t: "tap" }); return; }
			if (e.code === "KeyE" && skilled) { if (!e.repeat) castSkill(); return; }
			if (e.code === "KeyQ" && power) { if (!e.repeat && ready) usePower(); return; }
			const k = name(e);
			if (!k) return;
			e.preventDefault();
			if (e.repeat) return;
			held.add(e.code);
			apply();
		};
		const up = (e: KeyboardEvent) => {
			if (e.key === "Shift") { shift.value = e.shiftKey; return; }
			const k = name(e);
			if (!k) return;
			if (!held.delete(e.code)) return;
			apply();
		};
		const release = () => { shift.value = doubleTap.value = false; lastTap.current = { time: 0, dir: 0 }; held.clear(); steer(0); velocity.value=lead.value=0; };
		window.addEventListener("blur", release);
		window.addEventListener("keydown", down, true);
		window.addEventListener("keyup", up);
		return () => {
			window.removeEventListener("blur", release);
			window.removeEventListener("keydown", down, true);
			window.removeEventListener("keyup", up);
		};
	}, [interactive, steer, swing, canSwing, shift, purchasable, plotAvailable, foeNear, power, ready, usePower, skilled, castSkill]);
	// Keep the engine, target and village in view on the non-interactive board strip.
	const battleView = useSharedValue(CORE_X + 24);
	const hasTrade = activity?.deposit !== undefined || activity?.route !== undefined || !!activity?.proceeds;
	const focus = !raids || activity?.charge !== undefined || hasTrade;
	const west = boundary.west;
	const aiming = hasEngine && (stage !== "away" || !!activity?.shot);
	// over the board: the wall that is stormed, the castle behind it and the tower, all at once
	const half = width / scale / 2;
	const centre = !raids ? west + Math.min(38, half - 13) : aiming ? west + 22 : hasEngine ? (west + SITE.tower + 1.5) / 2 : CORE_X + 27;
	useEffect(() => {
		if (!focus) return;
		battleView.value = animate ? withTiming(centre, { duration: 360 }) : centre;
		return () => cancelAnimation(battleView);
	}, [animate, focus, centre, battleView]);
	const price = near && shop ? shop.price(near) : null;
	// Coins of a held payment are out of the purse before the shop knows. After a sale they stay out until the shop's own
	// number falls: on a phone that takes a moment, and the purse must not fill up again in between.
	const [held, setHeld] = React.useState({ count: 0, paid: false, price: 1, target: 0, gem: false });
	const [owed, setOwed] = React.useState<{ n: number; seen: number } | null>(null);
	const [denied, setDenied] = React.useState(0);
	const [offer, setOffer] = React.useState<{ target: number; price: number; gem: boolean } | null>(null);
	const coins = shop?.coins ?? 0;
	const inPurse = Math.max(0, coins - (held.gem ? 0 : held.count) - (owed && owed.seen === coins ? owed.n : 0));
	useEffect(() => {
		if (!owed) return;
		const forget = setTimeout(() => setOwed(null), 1500);
		return () => clearTimeout(forget);
	}, [owed]);
	const stall = (target: number, cost: number, gem = false) => ({
		wide,
		onCount: (count: number, paid = false) => {
			if (paid && !gem) {
				emitFx({ t: "paid", x: target });
				setOwed({ n: cost, seen: coins });
			}
			setHeld({ count, paid, price: cost, target, gem });
		},
		onOffer: (on: boolean) => setOffer(was => on ? { target, price: cost, gem } : was?.target === target && was.price === cost ? null : was),
		onDenied: () => { setDenied(n => n + 1); emitFx({ t: "denied", x: heroX.value }); },
	});
	// in a small window the purse must leave the sky alone
	const purse = Math.min(58, Math.max(36, scale * 4.4));
	// lying on its side a phone is held by both ends: the reins under the left thumb, everything else under the right one
	// without buttons there are only words, in the middle and a line above the hints: in the corner stands the medal of the skill
	const dock = !pad ? StyleSheet.absoluteFill : clean ? { position: "absolute" as const, left: 0, right: 0, bottom: 26, height: 76 } : { position: "absolute" as const, right: 14, bottom: 26, width: 300, height: 76 };
	const edge = pad && clean ? 14 : 0;
	// the find of the place stands in the middle, and makes room for a stall that is there as well
	const tool = near === "bow" || near === "hammer" ? near : null, toolPrice = tool ? hirePrice(front, TOOL_COST[tool]) : 1;
	const free = interactive && !fighting && !purchasable && !front.sailing;
	/** the hermit who was set down here waits for his coin: whoever stops beside him means him, not the stall behind */
	const seating = free && !!front.resting && !!shop?.hire && Math.abs(front.resting.x - restX) < .1;
	const arming = free && !seating && !!tool && !!shop?.hire && !toolNeeds(front, tool);
	const selling = free && !seating && !tool && !!near && !(near === "hall" && workAt(front, HALL)) && price !== null && !!shop?.label(near) && !shop.locked?.[near];
	const growing = free && !seating && !plotAvailable && !arming && !selling && !!raising;
	// ---- the altar of the two idols, and the monolith that wants a shard or a few coins
	const [praying, setPraying] = React.useState(false);
	const altar = place === "altar" && own && skilled && !fighting && !front.chase;
	useEffect(() => { if (!altar) setPraying(false); }, [altar]);
	const calls = altar && altarAwake(front) && !praying;
	useEffect(() => { prayable.current = calls ? () => setPraying(true) : null; }, [calls]);
	/** the outer wall that would bleed for the dark gift */
	const bleeds = boundary.west < borders(inner).west && outward.west ? "west" as const : boundary.east > borders(inner).east && outward.east ? "east" as const : outward.west ? "west" as const : outward.east ? "east" as const : null;
	const accept = async (pact: Pact) => {
		if (spending.current || !altarAwake(front)) return;
		spending.current = true;
		try {
			const price = pact === "dark" ? darkPrice(coins, !!bleeds) : "coins";
			if (!price || (price === "coins" && !await spend(pact === "dark" ? DARK.coins : LIGHT.coins))) return;
			act(prev => acceptPact(prev, pact, price === "wall" && bleeds ? { side: bleeds, bears: gateHealth(prev, bleeds, outward[bleeds], might) } : undefined));
			setPraying(false);
			emitFx(pact === "dark" ? { t: "curse", x: heroX.value, up: 5, loud: true } : { t: "bless", x: heroX.value });
			if (price === "wall" && bleeds) emitFx({ t: "wallBlow", x: boundary[bleeds], breach: false, out: bleeds === "west" ? -1 : 1 });
		} finally { spending.current = false; }
	};
	const signing = place === "monolith" && free && wantsSign(front) && !!shop?.hire;
	const lightSign = async (by: Rune | "coins") => {
		if (spending.current || !wantsSign(front)) return;
		spending.current = true;
		try {
			if (by === "coins" && !await spend(SIGN_COINS)) return;
			act(prev => fillSign(prev, by));
			emitFx({ t: "rune", kind: by === "coins" ? "gold" : by, x: heroX.value, up: 5, set: true });
			if ((front.monolith ?? 0) + 1 >= SIGNS) emitFx({ t: "thunder", x: heroX.value });
		} finally { spending.current = false; }
	};
	const felling = free && !seating && !arming && !selling && !growing && !signing && !plotAvailable && !mission && !wanted && fellable;
	const reaping = free && !seating && fieldsOpen && byScythes && !noScythe && !!shop?.hire;
	const trading = free && dealing && !seating && !arming && !selling && !growing && !mission && !plotAvailable;
	const moving = free && shifting && !trading && !seating && !arming && !selling && !growing && !mission && !plotAvailable;
	const crowded = reaping || trading || moving || felling || !!jewels || !!wanted || signing || purchasable || plotAvailable || striking || selling || arming || growing || seating || paid;
	// a friend without his crown: whoever stops beside him buys it back
	const friendsBare = useCoop(coop, it => it.bareFriends) ?? 0;
	/** the seat of the one beside him */
	const [beside, setBeside] = React.useState(-1);
	useEffect(() => {
		if (!friendsBare || !interactive) { setBeside(-1); return; }
		const look = setInterval(() => setBeside(dir.value ? -1 : peersAt.value.findIndex((at, seat) => !!(friendsBare & (1 << seat)) && Math.abs(at - heroX.value) < 4)), 200);
		return () => clearInterval(look);
	}, [friendsBare, interactive, dir, heroX]);
	const redeeming = beside >= 0 && !!(friendsBare & (1 << beside)) && !coop?.bare && !fighting && !crowded && !mission && !!shop;
	const redeem = async () => {
		if (spending.current) return;
		spending.current = true;
		try { if (await coop?.village?.ask("redeem", String(beside))) emitFx({ t: "spark", x: peersAt.value[beside] }); } finally { spending.current = false; }
	};
	const roomy = pad || width >= 900;
	// ---- a choice that waits for a quiet moment: the ways of the realm, then the cards of the last sortie
	const quietHour = skilled && roomy && stage === "away" && phase === "away" && !front.chase && !front.tunnel && !dawn && !collapse && !front.assault?.squad;
	const doctrine = quietHour ? doctrineDue(front, tier) : null, snowed = quietHour && !doctrine && !cold && edictDue(front), laid = quietHour && !doctrine && !snowed ? front.cards : undefined;
	// on a phone the words go under the link to the ship, which stands where they would begin
	// and in the narrow window of the hub under the plate with the gems, which reaches to the middle of it
	const wordsTop = Math.max(width < 620 ? Math.round(8 + purse * 1.15) + 32 : width < 1100 ? 44 : 0, Math.round((skyRows + 1.5) * scale));
	// that window has no room for the words and a button over the scene: they come back once he rides on
	const aside = width < 620 && linked;
	const besides = pad ? { right: 24, bottom: crowded ? 108 : 31 } : crowded ? { left: 54, bottom: 56 } : { bottom: 5, alignSelf: "center" as const };
	const teach = own && interactive && !!shop && !front.sailing && !front.assault ? lesson(front, levels, earned) : null;
	// the first coins of a campaign lie on the glade, for as long as he is new here
	const strewn = islandId === 1 && !front.coasts && (front.days ?? 0) < 3;
	const gather = (index: number) => {
		act(prev => ({ ...prev, gathered: (prev.gathered ?? 0) | (1 << index) }));
		shop?.pickup?.(true);
	};
	const leave = React.useCallback(() => act(prev => ({ ...prev, taught: true })), [setFront]);
	const crewHands = React.useMemo(() => crewOf(front, { ...levels, tower: bows, wall: hammers }), [front, levels, bows, hammers]);
	const [folkChosen] = useFolkLook();
	const folkLook = FOLK[folkLookFor(folkChosen, earned)];
	const wants = own ? shopNeeds(front, slot, tier) : null;
	// why nothing can be paid here, where a rider would look for it
	const hint = !interactive || !!collapse || crowded || mission || front.sailing || landing || mapOpen ? "" : altar && !altarAwake(front) ? t("camp.altar.rests", { n: (front.altar ?? 0) + IDOLS_REST - (front.days ?? 0) }) : near && shop?.locked?.[near] ? shop.locked[near]!
		: !hammers && (trunk >= 0 && axe?.tree === trunk || plot >= 0 && job?.index === plot || near === "hall" && !!workAt(front, HALL)) ? t("camp.need.hammer") : plotNeeds ? t("camp.need." + plotNeeds) : typeof lotOffer === "string" ? lotOffer
		: byScythes && noScythe ? t("camp.need.scythe." + noScythe)
		: tool && toolNeeds(front, tool) ? t("camp.need." + toolNeeds(front, tool))
		: spot === "shrine" && own && blessing(front, island.shrine) ? t("camp.statue." + island.shrine)
		: spot === "stocks" && !front.boat ? (front.launch ? t("camp.ship.rolls") : yard.busy ? t("camp.ship.work") : !hammers ? t("camp.ship.wall") : yard.ready && front.hp.west ? t("camp.ship.portal") : "")
		: (spot === "bell" || spot === "boat") && !front.boat ? t("camp.ship.none") : boarding && (spot === "bell" || spot === "boat") ? t("camp.ship.crew")
		: slot === "bomb" && own && tier >= 5 && !front.detonated && !front.bomb ? t("camp.need.bomb", { n: bombNeeds(front, tier).map(need => t(`camp.need.${need}`)).join(", ") })
		: atTent && deserted ? t("camp.vagrants.none")
		: wants ? t(`camp.need.${wants}`)
		: spot === "heart" && !front.hp.east && !front.detonated ? t("camp.cave.bomb") + ". " + (bombNeeds(front, tier).length ? t("camp.need.bomb", { n: bombNeeds(front, tier).map(need => t(`camp.need.${need}`)).join(", ") }) : t("camp.need.go"))
		: own && gemsShort(front, spot) ? t(spot === "sage" ? "camp.gem.sage" : "camp.gem.need", { n: gemsShort(front, spot) }) : own && spot === "sage" && brought(front) ? t("camp.sage.busy") : own && atPortal && stage === "away" ? t("camp.wrath.warn") : "";
	/** clear of the payments and the blows in the corner, for whoever plays with buttons */
	const skillAt = { right: 24 + edge, bottom: clean ? 22 : 108 };
	// what a sortie has sent is told when the camp opens, at dusk, and to whoever touches its sign
	const [supplyTold, tellSupply] = React.useState(0);
	const kept4night = skilled ? front.supply : undefined;
	useEffect(() => { if (kept4night) tellSupply(campNow()); }, [kept4night, nightfall]);
	useEffect(() => {
		if (!supplyTold) return;
		const over = setTimeout(() => tellSupply(0), 4600);
		return () => clearTimeout(over);
	}, [supplyTold]);
	// ---- the scenes: when each of them is due
	const stageable = !visiting && animate && engine && roomy && own && interactive && !!shop;
	const [named, setNamed] = React.useState(0);
	const stageCut = React.useCallback((next: Cut) => {
		const { front: now, interactive: played } = latest.current;
		if (!played || cutNow.current || cutSeen(now, next.id) || now.sailing || now.tunnel || now.defeated) return;
		// a thief on the run, or a raider at his stirrup: this is no moment for it, and it stays for the next time
		if (next.id !== "crown" && (now.chase || (next.id !== "cave" + islandNumber(now.island) && placesOf(foes).some(x => x !== null && Math.abs(x - heroX.value) < 16)))) return;
		cutNow.current = next;
		setCut(next);
		setFront(prev => markCut(prev, next.id));
	}, [foes, heroX, setFront]);
	/** a shore he has never seen: its scene comes before the ship is shown. The first of all begins with the campaign */
	const newShore = stageable && !cutSeen(front, isleCut(islandId).id) && (front.landed ? now < front.landed + 900 : islandId === 1 && !front.coasts && !front.days && !levels.fire && !front.taught && !front.chests);
	const awaited = newShore && !cut;
	useEffect(() => {
		if (!awaited) return;
		// the renderer draws its first pictures in the dark; until it is awake the hour waits as well
		holdCamp("scene", true);
		const since = Date.now(), wait = globalThis.setInterval(() => {
			if (!fxSeen() && Date.now() - since < 5000) return;
			globalThis.clearInterval(wait);
			setNamed(islandId);
			stageCut(isleCut(islandId));
			// whoever could not be shown it goes on
			if (!cutNow.current) { setFront(prev => markCut(prev, isleCut(islandId).id)); holdCamp("scene", false); }
		}, 60);
		return () => { globalThis.clearInterval(wait); if (!cutNow.current) holdCamp("scene", false); };
	}, [awaited, islandId, stageCut, setFront]);
	useEffect(() => {
		if (stageable && raidStage === "walk" && giantDue && !cutSeen(front, "colossus")) {
			// the last of them: the revenge shakes the ground first, and he is the one who shakes it
			const steps = setTimeout(() => stageCut(colossusCut(portalX(latest.current.front, leading))), wrath ? 3200 : 1900);
			return () => clearTimeout(steps);
		}
		if (!stageable || raidStage !== "walk" || wrath) return;
		if (moon === "blood" && !cutSeen(front, "blood")) {
			// the western portal stands at the open sea, where the whole sky is seen
			const rise = setTimeout(() => stageCut(bloodCut(portalX(latest.current.front, front.hp.west ? "west" : leading))), BLOOD_WAITS_MS);
			return () => clearTimeout(rise);
		}
		const brute = cutSeen(front, "brute") ? null : bruteSteps(party);
		if (!brute) return;
		const out = setTimeout(() => stageCut(bruteCut(portalX(latest.current.front, brute.side))), brute.ms);
		return () => clearTimeout(out);
	}, [stageable, raidStage]);
	useEffect(() => { if (stageable && collapse === "blast") stageCut(caveCut(islandId, portalX(front, "east"))); }, [stageable, collapse]);
	useEffect(() => {
		if (ruin === undefined) return;
		const still = setTimeout(() => { if (stageable) stageCut(freedCut(ruin)); }, 2900);
		return () => clearTimeout(still);
	}, [ruin]);
	useEffect(() => { if (stageable && ending === "taken") stageCut(crownCut); }, [stageable, ending]);
	const endCut = (skipped: boolean) => {
		const was = cut;
		setCut(null);
		// a touch at the loss of the crown goes straight to the plate of the reign
		if (skipped && was?.id === "crown") setFront(prev => prev.chase ? { ...prev, chase: { ...prev.chase, start: Math.min(prev.chase.start, campNow() - lossOf(prev.chase).plate) } } : prev);
	};
	const cutWords = !cut ? "" : cut.id.startsWith("isle") ? t("camp.island." + islandId) : t("camp.cut." + cut.id.replace(/\d/, ""));
	const deeds = Number(!!levels.wall && !!recruits.length) + Number(tier >= 3 && !!front.squads?.some(team => team.knight)) + Number(!!front.hermit || !!front.blessed) + Number(!rifts.west || !rifts.east) + Number(!!front.boat || !!shop?.expedition?.victory);
	// what a rider should know in the morning: snow is near, or here; a red moon comes tonight
	const omen = !own || !interactive || !shop || teach || stage !== "away" || phase !== "away" || !levels.fire || front.sailing || landing ? null
		: moonForNight(cycle + 1) === "blood" && lair ? "blood" : season === "winter" && campSeason(day - 1, snowDays) !== "winter" ? "winter" : campSeason(day + 1, snowDays) === "winter" && season !== "winter" ? "snow" : islandGoal(front, levels);
	// said once that morning, and gone
	const [heeded, setHeeded] = React.useState(-1);
	useEffect(() => {
		if (!omen || dawn) return;
		const said = setTimeout(() => setHeeded(day), 9000);
		return () => clearTimeout(said);
	}, [omen, dawn, day]);
	const reign = own && interactive && !!shop && !front.tunnel && !collapse && !cut && reignDue(front);
	const feast = own && interactive && !!shop && !front.tunnel && !collapse && !cut && !reign ? triumph(front) : 0;
	const [loadedTower, setLoadedTower] = React.useState("");
	const towerReady = loadedTower === (styles?.tower ?? "classic") + heights.tower;
	// the tower of the castle has a height of its own
	const shown = React.useMemo(() => ({ ...levels, tower: heights.tower }), [levels, heights.tower]);
	const coreView = (
		<View style={{ position: "absolute", left: wide ? CORE_X * scale : 0, top: -Math.round(top * scale), width: CAMP_GRID_W * scale, height: Math.round(CAMP_GRID_H * scale) }}>
			{!wide && <Image source={require("../assets/images/camp-night.png")} style={{ position: "absolute", left: 0, top: 0, width, height: Math.round(CAMP_GRID_H * scale) }} resizeMode="stretch" />}
			{!wide && <SkyDrift scale={scale} animate={animate} />}
			{!wide && <CampTreesSway scale={scale} animate={animate} />}
			<Tents scale={scale} wide={wide} />
			<Buildings onTower={setLoadedTower} levels={shown} styles={styles} scale={scale} animate={animate} wide={wide} rises={rises} />
			{/* the water: everything on the bank again, upside down and dim */}
			{(!wide||(!mirrorScene&&!engine))&&<View style={{ position: "absolute", left: 0, top: WATER_TOP * scale, width: CAMP_GRID_W * scale, height: (depth - WATER_TOP) * scale, overflow: "hidden", opacity: 0.3 }} pointerEvents="none">
				<View style={{ position: "absolute", left: 0, top: -WATER_TOP * scale, width: CAMP_GRID_W * scale, height: CAMP_GRID_H * scale, transform: [{ translateY: (2 * WATER_TOP - CAMP_GRID_H) * scale }, { scaleY: -1 }] }}>
					<Tents scale={scale} wide={wide} />
					<Buildings levels={shown} styles={styles} scale={scale} wide={wide} animate={false} />
					<CampLife wide={wide} towerReady={towerReady} camp={{ earned, levels: shown }} towerLook={styles?.tower} scale={scale} threat={wide ? 0 : threat} surge={wide ? 0 : surge} lively={animate} fireDx={wide ? FIRE_SHIFT : 0} ambient={false} hero={wide ? undefined : hero} />
				</View>
 </View>}
			<CampLife wide={wide} towerReady={towerReady} camp={{ earned, levels: shown }} towerLook={styles?.tower} scale={scale} threat={wide ? 0 : threat} surge={wide ? 0 : surge} lively={animate} hero={wide ? undefined : hero} fireDx={wide ? FIRE_SHIFT : 0} crew={crew} />
		</View>
	);
	if (!wide) {
		return (
			<View testID="camp-scene" style={{ width, height: Math.round(rows * scale), overflow: "hidden" }}>
				{coreView}
			</View>
		);
	}
	// behind every eastern portal lies a cave until it is blown up; the last one keeps its heart for the account's reward
	const cave = own && shop ? !front.detonated || (islandId === ISLANDS.length && !!shop.expedition?.ready) : !!cavern;
	/** for the runes: the outer foot of every wall, how far those are gone that are stormed, and the farms that stand */
	const edges = { west: wallEdge("west", heights), east: wallEdge("east", heights), p2: wallEdge("p2", heights), p5: wallEdge("p5", heights), p8: wallEdge("p8", heights), p12: wallEdge("p12", heights) };
	const worn = { [frontSite(land, "west")]: westWear, [frontSite(land, "east")]: eastWear }, farmsAt = { ...(mill ? { mill: SITE.mill + 6.4 } : {}), ...Object.fromEntries(plots.flatMap(({x,type},i) => type === "farm" && land.built & (1 << i) ? [["p" + i, x + 9]] : [])) };
	const underground = underRock && cave && !rifts.east && !collapse;
	const pierX = PIER_X + inset;
	const glows = !interactive || !own || !shop || landing ? undefined : glowTargets({ front, stands: [...(["hall"] as const).filter(id => shop.price(id) !== null && !shop.locked?.[id]), ...(["bow", "hammer"] as const).filter(id => !toolNeeds(front, id))], scythe: fieldsOpen && !noScythe, lots: lots.filter(it => { const offer = offerOf(it.id); return !!offer && typeof offer === "object"; }), stations, trees: brink, tier, tower: heights.tower, cold, ready: !!shop.expedition?.ready });
	const world = (
		<FoesContext.Provider value={foes}><SweepContext.Provider value={sweep}><SpellContext.Provider value={spell}><WardsContext.Provider value={wards}>
				<WorldSides resting={dark || dusk || (raids && stage !== "away")} {...(own && shop?.hire ? { bowsLeft: onRack(front, "bow"), hammersLeft: onRack(front, "hammer"), scythes: front.scythes ?? 0 } : undefined)} broken={own && !!front.pier} farmed={own && merchantHere(front) && ((plotAvailable && lastShelter(land, plot)) || (!!land.job && lastShelter(land, land.job.index)))} warned={(!!marked && fellable && lastGuard(land, marked.tree)) || (!!axe && lastGuard(land, axe.tree))} rises={rises} works={works} land={land} westWear={westWear} eastWear={eastWear} inset={inset} crop={crop} rifts={rifts} portals={portals} hasEngine={hasEngine} season={season} depth={depth} skyRows={skyRows} districts={yards} kept={own ? front.heights : undefined} heights={heights} tier={tier} cavern={cave} own={own && !!shop} island={islandId} blood={moon==="blood" || wrath} spawning={stage === "walk"} dark={dark} snow={weather === "snow"} follow={focus ? battleView : heroX} view={width} levels={levels} styles={styles} earned={earned} scale={scale} animate={animate} />
				{coreView}
				{own && !!shop && active && !front.sailing && <DockPortal x={dockX(front)} left={dockHp} assault={front.assault} heroX={heroX} rider={interactive && !landing && !cut && !front.chase} throwBack={thrown} lit={!front.beacon && !front.launch && !front.boat} scale={scale} quiet={!animate} />}
				{own && !!shop && <Places front={front} heroX={heroX} scale={scale} live={animate && interactive} />}
				{own && !!shop && <RuneDress runes={front.runes} thorns={holds(front, "thorns")} heights={heights} edges={edges} damage={worn} towers={TOWERS_AT} farms={farmsAt} heroX={heroX} scale={scale} live={animate && interactive} />}
				{rises.map(it => <Scaffold key={it.site ?? it.id} testID="camp-scaffold" {...raisedBox(it, levels, heights)} start={it.start} done={it.done} ms={it.ms} scale={scale} />)}
				<View style={StyleSheet.absoluteFill} pointerEvents="none" {...siegeTag({ siege: "units" })}>
				{active && activity && focus ? <VillageOrdersScene activity={activity} scale={scale} west={west} quiet={!animate} /> : null}
				{active && !raids && <BoardBattle strike={strikes} surge={surge} threat={threat} night={night} rest={moon === "rest"} west={west} scale={scale} quiet={!animate} machine={activity?.charge === undefined}
					purse={{ x: centre + half - 5, row: Math.max(2, 3 - skyRows) }}
					bows={boardBows({ wall: outward.west, archers: bows, bowman: i => west + bowmanAt(outward.west, i), tower: heights.tower ? towerFloor(heights.tower, styles?.tower ?? "classic") - 1.9 : null, keepRow: 24 - keepFor(levels).h * .72 })} />}
				{interactive && own && tier >= 2 && <VillageOrdersScene hub activity={{ deposit: 1, route: front.caravan ? 0 : 3 }} scale={scale} west={west} quiet={!animate}/>}
				{own && <><Shipyard stage={yard.stage} busy={yard.busy} front={front} scale={scale} quiet={!animate} builder={folkLook.builder} />
					{(front.boat || !!front.ship || !!front.launch) && <Bell front={front} scale={scale} quiet={!animate} />}
					<MineSite front={front} scale={scale} quiet={!animate} builder={folkLook.builder} /></>}
				{own && <CampExpedition walls={boundary} season={season} dark={dark || nightfall} quiet={!animate} front={front} scale={scale} heroX={heroX} landing={arrived} hands={crewHands} folk={folkLook} />}
				{own && !!front.bell && !front.sailing && <Crew key={"aboard" + front.bell} hands={crewHands} inset={inset} since={front.bell} scale={scale} quiet={!animate} folk={folkLook} />}
				{arrived && now >= front.landed! + DOCK_MS && <Crew key={"ashore" + front.landed} ashore hands={crewHands} inset={inset} since={front.landed! + DOCK_MS} scale={scale} quiet={!animate} folk={folkLook} />}
				{poured && Array.from({ length: poured.n }, (_, i) => <CoinDrop mine life={4200} key={poured.id + ":" + i} quiet={!animate} scale={scale} from={SITE.treasury - 1.5} x={poured.at + (i - (poured.n - 1) / 2) * .8}
					heroX={heroX} manual={manual} pickup={interactive ? takeProceeds : undefined} />)}
				{own && !!front.decay && [boundary.west, boundary.east, KEEP_X].map((x, i) => <Neglect key={i} x={x} w={i === 2 ? 10 : 3} h={i === 2 ? 10 : 6} scale={scale} amount={front.decay!} />)}
				</View>
				{coop && active && !lost && <FallenCrown coop={coop} heroX={heroX} scale={scale} />}
				{coop && active && <PeerRiders coop={coop} own={hero} scale={scale} quiet={!animate} />}
				{visiting && active && <><Puppets coop={visiting} scale={scale} /><TheirCoins coop={visiting} heroX={heroX} scale={scale} /></>}
				{giant && own && <View style={StyleSheet.absoluteFill} pointerEvents="none"><Colossus key={giant.id} riders={riders} side={giant.side} portal={portalX(front, giant.side)} gate={boundary[giant.side]} down={(giant.side === "west" ? westWear : eastWear) === 1} march={march + (wrath ? WRATH_WAKES_MS : 0)} stage={raidStage} left={giant.left}
					blow={giantBlow} call={giantCall} hurt={giantHurt} fell={giantFell} contact={contact} heroX={heroX} manual={manual} pickup={interactive ? shop?.pickup : undefined} scale={scale} quiet={!animate} />
					{guests.map(({ id, x }) => <View key={id} style={StyleSheet.absoluteFill} {...siegeTag({ siege: "units" })}><Pack kinds={CALL.guests} from={x} reach={Math.max(3, Math.abs(x - boundary[giant.side]) - 1)} way={giant.side === "west" ? 1 : -1} ms={30000} over={stage !== "attack" || !!ruin} done={() => setGuests(list => list.filter(it => it.id !== id))}
						combat={{ front, side: giant.side, hit: clashHit, gate: boundary[giant.side], pikes: !!front.pikes, night, down: (giant.side === "west" ? westWear : eastWear) === 1 }} level={menaceOf(front)} heroX={heroX} manual={manual} galloping={gallop} pickup={interactive ? shop?.pickup : undefined} contact={contact} slain={slain} mount={localMount ? steed : ""} quiet={!animate} scale={scale} /></View>)}
				</View>}
				{pack !== undefined && own && <View style={StyleSheet.absoluteFill} pointerEvents="none" {...siegeTag({ siege: "units" })}><Pack key={pack} kinds={ambush(front)} from={cryptX(front.island)} reach={16} way={-1} ms={26000} over={stage !== "away"} done={() => setPack(undefined)}
					combat={{ front, side: "east", hit: clashHit, gate: cryptX(front.island) - 40, pikes: false, night: 9, down: true }} level={menaceOf(front)} heroX={heroX} manual={manual} galloping={gallop} pickup={interactive ? shop?.pickup : undefined} contact={contact} slain={slain} mount={localMount ? steed : ""} quiet={!animate} scale={scale} /></View>}
				{teach && !landing && <Ghost step={teach} heroX={heroX} scale={scale} quiet={!animate} gone={leave} />}
				{own && active && !lost && !!shop && strewn && <StrewnCoins gathered={front.gathered ?? 0} scale={scale} quiet={!animate} heroX={heroX} manual={manual} take={interactive ? gather : undefined} />}
				{(cut?.id === "brute" || cut?.id === "blood") && <View testID="cut-glow" pointerEvents="none" {...siegeTag({ siegeLight: "rift" })} style={{ position: "absolute", left: (cut.id === "brute" ? cut.to! : cut.to! + (cut.to! - cut.from!) * .9) * scale, top: (GROUND_Y - 4) * scale, width: 1, height: 1 }} />}
				{spell && animate && <SkillGlow key={spell.id} spell={spell} heroX={heroX} scale={scale} />}
				{interactive && <StallCoins offer={clean && !staged ? offer : null} target={held.target} price={held.price} gem={held.gem} count={held.count} paid={held.paid} scale={scale} heroX={heroX} quiet={!animate} />}
				{own && !!front.pier && <Spot name={front.pier >= PIER_COINS ? "brokenpier" : "pierwork"} testID="broken-pier" x={pierX} floor={24 + 21 / 6} season={season} scale={scale} tag={siegeTag({ siege: "front" })} />}
    {active && !lost && <CampWorldLife aegis={aegis} breath={breath} eating={eating} flap={flap} trader={setTrader} pour={own && interactive ? pour : undefined}
      collectCargo={i => act(prev => collectGoods(prev, i))}
      reinforce={i => setFront(prev => {
        const team = prev.squads?.[i];
        if (!team || team === prev.assault?.squad || team.armour >= wears(team)) return prev;
        return { ...prev, squads: prev.squads!.map(t => t === team ? { ...t, armour: t.armour + 1 } : t) };
      })} convoy={convoy} loose={own ? setSweep : undefined} unscythe={own && interactive ? unscythe : undefined} guest={own && interactive ? setGuest : undefined} dusk={dusk} raising={rises} towerReady={towerReady} heights={stands} bowsHeld={bows} hammersHeld={hammers} mill={mill} forge={forgeLevel} party={party} wrath={wrath} batter={batter} slain={slain} plunder={own && interactive ? plunder : undefined} shot={stage === "attack" ? { time: Math.max(burning, stoneShot), fire: burning > stoneShot } : undefined} engineHit={own && interactive ? engineHit : undefined} engineReady={engineReady} towerLook={styles?.tower} clashHit={own ? clashHit : undefined} rob={own && interactive ? rob : undefined} unarm={own && interactive ? unarm : undefined} repair={repair} westWear={westWear} eastWear={eastWear} westDown={westWear === 1} eastDown={eastWear === 1} contact={interactive ? contact : undefined} season={season} blood={moon === "blood" && dark} night={night} burning={ignited && !!burning} stations={stations} tier={tier} front={own ? front : visit} passenger={own && !!passenger(front)} blessed={own && front.blessed} trained={own && trained(front,"watch")} assault={assault} recruits={recruits} daylight={!dark} harvest={harvest && grow} rifts={rifts} hasEngine={hasEngine} crew={crew} skyRows={skyRows} quiet={!animate} manual={manual} pickup={interactive ? shop?.pickup : undefined} camp={{ earned, levels }} scale={scale} threat={threat} surge={surge} hero={localMount ? { ...(hero ?? defaultHero()), legend: "none", mount: steed } : hero ?? defaultHero()} heroX={heroX} gallop={gallop} stage={raids ? stage : "away"} side={side} hammer={own && interactive ? hammer : undefined} pick={interactive ? pick : undefined}
		hireForGold={(x, key, camp) => { emitFx({ t: "shout", x, who: "greet" }); act(prev => joinForGold(prev, x, campNow(), key, camp)); }}
		throwGold={clean && shop?.hire && !front.sailing && !lost ? async () => {
			if (spending.current || offer) return false;
			spending.current = true;
			try {
				if (shop.coins < 1 || !await spend(1)) {
					setDenied(n => n + 1);
					emitFx({ t: "denied", x: heroX.value });
					return false;
				}
				shop.sound?.("coinOut");
				return true;
			} finally { spending.current = false; }
		} : undefined} swinging={swinging} />}
		</WardsContext.Provider></SpellContext.Provider></SweepContext.Provider></FoesContext.Provider>
	);
	const freeMission = interactive && !staged && !front.bomb && !!mission && !paid && !jewels && !striking && !fighting && !!shop?.expedition;
	const freeAct = React.useRef<(() => void) | null>(null);
	freeAct.current = freeMission ? () => void actHere() : (interactive && !staged && slot === "deposit" && !!inBank(front) && !poured && !!shop?.expedition ? withdraw : null);
	/** so near the castle he is home already, and nobody calls him there, cells */
	const HOME = 44;
	// Render only one top sky banner at a time so scout / wrath / omen / ghost hints never overlap
	const topBanner = freed && !staged && !aside
		? { key: "freed", step: "bye" as const, text: t("camp.crypt.clean") }
		: interactive && !staged && own && wrath && stage === "walk" && !aside
		? { key: "wrath", step: "bye" as const, text: t("camp.ghost.wrath") }
		: !!newsAt && news && !staged && !aside && !dawn
		? { key: "news" + newsAt, step: "bye" as const, text: t(news.blood ? "camp.news.blood" : "camp.news.wave", { side: t("camp.news." + news.side), when: t("camp.news.when." + news.nights) }) }
		: chord && !staged && !aside && !dawn
		? { key: "chord" + chord.at, step: "bye" as const, text: t("camp.resonance", { name: t("chronicle.resonance." + chord.id) }) + ". " + t(`chronicle.resonance.${chord.id}.about`) }
		: omen && !staged && heeded !== day && !dawn && !reign && !aside
		? { key: "omen" + day, step: "bye" as const, targetX: omen === "ship" || omen === "portal" || omen === "sail" ? goalX(omen, front) : undefined, text: t("camp.ghost." + omen) }
		: teach && !staged && !landing && !mapOpen && !dawn && !aside
		? { key: "teach", step: teach, targetX: teach !== "bye" && stage !== "away" ? SITE.keep : undefined, hushed: teach !== "bye" && stage !== "away" ? HOME : undefined, text: t("camp.ghost." + (teach !== "bye" && stage !== "away" ? "night" : teach)) }
		: null;
	return (
		<CleanContext.Provider value={clean}><View testID="camp-scene" {...(own ? null : siegeTag({ siegeGuest: "yes" }))} style={{ width, height: Math.round(rows * scale), overflow: "hidden" }}>
			{engine ? <>
				<View style={cut?.held ? { transform: [{ translateY: cutSinks(cut, rows * scale) }] } : undefined}><SiegeStage hubHidden={hubHidden} width={width} height={rows * scale} zoom={zoom} scale={scale} world={{
					ground: skyRows + GROUND_Y, water: skyRows + WATER_TOP, width: width / scale * SIEGE_CONFIG.view.cell, height: rows * SIEGE_CONFIG.view.cell,
					day: { stage: stage === "away" && phase !== "away" && !dark ? "away" : phase, blood: moon === "blood", wrath, dark, threat: raids ? undefined : threat, n: cycle, gone },
					island: islandId, season, weather: underground || (weather === "rain" && !day && !dark && !nightfall) ? "clear" : weather,
					bounds: [CAMERA_WEST + inset - (own && (front.sailing || landing) ? OPEN_SEA : 0), WORLD_W - CAMERA_MARGIN], shore: SHORE_X + inset, rock: RIFT_EAST - inset + CLIFF_IN - 1, clear: own ? [dockX(front), GUEST_X.trader, ...flags] : undefined, gone: withered, glades, stands: closed, foggy: own && foggy(front), cursed: own && cursed(front) ? cryptX(front.island) : undefined, castOff: own && front.sailing ? front.sailing + BOARD_MS : undefined, glow: glows, village: [Math.max(west, VILLAGE[0]), Math.min(boundary.east, VILLAGE[1])], paved: levels.wall >= STONE, pier: pierX,
					hero: heroX, sink, peerMonarch: null, saddle: saddleOffset(steed) / riderPpc(steed) * SIEGE_CONFIG.view.cell, legs: strideOf(localMount ? `hero_mount_${steed}` : heroSheets(hero ?? defaultHero())[0]), ride, sound: interactive || mourned, lost: mourned, watch: focus ? battleView : undefined, gaze: own && wide ? lootGaze : undefined, jump: eyeJumps, still: !animate, running: active, dawn: underground || collapse || staged ? null : dawn,
				}}>
					<View style={{ position: "absolute", left: 0, top: skyRows * scale, width: WORLD_W * scale, height: Math.round(depth * scale) }}>{world}</View>
				</SiegeStage></View>
				{clean ? <><Reins width={width} /><ReinMark width={width} height={rows * scale} pixel={scale / SIEGE_CONFIG.view.cell} /></>
					: interactive && <><SteerButton side="left" steer={steer} pad={pad} /><SteerButton side="right" steer={steer} pad={pad} /></>}
			</> : <Camera west={CAMERA_WEST + inset - (own && (front.sailing || landing) ? OPEN_SEA : 0)} waterMotion={animate} depth={depth} skyRows={skyRows} scale={scale} pad={pad} view={width} animate={animate || interactive || focus} follow={focus ? battleView : heroX} lead={lead} steer={steer} controls={interactive}>{world}</Camera>}
			{collapse === "fuse" && <View testID="camp-blinded" pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#FFFFFF" }]} />}
			{!engine && dawn && !underground && <DawnCounter moment={dawn} width={width} top={rows * scale * SIEGE_CONFIG.dawn.top} pixel={scale / 6} still={!animate} />}
			{wide && raids && active && (lost || ending === "plate") && <CrownPlate lost={lost} held={lost ? front.held ?? 1 : (front.days ?? 0) + 1} motto={t("camp.loss.motto")}
				told={shop?.defeatText} retry={shop?.retryText} width={width} still={!animate} busy={settling} restart={() => { cancelAnimation(heroX);
					ride.value = freshRide();
					manual.value = 1;
					heroX.value = CORE_X + 24;
					setStage("away");
					if (visiting) void visiting.call("again");
					else setFront(prev => ({ ...freshFront, ...remembered(prev) })); }} />}
			{/* one quiet line over the rider without his crown, and in the water under him */}
			{ending === "words" && !lost && [false, true].map(water => <GhostWords key={String(water)} mirrored={water} big={roomy} small step="bye" heroX={heroX} width={width} scale={scale} quiet={!animate} text={t("camp.loss.words")}
				top={water ? Math.min(Math.round(rows * scale) - (roomy ? 24 : 17), Math.round((skyRows + WATER_TOP + (WATER_TOP - LOSS_ROW) / SIEGE_CONFIG.water.squash) * scale) - (roomy ? 22 : 15)) : Math.round((skyRows + LOSS_ROW) * scale)} />)}
			{!engine && dark && (moon === "blood" || wrath) && <View testID="blood-moon" pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#B000152B" }]}>
      </View>}
			{!engine && animate && !underground && weather !== "clear" && (dark || weather === "snow") && (
				<>
          <Precipitation skyRows={skyRows} snow={weather === "snow"} scale={scale} width={width} far/>
          <Precipitation skyRows={skyRows} snow={weather === "snow"} scale={scale} width={width}/>
        </>
			)}
			{shop && <View pointerEvents="none" testID="camp-stones" style={{ opacity: cut ? 0 : 1, position: "absolute", right: clean ? 18 : 6, top: 5 }}>
				{clean ? <PurseSlide wanted={!!offer || held.count > 0} stamp={coins + ":" + denied}><SiegePurse coins={inPurse} gems={own ? gems(front) + (front.vault ?? 0) - (held.gem ? held.count : 0) : 0} size={purse} denied={denied} /></PurseSlide>
					: <SiegePurse coins={inPurse} gems={own ? gems(front) + (front.vault ?? 0) - (held.gem ? held.count : 0) : 0} size={purse} denied={denied} />}
			</View>}
			{giant && own && roomy && !staged && (raidStage === "walk" || raidStage === "attack") && (front.colossus ?? COLOSSUS_HP) > 0 && <ColossusBar left={front.colossus ?? COLOSSUS_HP} name={t("camp.colossus")} width={width} />}
			{clean && own && <SavingCrown mark={(front.days ?? 0) + ":" + islandId} text={t("camp.saving")} />}
			{interactive && !clean && <HudStamina ride={ride} />}
			{interactive && !staged && shop?.hire && <CoastActions trader={trader} horn={horn} linked={setLinked} offer={(label, x, pay, price) => crowded || mission ? null : <View pointerEvents="box-none" style={dock}><CampPayment {...stall(x, price)} key={label} label={label} price={price} big={roomy} affordable={shop.coins >= price}
				sound={shop.sound} width={width} destination={(skyRows + 17) * scale} animate={animate} pay={pay} /></View>} farm={!!districts?.mill||!!shop.districts?.mill||!!levels.fire} owned={shop.owned??[]} heroX={heroX} busy={spending} hire={spend} west={boundary.west} east={boundary.east}
    jump={x=>{cancelAnimation(heroX);dir.value=velocity.value=lead.value=0;manual.value=1;heroX.value=x;emitFx({t:"teleport",x});}}/>}
   {interactive && !clean && shop?.expedition && <HudStats gems={gems(front)} vault={front.vault} island={front.island ?? 1} done={deeds} small={!roomy} style={{ position: "absolute", right: 6, top: 8 + purse * 1.15 }} />}
			{own && shop && wide && active && !lost && <Crossing hidden={awaited || !!cut?.held} told={!front.wreck && named === islandId} sailing={front.sailing} landed={front.landed} big={roomy} quiet={!animate} title={t("camp.island." + islandId)} detail={(!front.wreck && front.endless?.round ? t("endless.shore", { n: roman(front.endless.round + 1) }) : t(front.wreck ? "camp.landed.wreck" : "camp.island." + islandId + ".about")) + (front.wreck ? "" : " " + t(`camp.isle.${islandId}.law`) + ".")} />}
			{topBanner && <GhostWords key={topBanner.key} big={roomy} step={topBanner.step} targetX={topBanner.targetX} hushed={"hushed" in topBanner ? topBanner.hushed : undefined} heroX={heroX} width={width} scale={scale} top={wordsTop} quiet={!animate} text={topBanner.text} />}
			{reign && <Reign front={front} name={t("camp.island." + islandId)} quiet={!animate} big={roomy && rows * scale >= 420} done={() => setFront(prev => ({ ...prev, tally: { ...prev.tally, told: 1 } }))} />}
			{!!hint && !staged && (clean ? <Caption key={hint} text={hint} big={roomy} /> : <HudHint text={hint} big={roomy} pad={pad} />)}
			{!hint && !staged && roomy && !!supplyTold && kept4night && !crowded && !mission && (clean ? <Caption key={"supply" + supplyTold} text={t("camp.supply." + kept4night)} detail={t("camp.supply." + kept4night + ".about")} big stay />
				: <HudHint text={t("camp.supply." + kept4night) + ": " + t("camp.supply." + kept4night + ".about")} big pad={pad} />)}
			{interactive && !clean && fresh(60000) && !landing && !front.chase && <ToCamp heroX={heroX} text={t("camp.toCamp")} pad={pad} go={() => navigate(CORE_X + 21)} />}
			{interactive && shop?.expedition && !front.sailing && !landing && !front.chase && !front.bomb && !front.assault && <>
				{!clean && (front.boat || (!!hammers && !!recruits.length && !front.launch && (front.ship ?? 0) < SHIP_COINS)) && spot !== "boat" && spot !== "bell" && spot !== "stocks" && !fresh(60000) && !dawn && <HudLink testID="ride-to-ship" text={shop.expedition.pier}
					onPress={() => navigate(front.boat ? SITE.bell + inset : SITE.stocks)} style={{position:"absolute", top: 6, left: pad ? 190 : 100}} />}
				{!clean && front.detonated && shop.expedition.ready && spot !== "heart" && <HudLink testID="ride-to-heart" text={shop.expedition.cave}
					onPress={() => navigate(RIFT_EAST - inset - 8)} style={{position:"absolute", top: 44, left: pad ? 190 : 100}} />}
				{wonHere && !collapse && !!shop.expedition.victory && <Pressable testID="cave-victory" accessibilityRole="button" onPress={() => setWonHere(false)} style={{position:"absolute", alignSelf:"center", bottom: 62, maxWidth:"76%"}}>
					<PixelFrame tone="gold" style={{ paddingHorizontal: 14, paddingVertical: 10 }}><Text style={{fontFamily:"Silkscreen", fontSize:12, lineHeight:17, textAlign:"center", color:"#FFE08A"}}>{shop.expedition.victory}</Text></PixelFrame>
				</Pressable>}
			</>}
			{freeMission && mission && <ActionButton testID="camp-mission" icon={MISSION_ICON[mission]} tone="find" keys={onGlass() ? undefined : "S"} big={roomy} place={besides}
				onPress={() => void actHere()} label={missionName} title={missionName} />}
			{interactive && !staged && slot === "deposit" && !!inBank(front) && !poured && shop?.expedition &&
				<ActionButton testID="collect-trade" icon="coin" tone="pay" big={roomy} place={besides} onPress={withdraw}
					label={shop.expedition.labels.withdraw} title={"+" + inBank(front)} detail={shop.expedition.labels.withdraw} />}
			<View pointerEvents="box-none" style={[dock, staged && { display: "none" }]}>
			{interactive && !front.bomb && paid && mission && shop?.expedition && !purchasable && !striking &&
				<CampPayment {...stall(mission === "ship" ? SITE.stocks : mission === "mine" ? SITE.mine : SITE.bell + inset, 1)} key={mission + (front.ship ?? 0) + ":" + (front.mine ?? 0) + ":" + (front.pier ?? 0)}
					label={missionName + (mission === "ship" ? ` ${front.ship ?? 0}/${SHIP_COINS}` : mission === "mine" ? ` ${front.mine ?? 0}/${mineOf(front)?.coins}` : mission === "pier" ? ` ${PIER_COINS - (front.pier ?? 0)}/${PIER_COINS}` : "")} price={1} big={roomy} affordable={shop.coins >= 1}
					sound={shop.sound} width={width} destination={(skyRows + 17) * scale} animate={animate} pay={() => void actHere()} />}
			{interactive && !front.bomb && !!jewels && mission && shop?.expedition && !purchasable && !striking &&
				<CampPayment gem {...stall(heroStop[mission] ?? heroX.value, jewels, true)} key={"gem" + mission} label={mission === "shrine" ? t("camp.shrine.price", { name: missionName }) : t(mission === "sage" ? "camp.gem.open" : "camp.gem.price", { name: missionName, n: jewels })} price={jewels} big={roomy}
					affordable={gems(front) >= jewels && (mission !== "shrine" || shop.coins >= 1)} sound={shop.sound} width={width} destination={(skyRows + 17) * scale} animate={animate} pay={() => void actHere()} />}
			{interactive && !front.bomb && !!wanted && shop?.expedition && !purchasable && !striking && !paid &&
				<CampPayment gem {...stall(heroStop[wanted] ?? heroX.value, gemCost(wanted), true)} key={"wanted" + wanted} label={deedName} price={gemCost(wanted)} big={roomy} affordable={false}
					short={{ title: t(wanted === "sage" ? "camp.gem.open" : "camp.gem.price", { name: deedName, n: gemCost(wanted) }), detail: t("camp.gem.where", { n: gems(front) }) }}
					sound={shop.sound} width={width} destination={(skyRows + 17) * scale} animate={animate} pay={() => {}} />}
			{growing && lot && raising && shop && <CampPayment {...stall(lots.find(it => it.id === lot)?.x ?? heroX.value, raising.price)} key={"lot" + lot + ":" + raising.to} label={raising.label} price={raising.price} big={roomy} affordable={shop.coins >= raising.price}
				sound={shop.sound} width={width} destination={(skyRows + 17) * scale} animate={animate} pay={() => void raiseLot(lot, raising)} />}
			{arming && tool && shop && <CampPayment {...stall(STANDS[tool].x, toolPrice)} key={"tool" + tool + onRack(front, tool) + ":" + toolsOf(front, levels, tool)} label={t("camp.tool." + tool + (toolsOf(front, levels, tool) + onRack(front, tool) ? "" : ".first"))} price={toolPrice} big={roomy} affordable={shop.coins >= toolPrice}
				sound={shop.sound} width={width} destination={(skyRows + 17) * scale} animate={animate} pay={() => void arm(tool)} />}
			{reaping && shop && <CampPayment {...stall(STANDS.scythe.x, scythePrice)} key={"scythe" + (front.scythes ?? 0) + ":" + farmersOf(front, mill).length} label={t("camp.tool.scythe")} price={scythePrice} big={roomy} affordable={shop.coins >= scythePrice}
				sound={shop.sound} width={width} destination={(skyRows + 17) * scale} animate={animate} pay={() => void orderScythe()} />}
			{signing && shop && <CampPayment {...stall(place === "monolith" ? monolithX : heroX.value, SIGN_COINS)} key={"sign" + (front.monolith ?? 0)} label={t("camp.monolith") + ` ${front.monolith ?? 0}/${SIGNS}`} price={SIGN_COINS} big={roomy} affordable={shop.coins >= SIGN_COINS}
				sound={shop.sound} width={width} destination={(skyRows + 17) * scale} animate={animate} pay={() => void lightSign("coins")} />}
			{moving && shiftTo && shop && <CampPayment {...stall(SHIFT_X[shiftTo], SHIFT_COINS)} key={"shift" + shiftTo} label={t("camp.shift." + shiftTo)} price={SHIFT_COINS} big={roomy} affordable={shop.coins >= SHIFT_COINS}
				sound={shop.sound} width={width} destination={(skyRows + 17) * scale} animate={animate} pay={() => void sendOver(shiftTo)} />}
			{trading && guest && shop && <CampPayment {...stall(guestX, dealPrice)} key={"guest" + guest} label={guest === "trader" ? t("camp.guest.trader", { rune: t("camp.rune." + guestHere(front)!.rune) }) : t("camp.guest.minstrel")} price={dealPrice} big={roomy} affordable={shop.coins >= dealPrice}
				sound={shop.sound} width={width} destination={(skyRows + 17) * scale} animate={animate} pay={() => void deal()} />}
			{redeeming && shop && <CampPayment {...stall(heroX.value, REDEEM)} key="redeem" label={t("camp.coop.redeem")} price={REDEEM} big={roomy} affordable={shop.coins >= REDEEM}
				sound={shop.sound} width={width} destination={(skyRows + 17) * scale} animate={animate} pay={() => void redeem()} />}
			{seating && shop && <CampPayment {...stall(front.resting!.x, SEAT_COINS)} key="seat" label={t("camp.seat")} price={SEAT_COINS} big={roomy} affordable={shop.coins >= SEAT_COINS}
				sound={shop.sound} width={width} destination={(skyRows + 17) * scale} animate={animate} pay={() => void takeUp()} />}
			{interactive && !fighting && !front.bomb && purchasable && slot && shop?.stationLabels &&
				<CampPayment {...stall(stations[slot], stationPrice)} key={slot} flag={slot.endsWith("Flag")} label={shop.stationLabels[slot]} price={stationPrice} big={roomy} affordable={shop.coins >= stationPrice}
					sound={shop.sound} width={width} destination={(skyRows + 17) * scale} animate={animate} pay={() => void buyStation(slot)} />}
			{interactive && !fighting && plotAvailable && !seating && !!shop?.hire && <CampPayment {...stall(plots[plot].x, plotPrice)} key={"plot"+plot+land.cleared+":"+plotPrice}
				label={t("camp.plot." + (farmGrows(land,plot) ? "manor" : land.cleared & (1<<plot) ? plots[plot].type : merchantHere(front) && lastShelter(land,plot) ? "merchant" : "cut"))} price={plotPrice} big={roomy} affordable={shop.coins>=plotPrice}
				sound={shop.sound} width={width} destination={(skyRows+19)*scale} animate={animate} pay={()=>void develop()}/>}
			{felling && marked && shop && <CampPayment {...stall(marked.x, 1)} key={"tree" + marked.tree} label={t(lastGuard(afterAxe(land), marked.tree) ? "camp.plot.last" : "camp.plot.cut")} price={1} big={roomy} affordable={shop.coins >= 1}
				sound={shop.sound} width={width} destination={(skyRows + 17) * scale} animate={animate} pay={() => void markTree()} />}
			{ready && power && <PowerButton testID={power === "gust" ? "camp-wings" : "camp-power"} icon={POWER_ICON[power]} label={t("camp.act." + POWER_NAME[power])} onPress={usePower}
				style={pad ? { right: 33 + edge, bottom: clean ? 112 : 190 } : { right: 6, bottom: 54 }} />}
			{skilled && roomy && <SkillButton kind={skill.kind} charge={charge} busy={!!spell} label={t("camp.skill." + skill.kind)} onPress={castSkill} style={skillAt} />}
			{skilled && roomy && <ShardPurse shards={front.shards} style={{ right: skillAt.right + (front.supply ? 128 : 84), bottom: skillAt.bottom + 2 }} />}
			{skilled && roomy && front.supply && <SupplyMark supply={front.supply} on={!!supply && stage !== "away"} label={t("camp.supply." + front.supply)} onPress={() => tellSupply(campNow())} style={{ right: skillAt.right + 82, bottom: skillAt.bottom + 4 }} />}
			{striking && clean && <PowerButton icon="swords" testID="camp-strike" label={t("camp.strike")} onPress={swing}
				style={{ right: 102 + edge, bottom: 24 }} />}
			{striking && !clean && (
				<ActionButton testID="camp-strike" icon="swords" tone="fight" big={roomy} active={swinging} onPress={swing} label={t("camp.strike")}
					title={t(foeNear ? "camp.act.strike" : nestNear ? "camp.crypt.strike" : "camp.act.portal")} keys={onGlass() ? undefined : t("camp.act.space")} />
			)}
			{selling && near && price !== null && shop && (
				<CampPayment {...stall(cold && near === "hall" ? HEARTH_X : BOOTHS[near].x, price)} key={`${near}:${price}:${shop.coins >= price}:${animate}`}
					label={cold && near === "hall" ? t("camp.hire.light") : shop.label(near)!} price={price} big={roomy} affordable={shop.coins >= price} sound={shop.sound}
					width={width} destination={(skyRows + 17) * scale} animate={animate} pay={() => void pay(near, price)} />
			)}
			</View>
			{calls && !crowded && !mission && <ActionButton testID="camp-altar" icon="gem" tone="find" keys={onGlass() ? undefined : "S"} big={roomy} place={besides} onPress={() => setPraying(true)} label={t("camp.altar")} title={t("camp.altar")} />}
			{altar && praying && altarAwake(front) && <ChoiceCards key="altar" testID="altar-choice" title={t("camp.altar")} leave={t("camp.altar.leave")} onLeave={() => setPraying(false)} onPick={id => void accept(id as Pact)} cards={[
				{ id: "dark", art: CARD_ART.dark, name: t("camp.altar.dark"), about: t("camp.altar.dark.about"), tone: "danger", shut: !darkPrice(coins, !!bleeds), note: t("camp.altar.price." + (darkPrice(coins, !!bleeds) ?? "none"), { n: DARK.coins }) },
				{ id: "light", art: CARD_ART.light, name: t("camp.altar.light"), about: t("camp.altar.light.about"), tone: "gold", shut: coins < LIGHT.coins, note: t("camp.altar.price.coins", { n: LIGHT.coins }) }]} />}
			{signing && RUNES.some(rune => shardsOf(front, rune) > 0) && <RuneOffer key="monolith" runes={RUNES.filter(rune => shardsOf(front, rune) > 0)} title={t("camp.monolith.shard")} about={() => t("camp.monolith.about")} onPick={rune => void lightSign(rune)} style={{ left: 0, right: 0, bottom: pad ? 104 : 116 }} />}
			{runesHere.length > 0 && runeSite && !doctrine && !snowed && !laid && <RuneOffer key={runeSite} runes={runesHere} title={t("camp.rune.set")} about={rune => t(`camp.rune.${runeKind(runeSite)}.${rune}.about`)} onPick={inlay} style={{ left: 0, right: 0, bottom: pad ? 104 : 116 }} />}
			{doctrine && <ChoiceCards key={"doctrine" + doctrine} testID="doctrine-choice" title={t("camp.doctrine." + doctrine)} cards={DOCTRINES[doctrine].map(id => ({ id, art: CARD_ART[id], name: t("camp.doctrine." + id), about: t(`camp.doctrine.${id}.about`) }))}
				onPick={id => { act(prev => chooseDoctrine(prev, id as Doctrine)); emitFx({ t: "bless", x: heroX.value }); }} />}
			{snowed && <ChoiceCards key="edict" testID="edict-choice" title={t("camp.edict")} cards={EDICTS.map(id => ({ id, art: id === "watch" ? CARD_ART.walls : CARD_ART.gold, name: t("camp.edict." + id), about: t(`camp.edict.${id}.about`) }))}
				onPick={id => { act(prev => decree(prev, id as Edict)); emitFx({ t: "bless", x: heroX.value }); }} />}
			{laid && <ChoiceCards key="cards" testID="sortie-choice" title={t("siege.pick")} cards={giftChoices(laid, t)} onPick={id => { act(prev => pickCard(prev, Number(id))); emitFx({ t: "spark", x: heroX.value }); }} />}
			{cut && <Cutscene key={cut.id} cut={cut} words={cutWords} detail={cut.id.startsWith("isle") ? t(`camp.isle.${islandId}.law`) : cut.id === "freed" ? t("camp.cut.freed.about") : undefined} height={rows * scale} big={roomy} done={endCut} />}
			{mapOpen && interactive && !!front.boat && <CampMap front={front} width={width} height={rows * scale} quiet={!animate} sail={setSail} close={() => openMap(false)} />}
			{!!feast && <CampFinale key={feast} front={front} kind={feast as 1 | 2} width={width} height={rows * scale} quiet={!animate} round={front.endless && roundDone(front) ? front.endless.round + 2 : undefined} reward={front.endless ? undefined : shop?.expedition?.victory} done={() => setFront(prev => roundDone(prev) ? nextRound(prev, campNow()) : { ...prev, hailed: feast })} />}
		</View></CleanContext.Provider>
	);
}

function Camera({ west, pad, waterMotion, depth, skyRows, scale, view, animate, follow, lead, steer, controls, children }: { west: number; pad: boolean; waterMotion:boolean; depth: number; skyRows: number; scale: number; view: number; animate: boolean; follow: SharedValue<number>; lead: SharedValue<number>; steer: (dir: number) => void; controls: boolean; children: React.ReactNode }) {
	const lo = west * scale;
	const hi = (WORLD_W - CAMERA_MARGIN) * scale - view;
	// the camera keeps the monarch in the middle of the view and never shows the far ends of the world
	const style = useAnimatedStyle(() => {
		const centred = animate ? (follow.value + lead.value) * scale - view / 2 : (CORE_X + 32) * scale - view / 2;
		return { transform: [{ translateX: -Math.max(lo, Math.min(hi, centred)) }] };
	});
	return (
		<View style={{ width: view, height: Math.round((skyRows + depth) * scale), overflow: "hidden" }}>
 <View style={[{width:view,height:Math.round((skyRows+(mirrorScene?WATER_TOP:depth))*scale),overflow:"hidden"},mirrorScene?{WebkitBoxReflect:"below 0px"} as object:null]}>
 			<Animated.View style={[{ position: "absolute", left: 0, top: skyRows * scale, width: WORLD_W * scale, height: Math.round(depth * scale) }, style]}>{children}</Animated.View>
 </View>
 {mirrorScene&&<Water y={Math.round((skyRows+WATER_TOP)*scale)} animate={waterMotion}/>}
			{controls && (
				<>
					<SteerButton side="left" steer={steer} pad={pad} />
					<SteerButton side="right" steer={steer} pad={pad} />
				</>
			)}
		</View>
	);
}

/** After a landing the camp is a long way off. */
/** The power of the mount: a small square by the thumb, with its key. It never stands in the way of what is bought or struck. */
function PowerButton({ icon, label, onPress, testID, style }: { icon: ActionIcon; label: string; onPress: () => void; testID: string; style: object }) {
	const clean = useClean();
	return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} {...AT_ONCE} onPress={onPress} style={{ position: "absolute", ...style }}>
		{({ pressed }) => clean ? <View style={{ width: 54, height: 54, alignItems: "center", justifyContent: "center", opacity: pressed ? 1 : .62 }}><PixelIcon name={icon} size={36} /></View> : <PixelFrame tone="find" pressed={pressed} style={{ height: 46, minWidth: 46, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 9 }}>
			<PixelIcon name={icon} size={27} />
			{!onGlass() && <KeyCap text="Q" />}
		</PixelFrame>}
	</Pressable>;
}

function ToCamp({ heroX, text, pad, go }: { heroX: SharedValue<number>; text: string; pad: boolean; go: () => void }) {
	const [far, setFar] = React.useState(true);
	useEffect(() => {
		const look = setInterval(() => setFar(heroX.value < CORE_X - 60), 400);
		return () => clearInterval(look);
	}, [heroX]);
	return far ? <HudLink testID="ride-to-camp" text={text} onPress={go} style={{ position: "absolute", top: 6, left: pad ? 190 : 100 }} /> : null;
}

/** A thing in the world that sways in the wind, hinged at its foot. */
function Sway({ amp, speed, phase, children, style }: { amp: number; speed: number; phase: number; children: React.ReactNode; style: object }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withRepeat(withTiming(1, { duration: speed, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(t);
	}, [t, speed]);
	const sway = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.sin(t.value * Math.PI * 2 + phase) * amp}deg` }] }));
	return <Animated.View style={[style, { transformOrigin: "50% 100%" } as object, sway]}>{children}</Animated.View>;
}

/** The blows of the axe go through a trunk: a pixel to one side, a pixel to the other, and it stands again. It never leans. */
function Struck({ scale, children, style }: { scale: number; children: React.ReactNode; style: object }) {
	const t = useSharedValue(0);
	useEffect(() => {
		// in step with the axe (Knocker, camp/people.tsx)
		t.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(t);
	}, [t]);
	const jolt = useAnimatedStyle(() => ({ transform: [{ translateX: (t.value < .4 || t.value > .62 ? 0 : t.value < .5 ? 1 : -1) * scale / 6 }] }));
	return <Animated.View style={[style, jolt]}>{children}</Animated.View>;
}

/** The tree on a plot. */
function PlotTree({island,index,scale,animate,due,season}:{island:number;index:number;scale:number;animate:boolean;/** the axe is at it: when it will come down */due?:number;season:Season}) {
 const x = treeOf(index);
 const cutting = usePast(due === undefined ? undefined : due - CUT_MS);
 const plant = kinOf(PLOT_TREES[index], island), h = plantSize(plant).h;
 const root = {position:"absolute" as const,left:x*scale,top:(GROUND_Y-h)*scale,width:1,height:h*scale};
 const tree = <Growing plant={plant} season={season} x={trunkShift(plant)} floor={h} scale={scale}/>;
 return <View {...siegeTag({ siege: "back" })}>{animate && cutting ? <Struck style={root} scale={scale}>{tree}</Struck> : <View style={root}>{tree}</View>}</View>;
}
/** A tree of the edge that is paid for: it stands still until the axe is there. */
function Axed({due,style,scale,quiet,children}:{due?:number;style:object;scale:number;quiet:boolean;children:React.ReactNode}) {
 const cutting = usePast(due === undefined ? undefined : due - CUT_MS);
 return <View testID="edge-tree" {...siegeTag({ siege: "back" })}>{cutting && !quiet ? <Struck style={style} scale={scale}>{children}</Struck> : <View style={style}>{children}</View>}</View>;
}
/** Where a wall will stand: dug earth with stakes in it. In the snow it is white on top. */
function WallSite({x,season,scale,testID}:{x:number;season:Season;scale:number;testID:string}) {
 return <GridThing name="site" testID={testID} frame={Number(season==="winter")} x={x} floor={GROUND_Y+2/GRID_CELL} scale={scale} tag={siegeTag({siege:"build",siegeGlow:"yes"})}/>;
}
/** The banner a squad sets out from. It is there from the first day and grows with the hall. */
function Banner({side,x,level,look,scale,quiet}:{side:Flank;x:number;level:number;look:StyleId;scale:number;quiet:boolean}) {
 return <View testID={"banner-"+side} {...siegeTag({ siege: "build" })} style={{ position: "absolute", left: 0, top: 0 }}>
  <BuildingImage world waves={!quiet} id="flag" look={look} level={level} k={scale} x={x*scale} ground={GROUND_Y*scale}/>
 </View>;
}
/** A plot being built on, or built: `work` is how far the builder has got with it. */
function PlotRaise({work,children,shape,...box}:{work?:Progress;children:React.ReactNode;x:number;w:number;h:number;shape?:Outline;scale:number;quiet:boolean;season:Season}) {
 const {season:_,...rise}=box;
 return !work ? <>{children}</> : <>
  <Raise {...rise} {...work}>{children}</Raise>
  <Scaffold x={box.x} w={box.w} h={box.h} shape={shape} scale={box.scale} {...work} testID="plot-scaffold"/>
 </>;
}

/** A lookout on a plot: in its first scaffold, or a level higher in another one. */
function LiftedTower({ x, level, work, rise, look, scale, season, quiet }: { x: number; level: number; work?: Progress; rise?: Rise; look: StyleId; scale: number; season: Season; quiet: boolean }) {
	const art = (n: number) => <Outlook x={x} level={n} look={look} scale={scale} />;
	if (rise && !work) return <>{rise.from > 0 && art(rise.from)}<Raise x={x} w={9} h={SIZE.tower(level)} start={rise.start} done={rise.done} ms={rise.ms} scale={scale} quiet={quiet}>{art(level)}</Raise></>;
	return <PlotRaise work={work} x={x} scale={scale} season={season} w={9} h={SIZE.tower(level)} quiet={quiet}>{art(level)}</PlotRaise>;
}

/**
 * An outer farm. First a wheel in the brook and a patch of wheat: its two men have nowhere to sleep and run behind a wall at dusk.
 * Then a stone house with a hearth beside it, more wheat, four men, and they stay in for the night.
 */
function Homestead({ x, manor, upgrade, work, scale, season, live, quiet, dark, fieldHeight }: { x: number; manor: boolean; upgrade: boolean; work?: Progress; scale: number; season: Season; live: boolean; quiet: boolean; dark: boolean; fieldHeight: object }) {
	const patch = (at: number) => <Animated.View key={at} testID="farm-patch" {...siegeTag({ siege: "back", siegeWind: "field" })} style={[{ position: "absolute", left: 0, top: 0, width: 0, height: GROUND_Y * scale, transformOrigin: "50% 100%" }, fieldHeight]}><IslandArt id={8} x={at} h={3} scale={scale} /></Animated.View>;
	const box = { scale, quiet, season };
	const wheel = <Spot name="waterwheel" testID="farm-wheel" x={x + WHEEL_AT} season={season} scale={scale} ms={live && season !== "winter" ? 140 : 0} tag={siegeTag({ siege: "build" })} />;
	const house = <><Spot name="farmhouse" testID="farm-house" x={x + 2.4} frame={dark ? 1 : 0} season={season} scale={scale} tag={siegeTag({ siege: "build", ...(dark ? { siegeLight: "window" as const } : {}) })} />{!work && <Chimney name="farmhouse" x={x + 2.4} at={[47, 1]} scale={scale} />}</>;
	return <>
		{(manor ? [x - 10.5, x + 9.6] : work && !upgrade ? [] : [x + 4.6]).map(patch)}
		{work && !upgrade ? <PlotRaise {...box} work={work} x={x + WHEEL_AT} w={6.5} h={6} shape="waterwheel">{wheel}</PlotRaise> : wheel}
		{(manor || upgrade) && <PlotRaise {...box} work={upgrade ? work : undefined} x={x + 2.4} w={11} h={7.4} shape="farmhouse">{house}</PlotRaise>}
	</>;
}
/** The wheel turns where the brook comes out of the bank. */
const WHEEL_AT = -4.4;

/** One tree of the forest behind the camp. It stands still: the wind is seen in the grass, the flags and the leaves in the air. */
function ForestTree({ f, scale, season, sea }: { f: Backdrop; scale: number; season: Season; /** the plain renderer's west end of the island: the engine thins these trees itself */ sea?: { follow: SharedValue<number>; view: number; west: number; shore: number } }) {
	const { w, h } = plantSize(f.plant);
	const style = useAnimatedStyle(() => {
		if (!sea) return {};
		// where this tree of the drifting layer stands over the bank right now: none over the water
		const scroll = Math.max(sea.west, Math.min(WORLD_W - CAMERA_MARGIN - sea.view, sea.follow.value - sea.view / 2));
		const at = f.x + (scroll + sea.view / 2 - WORLD_MID) * 0.26;
		return { opacity: f.dim * Math.max(0, Math.min(1, (at - sea.shore - 5) / 20)) };
	});
	return (
		<Animated.View
			style={[{ position: "absolute", left: (f.x - w / 2) * scale, top: (GROUND_Y - f.lift - h) * scale, width: w * scale, height: h * scale, opacity: f.dim, transformOrigin: "50% 100%" } as object, style]}>
			<Growing plant={f.plant} season={season} x={w / 2} floor={h} scale={scale} flip={f.flip} />
		</Animated.View>
	);
}

/** The field: cut into strips that each lean with the wind a moment after their neighbour, so a wave runs through the ears. */
function WheatStrip({ src, i, count, w, h, wind }: { src: ImageSourcePropType; i: number; count: number; w: number; h: number; wind: SharedValue<number> }) {
	const style = useAnimatedStyle(() => {
		const a = wind.value * Math.PI * 2 * 2 - i * 0.55;
		const gust = 0.65 + 0.35 * Math.sin(wind.value * Math.PI * 2 + i * 0.2);
		return { transform: [{ skewX: `${Math.sin(a) * 4.5 * gust}deg` }, { scaleY: 1 + Math.sin(a + 1) * 0.012 }] };
	});
	const sw = w / count;
	return (
		<Animated.View style={[{ position: "absolute", left: i * sw, top: 0, width: sw + 0.5, height: h, overflow: "hidden", transformOrigin: "50% 100%" } as object, style]}>
			<Image source={src} resizeMode="stretch" style={[{ position: "absolute", left: -i * sw, top: 0, width: w, height: h }, PIXELATED]} />
		</Animated.View>
	);
}

/** The reflected rift uses the very same frame as the one on the bank. */
function ForestRift({ hp, animate, clock, follow, p, scale, live }: {
	hp: number; animate: boolean;
	clock: SharedValue<number>; follow: SharedValue<number>; p: (typeof WORLD_PROPS)[number]; scale: number; live: boolean;
}) {
	const w = p.w * scale, h = p.h * scale;
	const centre = p.x + p.w / 2;
	const pulse = useHitFlash(animate);
	const previous = React.useRef(hp);
	useEffect(() => {
		if (hp < previous.current) pulse.hit();
		previous.current = hp;
	}, [hp]);
	const height = useSharedValue(1);
	useEffect(() => {
		if (hp) height.value = 1;
		else height.value = animate ? withTiming(0.2, { duration: 650, easing: Easing.out(Easing.bounce) }) : 0.2;
	}, [hp, animate, height]);
	const ruins = useAnimatedStyle(() => ({
		opacity: 0.6 + 0.4 * height.value,
		transform: [{ scaleX: p.flip ? -1 : 1 }, { scaleY: height.value }],
	}));
	const frame = useAnimatedStyle(() => {
		const proximity = Math.max(0, Math.min(1, (34 - Math.abs(follow.value - centre)) / 22));
		const f = !hp ? 0 : Math.min(23, Math.floor(Math.max(clock.value, proximity * 6)));
		return { transform: [{ translateX: -(f % 12) * w }, { translateY: f >= 12 ? -h : 0 }] };
	});
	return (
		<Animated.View testID={live ? (hp ? (p.flip ? "camp-rift-east" : "camp-rift-west") : "camp-rift-ruins") : undefined}
			{...siegeTag({ siege: "back", siegeHit: pulse.lit ? "yes" : undefined, ...(hp ? { siegeLight: "rift" as const } : {}) })}
			style={[{ position: "absolute", left: p.x * scale, top: (24 - p.h) * scale, width: w, height: h, overflow: "hidden", transformOrigin: "50% 100%" }, ruins]}>
			<Animated.Image source={p.src} resizeMode="stretch" style={[{ width: 12 * w, height: 2 * h }, PIXELATED, frame]} />
			{hp > 0 && hp < RIFT_HP && <View style={{ position: "absolute", left: "15%", top: 0, width: "70%", height: 4, backgroundColor: "#27102E" }}>
				<View style={{ height: 4, width: `${100 * hp / RIFT_HP}%`, backgroundColor: "#EE66D6" }} />
			</View>}
		</Animated.View>
	);
}

/** Two stacked tiles share one clock, so a snowfall costs one moving layer. */
function Precipitation({ far=false, skyRows, snow, width, scale }: { far?:boolean; skyRows: number; snow: boolean; width: number; scale: number }) {
	const clock = useSharedValue(0);
	const height = (24 + skyRows) * scale;
  const reveal=useSharedValue(0);
  const duration=(snow?6100:930)*(far?1.48:1);
  const drift=height*(snow?.13:.20);
  const curtain=useAnimatedStyle(()=>({height:height*reveal.value}));
	useEffect(() => {
		clock.value = 0;
		clock.value = withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1, false);
		reveal.value=0;
  return () => cancelAnimation(clock);
  }, [clock, snow]);
  useEffect(()=>{reveal.value=withTiming(1,{duration,easing:Easing.linear});return ()=>cancelAnimation(reveal)},[duration,reveal]);
	const fall = useAnimatedStyle(() => ({ transform: [
		{ translateY: (clock.value - 1) * height },
		{ translateX: -drift*clock.value+(snow?Math.sin(clock.value*6.283)*scale:0) },
	] }));
	const src = snow ? require("../assets/camp/snowfall.png") : require("../assets/camp/rainfall.png");
	return (
		<Animated.View testID={snow ? "camp-snow" : "camp-rain"} pointerEvents="none" style={[{ position: "absolute", width, overflow: "hidden" },curtain]}>
			<Animated.View style={[{ left: -(far?9:2)*scale, opacity: far?.16:snow?.48:.32 }, fall]}>
				{[0, 1].map((i) => <Image key={i} source={src} resizeMode="stretch" style={[{ width: width+2*drift+12*scale, height, left:(1-i)*drift }, PIXELATED]} />)}
			</Animated.View>
		</Animated.View>
	);
}

/** Everything outside the old scene: the sky and bank past each edge, the second wall, the fields, stands and portals. */
function Outlook({x,level,look,scale}:{x:number;level:number;look:StyleId;scale:number}) {
 return <BuildingImage world id="tower" look={look} level={level} k={scale} x={x*scale} ground={24*scale}/>;
}
/** Coins the banker throws out at once. */
const POUR_MOST = 9;
/** Where a coin buys a pair of hands: by the fire of the vagrants, or at the door of the house that stands there later. */
const nearTent = (x: number, house: boolean, camp: boolean) => { "worklet"; return (camp && Math.abs(x - SITE.hearth - 2) <= 4.4) || (house && Math.abs(x - SITE.tent) <= 7); };

/** A yard of the village: raised a level higher it is closed by its scaffold, and what was there stands until the new one is ready. */
function Yard({ id, level, work, scale, live, quiet, night }: { id: DistrictId; level: number; /** the level above is paid for */ work?: Work; scale: number; live: boolean; quiet: boolean; night: boolean }) {
	const x = DISTRICT_X[id], art = (n: number) => <District id={id} level={n} scale={scale} left={x - districtWidth(id, n) / 2} live={live} night={night} />;
	if (!work) return art(level);
	const w = districtWidth(id, level), h = SIZE.house(level), way = progressOf(work, WORK_MS);
	return <>{work.from > 0 && art(work.from)}<Raise x={x} w={w} h={h} {...way} scale={scale} quiet={quiet}>{art(level)}</Raise>
		<Scaffold testID={id + "-scaffold"} x={x} w={w} h={h} shape={`${id}-${level}` as Outline} {...way} scale={scale} /></>;
}

/** The house for hire goes up in its scaffold, as everything here does. */
function HireHouse({ stands, scale, season, quiet }: { stands: boolean; scale: number; season: Season; quiet: boolean }) {
	const [seen, setSeen] = React.useState({ stands, start: 0 });
	if (seen.stands !== stands) setSeen({ stands, start: stands ? campNow() : 0 });
	if (!stands) return null;
	const { w, h } = spotSize("house");
	const art = <Spot name="house" testID="hire-house" x={SITE.tent} season={season} scale={scale} tag={siegeTag({ siege: "build", siegeLight: "door" })} />;
	return seen.start ? <><Scaffold x={SITE.tent} w={w} h={h} shape="house" start={seen.start} ms={BUILD_MS} scale={scale} /><Raise x={SITE.tent} w={w} h={h} start={seen.start} ms={BUILD_MS} scale={scale} quiet={quiet}>{art}</Raise></> : art;
}

/** A sign over what will be lost. */
function Alarm({ x, row, scale, quiet }: { x: number; row: number; scale: number; quiet: boolean }) {
	const t = useSharedValue(0);
	useEffect(() => {
		if (!quiet) t.value = withRepeat(withTiming(1, { duration: 420, easing: Easing.inOut(Easing.quad) }), -1, true);
		return () => cancelAnimation(t);
	}, [t, quiet]);
	const bob = useAnimatedStyle(() => ({ transform: [{ translateY: -t.value * .7 * scale }] }));
	const { w, h } = spotSize("alarm");
	return <Animated.View testID="camp-alarm" {...siegeTag({ siege: "units" })} style={[{ position: "absolute", left: (x - w / 2) * scale, top: (row - h) * scale }, bob]}><SpotArt name="alarm" k={scale / 6} /></Animated.View>;
}

/** a barrel of fire burns down before the next one of a volley comes */
const BURNS_MS = 4300;
/** the blows on the walls are summed up so often, ms: every sum draws the camp anew */
const SIEGE_BEAT_MS = 900;
/** so near to the wall a raider can strike it, cells */
const STRIKERS = 14;
/** the horse has to stand so long before the hermit climbs down, ms */
const GET_DOWN_MS = 1200;
/** between two swings of the rider's sword */
const SWING_MS = 560;
const noWounds: Partial<Record<Flank, number>> = {};
const NO_RUNES: Rune[] = [];
/** the middle of every tower */
const TOWERS_AT = { tower: SITE.tower, yard: SITE.yard, p1: plots[1].x, p4: plots[4].x, p6: plots[6].x, p9: plots[9].x, p10: plots[10].x, p13: plots[13].x };


const WorldSides = React.memo(function WorldSides({ resting = false, bowsLeft, hammersLeft, scythes, kept, heights, tier, portals, farmed = false, warned = false, own = false, broken = false, island = 1, rises, works, blood, land, westWear, eastWear, inset, crop, rifts, hasEngine, season, depth, skyRows, districts, cavern, spawning, dark, snow, follow, view, levels, styles, earned, scale, animate }: { /** night or alarm: the masters of the stalls are in the hall */ resting?: boolean; /** what can still be bought at the two stalls; not told of another player's camp */ bowsLeft?: number; hammersLeft?: number; /** those that hang on the rack of the third, paid for */ scythes?: number; /** how high every wall and tower stands */ heights: Record<Site, number>; /** the same as written in the save: a ruin remembers its height there */ kept?: Partial<Record<Site, number>>; tier: number; /** where every portal stands or stood */ portals: ReturnType<typeof riftSites>; /** the pier lies broken */ broken?: boolean; /** the last trees that hide the merchant's camp are marked */ farmed?: boolean; /** the last trees that hide the vagrants are marked */ warned?: boolean; rises: readonly Rise[]; /** the same with the yards of the village */ works: readonly Work[]; /** the ship of this rider lies on the stocks here */ own?: boolean; /** 1..5: its wood */ island?: number; blood:boolean; land: Clearing; westWear: number; eastWear: number; depth: number; skyRows: number; inset: number; crop: SharedValue<number>; rifts: RiftHealth; hasEngine: boolean; season: ReturnType<typeof siegeSeason>; districts?: Districts; cavern?: boolean; spawning: boolean; dark: boolean; snow: boolean; follow: SharedValue<number>; view: number; levels: Record<BuildingId, number>; styles?: CampStyles; earned: number; scale: number; animate: boolean }) {
	const h = Math.round(depth * scale);
	const engine = useSiegeEngineOn();
	const wallLook = styles?.wall ?? "classic";
	const low = innerWalls(heights);
	const { west, east } = frontier(low, land.built);
	const inner = borders(low), banners = posts(west, east), road = roadOf({ west, east }, land);
	/** every wall there is: the inner ones, and the outer ones that stand or lie in ruins on their mounds */
	const walls = levels.wall ? (["west", "east"] as const).flatMap(side => {
		const wear = side === "west" ? westWear : eastWear, active = frontSite(land, side);
		const row = (site: Site, x: number, ruined = false) => ({
			key: site, site, level: Math.max(1, heights[site]), side, x, damage: ruined ? 1 : active === site && rises.find(it => it.site === site)?.from !== 0 ? wear : 0,
		});
		const result = low[side] ? [row(side, inner[side])] : [];
		for (const i of side === "west" ? [2, 8] : [5, 12]) {
			const site = ("p" + i) as Site, bit = 1 << i;
			const ruined = !!((land.fallen ?? 0) & bit) && land.job?.index !== i;
			if (land.built & bit || ruined) result.push(row(site, wallEdge(site, heights), ruined));
		}
		return result;
	}) : [];
	/** a wall that is built out of its ruins is as high as it was; one on a bare mound starts low */
	const rebuilt = (i: number) => (land.fallen ?? 0) & (1 << i) ? Math.max(1, kept?.[("p" + i) as Site] ?? levels.wall) : 1;
	const portal = useSharedValue(0);
	useEffect(() => {
		if (!animate) {
			portal.value = spawning ? 11 : 0;
		} else if (spawning) {
			portal.value = withSequence(
				withTiming(12, { duration: OPEN_MS, easing: Easing.linear }),
				withRepeat(withTiming(24, { duration: 1020, easing: Easing.linear }), -1, false),
			);
		} else if (portal.value > 0) {
			portal.value = Math.min(11, portal.value);
			portal.value = withTiming(0, { duration: 850, easing: Easing.linear });
		}
		return () => cancelAnimation(portal);
	}, [portal, spawning, animate]);
	const keep = keepFor(levels), lift = rises.find(it => keepFor(it.before).src !== keep.src);
	const keepWas = lift ? keepFor(lift.before) : null;
	const keepShown = (art: typeof keep) => <Image {...siegeTag({ siegeLight: "window" })} source={art.src} resizeMode="stretch" style={[{ position: "absolute", left: (KEEP_X - art.w / 2) * scale, top: (GROUND_Y - art.h) * scale, width: art.w * scale, height: art.h * scale }, PIXELATED]} />;
	const wind = useSharedValue(0);
	const pulse = useAnimatedStyle(() => ({ opacity: 0.5 + 0.42 * Math.sin(wind.value * Math.PI * 8) }));
	useEffect(() => {
		if (!animate) return;
		wind.value = withRepeat(withTiming(1, { duration: 6400, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(wind);
	}, [animate, wind]);
	const sunlight = useSharedValue(dark ? 0 : 1);
	useEffect(() => {
		sunlight.value = animate ? withTiming(dark ? 0 : 1, { duration: 2100 }) : dark ? 0 : 1;
	}, [animate, dark, sunlight]);
	const light = useAnimatedStyle(() => ({ opacity: sunlight.value * (snow ? 0.52 : 0.93) }));
	const westEnd = CAMERA_WEST + inset;
	const celestial=useAnimatedStyle(()=>({
  left:Math.max(westEnd*scale,Math.min((WORLD_W-CAMERA_MARGIN)*scale-view,follow.value*scale-view/2))+view*.32
 }));
 const trees = useAnimatedStyle(() => {
		const scroll = Math.max(westEnd, Math.min(WORLD_W - CAMERA_MARGIN - view / scale, follow.value - view / (2 * scale)));
		return { transform: [{ translateX: (scroll + view / (2 * scale) - WORLD_MID) * scale * 0.26 }] };
	});
 const pier=PIER_X+inset;
 const roadWest=Math.max(west,VILLAGE[0]),roadEast=Math.min(east,VILLAGE[1]);
 const isle={island,hp:rifts};
 const bare=bareGround({...isle,land},{west,east}),gone=goneGrowth({...isle,land},{west,east});
 const ripples={opacity:.32};
	const flight = useAnimatedStyle(()=>({transform:[{translateX:(wind.value*64-16)*scale},{translateY:Math.sin(wind.value*12)*scale*1.4}]}));
	const glow = useAnimatedStyle(()=>({opacity:.45+.38*Math.sin(wind.value*19),transform:[{translateY:Math.sin(wind.value*12)*scale}]}));
	const shine=useAnimatedStyle(()=>({opacity:.28+.12*Math.sin(wind.value*12.566),transform:[{translateX:scale*.8*Math.sin(wind.value*18.85)}]}));
  const fieldHeight = useAnimatedStyle(() => ({ transform: [{ scaleY: crop.value }] }));
	const layer = (live: boolean) => (
		<>
 {!engine && [false,true].map(day=><Animated.View key={String(day)} style={[{position:"absolute",top:-skyRows*scale,width:WORLD_W*scale,height:(skyRows+24)*scale},day?light:null]}>
 {Array.from({length:9},(_,i)=><Image key={i} source={day?require("../assets/camp/haze-day.png"):require("../assets/camp/haze-night.png")} resizeMode="stretch" style={[PIXELATED,{position:"absolute",left:Math.floor((i-1)*86*scale),width:Math.ceil(86*scale)+1,height:"100%"}]}/>)}
 </Animated.View>)}
 {!engine && <Animated.View style={[{position:"absolute",top:(-skyRows*.72-1)*scale},celestial]}><Disc scale={scale} night={dark} blood={blood&&dark}/></Animated.View>}
      {/* the forest behind everything: rows of dim trees along the whole bank */}
			{engine ? <View style={StyleSheet.absoluteFill} {...siegeTag({ siege: "forest" })}>
				{backdropOf(island).map((f, i) => <ForestTree key={i} f={f} scale={scale} season={season} />)}
			</View> : <Animated.View style={[StyleSheet.absoluteFill, {opacity:.66}, trees]}>
				{backdropOf(island).map((f, i) => (
					<ForestTree key={i} f={f} scale={scale} season={season} sea={{ follow, view: view / scale, west: westEnd, shore: SHORE_X + inset }} />
				))}
			</Animated.View>}
			{!engine && <View style={{ position: "absolute", left: -86 * scale, top: -skyRows * scale, width: (WORLD_W + 86) * scale, height: (23.5 + skyRows) * scale, backgroundColor: season === "winter" ? "rgba(176,202,244,0.26)" : season === "autumn" ? "rgba(229,132,52,0.24)" : season === "summer" ? "rgba(255,204,99,0.12)" : "rgba(178,204,231,0.20)" }} />}
			{!engine && dark && <View pointerEvents="none" style={{position:"absolute",left:-86*scale,top:15*scale,width:(WORLD_W+86)*scale,height:8*scale,backgroundColor:"#ABADE00B"}}/>}
			{animate && live && !(engine && dark) && Array.from({length:10},(_,i)=><Animated.View key={"air"+i} style={[{position:"absolute",left:(i*64+8)*scale,top:(dark?18:-skyRows*.45+i%4)*scale},dark?glow:flight]}>
				{dark ? [0,1,2,3].map(j=><View key={j} style={{position:"absolute",left:j*4.35*scale,top:(i*j%5)*scale,width:scale*.24,height:scale*.24,borderRadius:scale,backgroundColor:"#F8FF82"}}/>) :
 [0,1,2,3].map(j=><View key={j} style={{position:"absolute",left:-j*1.8*scale,top:[0,.65,-.6,.16][j]*scale}}><Swallow scale={scale*(.43+j*.035)} cell={scale}/></View>)}
			</Animated.View>)}
 <View style={StyleSheet.absoluteFill} {...siegeTag({ siege: "bank" })}><Shore scale={scale} pier={pier} west={roadWest} east={roadEast} paved={levels.wall >= STONE} broken={broken} snow={snow} season={season}/></View>
			{/* where the first palisade of either side will stand: a mound of earth, seen from the first day */}
			{own && (["west", "east"] as const).map(side => !low[side] && <WallSite key={"mound-" + side} testID={"mound-" + side} x={siteX(side, low)} season={season} scale={scale} />)}
			{/* the banner of the attack: outside the outermost wall of either side, and it moves out with the next one */}
			{(own || (!!levels.flag && !!levels.wall)) && (["west", "east"] as const).map(side => <Banner key={"banner-" + side} side={side} x={side === "west" ? banners.westFlag : banners.eastFlag} level={Math.max(1, levels.flag)} look={styles?.flag ?? "classic"} scale={scale} quiet={!animate} />)}
			{/* the fence comes with the first wall that stands, not with the coin that was paid for it */}
			{walls.some(it => rises.find(r => r.site === it.site)?.from !== 0) && (
				<Fence inner={inner} line={{ west, east }} fallen={{ west: !!((land.fallen ?? 0) & RING.west), east: !!((land.fallen ?? 0) & RING.east) }} stone={levels.wall >= STONE} scale={scale} season={season} quiet={!animate} live={live} />
			)}
			{/* the tent is a vagrants' camp now, out beyond the wall: the keep alone stands in the middle of the camp */}
			{!campGone(land) ? <><GridThing name="prop-tent" x={SITE.tent} scale={scale} />
			{/* the vagrants' fire beside the tent: the same hearth and flame as the camp fire, set down out beyond the stands */}
			<Campfire x={SITE.hearth} scale={scale} animate={animate && live} /></>
				: <Spot name="stump" x={SITE.hearth} season={season} scale={scale} tag={siegeTag({ siege: "back" })} />}
			{/* the other camps of the vagrants, each until its own two trees are cut (constants/Camps.ts) */}
			{campsOf({ island, land }).map(({ id, hearth, tent }) => <View key={id} testID={"vagrants-" + id} style={StyleSheet.absoluteFill}>
				<GridThing name="prop-tent" x={tent} scale={scale} />
				<Campfire x={hearth} scale={scale} animate={animate && live} />
			</View>)}
			{/* the rock the island ends in, a good way behind the last portal: its mouth is bare, for the bomb. It glows only while they pour out of it */}
			<Cliff x={RIFT_EAST - inset + CLIFF_IN} state={!cavern && !rifts.east ? "sealed" : !rifts.east && spawning ? "portal" : "open"} scale={scale} quiet={!animate || !live} />
			{yardThings({ tier, land, walls: low.east ? inner : null, mill: !!districts?.mill, forge: !!districts?.forge }).map(({ name, x }) => <GridThing key={name + x} testID={name} name={name} x={x} scale={scale} />)}
			{WORLD_PROPS.filter((p) => {
				if ((p.from ?? 0)>earned || (p.with && !districts?.[p.with]) || (p.tier ?? 0) > tier) return false;
				if (p.until && districts?.[p.until]) return false;
				if(p.motion==="portal") return true;
 const center=p.x+p.w/2;
 // what grows leaves everything free that stands on this island (constants/Axe.ts); a tree of the edge that has been cut is gone
 if(p.motion==="wind"&&(!clearOfThings(center,p.h>9,isle,road,own)||(p.h<=9&&Math.min(Math.abs(center-banners.westFlag),Math.abs(center-banners.eastFlag))<4)))return false;
 // a bush goes with its trees, and there is none between the walls
 if(p.plant&&p.tree===undefined&&((center>road.west-3&&center<road.east+3)||bare(center)))return false;
 if(p.tree!==undefined&&land.felled?.includes(p.tree))return false;
				return !overlapsPlot(p,land.cleared);
			}).sort((a, b) => Number(a.motion === "portal") - Number(b.motion === "portal")).flatMap((p): ((typeof WORLD_PROPS)[number] & { rift?: ReturnType<typeof riftSites>[number] })[] => p.motion !== "portal" ? [p]
				// one drawing for every portal of that side; the one by the pier is another (Coast.tsx)
				: portals.filter(r => !r.dock && (r.side === "east") === !!p.flip).map(r => ({ ...p, x: r.x - RIFT_WIDTH / 2, rift: r }))).map((p, i) => {
				if (p.rift) {
					const hp = !p.rift.open ? 0 : p.rift.next ? rifts[p.rift.side] : RIFT_HP;
					return hp ? <ForestRift key={i} hp={hp} animate={animate} p={p} live={live} scale={scale} follow={follow} clock={portal} />
						: <RiftRuins key={i} x={p.x} w={p.w} flip={p.flip} source={p.src as number} scale={scale} animate={animate && live} testID={live ? "camp-rift-ruins" : undefined} />;
				}
				if (p.plant) {
					// other islands have the same groves in another build, facing the other way
					const plant = kinOf(p.plant, island), { h } = plantSize(plant), high = p.h > 9;
					const root = { position: "absolute" as const, left: (p.x + p.w / 2) * scale, top: (GROUND_Y - h) * scale, width: 1, height: h * scale };
					const art = <Growing plant={plant} season={season} floor={h} scale={scale} flip={!!p.flip !== (island % 2 === 0)} />;
					if (land.axe && land.axe.tree === p.tree) return <Axed key={i} due={land.axe.due} style={root} scale={scale} quiet={!animate || !live}>{art}</Axed>;
					if (engine) return <View key={i} {...siegeTag({ siege: "back", ...(high ? {} : { siegeWind: "bush" }) })} style={root}>{art}</View>;
					return animate && live && !high ? <Sway key={i} amp={2} speed={3700 + i * 33} phase={i} style={root}>{art}</Sway> : <View key={i} style={root}>{art}</View>;
				}
				if (p.stall) return <Shop key={i} tool={p.stall} away={resting} quiet={!animate || !live} left={p.stall === "bow" ? bowsLeft : p.stall === "hammer" ? hammersLeft : scythes} x={p.x + p.w / 2} scale={scale} />;
				const box = { position: "absolute", left: p.x * scale, top: (GROUND_Y - p.h) * scale, width: p.w * scale, height: p.h * scale } as object;
				const img = <Image source={p.src} resizeMode="stretch" style={[{ width: "100%", height: "100%" }, p.flip ? { transform: [{ scaleX: -1 }] } : null, PIXELATED]} />;
				if (engine && p.motion === "field") return <Animated.View testID="camp-crops" key={i} {...siegeTag({ siege: "back", siegeWind: "field" })} style={[box, { transformOrigin: "50% 100%" }, fieldHeight]}>{img}</Animated.View>;
				if (engine && p.motion === "wind") return <View key={i} {...siegeTag({ siege: "back", siegeWind: "bush" })} style={box}>{img}</View>;
				if (p.motion === "field" && (!live || !animate)) return <Animated.View key={i} style={[box, { transformOrigin: "50% 100%" }, fieldHeight]}>{img}</Animated.View>;
				if (!animate || !live || !p.motion) return <View key={i} style={box}>{img}</View>;
				const isField = p.motion === "field";
				if (isField)
					return (
						<Animated.View testID="camp-crops" key={i} style={[box, { transformOrigin: "50% 100%" }, fieldHeight]}>
							{Array.from({ length: 24 }, (_, k) => (
								<WheatStrip key={k} src={p.src} i={k} count={24} w={p.w * scale} h={p.h * scale} wind={wind} />
							))}
						</Animated.View>
					);
				return (
					<Sway key={i} amp={p.h > 12 ? 0.9 : 1.6} speed={4200 + i * 370} phase={i * 1.7} style={box}>{img}</Sway>
				);
			})}
			{/* what the axe has left at the edge of the wood, and the mark on the tree that is next */}
			{land.felled?.filter(tree => WOOD[tree].x < road.west || WOOD[tree].x > road.east).map(tree => <Spot key={"stump" + tree} name="stump" testID="edge-stump" season={season} x={WOOD[tree].x} scale={scale} tag={siegeTag({ siege: "back" })} />)}
			{marksOf(land).map(({ tree, x }) => <Spot key={"cross" + tree} name="cross" testID="edge-cross" x={x} floor={GROUND_Y - 2.4} scale={scale} tag={siegeTag({ siege: "back" })} />)}
			{island === 5 && BLOSSOMS.filter(b => !portals.some(r => Math.abs(b.x - r.x) <= 12)).map(b => <GridThing key={"blossom" + b.x} testID="camp-blossom" name={"prop-blossom-" + b.look} flip={b.flip} x={b.x} scale={scale} tag={siegeTag({ siege: "back" })} />)}
			{/* the renderer grows the grass, the bushes and the reeds itself (engine.ts); the plain picture has every other one */}
			{!engine && UNDERGROWTH.map((g, i) => i % 2 || gone.includes(i) || (!g.shore && g.x > roadWest - 3 && g.x < roadEast + 3) || (g.shore && g.x > roadWest && g.x < roadEast) || g.x < pier + 22 ? null
				: <Growing key={"g" + i} plant={g.plant} season={season} x={g.x} floor={g.shore ? WATER_TOP : GROUND_Y} scale={scale} flip={g.flip} />)}
			{/* the trees stand there from the first day; a builder can take them once there is a wall */}
			{plots.map(({x,type},i)=>{
				const bit=1<<i;
				const job=land.job?.index===i?land.job:undefined, work=job && land.cleared&bit ? progressOf(job,BUILD_MS) : undefined;
				const place={season,x,scale} as const;
				return <View key={x} testID={"plot-"+i} style={StyleSheet.absoluteFill}>
					{/* what nature left there is seen from the first day, tree or no tree: a mound for a wall, a boulder for a tower, a spring for a farm, which keeps running under the house */}
					{type==="farm" && <Spot name="stream" testID="plot-stream" season={season} scale={scale} x={x+WHEEL_AT} ms={animate&&live&&season!=="winter"?150:0} floor={GROUND_Y+20/6} tag={siegeTag({siege:"bank",siegeGlow:"yes"})}/>}
					{type==="wall" && !(land.built&bit) && <WallSite testID="plot-mound" {...place}/>}
					{type==="tower" && !(land.built&bit) && <Spot name="boulder" testID="plot-boulder" {...place} floor={GROUND_Y+1/6} tag={siegeTag({siege:"build",siegeGlow:"yes"})}/>}
					{!(land.cleared&bit) ? <>
						<PlotTree island={island} season={season} index={i} scale={scale} animate={animate && live} due={job?.due}/>
						{job && <Spot name="cross" testID="plot-cross" x={treeOf(i)} floor={GROUND_Y-2.4} scale={scale} tag={siegeTag({siege:"back"})}/>}
					</> : <>
						{!(land.built&bit) && <Spot name="stump" season={season} x={treeOf(i)} scale={scale} tag={siegeTag({siege:"back"})}/>}
						{(work || !!(land.built&bit)) && (type==="tower"
							? <LiftedTower x={x} level={Math.max(1,heights[("p"+i) as Site])} work={work} rise={rises.find(it=>it.site==="p"+i)} look={styles?.tower??"classic"} scale={scale} season={season} quiet={!animate}/>
							: type==="farm" ? <Homestead x={x} manor={!!((land.manor??0)&bit)} upgrade={!!(land.built&bit)&&!!work} work={work} scale={scale} season={season} live={animate&&live} quiet={!animate} dark={dark} fieldHeight={fieldHeight}/>
							: work && <PlotRaise work={work} {...place} w={rampartWidth(rebuilt(i))} h={SIZE.wall(rebuilt(i))} quiet={!animate}>
								<Rampart level={rebuilt(i)} look={wallLook} scale={scale} left={x<SITE.keep?x-4:x-12} right={x>SITE.keep} animate={false} heard={false}/>
							</PlotRaise>)}
					</>}
				</View>;
			})}
			{/* the shops of the outer ground: the stall of the pikemen behind the wall, and the workshop of the engine */}
			{shopStands({ land }, "pikes", tier) && <Spot name="pikestall" testID="pike-stall" x={SITE.pikes} season={season} scale={scale} tag={siegeTag({ siege: "build" })} />}
			{/* its counter stands nearer than the road: a rider at the stall is seen behind it */}
			{shopStands({ land }, "pikes", tier) && <Spot name="pikestall" from={COUNTER} testID="pike-counter" x={SITE.pikes} season={season} scale={scale} tag={siegeTag({ siege: "front" })} />}
			{shopStands({ land }, "workshop", tier) && <Spot name="workshop" testID="engine-workshop" x={SITE.workshop} season={season} scale={scale} tag={siegeTag({ siege: "build", siegeLight: "torch" })} />}
			{/* before there is a workshop of its own the smith has a small stone forge */}
			{!districts?.forge && shopStands({ land }, "forge", tier) &&
				<Spot name="smithy" testID="camp-smithy" x={SITE.forge} season={season} scale={scale} ms={animate && live ? 170 : 0} tag={siegeTag({ siege: "build", siegeLight: "fire" })} />}
			{warned && <><Alarm x={SITE.tent} row={13} scale={scale} quiet={!animate} /><Alarm x={SITE.hearth} row={19} scale={scale} quiet={!animate} /></>}
			{farmed && <Alarm x={MERCHANT_X} row={16} scale={scale} quiet={!animate} />}
			{!districts?.forge && shopStands({ land }, "forge", tier) && <Chimney name="smithy" x={SITE.forge} at={[27, 1]} scale={scale} />}
			{own && houseStands(land) && <Chimney name="house" x={SITE.tent} at={[53, 1]} scale={scale} />}
			{own && <HireHouse stands={houseStands(land)} scale={scale} season={season} quiet={!animate} />}
			{/* the brook by the castle: the first farm of the village will stand on it */}
			{own && <Spot name="stream" testID="mill-stream" season={season} scale={scale} x={SITE.mill - 4} ms={animate && live && season !== "winter" ? 150 : 0} floor={GROUND_Y + 20 / 6} tag={siegeTag({ siege: "bank", siegeGlow: "yes" })} />}
			{/* a boulder where the tower of the castle will be built upon it */}
			{!heights.tower && <Spot name="boulder" testID="tower-boulder" x={SITE.tower} floor={GROUND_Y + 1 / 6} season={season} scale={scale} tag={siegeTag({ siege: "build", siegeGlow: "yes" })} />}
			{/* the same behind the western gate, with a tower of its own */}
			{heights.yard ? <LiftedTower x={SITE.yard} level={heights.yard} rise={rises.find(it => it.site === "yard")} look={styles?.tower ?? "classic"} scale={scale} season={season} quiet={!animate} />
				: own && <Spot name="boulder" testID="yard-boulder" x={SITE.yard} floor={GROUND_Y + 1 / 6} season={season} scale={scale} tag={siegeTag({ siege: "build", siegeGlow: "yes" })} />}
			{/* the ground of the workshop is marked out as soon as the builders have time for it */}
			{own && !districts?.forge && tier >= FARM_TIER && !shopStands({ land }, "forge", tier) && <Spot name="scaffold" testID="forge-ground" x={SITE.forge} season={season} scale={scale} tag={siegeTag({ siege: "back", siegeGlow: "yes" })} />}
			{DISTRICTS.map(id => {
				const n = districts?.[id];
				if (!n) return null;
				return <Yard key={id} id={id} level={n} work={workAt({ works }, id)} scale={scale} live={animate && live} quiet={!animate} night={dark} />;
			})}
			{/* the keep in the middle, and a wall at each end of the camp (the right one the left one mirrored) */}
			{keepWas && keepShown(keepWas)}
			{keepWas ? <Raise x={KEEP_X} w={keep.w} h={keep.h} start={lift!.start} done={lift!.done} ms={lift!.ms} scale={scale} quiet={!animate}>{keepShown(keep)}</Raise> : keepShown(keep)}
			{/* the castle grows along with its wall: it has its own scaffold then */}
			{keepWas && lift!.id !== "fire" && <Scaffold testID="keep-scaffold" {...keepBox(levels)} start={lift!.start} done={lift!.done} ms={lift!.ms} scale={scale} />}
			{/* the hearth before the tent is cold until the first coins light it */}
			{keep.src === START.src && !own && <CampFlame x={HEARTH_X} size={OPEN_FIRE} lift={1.125} scale={scale} animate={animate && live} />}
			{walls.map(({ key, site, level, side, x, damage }) => {
				const i = side === "east";
				const rise = rises.find(it => it.site === site);
				// nobody has begun, or the enemy is at it: the old wall is what stands there
				const old = !!rise && rise.from > 0 && (untouched(rise) || damage > 0);
				const wall = <Rampart key={key} damage={damage} level={old ? rise.from : level} look={wallLook} scale={scale} left={i ? x - 16 : x} right={i} animate={animate && live} heard={live} />;
				if (!rise || old || damage) return wall;
				const w = rampartWidth(level);
				// a wall raised a level higher keeps its foot; the first one starts from the bare ground
				return <Raise key={key + "-up"} x={i ? x - w / 2 : x + w / 2} w={w} h={SIZE.wall(level)} least={rise.from ? .45 : 0} start={rise.start} done={rise.done} ms={rise.ms} scale={scale} quiet={!animate}>{wall}</Raise>;
			})}
		</>
	);
	return (
		<View style={{ position: "absolute", left: 0, top: 0, width: WORLD_W * scale, height: h, backgroundColor: engine ? undefined : "#141727" }} pointerEvents="none">
			{/* the plain sky reaches out over the sea too */}
			{!engine && <View style={{ position: "absolute", left: -86 * scale, width: 86 * scale, top: 0, bottom: 0, backgroundColor: "#141727" }} />}
			{layer(true)}
			{!mirrorScene&&!engine&&<><View style={{ position: "absolute", left: -86 * scale, top: WATER_TOP * scale, bottom: 0, width: (WORLD_W + 86) * scale, backgroundColor: "#111528" }} />
			<Animated.View style={[{ position: "absolute", left: -86 * scale, top: WATER_TOP * scale, width: (WORLD_W + 86) * scale, height: (depth - WATER_TOP) * scale, overflow: "hidden" }, ripples]}>
				<View style={{ position: "absolute", left: 86 * scale, top: -WATER_TOP * scale, width: WORLD_W * scale, height: h, transform: [{ translateY: (2 * WATER_TOP - depth) * scale }, { scaleY: -1 }] }}>{layer(false)}</View>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{position:"absolute",top:WATER_TOP*scale},shine]}>
        {Array.from({length:140},(_,i)=><View key={i} style={{position:"absolute",top:(.2+(i*17%43)*.14)*scale,left:(i*4.57+(i%5))*scale,width:(.2+i%7*.21)*scale,height:Math.max(1,.085*scale),backgroundColor:i%3?"#899FCA":"#FFE2AB"}}/>)}
 </Animated.View></>}
		</View>
	);
});

/** Where the gems of a deed hang: over the hut, the beast, the statue. */
const heroStop: Partial<Record<NonNullable<ReturnType<typeof expeditionAction>>, number>> = { sage: SITE.hermit + 1, mount: SITE.wildMount, beast: SITE.firstChest, shrine: SHRINE_X };
const POWER_ICON: Record<Power, ActionIcon> = { gust: "wing", aegis: "shield", breath: "flame" };
const POWER_NAME: Record<Power, string> = { gust: "wings", aegis: "aegis", breath: "breath" };
const MISSION_ICON: Record<NonNullable<ReturnType<typeof expeditionAction>>, ActionIcon> = {
	mount: "horse", treasure: "chest", crystal: "chest", vault: "gem", sage: "gem", tower: "gem", shrine: "gem", purse: "chest", ship: "ship", bell: "ship", pier: "ship", beast: "horse", mine: "coin", sail: "ship", heart: "swords",
};
// the window of a card onto each building: its top row, width and height in cells. The building stands in the middle of it.
const THUMB_VIEW: Record<BuildingId, readonly [top: number, width: number, height: number]> = {
	wall: [10.3, 17.7, 15.2],
	tower: [7.6, 14, 18.2],
	fire: [6, 19.5, 19.5],
	flag: [3.2, 16, 22.9],
};

/** One building at one level, small, for its card. Its fire burns, or stands still for those who want less motion. */
export function BuildingThumb({ id, level, size, style = "classic" }: { id: BuildingId; level: number; size: number; style?: StyleId }) {
	const quiet = useReducedFx();
	const [top, cells, rows] = THUMB_VIEW[id];
	const k = size / cells;
	const flame = id === "fire" ? campFlame(style, level) : undefined;
	return (
		<View testID={"thumb-" + id} style={{ width: size, height: Math.round(k * rows), overflow: "hidden", backgroundColor: "#0B1030" }}>
			<View style={{ position: "absolute", left: 0, top: (GROUND_Y - top) * k, width: size, height: (top + rows - GROUND_Y) * k, backgroundColor: "#16222E" }} />
			{id === "wall" && level > 0
				? <View style={{ position: "absolute", top: -top * k }}><Rampart level={level} look={style} left={(cells - rampartWidth(level)) / 2} scale={k} /></View>
				: <BuildingImage id={id} look={style} level={level} k={k} x={size / 2} ground={(GROUND_Y - top) * k} />}
			{flame && <View style={{ position: "absolute", left: 0, top: -top * k }}><Flame sheet={flame} scale={k} animate={!quiet} dx={cells / 2 - flame.x - flame.w / 2} /></View>}
		</View>
	);
}
