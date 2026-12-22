import { siegeTag, useSiegeEngineOn } from "@/siege-engine/tag";
import { SIZE,folkHeight,riderPpc,mirrorScene,towerFloor,wallStretch } from "@/constants/SceneScale";
import { companions, SiegeMachine } from "./SiegeMachine";
import {useSetAtom} from "jotai";
import {blessing,trained as specialist,passenger as riderGuide,frontAtom,type Guide} from "@/constants/CampFront";
import {CoastArt} from "./Coast";
import { AbyssCreature } from "./IslandArt";
import { clash, frontier, plots, squadPosition } from "@/constants/Frontier";

import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { FrontArt, MarchArt } from "./FrontArt";
import { Sage } from "./CampExpedition";
import { SMITH_MS, chasePosition, type Chase, raiders, islandOf, type Attacker, type Front, type Station, freshFront, portalX, type Assault, ASSAULT_MS } from "@/constants/CampFront";
import Svg, { Path, Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import Animated, { Easing, cancelAnimation, runOnJS, useAnimatedStyle, useFrameCallback, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import type { CampState } from "@/constants/Camp";
import {
	archerCount,
	knightCount,
	monsterCount,
	residentCount,
	towerPerchRow,
} from "@/constants/CampLife";
import { type HeroWear, heroSheets, saddleOffset } from "@/constants/CampHero";
import { PEOPLE, type PeopleSheet } from "@/constants/CampPeople";
import { FOLK, type FolkLook, type FolkRole } from "@/constants/CampFolk";
import { folkLookFor, useFolkLook } from "@/constants/CampFolkStore";
import { WATER_TOP } from "@/constants/CampArt";
import { FARM_X, FIRE_REACH, borders, type RiftHealth, TENT_X, VILLAGE_OFFSET, CORE_X, RIFT_WEST, RIFT_EAST, MARCH_MS, OPEN_MS, SPAWN_GAP_MS, arrowFlight, coinHeight, canCollectDrop, hireRoute, HIRE_MS, HIRE_CHANGE_MS, COIN_LAND_MS, MONSTER_SIZE, TOWER_SCALE, WALL_SCALE, WALL_DECK, STANDS, type Stand } from "@/constants/CampWorld";
import { campSprite } from "@/constants/CampSprites";

// The living layer of the camp scene. Each kind of figure has its own place so it is clear who is who:
//   villagers (coloured tunics) walk in front of the tent, pausing now and then, turning round at each end;
//   knights (grey armour) patrol slowly by the wall;
//   archers (green) stand on top of the tower and loose arrows at the monsters when the night is near;
//   monsters (purple, red eyes) gather in front of the wall as the night nears and lunge at it when it falls.
// The campfire glows and throws sparks. Everything is placed in cells of the scene grid (constants/CampArt.ts), `scale`
// screen pixels each.

const GROUND = 24;
const BOW_SHOT: PeopleSheet = { ...FOLK.classic.archer, src: require("../assets/kingdom/archer-attack.png") };
const HAMMER_SWING: PeopleSheet = { ...FOLK.classic.builder, src: require("../assets/kingdom/builder-attack.png") };
const HARVEST: PeopleSheet = { ...FOLK.classic.farmer, src: require("../assets/kingdom/farmer-idle.png") };

const RESTING = new Map<PeopleSheet, PeopleSheet>([
	[FOLK.classic.archer, { ...FOLK.classic.archer, src: require("../assets/kingdom/archer-idle.png") }],
	[FOLK.classic.builder, { ...FOLK.classic.builder, src: require("../assets/kingdom/builder-idle.png") }],
	[FOLK.classic.poor, { ...FOLK.classic.poor, src: require("../assets/kingdom/vagrant-idle.png") }],
	[FOLK.classic.villager, { ...FOLK.classic.villager, src: require("../assets/kingdom/peasant-idle.png") }],
	[FOLK.classic.farmer, HARVEST],
]);

const classicPoseHeight=new Map<PeopleSheet,number>();
for(const [walk,idle] of RESTING) classicPoseHeight.set(idle,folkHeight(walk)!);
classicPoseHeight.set(HAMMER_SWING,folkHeight(FOLK.classic.builder)!);
classicPoseHeight.set(BOW_SHOT,folkHeight(FOLK.classic.archer)!);

function seeded(i: number, salt: number): number {
	const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
	return v - Math.floor(v);
}

// the sprites are scaled by whole-ish factors: keep their pixels hard on the web
const PIXELATED = { imageRendering: "pixelated" } as object;

// ---- Walking figures -------------------------------------------------------------------------------------------
// The figures are pixel-art sprite sheets (constants/CampPeople.ts) at the pixel density of the backdrop: eight frames of a
// walk. The frame follows the distance walked, so the feet keep up with the ground; a standing figure shows the rest frame.

const STRIDE_CELLS = 1.9; // the distance of one full walk cycle

/** Where a figure is on its walk, how far it has gone, which way it faces and whether it is walking. */
function gait(t: number, span: number, stride: number = STRIDE_CELLS): { pos: number; dir: number; phase: number; amp: number } {
	"worklet";
	const ease = (x: number) => {
		const a = 0.12;
		const v = 1 / (1 - a);
		if (x < a) return (v * x * x) / (2 * a);
		if (x > 1 - a) return 1 - (v * (1 - x) * (1 - x)) / (2 * a);
		return v * (x - a / 2);
	};
	let local = -1;
	let dir = 1;
	let pos = 0;
	let travelled = 0;
	if (t < 0.4) {
		local = t / 0.4;
		pos = ease(local);
		travelled = pos * span;
	} else if (t < 0.5) {
		pos = 1;
		travelled = span;
	} else if (t < 0.9) {
		local = (t - 0.5) / 0.4;
		dir = -1;
		pos = 1 - ease(local);
		travelled = span + (1 - pos) * span;
	} else {
		dir = -1;
		travelled = 2 * span;
	}
	return { pos, dir, phase: travelled / stride, amp: local < 0 ? 0 : 1 };
}

/** One sheet of frames shown through a window: `frame` picks the frame, the sheet slides behind the window. */
function SheetView({ sheet, scale, frame, full = false }: { full?: boolean; sheet: PeopleSheet; scale: number; frame: SharedValue<number> }) {
	const k = scale / (sheet.ppc ?? 6); // screen pixels to a sprite pixel
 const bodyPixels=folkHeight(sheet) ?? classicPoseHeight.get(sheet);
 const footScale=bodyPixels?SIZE.foot*(sheet.ppc??6)/bodyPixels:.74;
	const style = useAnimatedStyle(() => ({ transform: [{ translateX: -Math.round(frame.value) * sheet.w * k }] }));
	return (
		<View style={{ width: sheet.w * k, height: sheet.h * k, overflow: "hidden", transformOrigin: "50% 100%", transform: [{scale: full ? 1 : footScale}] }}>
			<Animated.Image source={sheet.src} resizeMode="stretch" style={[{ width: sheet.w * sheet.frames * k, height: sheet.h * k }, PIXELATED, style]} />
		</View>
	);
}

/**
 * Walks between two spots and back at `speed` cells a second, pausing at each end. A standing figure breathes.
 */
function Mover({ sprite, scale, from, to, speed, delay, stride = STRIDE_CELLS, sheet: own }: { sprite?: string | string[]; scale: number; from: number; to: number; speed: number; delay: number; stride?: number; sheet?: PeopleSheet }) {
	const layers = own ? [own] : Array.isArray(sprite)
  ? sprite.map(name=>({...PEOPLE[name],ppc:riderPpc(sprite[0])}))
  : [PEOPLE[sprite ?? "v0"]];
	const sheet = layers[0]; // the layers share one size and one number of frames
	const resting = RESTING.get(sheet);
	const span = Math.abs(to - from);
	const cycleMs = (span / speed / 0.4) * 1000;
	const t = useSharedValue(0);
	const frame = useSharedValue(0);
	useEffect(() => {
		t.value = 0;
		t.value = withDelay(delay, withRepeat(withTiming(1, { duration: cycleMs, easing: Easing.linear }), -1, false));
		return () => cancelAnimation(t);
	}, [t, cycleMs, delay]);
	const rest = useAnimatedStyle(() => ({ opacity: gait(t.value, span, stride).amp === 0 ? 1 : 0 }));
	const walking = useAnimatedStyle(() => ({ opacity: gait(t.value, span, stride).amp === 0 ? 0 : 1 }));
	const body = useAnimatedStyle(() => {
		const g = gait(t.value, span, stride);
		frame.value = g.amp > 0 ? Math.floor((g.phase % 1) * sheet.frames) % sheet.frames : resting ? Math.floor(t.value * cycleMs / 150) % sheet.frames : 0;
		return { transform: [{ scaleY: g.amp === 0 ? 1 + 0.018 * Math.sin(t.value * cycleMs / 280) : 1 }, { translateX: (from + (to - from) * g.pos) * scale }, { scaleX: to < from ? -g.dir : g.dir }] };
	});
	return (
		<Animated.View style={[styles.actor, { transformOrigin: "50% 100%", top: (GROUND - sheet.h / (sheet.ppc ?? 6)) * scale, width: (sheet.w / (sheet.ppc ?? 6)) * scale, height: (sheet.h / (sheet.ppc ?? 6)) * scale }, body]}>
			{resting && <Animated.View style={[styles.layer, rest]}><SheetView sheet={resting} scale={scale} frame={frame} /></Animated.View>}
			{layers.map((layer, i) => (
				<Animated.View key={i} style={[i === 0 ? undefined : [styles.layer,{top:Array.isArray(sprite)?saddleOffset(sprite[0])*scale/(sheet.ppc??6):0}], resting ? walking : undefined]}>
					<SheetView full={Array.isArray(sprite)} sheet={layer} scale={scale} frame={frame} />
				</Animated.View>
			))}
		</Animated.View>
	);
}

/** An archer on the tower, breathing; the bow is drawn a little when monsters are about. */
const PERCH_SIZE = 1;


function Perch({ left, row, scale, delay, alert, faceLeft = false, sheet = PEOPLE.archer }: { faceLeft?: boolean; left: number; row: number; scale: number; delay: number; alert: boolean; sheet?: PeopleSheet }) {
	if (sheet === FOLK.classic.archer) sheet = alert ? BOW_SHOT : RESTING.get(sheet)!;
	const breathe = useSharedValue(0);
	const frame = useSharedValue(0);
	useEffect(() => {
		breathe.value = withDelay(delay, withRepeat(withSequence(withTiming(-0.15, { duration: 1100 }), withTiming(0, { duration: 1100 })), -1, false));
		frame.value = withDelay(delay, withRepeat(withTiming(sheet.frames - 1, { duration: alert ? 2150 : 1400, easing: Easing.linear }), -1, !alert));
		return () => { cancelAnimation(breathe); cancelAnimation(frame); };
	}, [breathe, frame, delay, sheet.frames, alert]);
	const style = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + breathe.value * 0.05 }, { scaleX: faceLeft ? -1 : 1 }] }));
	const ppc = sheet.ppc ?? 6;
	const w = (sheet.w / ppc) * PERCH_SIZE;
	const h = (sheet.h / ppc) * PERCH_SIZE;
	return (
		<Animated.View style={[styles.actor, { transformOrigin: "50% 100%", left: (left + 1.5 - w / 2) * scale, top: (row - h) * scale, width: w * scale, height: h * scale }, style]}>
			<SheetView sheet={sheet} scale={scale * PERCH_SIZE} frame={frame} />
		</Animated.View>
	);
}

/** An arrow flying from the tower towards the monsters, over and over while the night is near. */
function Arrow({ targetRow = GROUND - 2, fromX, row, scale, delay, dir = -1, target }: { targetRow?: number; target?: number; fromX: number; row: number; scale: number; delay: number; dir?: number }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = 0;
		t.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 650, easing: Easing.linear }), withDelay(1500, withTiming(0, { duration: 0 }))), -1, false));
		return () => cancelAnimation(t);
	}, [t, delay]);
	const style = useAnimatedStyle(() => {
		const point = arrowFlight((target ?? fromX + dir * 34) - fromX, targetRow - row, t.value);
		return {
			opacity: t.value > 0 && t.value < 1 ? 1 : 0,
			transform: [{ translateX: (fromX + point.x) * scale }, { translateY: point.y * scale }, { rotate: `${point.degrees}deg` }, { scaleX: dir }],
		};
	});
	return (
		<Animated.View testID="siege-arrow" style={[styles.actor, { top: row * scale, width: 2.8 * scale, height: scale * .7 }, style]}>
			<Svg width={2.8*scale} height={.7*scale} viewBox="0 0 24 6">
        <Path fill="#231626" d="M0 0h5v1h13V0h3v1h2v1h1v2h-1v1h-2v1h-3V5H5v1H0V4h1V2H0z"/>
        <Path fill="#e6ac55" d="M3 2h16v2H3z"/>
        <Path fill="#f9f5e5" d="M1 1h3v1h2v2H4v1H1V4h2V2H1zM19 1h2v1h2v2h-2v1h-2z"/>
      </Svg>
		</Animated.View>
	);
}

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

/** A greedling: it waits off the left edge, comes up to its spot in front of the wall as the night nears, hops along, and lunges when the night falls. */
const GREED: Record<"walk" | "attack" | "die", PeopleSheet> = {
	walk: { src: require("../assets/kingdom/greed-walk.png"), frames: 8, w: 64, h: 64, ppc: 21 },
	attack: { src: require("../assets/kingdom/greed-attack.png"), frames: 8, w: 64, h: 64, ppc: 21 },
	die: { src: require("../assets/kingdom/greed-death.png"), frames: 12, w: 64, h: 64, ppc: 21 },
};
// Head anchors in the original 64px walk, attack and collapse strips.
const sockets={
 walk:[[46,22],[46,23],[46,22],[46,21],[46,23],[46,22],[46,21],[46,19]],
 attack:[[45,22],[43,21],[40,19],[39,20],[52,24],[54,27],[49,25],[45,22]],
 die:[[45,22],[41,18],[40,15],[39,13],[38,13],[40,15],[42,19],[45,29],[47,35],[49,40],[50,43],[50,45]]
};
function IvoryMask({frame,stage,unit}:{frame:SharedValue<number>;stage:GreedStage;unit:number}){
 const pin=useAnimatedStyle(()=>{
   const keys=sockets[stage==="away"?"walk":stage];
   const i=Math.min(keys.length-1,Math.round(frame.value));
   const [x,y]=keys[i];
   return {left:(x-48)*unit,top:(y-24)*unit,opacity:stage==="die"&&i>=7?0:1};
 });
 return <Animated.View style={[styles.actor,{width:64*unit,height:48*unit},pin]}>
   <Svg width={64*unit} height={48*unit} viewBox="0 0 64 48">
     <Path fill="#231628" d="M42 8h12v3h5v5h3v14h-3v5h-5v3H42v-3h-5v-5h-3V16h3v-5h5z"/>
     <Path fill="#c7bed2" d="M42 10h12v3h4v4h2v12h-2v4h-5v3H43v-3h-4v-4h-3V17h2v-4h4z"/>
     <Path fill="#fffaf2" d="M43 10h10v3h4v4h2v11h-3v4H44v-2h-4v-4h-2v-9h2v-4h3z"/>
     <Path fill="#490e2a" d="M48 16h7v3h3v9h-3v3h-7v-3h-3v-9h3z"/>
     <Path fill="#891038" d="M50 19h5v7h-2v2h-5v-7h2z"/>
   </Svg>
 </Animated.View>
}
export type GreedStage = "away" | "walk" | "attack" | "die";

/**
 * One of the creatures that come out of the dark at the walls: it walks in, hits the wall and is struck down, with its own sheet for each
 * (greed-walk, greed-attack, greed-death). `stage` is set from outside so a whole raid moves together.
 */
function Greed({ fireMount,galloping,disarm, aim, combat, contact, kind = "raider", burning = false, elapsed = 0, quiet, stage, scale, startAt, endAt, delay, dieAfter, heroX, strike, manual, pickup }: { fireMount?:boolean;galloping?:SharedValue<number>;disarm?:(x:number,flyer:boolean)=>void; aim?:(id:number,at?:number)=>void; combat?: {front:Front; side:"west"|"east"; hit?:(side:"west"|"east")=>void; gate:number; pikes:boolean}; contact?: Contact; kind?: Attacker; burning?: boolean; elapsed?: number; quiet: boolean; manual?: SharedValue<number>; pickup?: () => void; strike?: number; /** the monarch: a creature he stands next to in the fight is cut down by him */ heroX?: SharedValue<number>; stage: GreedStage; scale: number; startAt: number; endAt: number; delay: number; /** ms into the attack when it is struck down */ dieAfter: number }) {
	const [fallen, setFallen] = React.useState(false);
	const [hits, setHits] = React.useState(0);
	const hp = kind === "brute" ? 3 : kind === "mask" ? 2 : 1;
	const flying = kind === "flyer";
	const special=kind==="brute" || kind==="flyer" || kind==="hunter";
  const strideTime = kind === "hunter" ? MARCH_MS * .72 : MARCH_MS;
	useEffect(() => {
		if (!burning || flying || fallen) return;
		const timer = setTimeout(() => setFallen(true), 110 + hp * 150);
		return () => clearTimeout(timer);
	}, [burning, flying, hp, fallen]);
	useEffect(() => {
		if (stage !== "attack") {
			if (stage === "away") { setFallen(false); setHits(0); }
			return;
		}
		// without the monarch the wall holds it off in its own time; with him it falls to his blade, the timer is only the last resort
		const t = setTimeout(() => {
			if (flying || kind === "hunter") setDropX(x.value + MONSTER_SIZE / 2);
			setFallen(true);
		}, dieAfter + (hp - 1) * 720);
		return () => clearTimeout(t);
	}, [stage, dieAfter, heroX, hp, flying, kind]);
	const near = useSharedValue(0);
	useFrameCallback((f) => {
		if (!heroX || manual?.value || stage !== "attack" || fallen) {
			near.value = 0;
			return;
		}
		if (Math.abs(heroX.value - endAt - MONSTER_SIZE / 2) < 8) near.value += f.timeSincePreviousFrame ?? 16;
		else near.value = Math.max(0, near.value - (f.timeSincePreviousFrame ?? 16));
		if (near.value > 500 + dieAfter * 0.3) {
			near.value = 0;
			runOnJS(setFallen)(true);
		}
	});
	const x = useSharedValue(startAt);
	const fade = useSharedValue(0);
 const strikeResident=React.useRef(disarm);
 strikeResident.current=disarm;
 useEffect(()=>{
  if(fallen||!strikeResident.current||(stage!=="attack"&&stage!=="walk"))return;
  const tick=setInterval(()=>{
   if(fade.value>.5)strikeResident.current?.(x.value+MONSTER_SIZE/2,flying);
  },100);
  return ()=>clearInterval(tick);
 },[stage,fallen,fade,x,flying]);
	const hitClock = useSharedValue(0);
	useFrameCallback((frame) => {
		if (!contact || !manual?.value || !heroX || flying || fallen || fade.value < .6 || (stage !== "walk" && stage !== "attack")) return;
		if (kind === "hunter" && stage === "attack" && !quiet) {
			const delta = heroX.value - MONSTER_SIZE / 2 - x.value;
			x.value += Math.sign(delta) * Math.min(Math.abs(delta), Math.min(60, frame.timeSincePreviousFrame ?? 16) * .019);
		}
		const centre = x.value + MONSTER_SIZE / 2;
		if (Math.abs(heroX.value - centre) > 3.5) { hitClock.value = 0; return; }
		hitClock.value += Math.min(60, frame.timeSincePreviousFrame ?? 16);
		if (hitClock.value > (kind === "hunter" ? 120 : 380)) {
			hitClock.value = -1200;
			runOnJS(contact)(centre, startAt < endAt ? "west" : "east");
		}
	}, !!contact && !flying);
	const teamClock = React.useRef(0);
	const [exchange, setExchange] = React.useState<{from:number;at:number;weapon:string;time:number}>();
	const handled = React.useRef(strike);
	const [dropX, setDropX] = React.useState<number | null>(null);
	const battle = React.useRef(combat);
	battle.current = combat;
	useEffect(()=>{
		if (!combat || flying || fallen || (stage!=="walk" && stage!=="attack")) return;
		const tick = setInterval(()=>{
			const c=battle.current;
			const now=Date.now();
			if (!c || now<teamClock.current || fade.value<.6) return;
			const centre=x.value+MONSTER_SIZE/2;
			const duel=clash(c.front,c.side,centre,kind,now);
			const dir=c.side==="west"?-1:1;
			const spear=c.pikes && Math.abs(centre-c.gate-dir*4)<3;
			const fire=fireMount&&heroX&&Math.abs(heroX.value-centre)<5&&galloping?.value;
   if(!duel && !spear && !fire) return;
			const from=duel ? squadPosition(c.front.assault!,now) : c.gate+dir*4;
			const weapon=fire?"fire":duel?.weapon ?? "spear";
			if(weapon==="blade") c.hit?.(c.side);
			teamClock.current=now+(weapon==="arrow"?1350:660);
			setExchange({from:from-(weapon==="arrow"?dir*5:0),at:centre,weapon,time:now});
		},85);
		return ()=>clearInterval(tick);
	},[!!combat,stage,fallen,kind,flying,x,fade]);
	const current=React.useRef({fallen,stage,hits});
  current.current={fallen,stage,hits};
  useEffect(()=>{
		if(!exchange) return;
		const impact=setTimeout(()=>{
			if (current.current.fallen || current.current.stage==="die" || current.current.stage==="away") return;
			const damage=exchange.weapon==="blade" && battle.current?.front.assault?.squad?.knight ? (blessing(battle.current.front,"charge")?5:3) : exchange.weapon==="spear"?2:1;
			if(current.current.hits+damage>=hp) {
				setDropX(x.value+MONSTER_SIZE/2);
				setFallen(true);
			} else setHits(v=>v+damage);
		},exchange.weapon==="arrow"?510:125);
		const clear=setTimeout(()=>setExchange(undefined),650);
		return ()=>{clearTimeout(impact);clearTimeout(clear);};
	},[exchange]);
	useEffect(() => {
		if (stage === "away") setDropX(null);
		if (handled.current === strike) return;
		handled.current = strike;
		if (!heroX || fallen || (stage !== "walk" && stage !== "attack") || fade.value < 0.5) return;
		const centre = x.value + MONSTER_SIZE / 2;
		if (Math.abs(heroX.value - centre) <= 7) {
			if (hits + 1 < hp) {
				setHits(n => n + 1);
				return;
			}
			setDropX(centre);
			setFallen(true);
		}
	}, [strike, fallen, heroX, stage, x, fade, hp, hits]);
	const frame = useSharedValue(0);
	const eff: GreedStage = fallen && stage !== "away" ? "die" : stage;
	const sheet = eff === "attack" ? GREED.attack : eff === "die" ? GREED.die : GREED.walk;
	useEffect(()=>{
    if(!aim || eff!=="attack" || flying) return;
    aim(startAt+delay,endAt+MONSTER_SIZE/2);
    return ()=>aim(startAt+delay);
  },[aim,eff,flying,startAt,endAt,delay]);
  const dirX = endAt > startAt ? 1 : -1;
	useEffect(() => {
		cancelAnimation(frame);
		if (quiet) {
			cancelAnimation(x);
			cancelAnimation(fade);
			x.value = endAt;
			fade.value = eff === "attack" ? 1 : 0;
			frame.value = 0;
			return;
		}
		if (eff !== "walk" && eff !== "attack") cancelAnimation(x);
		const stage = eff;
		if (stage === "away") {
			x.value = startAt;
			fade.value = 0;
			frame.value = 0;
		} else if (stage === "walk") {
			const wait = Math.max(0, delay - elapsed);
			x.value = startAt + (endAt - startAt) * Math.max(0, elapsed - delay) / (MARCH_MS - delay);
			fade.value = withDelay(wait, withTiming(1, { duration: 400 }));
			frame.value = withDelay(wait, withRepeat(withTiming(sheet.frames - 0.51, { duration: sheet.frames * 110, easing: Easing.linear }), -1, false));
			x.value = withDelay(wait, withTiming(endAt, { duration: Math.max(1, strideTime - wait - elapsed), easing: Easing.linear }));
		} else if (stage === "attack") {
			fade.value = 1;
			frame.value = 0;
			const breach = fade.value > .5 && Math.abs(x.value - endAt) < 28 && Math.abs(x.value - endAt) > 5;
			x.value = breach ? withTiming(endAt, {duration: 950, easing: Easing.linear}) : endAt;
			if (flying) x.value = withDelay(420, withTiming(startAt, { duration: 8500, easing: Easing.linear }));
			frame.value = withRepeat(withTiming(sheet.frames - 0.51, { duration: sheet.frames * 100, easing: Easing.linear }), -1, false);
		} else {
			frame.value = 0;
			frame.value = withTiming(sheet.frames - 0.51, { duration: sheet.frames * 110, easing: Easing.linear });
			fade.value = withDelay(sheet.frames * 100, withTiming(0, { duration: 500 }));
		}
	}, [quiet, eff, startAt, endAt, delay, elapsed, strideTime, flying, sheet.frames, x, frame, fade]);
	const style = useAnimatedStyle(() => ({
		opacity: fade.value,
		transform: [{ translateX: x.value * scale },
			{ translateY: flying ? -(12 + (quiet ? 0 : Math.sin(frame.value*.8)*.6))*scale*(eff==="die"?Math.max(0,1-frame.value*.21):1) : 0 },
			{ scaleX: flying && eff === "attack" ? -dirX : dirX }, { scale: 1 }],
	}));
	const ppc = sheet.ppc ?? 6;
	return (
		<>
			<Animated.View testID={dirX === 1 ? "camp-invader-west" : "camp-invader-east"} style={[styles.actor, { transformOrigin: "50% 100%", top: (GROUND - sheet.h / ppc) * scale, width: (sheet.w / ppc) * scale, height: (sheet.h / ppc) * scale }, style]}>
				<View testID={"camp-"+kind}>
          {special ? <AbyssCreature kind={kind} scale={scale} frame={frame} attack={eff==="attack" || exchange?.weapon==="blade"} dying={eff==="die"}/> :
            <SheetView full sheet={sheet} scale={scale} frame={frame}/>}
          {kind==="mask" && !hits && <IvoryMask frame={frame} stage={eff} unit={scale/ppc}/>}
          {flying && eff === "attack" && <View testID="carried-villager" style={{ position: "absolute", top: 3.7 * scale }}>
						<SheetView sheet={PEOPLE.v0} scale={scale * .75} frame={frame} />
					</View>}
				</View>
			</Animated.View>
			{exchange && !quiet && (exchange.weapon==="arrow" ?
				<Arrow key={exchange.time} fromX={exchange.from} target={exchange.at} row={21.5} dir={exchange.at>exchange.from?1:-1} scale={scale} delay={0}/> :
				<View testID="melee-impact" style={[styles.actor,{left:(exchange.at-1)*scale,top:21*scale}]}>
					<Svg width={3*scale} height={2*scale} viewBox="0 0 12 8"><Path fill="#FFF0AD" d="M1 1h2v2H1zM4 3h3v2H4zM8 1h2v1H8zM8 6h3v1H8zM2 6h1v1H2z"/></Svg>
				</View>)}
			{kind === "brute" && eff === "attack" && [1,2].map(i => <Greed key={i} stage="attack" startAt={startAt} endAt={endAt + dirX * i * 2.4} quiet={quiet} scale={scale} delay={0} dieAfter={900 + 410 * i} {...{ heroX, strike, manual, pickup, burning }} />)}
			{eff === "die" && <CoinDrop quiet={quiet} manual={manual} heroX={heroX} pickup={pickup} scale={scale} x={dropX ?? endAt + sheet.w / ppc / 2} />}
		</>
	);
}

/** One last sortie from a destroyed rift. Its clock is independent of the regular night cycle. */
function CounterWave({ portal, since, west, end, ...props }: Pick<React.ComponentProps<typeof Greed>, "quiet" | "manual" | "pickup" | "strike" | "heroX" | "scale"> & { portal: number; since?: number; west: boolean; end: number }) {
	const [elapsed] = React.useState(() => since === undefined ? 0 : Math.max(0, Date.now() - since));
	const [phase, setPhase] = React.useState<GreedStage>(elapsed >= MARCH_MS + 11000 ? "away" : elapsed >= MARCH_MS + 6800 ? "die" : elapsed >= MARCH_MS ? "attack" : "walk");
	useEffect(() => {
		if (elapsed >= MARCH_MS + 11000) return;
		const attack = elapsed < MARCH_MS ? setTimeout(() => setPhase("attack"), MARCH_MS - elapsed) : undefined;
		const retreat = setTimeout(() => setPhase("die"), MARCH_MS + 6800 - elapsed);
		const clear = setTimeout(() => setPhase("away"), MARCH_MS + 11000 - elapsed);
		return () => { clearTimeout(attack); clearTimeout(retreat); clearTimeout(clear); };
	}, [elapsed]);
	if (phase === "away") return null;
	return <View pointerEvents="none" testID="rift-counterwave" style={StyleSheet.absoluteFill}>
		{[0, 1, 2, 3].map(i => <Greed key={i} {...props} stage={phase}
			elapsed={elapsed} delay={120 + 520 * i} dieAfter={2000 + i * 1400}
			startAt={portal - MONSTER_SIZE / 2}
			endAt={west ? end - MONSTER_SIZE - i * 3.7 : end + i * 2.65} />)}
	</View>;
}

function Monster({ index, scale, threat, surge, startAt, endAt, travel = 700 }: { index: number; scale: number; threat: number; surge: number; startAt?: number; endAt?: number; /** how long the walk to the wall takes (ms) */ travel?: number }) {
	const sheet = surge>0 ? GREED.attack : GREED.walk;
	const near = useSharedValue(0);
	const lunge = useSharedValue(0);
	const tick = useSharedValue(0);
	const frame = useSharedValue(0);
	useEffect(() => {
		near.value = withTiming(Math.max(0, Math.min(1, threat)), { duration: travel, easing: Easing.inOut(Easing.quad) });
	}, [threat, near, travel]);
	useEffect(() => {
		if (surge <= 0) return;
		lunge.value = withSequence(withTiming(1, { duration: 260, easing: Easing.in(Easing.quad) }), withTiming(0, { duration: 900, easing: Easing.out(Easing.quad) }));
	}, [surge, lunge]);
	useEffect(() => {
		tick.value = withDelay(seeded(index, 3) * 300, withRepeat(withTiming(1, { duration: 640, easing: Easing.linear }), -1, false));
		return () => cancelAnimation(tick);
	}, [index, tick]);
	const startX = startAt ?? -6 - index * 4;
	const endX = endAt ?? 2 + index * 3;
	const dirX = endX < startX ? -1 : 1;
	const style = useAnimatedStyle(() => {
		frame.value = Math.min(sheet.frames - 1, Math.floor(tick.value * sheet.frames));
		return {
			opacity: Math.min(1, near.value * 3),
			transform: [{ translateX: (startX + (endX - startX) * near.value + lunge.value * 3 * dirX) * scale }, { scaleX: dirX < 0 ? -1 : 1 }],
		};
	});
	return (
		<Animated.View style={[styles.actor, { top: (GROUND - sheet.h / 21) * scale, width: (sheet.w / 21) * scale, height: (sheet.h / 21) * scale }, style]}>
			<SheetView full sheet={sheet} scale={scale} frame={frame} />
		</Animated.View>
	);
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
/** Heights in pixels of the tower art by level (assets/kingdom/tower1..6). */
const TOWER_FLOOR_PX = [0, 84, 68, 56, 45, 45, 45];
const VILLAGER_ROLES: readonly FolkRole[] = ["villager", "poor", "farmer", "villager", "poor", "farmer"];

export default function CampLife({ wide = false, towerReady = true, towerLook = "classic", camp, scale, threat = 0, surge = 0, lively = true, ambient = true, hero, fireDx = 0, crew }: { wide?: boolean; towerReady?: boolean; towerLook?: string; camp: Pick<CampState, "earned" | "levels">; scale: number; threat?: number; surge?: number; lively?: boolean; ambient?: boolean; hero?: HeroWear; /** how far the fire has been moved from its place in the old scene (cells) */ fireDx?: number; /** workers hired with the coins of a Siege run: they walk about the camp */ crew?: { farmers: number; builders: number } }) {
	const [chosen] = useFolkLook();
	const look: FolkLook = folkLookFor(chosen, camp.earned);
	const folk = (role: FolkRole): PeopleSheet => FOLK[look][role];
	if (!lively) return null;
	const villagers = residentCount(camp);
	const knights = knightCount(camp);
	const archers = towerReady ? archerCount(camp) : 0;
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
				<Perch key={`a${i}`} sheet={folk("archer")} left={perchX - 1.2 + i * 3} row={perch} scale={scale} delay={i * 500} alert={alert} />
			))}
			{alert && archers > 0 && <Arrow fromX={perchX} row={perch - 3} scale={scale} delay={200} />}
			{Array.from({ length: Math.min(4, crew?.farmers ?? 0) }, (_, i) => (
				<Mover key={`cf${i}`} sheet={folk("farmer")} scale={scale} from={4 + i * 5} to={14 + i * 5} speed={1.5} delay={i * 900} />
			))}
			{Array.from({ length: Math.min(4, crew?.builders ?? 0) }, (_, i) => (
				<Knocker key={`cb${i}`} sheet={folk("builder")} scale={scale} x={30 + i * 4.5} phase={i * 0.3} />
			))}
			{hero && <Mover sprite={heroSheets(hero)} scale={scale} from={3} to={52} speed={4.5} delay={600} stride={4.2} />}
			{Array.from({ length: monsters }, (_, i) => (
				<Monster key={`m${i}`} index={i} scale={scale} threat={Math.max(threat, 0.6)} surge={surge} />
			))}
		</View>
	);
}

/** One successful purchase, one handover. Both sprites share a ground anchor. */
function Recruit({ poor, worker, scale, id, rider }: { poor: PeopleSheet; worker: PeopleSheet; scale: number; id: Stand; rider: number }) {
	const { from, exchange, job } = hireRoute(id, rider);
	const elapsed = useSharedValue(0);
	const frame = useSharedValue(0);
	useEffect(() => {
		elapsed.value = withTiming(HIRE_MS, { duration: HIRE_MS, easing: Easing.linear });
		return () => cancelAnimation(elapsed);
	}, [elapsed]);
	const body = useAnimatedStyle(() => {
		const time = elapsed.value;
		const hired = time >= HIRE_CHANGE_MS;
		const start = hired ? exchange : from;
		const end = hired ? job : exchange;
		const progress = hired ? (time - HIRE_CHANGE_MS) / (HIRE_MS - HIRE_CHANGE_MS) : Math.min(1, time / 1050);
		const x = start + (end - start) * progress;
		frame.value = progress === 1 ? 0 : Math.floor(Math.abs(x - start) / STRIDE_CELLS * 8) % 8;
		return { transform: [{ translateX: x * scale }, { scaleX: end < start ? -1 : 1 }] };
	});
	const waiting = useAnimatedStyle(() => ({ opacity: elapsed.value < HIRE_CHANGE_MS ? 1 : 0 }));
	const working = useAnimatedStyle(() => ({ opacity: elapsed.value >= HIRE_CHANGE_MS ? 1 : 0 }));
	const pose = (sheet: PeopleSheet) => ({
		left: -sheet.w / (sheet.ppc ?? 6) * scale / 2,
		top: (GROUND - sheet.h / (sheet.ppc ?? 6)) * scale,
	});
	return (
		<>
			<StandPay stand={exchange} scale={scale} from={rider} />
			<Animated.View testID={`camp-handover-${id}`} style={[styles.actor, { width: 0 }, body]}>
				<Animated.View style={[styles.actor, pose(poor), waiting]}>
					<SheetView sheet={poor} scale={scale} frame={frame} />
				</Animated.View>
				<Animated.View style={[styles.actor, pose(worker), working]}>
					<SheetView sheet={worker} scale={scale} frame={frame} />
				</Animated.View>
			</Animated.View>
		</>
	);
}

/**
 * The life of the whole wide camp (CampScene `wide`), in world cells: vagrants and recruiting at the stands outside the walls,
 * farmers in the field, archers on both walls, monsters pouring out of both portals, and the hero riding the length of it all.
 */
export function CampWorldLife({ towerLook="classic", clashHit, repair, westWear = 0, eastWear = 0, westDown, eastDown, contact, treasure, night = 1, blood = false, winter = false, burning = false, front = freshFront, tier = 0, stations, passenger, blessed, trained, assault, recruits = [], fallen, daylight = true, harvest = false, rifts, hasEngine = false, crew, skyRows = 0, quiet = false, manual, pickup, camp, scale, threat = 0, hero, heroX, gallop, stage = "away", side = "left", payment, sites = [], strike, swinging }: { towerLook?:string; clashHit?: (side:"west"|"east")=>void; repair?: (side: "west" | "east") => void; westWear?: number; eastWear?: number; westDown?: boolean; eastDown?: boolean; contact?: Contact; treasure?: boolean; night?: number; winter?: boolean; blood?: boolean; burning?: boolean; tier?: number; front?: Front; stations?: Record<Station, number>; passenger?: boolean; blessed?: boolean; trained?: boolean; assault?: Assault; recruits?: number[]; fallen?: Partial<Record<"west" | "east", number>>; daylight?: boolean; harvest?: boolean; rifts?: RiftHealth; hasEngine?: boolean; crew?: { farmers: number; builders: number }; skyRows?: number; quiet?: boolean; manual?: SharedValue<number>; pickup?: () => void; strike?: number; swinging?: boolean; camp: Pick<CampState, "earned" | "levels">; scale: number; threat?: number; surge?: number; hero?: HeroWear; heroX: SharedValue<number>; /** 1 while he gallops */ gallop: SharedValue<number>; /** where the raid is: set by the scene, which also sends the monarch to the wall that is attacked */ stage?: GreedStage; /** the wall the raid hits */ side?: "left" | "right"; sites?: number[]; payment?: { id: Stand; from: number; time: number }; }) {
	const [chosen] = useFolkLook();
	const look: FolkLook = folkLookFor(chosen, camp.earned);
	const folk = (role: FolkRole): PeopleSheet => FOLK[look][role];
	const [ready, setReady] = React.useState(0);
	useEffect(() => {
		const refresh = () => setReady(recruits.filter((time, i) => Date.now() >= time + trainingMs(i)).length);
		refresh();
		const timers = recruits.map((time, i) => time + trainingMs(i) - Date.now()).filter(ms => ms > 0).map(ms => setTimeout(refresh, ms + 10));
		return () => timers.forEach(timer => clearTimeout(timer));
	}, [recruits]);
	const archers = Math.min(4, Number(!!trained) + Number(ready > 0) + Math.ceil(camp.levels.tower/2));
	const wallLevel = camp.levels.wall;
	const wallRows = (WALL_DECK[wallLevel] ?? 0) * wallStretch(wallLevel) / 6;
	const { west: leftWall, east: rightWall } = frontier(wallLevel, hasEngine,front.land?.built);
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
	const towerTier=Math.max(1,camp.levels.tower);
 const platform=towerFloor(towerTier,towerLook);
 const still = useSharedValue(0);
 const drops = { quiet, manual, pickup, heroX, scale };
	const workerX=useSharedValue(rightWall-10);
 const [fleeing,setFleeing]=React.useState<Record<string,{x:number;tool:Stand}>>({});
 const disarm=(at:number,flyer:boolean)=>{
  const hit=(key:string,x:number,tool:Stand)=>{
   if(!fleeing[key]&&Math.abs(at-x)<2.5)setFleeing(prev=>prev[key]?prev:{...prev,[key]:{x,tool}});
  };
  if(archers && wallLevel){
   if(flyer||westDown)hit("west",leftWall+2.5,"bow");
   if(flyer||eastDown)hit("east",rightWall-2.5,"bow");
  }
  if(flyer)return;
  if(!front.bomb && wallLevel)hit("crew",workerX.value+2,"hammer");
  if(daylight&&!winter&&(ready>=3||camp.earned>=15))hit("field",FARM_X+17,"scythe");
  if(daylight)plots.forEach(({x,type},i)=>{
   if(type==="farm"&&((front.land?.built??0)&(1<<i)))hit("farm"+i,x,"scythe");
  });
 };
 const wildMount = islandOf(front).mount;
 const animal = PEOPLE["hero_mount_" + wildMount];
 const local = animal && {...animal,ppc:(wildMount==="wolf"?43:54)/SIZE.mount};
	const economy = <>
  {!!pickup&&<Wildlife key={`${front.island??1}-${front.days??0}-${!!front.dog}`} front={front} day={daylight} stage={stage} winter={winter} gate={rightWall} mount={hero?.legend==="none"?hero.mount:""} gallop={gallop} archer={folk("archer")} canShoot={archers>0} {...drops}/>}
  {Object.entries(fleeing).map(([key,loss])=><Refugee key={key} {...loss} sheet={folk("villager")} scale={scale} quiet={quiet}
   returned={()=>setFleeing(prev=>{const next={...prev};delete next[key];return next;})}/>)}
		{front.land?.job && !quiet && <Knocker sheet={folk("builder")} scale={scale} x={plots[front.land.job.index].x-4} phase={0}/>}
		{plots.map(({type,x},i)=>{
			if(!((front.land?.built??0)&(1<<i)))return ((front.land?.cleared??0)&(1<<i))&&!winter?
    <Meadow key={x} since={front.regrowth?.[i]??0} x={x} sheet={folk("archer")} hunting={archers>0&&daylight} {...drops}/>:null;
			const west=i<3;
			if(type==="farm") return fleeing["farm"+i]?null:<React.Fragment key={x}>
				{daylight && !quiet && <Mover sheet={folk("farmer")} scale={scale} from={x-6} to={x+1} speed={2} delay={300}/>}
				{harvest && !winter && <CoinDrop {...drops} x={x-2}/>}
			</React.Fragment>;
			if(type!=="tower") return null;
			return <React.Fragment key={x}>
    {quiet ? null : <Perch sheet={folk("archer")} scale={scale} left={x-1.5} row={platform} alert={Math.abs(x-((west?westTarget:eastTarget)??Infinity))<34} delay={0} faceLeft={west}/>}
				{!quiet && Math.abs(x-((west?westTarget:eastTarget)??Infinity))<34 && <Arrow scale={scale} row={platform-1.9} dir={west?-1:1} fromX={x} target={west?westTarget:eastTarget} delay={240}/>}
			</React.Fragment>;
		})}
		{(front.island ?? 1) > 1 && !front.mounted && local &&
			<View testID="wild-mount" style={[styles.actor, { left: (158 - local.w / (local.ppc ?? 6) / 2) * scale, top: (GROUND - local.h / (local.ppc ?? 6)) * scale }]}>
				<SheetView full sheet={local} scale={scale} frame={still}/>
			</View>}
		{treasure && [-1,0,1].map(i => <CoinDrop key={i} {...drops} x={138+i} />)}
		{archers > 0 && daylight && !winter && <ForestDeer {...drops} />}
		{winter && camp.earned >= 15 && <WinterBush picked={harvest} scale={scale} />}
		{winter && harvest && <CoinDrop {...drops} x={FARM_X + 16} />}
		{recruits.map((time, i) => i >= ready && <TravellingRecruit key={time} time={time} index={i} scale={scale} sheet={folk("villager")} quiet={quiet} />)}
		{ready >= 2 && !front.bomb && !quiet && stage === "attack" && eastWear > 0 && westWear > 0 && <Knocker sheet={folk("builder")} scale={scale} x={leftWall + 8} phase={.3} />}
		{ready >= 3 && daylight && !quiet && <Mover sheet={folk("farmer")} scale={scale} from={FARM_X + 20} to={FARM_X + 25} speed={2} delay={0} />}
		{!daylight && !quiet && (ready >= 3 || camp.earned >= 15) &&
			<Mover sheet={folk("farmer")} scale={scale} from={CORE_X + 9} to={CORE_X + 14} speed={1.8} delay={0} />}
		{!front.bomb && !fleeing.crew && (wallLevel > 0 || sites.length > 0 || !!crew?.builders) &&
			<WorkCrew x={workerX} logging={!((front.land?.cleared??0)&24) && !front.land?.job} {...drops} sheet={folk("builder")} sites={sites} stage={stage} westOnly={rifts?.east === 0 && !!rifts.west} gate={rightWall} west={leftWall} repairWall={repair} damage={westWear > eastWear ? "west" : eastWear ? "east" : undefined} />}
		{!winter && harvest && blessing(front,"harvest") && <CoinDrop {...drops} x={FARM_X + 22} />}
		{!fleeing.field && !winter && harvest && <CoinDrop {...drops} x={FARM_X + 19} />}
		{archers > 0 && !winter && daylight && stage === "away" && threat <= .45 && <Hunt {...drops} sheet={folk("archer")} />}
	</>;
	const pikemen = front.pikes || specialist(front,"guard");
	const swift = blessing(front,"speed");
	const wave = raiders(night, blood, islandOf(front).extra);
	const guardTime = (i: number, flank: "left" | "right") => {
		if (pikemen && !i) return 710;
		if (wave[i] === "hunter") return 6100;
		if (front.engine && flank === "left" && i < 2) return 820 + i * 140;
		const delay = side === flank ? 1400 + i * 1100 : 3400 + i * 1300;
		const guards = front.squads?.filter(team => (front.horn??team.side) === (flank === "left" ? "west" : "east") && team !== assault?.squad) ?? [];
		const strength = guards.reduce((n, g) => n + g.archers + (g.knight ? 3 : 1) + Number(g.armour > 0), 0);
		return Math.round(delay * (swift ? .75 : 1) / (1 + strength * .08 + ((front.land?.built??0)&(flank==="left"?2:16)?.35:0)));
	};
	const invaders = <>
		{front.chase && <Thief chase={front.chase} scale={scale} quiet={quiet} />}
		{burning && <View testID="camp-fire-line" style={[styles.actor, { width: FIRE_REACH * scale, height: 3.5 * scale, left: (leftWall - FIRE_REACH) * scale, top: (GROUND - 3.5) * scale }]}>
			{Array.from({ length: 11 }, (_, i) => <BurnPatch key={i} scale={scale} quiet={quiet} index={i} />)}
		</View>}
		{front.bomb && <CaveGuard key={front.bomb} start={front.bomb} heart={portalX(front, "east")} {...drops} strike={strike} contact={contact}/>}
		{front.bomb && <BombTrain escorts={Math.min(2, front.squads?.filter(team => team.knight).length ?? 0)} start={front.bomb} target={portalX(front, "east") - 4} scale={scale} quiet={quiet} sheet={folk("builder")} />}
		{stations && <MilitaryPosts {...{ front, stations, scale, tier, quiet, alert }} sheet={folk("archer")} />}
		{pikemen && <>
			<FishingGuard {...drops} gate={leftWall} daylight={daylight} alert={alert} />
			<Guard scale={scale} x={rightWall + 4} attack={alert} quiet={quiet} />
		</>}
		{assault && <Sortie scale={scale} order={assault} quiet={quiet} sheet={folk("archer")} />}
		{rifts?.west === 0 && <CounterWave portal={portalX(front,"west")} since={fallen?.west} west end={leftWall} {...{ quiet, manual, pickup, strike, heroX, scale }} />}
		{rifts?.east === 0 && <CounterWave portal={portalX(front,"east")} since={fallen?.east} west={false} end={rightWall} {...{ quiet, manual, pickup, strike, heroX, scale }} />}
		{stage !== "away" && (wave.map((kind, i) => (
				<React.Fragment key={i}>
					{rifts?.west !== 0 && <Greed fireMount={hero?.legend==="none"&&hero.mount==="fire"} galloping={gallop} disarm={disarm} aim={aim} combat={{front,side:"west",hit:clashHit,gate:leftWall,pikes:!!pikemen}} contact={contact} kind={kind} burning={burning && !westDown && kind !== "hunter" && i * 2.65 + MONSTER_SIZE / 2 <= FIRE_REACH} quiet={quiet} manual={manual} pickup={pickup} strike={strike} heroX={hero ? heroX : undefined} stage={stage} scale={scale} delay={OPEN_MS + i * SPAWN_GAP_MS} dieAfter={guardTime(i, "left")} startAt={portalX(front,"west") - MONSTER_SIZE / 2} endAt={westDown ? leftWall + 10 + i : kind === "flyer" ? leftWall + 1 : kind === "hunter" ? leftWall + 5 : leftWall - MONSTER_SIZE - i * 2.65} />}
					{rifts?.east !== 0 && <Greed fireMount={hero?.legend==="none"&&hero.mount==="fire"} galloping={gallop} disarm={disarm} aim={aim} combat={{front,side:"east",hit:clashHit,gate:rightWall,pikes:!!pikemen}} contact={contact} kind={kind} quiet={quiet} manual={manual} pickup={pickup} strike={strike} heroX={hero ? heroX : undefined} stage={stage} scale={scale} delay={OPEN_MS + i * SPAWN_GAP_MS + 300} dieAfter={guardTime(i, "right")} startAt={portalX(front,"east") - MONSTER_SIZE / 2} endAt={eastDown ? rightWall - 12 - i : kind === "flyer" ? rightWall - 4 : kind === "hunter" ? rightWall - 7 : rightWall + i * 2.65} />}
				</React.Fragment>
			)))}
	</>;
	if (quiet) {
		const resident = (role: FolkRole, x: number, floor = GROUND) => {
			const sheet = RESTING.get(folk(role)) ?? folk(role);
			return (
				<View key={role + x} testID={`camp-still-${role}`} style={[styles.actor, { left: x * scale, top: (floor - sheet.h / (sheet.ppc ?? 6)) * scale }]}>
					<SheetView sheet={sheet} frame={still} scale={scale} />
				</View>
			);
		};
		return (
			<View style={StyleSheet.absoluteFill} pointerEvents="none" testID="camp-quiet" {...siegeTag({ siege: "units" })}>
				{camp.levels.fire > 0 && resident("farmer", STANDS.scythe.x - 10)}
				{camp.levels.wall > 0 && resident("builder", leftWall + 9)}
				{archers > 0 && resident("archer", leftWall + 1, GROUND - wallRows)}
				{archers > 0 && resident("archer", rightWall - 5, GROUND - wallRows)}
				{resident("villager", CORE_X + 12)}
				{(recruits.length === 0 || recruits.length === 2) && resident("poor", TENT_X - 11)}
				{recruits.length < 2 && resident("poor", TENT_X + 4)}
				{Array.from({ length: Math.min(4, crew?.farmers ?? 0) }, (_, i) => resident("farmer", CORE_X + 4 + i * 5))}
				{Array.from({ length: Math.min(4, crew?.builders ?? 0) }, (_, i) => resident("builder", CORE_X + 31 + i * 5))}
				{economy}{invaders}
				{hero && <Rider guide={riderGuide(front)} uncrowned={front.chase?.crown} passenger={passenger} quiet sprite={heroSheets(hero)} scale={scale} x={heroX} gallop={gallop} fighting={false} />}
			</View>
		);
	}
	return (
		<View style={StyleSheet.absoluteFill} pointerEvents="none" testID="camp-world-life" {...siegeTag({ siege: "units" })}>
			{/* the night closes in while the raid is on */}
			<Dusk top={-skyRows * scale} on={stage !== "away"} />
			{recruits.length < 2 && <Mover sheet={folk("poor")} scale={scale} from={TENT_X + 2} to={TENT_X - 4} speed={1.65} delay={0} />}
			{(recruits.length === 0 || recruits.length === 2) && <Mover sheet={folk("poor")} scale={scale} from={TENT_X - 10} to={TENT_X - 16} speed={1.3} delay={700} />}

			{!fleeing.field && (camp.earned >= 15 || ready>=3) && daylight && !winter && <Harvester sheet={folk("farmer")} scale={scale} />}
			{wallLevel > 0 &&
				Array.from({ length: Math.max(0, Math.min(wallLevel>=5?3:2, archers)) }, (_, i) => (
					<React.Fragment key={i}>
						{(i>0||!fleeing.west)&&<Perch sheet={folk("archer")} faceLeft left={leftWall + 1 + i * 3.2} row={24 - (westDown ? 0 : wallRows)} scale={scale} delay={i * 450} alert={westTarget!=null} />}
						{(i>0||!fleeing.east)&&<Perch sheet={folk("archer")} left={rightWall - 4 - i * 3.2} row={24 - (eastDown ? 0 : wallRows)} scale={scale} delay={i * 450 + 200} alert={eastTarget!=null} />}
					</React.Fragment>
				))}
			{economy}{invaders}
			{alert &&
				wallLevel > 0 &&
				Array.from({ length: Math.max(0, Math.min(wallLevel>=5?3:2, archers)) }, (_, i) => (
					<React.Fragment key={`ar${i}`}>
						{(i>0||!fleeing.west)&&westTarget!=null && <Arrow target={westTarget} fromX={leftWall + 1 + i * 3.2} row={24 - (westDown ? 0 : wallRows) - 1.9} scale={scale} delay={(1050 + i * 450) * (swift ? .75 : 1)} dir={-1} />}
						{(i>0||!fleeing.east)&&eastTarget!=null && <Arrow target={eastTarget} fromX={rightWall - 4 - i * 3.2} row={24 - (eastDown ? 0 : wallRows) - 1.9} scale={scale} delay={(1250 + i * 450) * (swift ? .75 : 1)} dir={1} />}
					</React.Fragment>
				))}
			{payment && <Recruit key={payment.time} id={payment.id} rider={payment.from} poor={folk("poor")} worker={folk(STANDS[payment.id].role)} scale={scale} />}
			{(Object.keys(STANDS) as Stand[]).map((id) => {
				const { x, building, role } = STANDS[id];
				if (stage !== "away" || payment?.id === id) return null;
				if (!camp.levels[building]) {
					return <Mover key={id} sheet={folk("poor")} scale={scale} from={x - 9} to={x - 4} speed={1.5} delay={300} />;
				}
				const sheet = folk(role);
				const half = sheet.w / (sheet.ppc ?? 6) / 2;
				return <Mover key={id + camp.levels[building]} sheet={sheet} scale={scale} from={x - 8 - half} to={x - 14 - half} speed={1.4} delay={0} />;
			})}
			{stage !== "attack" && sites.map(x => (
				<React.Fragment key={x}>
					{x !== sites[0] && <Knocker sheet={folk("builder")} scale={scale} x={x + 1} phase={0} />}
					<Knocker sheet={folk("builder")} scale={scale} x={x + 7.5} phase={0.45} />
				</React.Fragment>
			))}
			{hero && <Rider guide={riderGuide(front)} uncrowned={front.chase?.crown} passenger={passenger} sprite={heroSheets(hero)} scale={scale} x={heroX} gallop={gallop} fighting={!!swinging} />}
		</View>
	);
}

/**
 * The monarch riding the camp: his place is `x` (cells), driven from outside so the camera can follow him as it does in Kingdom Two Crowns.
 * He faces the way he goes and his gait follows the ground covered.
 */
function Rider({ guide, uncrowned, passenger, quiet = false, sprite, scale, x, gallop, fighting }: { guide?:Guide; uncrowned?: boolean; passenger?: boolean; quiet?: boolean; sprite: string[]; scale: number; x: SharedValue<number>; gallop: SharedValue<number>; fighting: boolean }) {
	const layers = sprite.map((name) => ({ ...PEOPLE[name], ppc: riderPpc(sprite[0]) }));
	const sheet = layers[0];
	// a legend (the monarch as drawn) has a gallop sheet of its own: a trot shows the walk, a gallop swaps to it
	const run = layers.length === 1 ? PEOPLE[`${sprite[0]}_run`] : undefined;
	const frame = useSharedValue(0);
	const runFrame = useSharedValue(0);
	const last = useSharedValue(0);
  const travelled=useSharedValue(0);
	const dir = useSharedValue(1);
	const moving = useSharedValue(false);
 const lastMotion=useSharedValue(-100);
	const idleFrame = useSharedValue(0);
	const silver = sprite[0] === "hero_legend_silver";
	const engine = useSiegeEngineOn();
	useEffect(() => {
		if (quiet) return;
		idleFrame.value = withRepeat(withTiming(7.49, { duration: 1280, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(idleFrame);
	}, [idleFrame, silver, quiet]);
	useFrameCallback(({timestamp}) => {
		const dx = last.value ? x.value - last.value : 0;
		if (Math.abs(dx) > .002) {
   lastMotion.value=timestamp;
   dir.value = dx > 0 ? 1 : -1;
   travelled.value+=Math.abs(dx);
  }
  moving.value=timestamp-lastMotion.value<70;
		last.value = x.value;
	});
	const body = useAnimatedStyle(() => {
		const walking = moving.value;
		frame.value = walking ? Math.floor(((travelled.value / (gallop.value > 0 && !run ? 2.6 : 4.2)) % 1 + 1) % 1 * sheet.frames) % sheet.frames : 0;
		if (run) runFrame.value = walking ? Math.floor(((travelled.value / 7) % 1 + 1) % 1 * run.frames) % run.frames : 0;
		const facing = fighting && !walking ? (x.value < CORE_X + 32 ? -1 : 1) : dir.value;
		return { transform: [{ translateX: (x.value - sheet.w / (sheet.ppc ?? 6) / 2) * scale }, { scaleX: facing }] };
	});
	const walkStyle = useAnimatedStyle(() => ({
		transformOrigin: "50% 100%",
		transform: [{ scaleY: moving.value || silver ? 1 : 1 + 0.014 * Math.sin(idleFrame.value * 2 * Math.PI / 7.49) }],
		opacity: (silver && !moving.value) || (run && moving.value && gallop.value > 0) ? 0 : 1 }));
	const runStyle = useAnimatedStyle(() => ({ opacity: moving.value && gallop.value > 0 ? 1 : 0 }));
	const idleStyle = useAnimatedStyle(() => ({ opacity: moving.value ? 0 : 1 }));
	const ppc = sheet.ppc ?? 6;
	const w = sheet.w / ppc;
	const h = sheet.h / ppc;
	// The original rider strips include the crown. Clip it on both banks during a chase.
	const trim = uncrowned && layers.length === 1 ? h * scale * 16 / 76 : 0;
	const model = (
		<>
			{passenger && <View testID="mounted-sage" style={[styles.actor, { left: (w / 2 - 3.15) * scale, top: (h - 6.2) * scale }]}>
				<Sage guide={guide} scale={scale * .74} riding />
			</View>}
			<View style={{ height: h * scale - trim, marginTop: trim, overflow: trim ? "hidden" : "visible" }}>
			<View style={{top: -trim}}>
			<Animated.View {...siegeTag({ siege: "hero-walk" })} style={walkStyle}>
				{layers.map((layer, i) => (
					<View key={i} style={i === 0 ? undefined : [styles.layer,{top: saddleOffset(sprite[0])*scale/ppc}]}>
						<SheetView full sheet={layer} scale={scale} frame={frame} />
					</View>
				))}
			</Animated.View>
			{run && <Animated.View {...siegeTag({ siege: "hero-run" })} style={[styles.layer, runStyle]}>
				<SheetView full sheet={{...run,ppc}} scale={scale} frame={runFrame} />
			</Animated.View>}
			{silver && <Animated.View {...siegeTag({ siege: "hero-idle" })} style={[styles.layer, idleStyle]}>
				<SheetView full sheet={{ ...sheet, src: require("../assets/kingdom/monarch-idle.png") }} scale={scale} frame={idleFrame} />
			</Animated.View>}
			</View>
			</View>
			{!!trim && <View style={[styles.actor, {left: w * scale * .43, top: trim - .24 * scale, backgroundColor: "#2D2034", width: .85 * scale, height: .36 * scale, borderTopLeftRadius: .22 * scale, borderTopRightRadius: .22 * scale}]} />}
		</>
	);
	return (
		<Animated.View {...siegeTag({ siege: "rider" })} style={[styles.actor, { top: (GROUND - h) * scale, width: w * scale, height: h * scale }, body]}>
			{model}
			{!mirrorScene && !engine && <View style={[styles.layer, { top: (h + 2 * (WATER_TOP - GROUND)) * scale, opacity: 0.26, transform: [{ scaleY: -1 }] }]}>
				{model}
 </View>}
			{fighting && <Slash scale={scale} left={w * 0.8} />}
		</Animated.View>
	);
}

/** A sword's arc in front of the monarch, flashing while he fights. */
function Slash({ scale, left }: { scale: number; left: number }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withRepeat(withTiming(1, { duration: 380, easing: Easing.out(Easing.quad) }), -1, false);
		return () => cancelAnimation(t);
	}, [t]);
	const style = useAnimatedStyle(() => ({ opacity: 1 - t.value, transform: [{ rotate: `${-40 + t.value * 80}deg` }, { scale: 0.8 + t.value * 0.4 }] }));
	return (
		<Animated.View style={[{ position: "absolute", left: left * scale, top: scale * 0.6, width: 2.4 * scale, height: 2.4 * scale }, style]}>
			<Svg width={2.4 * scale} height={2.4 * scale} viewBox="0 0 12 12">
				<Rect x={1} y={9} width={2} height={2} fill="#FFFFFF" />
				<Rect x={3} y={7} width={2} height={2} fill="#FFFFFF" />
				<Rect x={5} y={5} width={2} height={2} fill="#E2E8F0" />
				<Rect x={7} y={3} width={2} height={2} fill="#E2E8F0" />
				<Rect x={9} y={1} width={2} height={2} fill="#FFE08A" />
			</Svg>
		</Animated.View>
	);
}

/** Only a confirmed purchase sends a coin to the tool stand. */
function StandPay({ stand, scale, from }: { stand: number; scale: number; from: number }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withTiming(HIRE_CHANGE_MS, { duration: HIRE_CHANGE_MS, easing: Easing.linear });
		return () => cancelAnimation(t);
	}, [t]);
	const style = useAnimatedStyle(() => {
		const flight = Math.min(1, t.value / COIN_LAND_MS);
		const lift = Math.max(0, (t.value - 1050) / (HIRE_CHANGE_MS - 1050));
		const height = 0.85 + (1 - flight) * 3.8 + 3 * Math.sin(flight * Math.PI) + lift * 2;
		return { opacity: t.value < HIRE_CHANGE_MS ? 1 : 0,
			transform: [{ translateX: (from + (stand - from) * flight - 0.4) * scale }, { translateY: -height * scale }] };
	});
	return (
		<Animated.View style={[styles.actor, { top: GROUND * scale, width: 0.8 * scale, height: 0.8 * scale }, style]}>
			<Svg width={0.8 * scale} height={0.8 * scale} viewBox="0 0 4 4">
				<Rect x={0} y={1} width={4} height={2} fill="#F5B82E" />
				<Rect x={1} y={0} width={2} height={4} fill="#F5B82E" />
				<Rect x={1} y={1} width={1} height={1} fill="#FFF0A8" />
			</Svg>
		</Animated.View>
	);
}

/** The pivot stays at the feet while the farmer bends into the crop. */
function Harvester({ sheet, scale }: { sheet: PeopleSheet; scale: number }) {
	const idle = sheet === FOLK.classic.farmer ? HARVEST : sheet;
	const frame = useSharedValue(0);
	const bend = useSharedValue(0);
	useEffect(() => {
		frame.value = withRepeat(withTiming(idle.frames - 1, { duration: 1100, easing: Easing.linear }), -1, true);
		bend.value = withRepeat(withSequence(withTiming(1, { duration: 430 }), withTiming(0, { duration: 770 }), withDelay(900, withTiming(0, { duration: 0 }))), -1, false);
		return () => { cancelAnimation(frame); cancelAnimation(bend); };
	}, [frame, bend, idle.frames]);
	const lean = useAnimatedStyle(() => ({ transform: [{ rotate: `${bend.value * 27}deg` }] }));
	return (
		<Animated.View style={[styles.actor, { left: (FARM_X + 15) * scale, top: (GROUND - idle.h / (idle.ppc ?? 6)) * scale, transformOrigin: "50% 100%" }, lean]}>
			<SheetView sheet={idle} scale={scale} frame={frame} />
		</Animated.View>
	);
}

/** A builder at work: he stands at the site and swings his hammer in time. */
function Knocker({ sheet, scale, x, phase }: { sheet: PeopleSheet; scale: number; x: number; phase: number }) {
	const t = useSharedValue(0);
	const frame = useSharedValue(0);
	useEffect(() => {
		t.value = withDelay(phase * 1000, withRepeat(withSequence(withTiming(1, { duration: 360, easing: Easing.in(Easing.quad) }), withTiming(0, { duration: 540, easing: Easing.out(Easing.quad) })), -1, false));
		return () => cancelAnimation(t);
	}, [t, phase]);
	const ppc = sheet.ppc ?? 6;
	const w = sheet.w / ppc;
	const h = sheet.h / ppc;
	const baked = sheet === FOLK.classic.builder;
	const body = useAnimatedStyle(() => {
		frame.value = baked ? Math.round(t.value * 7) : 0;
		return { transform: [{ scaleY: 1 - t.value * 0.03 }] };
	});
	const hammer = useAnimatedStyle(() => ({ transform: [{ rotate: `${-70 + t.value * 100}deg` }] }));
	return (
		<Animated.View style={[styles.actor, { left: x * scale, top: (GROUND - h) * scale, width: w * scale, height: h * scale }, body]}>
			<SheetView sheet={baked ? HAMMER_SWING : sheet} scale={scale} frame={frame} />
			{!baked && <Animated.View style={[{ position: "absolute", left: w * 0.62 * scale, top: h * 0.3 * scale, width: 1.6 * scale, height: 1.6 * scale, transformOrigin: "10% 90%" }, hammer]}>
				<Svg width={1.6 * scale} height={1.6 * scale} viewBox="0 0 8 8">
					<Rect x={0} y={5} width={5} height={1} fill="#8B5A2B" />
					<Rect x={4} y={2} width={4} height={3} fill="#9AA3B2" />
				</Svg>
			</Animated.View>}
		</Animated.View>
	);
}

/** Pivot the thrust at the boots so the feet stay planted. */
function FishingGuard({ gate, daylight, alert, ...drops }: Omit<React.ComponentProps<typeof CoinDrop>, "x"> & {
	gate: number; daylight: boolean; alert: boolean;
}) {
	const { scale, quiet } = drops;
	const travel = useSharedValue(0);
	const [catchFish, setCatch] = React.useState(false);
	useEffect(() => {
		setCatch(false);
		travel.value = quiet ? Number(daylight) : withTiming(Number(daylight), {duration: 2100});
		const timer = daylight ? setTimeout(() => setCatch(true), 5400) : undefined;
		return () => { clearTimeout(timer); cancelAnimation(travel); };
	}, [daylight, quiet, travel]);
	const walk = useAnimatedStyle(() => ({transform: [{translateX: -travel.value * scale * 12}]}));
	return <>
		<Animated.View testID="shore-pike" style={[styles.actor, walk]}>
			<Guard scale={scale} x={gate - 4} west attack={alert || catchFish} quiet={quiet} />
		</Animated.View>
		{catchFish && daylight && <CoinDrop {...drops} x={gate - 17}/>}
	</>;
}

function Guard({ x, scale, walking = false, west = false, knight = false, attack, quiet }: {
	x: number; scale: number; walking?: boolean; west?: boolean; knight?: boolean; attack: boolean; quiet: boolean;
}) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = attack && !quiet ? withRepeat(withSequence(withTiming(1, { duration: 240 }), withTiming(0, { duration: 470 })), -1, false) : 0;
		return () => cancelAnimation(t);
	}, [attack, quiet, t]);
	const thrust = useAnimatedStyle(() => ({ transform: [{ translateX: t.value * scale * .72 }, { rotate: (t.value * 13) + "deg" }] }));
 const h = SIZE.foot;
	return <View testID={knight ? "camp-knight" : "camp-pike"} style={[styles.actor, { top: (GROUND - h) * scale, left: (x - 2) * scale, transform: [{ scaleX: west ? -1 : 1 }] }]}>
		<Animated.View style={[{ transformOrigin: "50% 100%" }, thrust]}>
			{!quiet && (knight ? walking : attack) ? <MarchArt name={knight ? "knight" : "spear"} height={scale * h} /> : <FrontArt name={knight ? "knight" : "spear"} height={scale * h} />}
		</Animated.View>
	</View>;
}

function BurnPatch({ scale, quiet, index }: { scale: number; quiet: boolean; index: number }) {
	const frame = useSharedValue(index % 8);
	useEffect(() => {
		if (quiet) return;
		frame.value = withRepeat(withTiming(index % 8 + 8, { duration: 640 + index * 17, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(frame);
	}, [frame, index, quiet]);
	// Crop the transparent padding in the eight-frame campfire strip.
	const unit = scale * (.12 + (index * 7 % 5) * .009);
	const shift = useAnimatedStyle(() => ({ transform: [{translateX: -(30 + 84 * (Math.floor(frame.value) % 8)) * unit}]}));
	return <View {...siegeTag({ siege: "fire", ...(index % 3 ? {} : { siegeLight: "fire" as const }) })} style={[styles.actor, {left: (index * 1.38) * scale, bottom: 0, width: 25 * unit, height: 35 * unit, overflow: "hidden"}]}>
		<Animated.Image source={require("../assets/camp/flame-classic-1.png")} resizeMode="stretch"
			style={[{width: 672 * unit, height: 108 * unit, top: -62 * unit}, PIXELATED, shift]}/>
	</View>;
}

function CaveGuard({start, heart, ...props}: Pick<React.ComponentProps<typeof Greed>, "quiet" | "manual" | "heroX" | "scale" | "pickup" | "strike" | "contact"> & {start: number; heart: number}) {
	const [age, setAge] = React.useState(() => Date.now() - start);
	useEffect(() => {
		const timers = [18500, 22000, 23800].map(ms => setTimeout(() => setAge(Date.now() - start), Math.max(0, start + ms - Date.now())));
		return () => timers.forEach(clearTimeout);
	}, [start]);
	if (age < 18500 || age >= 23800) return null;
	return <>{(["mask", "brute"] as const).map((kind, i) =>
		<Greed key={kind} {...props} kind={kind} stage={age >= 22000 ? "die" : "attack"}
			startAt={heart - 3} endAt={heart - 29 + 14 * i} delay={0} dieAfter={3600}/>
	)}</>;
}

function BombTrain({ escorts, start, target, scale, quiet, sheet }: { escorts: number; start: number; target: number; scale: number; quiet: boolean; sheet: PeopleSheet }) {
	const t = useSharedValue(0);
	const frame = useSharedValue(0);
	
	useEffect(() => {
		const age = Math.max(0, Date.now() - start);
		t.value = Math.min(1, age / 28000);
		if (!quiet) {
			t.value = withTiming(1, { duration: Math.max(0, 28000 - age), easing: Easing.linear });
			frame.value = withRepeat(withTiming(sheet.frames - .51, { duration: 750, easing: Easing.linear }), -1, false);
		}
		return () => { cancelAnimation(t); cancelAnimation(frame); };
	}, [start, quiet, frame, sheet.frames, t]);
	const march = useAnimatedStyle(() => {
		const d = Math.min(1, t.value * 28 / 22);
		const x = CORE_X + 32 + (target - CORE_X - 32) * d;
		return { transform: [{ translateX: (quiet ? target : x) * scale }] };
	});
	const retreat = useAnimatedStyle(() => ({ transform: [{ translateX: -Math.max(0, 28 * t.value - 22) * 10 * scale }, { scaleX: t.value > 22 / 28 ? -1 : 1 }] }));
	// One wheel revolution per circumference travelled. Stop the axle at ignition.
	const wheel = useAnimatedStyle(() => {
		const distance = Math.min(1, t.value * 28 / 22) * (target - CORE_X - 32);
		return {transform: [{rotate: distance / 1.05 + "rad"}]};
	});
	const suspension = useAnimatedStyle(() => ({
		transform: [{translateY: quiet ? 0 : -scale * .14 * Math.abs(Math.sin(t.value * 210))}],
	}));
	return <Animated.View testID="camp-bomb-train" style={[styles.actor, march]}>
		<Animated.View style={[styles.actor, retreat]}>
			{[-10, -6].map(dx => <View key={dx} style={[styles.actor, { left: dx * scale, top: (GROUND - sheet.h / (sheet.ppc ?? 6)) * scale }]}>
				<SheetView sheet={sheet} scale={scale} frame={frame}/>
			</View>)}
			{Array.from({length: escorts}, (_, i) => <Guard key={i} scale={scale} x={i ? -18 : -14} knight walking quiet={quiet} attack={false} />)}
		</Animated.View>
		<Animated.View style={[styles.actor, { top: 18 * scale }]}>
			<Animated.View testID="bomb-cart" style={suspension}>
				<FrontArt name="bomb" height={6 * scale}/>
				<Animated.View style={[styles.actor, {top: 3.55 * scale, left: .12 * scale, width: 2.4 * scale, height: 2.4 * scale}, wheel]}>
					<Svg width={2.4 * scale} height={2.4 * scale} viewBox="0 0 16 16">
						<Path fill="#241620" stroke="#ac7146" strokeWidth="1.5" d="M5 1h6l4 4v6l-4 4H5l-4-4V5z"/>
						<Path fill="#905330" d="M7 1h2v14H7zM1 7h14v2H1z"/>
						<Path fill="#f4bc69" d="M6 6h4v4H6zM10 1h2v2h-2z"/>
					</Svg>
				</Animated.View>
			</Animated.View>
		</Animated.View>
	</Animated.View>;
}

function SwordRun({ x, forge, start, scale, quiet }: { x: number; forge: number; start: number; scale: number; quiet: boolean }) {
	const p = useSharedValue(0);
	useEffect(() => {
		const age = Math.max(0, Date.now() - start);
		p.value = quiet ? 1 : Math.min(1, age / SMITH_MS);
		if (!quiet) p.value = withTiming(1, {duration: Math.max(1, SMITH_MS - age), easing: Easing.linear});
		return () => cancelAnimation(p);
	}, [start, quiet, p]);
	const travel = useAnimatedStyle(() => ({ transform: [{translateX: (forge - x) * scale * Math.min(1, p.value * 1.24)}] }));
	const blade = useAnimatedStyle(() => ({transform: [{translateY: -scale * Math.sin(p.value * Math.PI)}]}));
	return <>
		<Animated.View testID="squire-at-forge" style={[styles.actor, travel]}>
			<Guard x={x} west={forge < x} scale={scale} attack={false} quiet={quiet} />
		</Animated.View>
		<Animated.View style={[styles.actor, {left: (forge - 1) * scale, top: (GROUND - 8) * scale}, blade]}>
			<Svg width={scale * 2} height={scale * 4} viewBox="0 0 8 16">
				<Path fill="#261928" d="M4 0l2 2v8h2v3H6v3H2v-3H0v-3h2V2z"/>
				<Path fill="#FFCD56" d="M1 10h6v2H5v3H3v-3H1z"/>
				<Path fill="#DEF6FF" d="M4 1l1 2v7H3V3z"/>
			</Svg>
		</Animated.View>
	</>;
}

function MilitaryPosts({ front, stations, scale, tier, quiet, sheet, alert }: {
	front: Front; stations: Record<Station, number>; scale: number; tier: number; quiet: boolean; sheet: PeopleSheet; alert: boolean;
}) {
	if (tier < 2) return null;
	const rack = (slot: Station, kind: "shield" | "forge" | "barrel" | "flag") =>
		<View testID={"post-" + slot} style={[styles.actor, { left: (stations[slot] - 3) * scale, top: (GROUND - 7) * scale }]}>
			{kind === "flag" ? <Svg width={6 * scale} height={7 * scale} viewBox="0 0 24 28">
				<Path fill="#281825" d="M4 0h3v28H4zM7 2h17l-5 4 5 5H7z"/>
				<Path fill="#F9BA5B" d="M5 1h1v26H5zM7 3h14l-4 3 4 4H7z"/>
				<Path fill="#9E3428" d="M8 4h9l-2 2 2 3H8z"/>
			</Svg> : <View style={{ width: scale * 6, height: scale * 7, alignItems: "center", justifyContent: "flex-end" }}>
				<FrontArt name={slot === "bomb" ? "bomb" : kind === "forge" ? "anvil" : kind} height={scale * (kind === "forge" ? 3.3 : slot==="bomb" ? 4.2 : 3.5)} />
			</View>}
		</View>;
	return <>
 {tier>=3&&!front.engine&&<View testID="engine-workshop" style={[styles.actor,{left:(stations.engine-4.95)*scale,top:(GROUND-SIZE.rider)*scale}]}><SiegeMachine scale={scale}/></View>}
		{!front.pikes && <View testID="pike-outfitter" style={[styles.actor, {left: (stations.pikes - 2) * scale, top: (GROUND - SIZE.foot) * scale}]}><FrontArt name="spear" height={SIZE.foot * scale}/></View>}
		{(["west","east"] as const).map(side=>{
     const slot=side==="west"?"westShield":"eastShield";
     const full=(front.squads?.filter(s=>s.side===side).length??0)>=(tier>=5?2:1);
     return <View key={side} testID={"post-"+slot} style={[styles.actor,{left:(stations[slot]-1.25)*scale,top:(GROUND-4-tier*.72)*scale}]}>
       {full?<Svg width={scale*2.5} height={scale*3.3} viewBox="0 0 10 13">
        <Path fill="#dfab52" d="M0 0h10v1H9v10H7v1H6v1H4v-1H3v-1H1V1H0z"/>
        <Path fill="#912b33" d="M2 1h6v9H6v1H4v-1H2z"/><Path fill="#ffdc76" d="M4 3h2v5H4zM3 4h4v2H3z"/>
       </Svg>:<FrontArt name="shield" height={scale*2.5}/>}
     </View>
    })}
		{rack("westFlag", "flag")}{rack("eastFlag", "flag")}
		{tier === 6 && !front.hp.east && !front.bomb && !front.detonated && rack("bomb", "barrel")}
		{tier >= 5 && rack("forge", "forge")}{tier >= 4 && rack("barrel", "barrel")}
		{!front.sailing && front.squads?.map((team, i, all) => {
			const rank = front.horn?i:all.slice(0, i).filter(other => other.side === team.side).length;
			if (front.assault?.squad === team) return null;
			const escort = front.bomb && team.knight && all.slice(0, i).filter(t => t.knight).length < 2;
			const west = (front.horn??team.side) === "west";
			const dir = west ? 1 : -1;
			const x = (west ? stations.westCoin : stations.eastCoin) + dir * 17 * rank;
			return <React.Fragment key={i}>
				{escort ? null : front.forging?.index === i
					? <SwordRun x={x} forge={stations.forge} start={front.forging.start} scale={scale} quiet={quiet}/>
					: <Guard x={x} west={west} attack={alert} knight={team.knight} quiet={quiet} scale={scale} />}
				{Array.from({ length: escort || front.forging?.index === i ? 0 : team.armour }, (_, j) => <View key={j} style={[styles.actor, { top: (GROUND - 6) * scale, left: (x - 1 + .6 * j) * scale, width: scale * .5, height: scale * .5, borderRadius: scale, backgroundColor: "#FFCE5B" }]} />)}
				{!quiet && Array.from({ length: team.archers }, (_, j) => <Perch key={"guard"+j} sheet={sheet} faceLeft={west} left={x + dir * (4 + j * 3.2) - 1.5} row={GROUND} scale={scale} alert={alert} delay={j * 230} />)}
			</React.Fragment>;
		})}
	</>;
}

function Sortie({ scale, order, quiet, sheet }: { scale: number; order: Assault; quiet: boolean; sheet: PeopleSheet }) {
	const age = useSharedValue(0);
	const dir = order.side === "east" ? 1 : -1;
	
	const destination = (order.target ?? (dir === 1 ? RIFT_EAST : RIFT_WEST)) - dir * 7;
	const [march, setMarch] = React.useState(true);
	useEffect(() => {
		const elapsed = Math.max(0, Date.now() - order.start);
		const end = 2 * ASSAULT_MS + 6000;
		age.value = elapsed;
		if (!quiet) age.value = withTiming(end, { duration: Math.max(0, end - elapsed), easing: Easing.linear });
		setMarch(elapsed < ASSAULT_MS);
		const stop = setTimeout(() => setMarch(false), Math.max(0, ASSAULT_MS - elapsed));
		return () => { clearTimeout(stop); cancelAnimation(age); };
	}, [order.start, age, quiet]);
	const position = useAnimatedStyle(() => {
		return { transform: [{ translateX: (quiet ? destination : squadPosition(order, order.start + age.value)) * scale }] };
	});
	const returning = order.hits >= 3;
	const firing = !march && !returning;
	const frame = useSharedValue(0);
	useEffect(() => {
		if (!quiet) frame.value = withRepeat(withTiming(sheet.frames - .51, { duration: 760, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(frame);
	}, [sheet.frames, quiet, frame]);
	return <Animated.View testID="camp-sortie" style={[styles.actor, position]}>
		<Guard walking={!firing} scale={scale} knight={order.squad?.knight ?? true} x={0} west={returning ? dir === 1 : dir === -1} attack={firing} quiet={quiet} />
		{[5, 9, 13, 17].slice(0, order.squad?.archers ?? 2).map((d, i) => <React.Fragment key={d}>
			{firing && !quiet ? <>
				<Perch scale={scale} row={GROUND} left={-dir * d - 1.5} faceLeft={dir < 0} sheet={sheet} delay={i * 320} alert />
				<Arrow fromX={-dir * d} target={dir * 6} row={GROUND - 2.3} targetRow={GROUND - 4} dir={dir} scale={scale} delay={950 + i * 320} />
			</> : <View style={[styles.actor, { top: (GROUND - sheet.h / (sheet.ppc ?? 6)) * scale, left: (-dir * d - 2) * scale, transform: [{ scaleX: returning ? -dir : dir }] }]}>
				<SheetView sheet={sheet} frame={frame} scale={scale} />
			</View>}
		</React.Fragment>)}
	</Animated.View>;
}

const TRAINING = [STANDS.bow.x, STANDS.hammer.x, STANDS.scythe.x];
const trainingMs = (i: number) => Math.round((TENT_X - 8 - TRAINING[i]) * 95);
function TravellingRecruit({ time, index, scale, sheet, quiet }: { time: number; index: number; scale: number; sheet: PeopleSheet; quiet: boolean }) {
	const t = useSharedValue(0);
	const frame = useSharedValue(0);
	const start = TENT_X - 8;
	const duration = trainingMs(index);
	const end = TRAINING[index];
	useEffect(() => {
		const elapsed = Math.max(0, Date.now() - time);
		t.value = Math.min(1, elapsed / duration);
		if (!quiet) t.value = withTiming(1, { duration: Math.max(0, duration - elapsed), easing: Easing.linear });
		return () => cancelAnimation(t);
	}, [time, quiet, duration, t]);
	const travel = useAnimatedStyle(() => {
		frame.value = Math.floor(t.value * duration / 95) % sheet.frames;
		return { transform: [{ translateX: (start + (end - start) * t.value) * scale }, { scaleX: -1 }] };
	});
	return <Animated.View testID="camp-recruit-walk" style={[styles.actor, { top: (GROUND - sheet.h / (sheet.ppc ?? 6)) * scale }, travel]}>
		<SheetView sheet={sheet} scale={scale} frame={frame} />
	</Animated.View>;
}

type Contact = (x: number, side: "west" | "east") => void;

function Thief({ chase, scale, quiet }: { chase: Chase; scale: number; quiet: boolean }) {
	const elapsed = useSharedValue(0);
	const frame = useSharedValue(0);
	useFrameCallback(() => {
		elapsed.value = Date.now() - chase.start;
		frame.value = quiet ? 0 : Math.floor(elapsed.value / 95) % GREED.walk.frames;
	});
	const body = useAnimatedStyle(() => {
		const pos = chasePosition(chase, chase.start + elapsed.value);
		return { transform: [{ translateX: (pos.x - MONSTER_SIZE / 2) * scale }, { scaleX: Math.sign(chase.portal - chase.x) || 1 }] };
	});
	const bounce = useAnimatedStyle(() => {
		const y = elapsed.value < 800 && !quiet ? coinHeight(elapsed.value) * 1.6 : Math.min(2.7, Math.max(0, (elapsed.value - 800) * .018));
		return { transform: [{ translateY: -y * scale }] };
	});
	return <Animated.View testID="camp-thief" style={[styles.actor, { top: (GROUND - GREED.walk.h / (GREED.walk.ppc ?? 6)) * scale }, body]}>
		<SheetView full sheet={GREED.walk} scale={scale} frame={frame} />
		<Animated.View style={[styles.actor, { left: scale, bottom: 0 }, bounce]}>
			<Svg width={2.4 * scale} height={1.8 * scale} viewBox="0 0 16 12">
				{chase.crown ? <>
					<Path fill="#693720" d="M0 0l5 4 3-4 3 4 5-4-1 12H1z"/>
					<Path fill="#FFCE39" d="M1 2l4 4 3-4 3 4 4-4-1 8H2z"/>
					<Path fill="#C02459" d="M7 6h2v3H7z"/>
				</> : <Rect x={6} y={5} width={7} height={7} rx={3} fill="#FFCF51" stroke="#985813" />}
			</Svg>
		</Animated.View>
	</Animated.View>;
}

function WinterBush({ picked, scale }: { picked: boolean; scale: number }) {
	return <View testID="winter-berries" style={[styles.actor, { left: (FARM_X + 17) * scale, top: (GROUND - 3.75) * scale }]}>
		<View style={{opacity: picked ? .42 : 1}}><FrontArt name="berries" height={3.75 * scale}/></View>
	</View>;
}

function ForestDeer({ ...drops }: Omit<React.ComponentProps<typeof CoinDrop>, "x">) {
	const { scale, quiet, heroX, manual } = drops;
	const x = useSharedValue(171);
	const direction = useSharedValue(1);
	const [shot, setShot] = React.useState(false);
	const [kill, setKill] = React.useState(false);
	const marked = useSharedValue(false);
	useFrameCallback(frame => {
		if (!manual?.value || !heroX || marked.value) return;
		const distance = x.value - heroX.value;
		if (Math.abs(distance) > 18) return;
		direction.value = distance > 0 ? 1 : -1;
		x.value = Math.max(105, Math.min(FARM_X - 3, x.value + Math.min(64, frame.timeSincePreviousFrame ?? 16) * .009 * direction.value));
		if (x.value >= FARM_X - 3) {
			marked.value = true;
			runOnJS(setShot)(true);
		}
	});
	useEffect(() => {
		if (!shot) return;
		const land = setTimeout(() => setKill(true), 660);
		return () => clearTimeout(land);
	}, [shot]);
	const motion = useAnimatedStyle(() => ({ transform: [{ translateX: (x.value - 3) * scale }, { scaleX: direction.value },
		{ translateY: quiet ? 0 : -Math.abs(Math.sin((x.value - 171) * Math.PI / 4)) * .35 * scale }] }));
	if (kill) return <>{[-1.5, 0, 1.5].map(dx => <CoinDrop {...drops} key={dx} x={FARM_X - 3 + dx} />)}</>;
	return <>
		<Animated.View testID="forest-deer" style={[styles.actor, { top: (GROUND - 6) * scale }, motion]}>
			{quiet ? <FrontArt name="stag" height={6 * scale}/> : <MarchArt name="stag" height={6 * scale} distance={x}/>}
		</Animated.View>
		{shot && !quiet && <Arrow fromX={FARM_X + 10} target={FARM_X - 4} row={GROUND - 2} dir={-1} delay={0} scale={scale} />}
	</>;
}

const GROVE = TENT_X - 52;
type WorkProps = Omit<React.ComponentProps<typeof CoinDrop>, "x"> & {
	sheet: PeopleSheet; sites: number[]; stage: GreedStage; gate: number; west: number; westOnly: boolean; damage?: "west" | "east"; repairWall?: (side: "west" | "east") => void;
};

/** A single foreman changes destination even mid-stride when the gate needs help. */
function Refugee({x,tool,sheet,quiet,scale,returned}:{x:number;tool:Stand;sheet:PeopleSheet;quiet:boolean;scale:number;returned:()=>void}){
 const end=STANDS[tool].x;
 const pos=useSharedValue(x);
 const frame=useSharedValue(0);
 const drop=useSharedValue(0);
 const callback=React.useRef(returned);
 callback.current=returned;
 useEffect(()=>{
  const duration=Math.abs(end-x)*90;
  pos.value=quiet?end:withTiming(end,{duration,easing:Easing.linear});
  drop.value=quiet?1:withTiming(1,{duration:440});
  if(!quiet)frame.value=withRepeat(withTiming(sheet.frames-.51,{duration:460,easing:Easing.linear}),-1,false);
  const timer=setTimeout(()=>callback.current(),duration+1100);
  return ()=>{clearTimeout(timer);cancelAnimation(pos);cancelAnimation(frame);cancelAnimation(drop);};
 },[x,end,sheet.frames,pos,frame,drop,quiet]);
 const run=useAnimatedStyle(()=>({left:(pos.value-2.5)*scale,transform:[{scaleX:end<x?-1:1}]}));
 const fall=useAnimatedStyle(()=>({top:(21+2*drop.value)*scale,transform:[{rotate:(drop.value*90)+"deg"}]}));
 const art=tool==="bow"?require("../assets/kingdom/stand-bow.png"):tool==="hammer"?require("../assets/kingdom/stand-hammer.png"):require("../assets/kingdom/stand-scythe.png");
 return <>
  <Animated.View testID={"dropped-"+tool} style={[styles.actor,{left:x*scale,width:scale*1.5,height:scale*.95,overflow:"hidden"},fall]}>
   <Animated.Image source={art} style={[PIXELATED,{width:scale*1.5,height:scale*1.9}]}/>
  </Animated.View>
  <Animated.View testID="unarmed-resident" style={[styles.actor,{top:(24-sheet.h/(sheet.ppc??6))*scale},run]}>
   <SheetView sheet={sheet} frame={frame} scale={scale}/>
  </Animated.View>
 </>;
}

function WorkCrew({ x, logging, sites, stage, gate, west, westOnly, damage, repairWall, sheet, ...drops }: WorkProps & {x:SharedValue<number>;logging:boolean}) {
	const { scale, quiet } = drops;
	const [cut, setCut] = React.useState(false);
	const [arrived, setArrived] = React.useState(false);
	const repair = !!damage && stage === "attack";
	useEffect(() => {
		if (!repair || !damage || !arrived || !repairWall) return;
		const hammer = setInterval(() => repairWall(damage), 1100);
		return () => clearInterval(hammer);
	}, [arrived, repair, damage, repairWall]);
	const job = repair ? "repair" : sites.length ? "build" : logging && !cut && stage === "away" ? "fell" : "shelter";
	const target = repair ? (damage === "west" ? west + 8 : gate - 8) : sites.length ? sites[0] + 1 : job === "fell" ? GROVE - 5 : westOnly ? west + 8 : gate - 8;
	
	const frame = useSharedValue(0);
	const facing = useSharedValue(1);
	useEffect(() => {
		if (stage === "die") setCut(false);
	}, [stage]);
	useEffect(() => {
		setArrived(false);
		const duration = Math.round(Math.abs(x.value - target) * 77);
		facing.value = x.value > target ? -1 : 1;
		x.value = quiet ? target : withTiming(target, { duration, easing: Easing.linear });
		if (!quiet) frame.value = withRepeat(withTiming(sheet.frames - .51, { duration: 620, easing: Easing.linear }), -1, false);
		const stop = setTimeout(() => {
			cancelAnimation(frame);
			frame.value = 0;
			setArrived(true);
		}, duration);
		const chop = job === "fell" ? setTimeout(() => setCut(true), duration + 2250) : undefined;
		return () => {
			cancelAnimation(x);
			cancelAnimation(frame);
			clearTimeout(stop);
			clearTimeout(chop);
		};
	}, [target, job, x, quiet, facing, frame, sheet.frames]);
	const travel = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * scale }, { scaleX: facing.value }] }));
	const fall = useSharedValue(0);
	useEffect(() => {
		fall.value = !cut ? 0 : quiet ? 1 : withTiming(1, { duration: 680, easing: Easing.in(Easing.quad) });
		return () => cancelAnimation(fall);
	}, [cut, quiet, fall]);
	const timber = useAnimatedStyle(() => ({ opacity: Math.min(1, (1 - fall.value) * 5), transform: [{ rotate: (fall.value * 89) + "deg" }] }));
	return <>
		{logging && <Animated.Image testID="camp-timber" source={require("../assets/kingdom/pine.png")} resizeMode="stretch"
			style={[styles.actor, { left: (GROVE - 3) * scale, top: (GROUND - 12) * scale, width: 7 * scale, height: 12 * scale, transformOrigin: "50% 100%" }, timber]} />}
		{cut && logging && <CoinDrop {...drops} x={GROVE} />}
		{arrived && !quiet && job !== "shelter" ?
			<View testID={"camp-work-" + job} style={StyleSheet.absoluteFill}><Knocker sheet={sheet} scale={scale} x={target} phase={0} /></View> :
			<Animated.View testID="camp-foreman" style={[styles.actor, { top: (GROUND - sheet.h / (sheet.ppc ?? 6)) * scale }, travel]}>
				<SheetView sheet={sheet} scale={scale} frame={frame} />
			</Animated.View>}
	</>;
}

/** The hare stops to graze before the archer looses a single shot. */
type Drops=Omit<React.ComponentProps<typeof CoinDrop>,"x">;
function Meadow({x,since,sheet,hunting,...drops}:Drops&{x:number;since:number;sheet:PeopleSheet;hunting:boolean}){
 const [growth,grow]=React.useState(()=>Math.min(4,Math.floor((Date.now()-since)/1800)));
 useEffect(()=>{
  if(growth>=4)return;
  const timer=setTimeout(()=>grow(growth+1),1800);
  return ()=>clearTimeout(timer);
 },[growth]);
 return <>
  {Array.from({length:growth},(_,i)=><View key={i} style={[styles.actor,{left:(x+i*2-3)*drops.scale,top:(24-.25*growth)*drops.scale}]}>
   {[0,1,2,3,4].map(j=><View key={j} style={[styles.actor,{left:j*.21*drops.scale,top:j%2*.25*drops.scale,width:.17*drops.scale,height:(growth-j%2)*.25*drops.scale,backgroundColor:j%2?"#8fb157":"#527948"}]}/>)}
  </View>)}
  {growth>=4&&hunting&&<Hunt sheet={sheet} patch={x} {...drops}/>}
 </>;
}

function Wildlife({front,day,stage,winter,gate,mount,gallop,archer,canShoot,...drops}:Drops&{
 front:Front;day:boolean;stage:GreedStage;winter:boolean;gate:number;mount:string;gallop:SharedValue<number>;archer:PeopleSheet;canShoot:boolean
}){
 const {scale,heroX,quiet,pickup}=drops;
 const set=useSetAtom(frontAtom);
 const [boar,move]=React.useState(548);
 const [dead,kill]=React.useState(false);
 const [grazing,graze]=React.useState<number>();
 const today=front.days??0;
 const dog=useSharedValue(heroX?.value??0);
 const lastRider=useSharedValue(heroX?.value??0);
 const trail=useSharedValue(1);
 const stride=useSharedValue(0);
 const face=useSharedValue(1);
 const warning=stage==="walk"||stage==="attack";
 const flank=front.hp.west?-1:1;
 useFrameCallback(({timeSincePreviousFrame})=>{
  if(!heroX)return;
  const dx=heroX.value-dog.value;
 const old=dog.value;
 if(warning)face.value=flank;
 const movement=heroX.value-lastRider.value;
 if(Math.abs(movement)>.001)trail.value=Math.sign(movement);
 lastRider.value=heroX.value;
  const dest=heroX.value+(warning?flank*5:-trail.value*3.6);
  const speed=(timeSincePreviousFrame??16)*.021;
  dog.value=quiet||Math.abs(dx)>24?dest:dog.value+Math.max(-speed,Math.min(speed,dest-dog.value));
 const travel=dog.value-old;
 if(!warning&&Math.abs(travel)>.01)face.value=Math.sign(travel);
 stride.value=quiet?0:warning?stride.value+(timeSincePreviousFrame??16)*.007:Math.abs(travel)>.01?stride.value+Math.abs(travel)*.75:0;
 },!!front.dog);
 const unit=SIZE.dog*scale/21;
 const follower=useAnimatedStyle(()=>({left:dog.value*scale-16*unit,top:24*scale-unit*21,width:32*unit,height:21*unit,transform:[{scaleX:face.value}]}));
 const dogFrame=useAnimatedStyle(()=>{
   const pose=Math.floor(stride.value)%8;
   return {left:-(pose%4)*32*unit,top:-(pose<4?72:98)*unit};
 });
 const muzzle=useAnimatedStyle(()=>({transform:[{rotate:warning&& !quiet?(-14*Math.abs(Math.sin(stride.value)))+"deg":"0deg"}]}));
 const flame=useAnimatedStyle(()=>({opacity:gallop.value?1:0,left:((heroX?.value??0)-2)*scale}));
 useEffect(()=>{
  if(!heroX||!winter||dead||front.boarDay===today)return;
  let angry=false;
  const timer=setInterval(()=>{
   move(x=>{
    if(Math.abs(heroX.value-x)<12)angry=true;
    return angry?Math.max(gate+4,x+Math.max(-1.15,Math.min(1.15,heroX.value-x))):x;
   });
  },100);
  return ()=>clearInterval(timer);
 },[heroX,winter,dead,front.boarDay,today,gate]);
 const aim=boar<gate+22&&canShoot&&winter&&!dead&&front.boarDay!==today;
 useEffect(()=>{
  if(!aim)return;
  const id=setTimeout(()=>{kill(true);set(f=>({...f,boarDay:today}));},1800);
  return ()=>clearTimeout(id);
 },[aim,today,set]);
 useEffect(()=>{
  if(!heroX||mount!=="unicorn"||!day||winter||front.grazed===today)return;
  let at=heroX.value;
  const id=setInterval(()=>{
   if(Math.abs(heroX.value-at)<.15&&(at<222||at>410)){
    graze(at);set(f=>({...f,grazed:today}));clearInterval(id);
   }
   at=heroX.value;
  },3600);
  return ()=>clearInterval(id);
 },[heroX,mount,day,winter,front.grazed,today,set]);
 return <>
 {front.dog&&!front.sailing&&<Animated.View testID="camp-dog" style={[styles.actor,follower]}>
 <Animated.View style={[{overflow:"hidden",width:32*unit,height:21*unit,transformOrigin:"25% 100%"},muzzle]}>
 <Animated.Image source={companions} resizeMode="stretch" style={[styles.actor,{width:128*unit,height:120*unit},PIXELATED,dogFrame]}/>
 </Animated.View></Animated.View>}
  {mount==="fire"&&<Animated.View style={[styles.actor,{top:24*scale},flame]}>{[0,1,2,3].map(i=><BurnPatch key={i} scale={scale*.61} quiet={quiet} index={i}/>)}</Animated.View>}
  {grazing!==undefined&&<CoinDrop {...drops} x={grazing}/>}
  {winter&&front.boarDay!==today&&<CoastArt id={7} x={boar*scale} y={24*scale} flip h={scale*3.2}/>}
  {aim&&<><Perch sheet={archer} left={gate-4} row={24} alert scale={scale} delay={0}/><Arrow fromX={gate-2} row={22} target={boar} dir={1} delay={100} scale={scale}/></>}
  {dead&&winter&&Array.from({length:10},(_,i)=><CoinDrop key={i} x={boar-5+i} {...drops}/>)}
 </>;
}
function Hunt({ sheet,patch, ...drops }: Omit<React.ComponentProps<typeof CoinDrop>, "x"> & { sheet: PeopleSheet;patch?:number }) {
	const { scale, quiet } = drops;
	const [phase, setPhase] = React.useState<"track" | "aim" | "hit">("track");
	const hare = patch??FARM_X - 1;
	const hunter = hare+11;
	const hop = useSharedValue(0);
	useEffect(() => {
		if (!quiet) hop.value = withTiming(1, { duration: 4100, easing: Easing.linear });
		const aim = setTimeout(() => setPhase("aim"), 4200);
		const hit = setTimeout(() => setPhase("hit"), 5900);
		return () => { clearTimeout(aim); clearTimeout(hit); cancelAnimation(hop); };
	}, [hop, quiet]);
	const jump = useAnimatedStyle(() => ({
		transform: [{ translateX: quiet ? 0 : (1 - hop.value) * 6 * scale }, { translateY: -Math.abs(Math.sin(hop.value * Math.PI * 6)) * scale * .75 }],
	}));
	return <>
		{!quiet && <Perch sheet={sheet} faceLeft left={hunter - 1.5} row={GROUND} scale={scale} delay={0} alert={phase === "aim"} />}
		{phase === "aim" && !quiet && <Arrow fromX={hunter} target={hare - 1} targetRow={GROUND - .6} row={GROUND - 2.3} dir={-1} delay={1050} scale={scale} />}
		{phase === "hit" ? <CoinDrop {...drops} x={hare} /> :
			<Animated.View testID="camp-hare" style={[styles.actor, { left: (hare - 1.2) * scale, top: (GROUND - 2.1) * scale }, jump]}>
				<Svg width={2.4 * scale} height={2.1 * scale} viewBox="0 0 16 14">
					<Rect x={2} y={6} width={12} height={8} rx={3} fill="#51372c" />
					<Rect x={4} y={1} width={2} height={7} fill="#f8deb6" />
					<Rect x={7} y={0} width={2} height={6} fill="#b78a67" />
					<Rect x={1} y={5} width={7} height={6} fill="#f8deb6" />
					<Rect x={3} y={6} width={2} height={2} fill="#201827" />
					<Rect x={6} y={7} width={7} height={6} fill="#bf966f" />
					<Rect x={13} y={7} width={3} height={3} fill="#fff7df" />
					<Rect x={3} y={12} width={8} height={2} fill="#fff2cd" />
				</Svg>
			</Animated.View>}
	</>;
}

/** Only a player steering in the foreground hub can collect a drop. */
function CoinDrop({ quiet, scale, x, heroX, manual, pickup }: { quiet: boolean; scale: number; x: number; heroX?: SharedValue<number>; manual?: SharedValue<number>; pickup?: () => void }) {
	const elapsed = useSharedValue(0);
	const taken = useSharedValue(false);
	useEffect(() => {
		if (quiet) {
			// Reduced motion can complete withTiming immediately. Keep the pickup window real.
			elapsed.value = 450;
			const expire = setTimeout(() => { elapsed.value = 4200; }, 3750);
			return () => clearTimeout(expire);
		}
		elapsed.value = withTiming(4200, { duration: 4200, easing: Easing.linear });
		return () => cancelAnimation(elapsed);
	}, [elapsed, quiet]);
	useFrameCallback(() => {
		if (!taken.value && pickup && manual && heroX && canCollectDrop(manual.value, heroX.value, x, elapsed.value)) {
			taken.value = true;
			runOnJS(pickup)();
		}
	}, !!pickup);
	const style = useAnimatedStyle(() => {
		const ms = elapsed.value;
		const hop = coinHeight(ms);
		return { opacity: taken.value ? 0 : Math.min(1, (4200 - ms) / 350),
			transform: [{ translateX: (x - .4) * scale }, { translateY: -hop * scale }] };
	});
	return (
		<Animated.View testID="camp-drop" style={[styles.actor, { top: (GROUND - 0.9) * scale, width: 0.8 * scale, height: 0.8 * scale }, style]}>
			<Svg width={0.8 * scale} height={0.8 * scale} viewBox="0 0 4 4">
				<Rect x={0} y={1} width={4} height={2} fill="#F5B82E" />
				<Rect x={1} y={0} width={2} height={4} fill="#F5B82E" />
				<Rect x={1} y={1} width={1} height={1} fill="#FFF0A8" />
			</Svg>
		</Animated.View>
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

const styles = StyleSheet.create({
	actor: { position: "absolute", left: 0 },
	layer: { position: "absolute", left: 0, top: 0 },
});

export { Rider, Guard, SheetView, IvoryMask, GREED, Arrow, Perch };
