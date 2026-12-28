import { campNow, setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import { SIZE } from "@/constants/SceneScale";
import { pounce } from "@/constants/MountPowers";
import { useSetAtom } from "jotai";
import { frontAtom, type Front } from "@/constants/CampFront";
import { kinOf, plantSize, trunkShift } from "@/constants/Wildwood";
import { SITE } from "@/constants/CampLayout";
import { FOOT, IDLE_X, TAKES_MS, toField, toStall, farmX, type Farm, type Farmer } from "@/constants/Farmers";
import type { Plant } from "@/constants/ForestArt";
import type { Season } from "@/siege-engine/scenery";
import { siegeTag } from "@/siege-engine/tag";
import { Growing } from "./Wood";
import { Spot, SpotArt, spotSize } from "./Spot";
import { CoastArt } from "../Coast";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { FrontArt, MarchArt } from "../FrontArt";
import Svg, { Path } from "react-native-svg";
import Animated, { Easing, cancelAnimation, runOnJS, useAnimatedStyle, useFrameCallback, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import type { PeopleSheet } from "@/constants/CampPeople";
import { KEEP_X, FARM_X, TENT_X, hireRoute, HIRE_MS, HIRE_CHANGE_MS, COIN_LAND_MS, STANDS, type Stand } from "@/constants/CampWorld";
import { emitFx, watchFx } from "@/siege-engine/fx";
import { FOLK_RUN, DEER_STRIDE, footStride, runs, legPhase, type Leg } from "@/constants/Stride";
import { GRID, GRID_CELL } from "@/constants/GridArt";
import { GridArt } from "./GridArt";
import { BOW_DOWN, BREATH, GROUND, HAMMERING, SHOOTING, inBox, PIXELATED, REAPING, RESTING, RUNNING, SheetView, Perch, seeded, styles } from "./parts";
import { Arrow } from "./arrow";
import { type GreedStage, BurnPatch } from "./raiders";
import { type Drops, CoinArt, CoinDrop, Litter } from "./drops";

/** The sheet of whoever covers so many cells in so many ms: he walks or he runs. */
const paced = (sheet: PeopleSheet, cells: number, ms: number) => runs(cells * 1000 / ms) && RUNNING.get(sheet) || sheet;

/** One successful purchase, one handover. Both sprites share a ground anchor. */
export function Recruit({ poor, worker, scale, id, rider, start: vagrant }: { poor: PeopleSheet; worker: PeopleSheet; scale: number; id: Stand; rider: number; /** where the vagrant of this stand is standing now */ start?: () => number }) {
	const route = hireRoute(id, rider);
	const [from] = React.useState(() => vagrant?.() ?? route.from);
	const { exchange, job } = route;
	const elapsed = useSharedValue(0);
	const frame = useSharedValue(0);
	useEffect(() => {
		elapsed.value = withTiming(HIRE_MS, { duration: HIRE_MS, easing: Easing.linear });
		// the tool is in his hands: a puff of golden sparks, and he is somebody else
		const change = setTimeout(() => emitFx({ t: "spark", x: exchange }), HIRE_CHANGE_MS);
		const coin = setTimeout(() => emitFx({ t: "coinBounce", x: exchange, vel: .7 }), COIN_LAND_MS);
		return () => { clearTimeout(change); clearTimeout(coin); cancelAnimation(elapsed); };
	}, [elapsed, exchange]);
	const body = useAnimatedStyle(() => {
		const time = elapsed.value;
		const hired = time >= HIRE_CHANGE_MS;
		const start = hired ? exchange : from;
		const end = hired ? job : exchange;
		const progress = hired ? (time - HIRE_CHANGE_MS) / (HIRE_MS - HIRE_CHANGE_MS) : Math.min(1, time / 1050);
		const x = start + (end - start) * progress;
		const speed = Math.abs(end - start) / (hired ? HIRE_MS - HIRE_CHANGE_MS : 1050) * 1000;
		frame.value = progress === 1 ? 0 : Math.floor(Math.abs(x - start) / footStride(speed) * 8) % 8;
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
					<SheetView sheet={paced(poor, exchange - from, 1050)} scale={scale} frame={frame} />
				</Animated.View>
				<Animated.View style={[styles.actor, pose(worker), working]}>
					<SheetView sheet={paced(worker, job - exchange, HIRE_MS - HIRE_CHANGE_MS)} scale={scale} frame={frame} />
				</Animated.View>
			</Animated.View>
		</>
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
			transform: [{ translateX: (from + (stand - from) * flight - .58) * scale }, { translateY: -height * scale }] };
	});
	return (
		<Animated.View style={[styles.actor, { top: GROUND * scale }, style]}><CoinArt size={7 / 6 * scale} /></Animated.View>
	);
}

// ---- One way to walk --------------------------------------------------------------------------------------------
// Everybody who goes somewhere uses this: he sets out from where he stands, so nobody blinks or jumps when the day turns.

type Walk = { to: number; /** how far to each side of `to` he strolls once there */ roam?: number; speed: number; roamSpeed?: number; pause?: number; quiet?: boolean; onArrive?: () => void };

export function useWalk(x: SharedValue<number>, { to, roam = 0, speed, roamSpeed = 1.5, pause = 1500, quiet = false, onArrive }: Walk, /** there is a sheet of his run */ able = true) {
	const [moving, setMoving] = React.useState(false);
	const facing = useSharedValue(1);
	const gait = useSharedValue<Leg>({ start: to, phase: seeded(to, 17), speed: 0, previous: 0, stride: 1 });
	// the same direction for the pictures that React swaps
	const [dir, setDir] = React.useState(1);
	/** he runs, and does not walk */
	const [fast, setFast] = React.useState(false);
	const arrived = React.useRef(onArrive);
	arrived.current = onArrive;
	useEffect(() => {
		let timer: number | undefined;
		let end = 1;
		const leg = (dest: number, v: number, then: () => void) => {
			const start = x.value;
			const distance = Math.abs(dest - start);
			const last = gait.value, phase = legPhase(last, start);
			if (quiet || distance < .05) {
				x.value = dest;
				gait.value = { start: dest, phase, speed: 0, previous: 0, stride: 1 };
				setMoving(false);
				then();
				return;
			}
			const ms = distance * 1000 / v;
			facing.value = dest < start ? -1 : 1;
			setDir(dest < start ? -1 : 1);
			setFast(runs(v));
			gait.value = { start, phase, speed: v, previous: last.speed / last.stride, stride: footStride(v, able) };
			setMoving(true);
			x.value = withTiming(dest, { duration: ms, easing: Easing.linear });
			timer = setTimeout(() => { setMoving(false); then(); }, ms);
		};
		const stroll = () => {
			if (!roam || quiet) return;
			timer = setTimeout(() => { end = -end; leg(to + end * roam, roamSpeed, stroll); }, pause);
		};
		leg(to, speed, () => { arrived.current?.(); stroll(); });
		return () => { clearTimeout(timer); cancelAnimation(x); };
	}, [to, roam, speed, roamSpeed, pause, quiet, x, facing, gait, able]);
	return { moving, facing, gait, dir, fast };
}

/** Who of the village is out in the open now, and where: a raider robs only somebody he has really reached. */
export type Roster = Map<string, { x: () => number; tool: Stand }>;
export const RosterContext = React.createContext<Roster | null>(null);

/** A person who walks to `to` (the middle of him, in cells) and waits or strolls there. The frame follows the distance. */
export function Walker({ routine, who, sheet, scale, x: shared, from, feet = GROUND, down, face, work, morph, bend = false, testID, ...walk }: Walk & {
	routine?: { stage: GreedStage; dusk?: boolean; hero: SharedValue<number>; gallop: SharedValue<number>; task?: "hammer" | "bow"; order: number };
	sheet: PeopleSheet; scale: number; /** where he is, when somebody else needs to know */ x?: SharedValue<number>; from?: number; feet?: number; /** how far below the road he stands at a place: a worklet */ down?: (x: number) => number;
	/** which way he looks while standing */ face?: number; /** what he does while standing */ work?: PeopleSheet; /** the man he is turning into */ morph?: PeopleSheet; bend?: boolean; testID?: string;
	/** a resident who can be robbed: his key in Front.strays and what he holds */ who?: { key: string; tool: Stand };
}) {
	const local = useSharedValue(from ?? walk.to);
	const x = shared ?? local;
	const roster = React.useContext(RosterContext), name = who?.key, tool = who?.tool;
	useEffect(() => {
		if (!roster || !name || !tool) return;
		const place = { x: () => x.value, tool };
		roster.set(name, place);
		return () => { if (roster.get(name) === place) roster.delete(name); };
	}, [roster, name, tool, x]);
	const { moving, facing, gait, fast } = useWalk(x, walk, RUNNING.has(sheet));
	const legs = fast && RUNNING.get(sheet) || sheet;
	const frames = legs.frames;
	const step = useSharedValue(0);
	const clock = useSharedValue(0);
	const zero = useSharedValue(0);
	const change = useSharedValue(0);
	const stage = routine?.stage, task = routine?.task, dusk = !!routine?.dusk;
	const [inspect, setInspect] = React.useState(false);
	const check = task === "hammer" ? HAMMERING.get(sheet) : task === "bow" ? SHOOTING.get(sheet) : undefined;
	const checking = !!check && inspect && !moving && !walk.quiet && stage === "away";
	const rest = checking ? check : work ?? RESTING.get(sheet);
	const pose = rest ?? sheet;
	const quiet = !!walk.quiet;
	const cheer = useSharedValue(0);
	const alarm = useSharedValue(0);
	const reacts = !!routine;
	useEffect(() => {
		if (!reacts || quiet) return;
		let calm: number | undefined;
		const stop = watchFx(e => {
			if (e.t !== "shout" || e.who !== "alarm") return;
			alarm.value = e.x < x.value ? -1 : 1;
			clearTimeout(calm);
			calm = setTimeout(() => { alarm.value = 0; }, 840);
		});
		return () => { stop(); clearTimeout(calm); alarm.value = 0; };
	}, [reacts, quiet, x, alarm]);
	const order = routine?.order ?? 0;
	useEffect(() => {
		setInspect(false);
		if (quiet || !check || moving || stage !== "away" || (task === "bow" ? !dusk : dusk)) return;
		let end: number | undefined;
		const start = setTimeout(() => {
			setInspect(true);
			end = setTimeout(() => setInspect(false), 1050);
		}, task === "bow" ? 220 : 540);
		return () => { clearTimeout(start); clearTimeout(end); };
	}, [quiet, check, moving, stage, task, dusk]);
	useEffect(() => {
		if (quiet || stage !== "die") return;
		cheer.value = withDelay(70 * (order % 5), withSequence(withTiming(1, { duration: 170 }), withTiming(0, { duration: 230 })));
		return () => { cancelAnimation(cheer); cheer.value = 0; };
	}, [stage, quiet, order, cheer]);
	useEffect(() => {
		clock.value = 0;
		if (checking) clock.value = withSequence(withTiming(task === "bow" ? 4 : 2, { duration: 390 }), withDelay(250, withTiming(0, { duration: 380 })));
		else if (!quiet) clock.value = withRepeat(withTiming(pose.frames - .51, { duration: rest ? pose.frames * 150 : bend ? 1500 : 2600, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(clock);
	}, [clock, pose.frames, quiet, !!rest, bend, checking, task]);
	useEffect(() => {
		change.value = morph ? withTiming(1, { duration: 600 }) : 0;
		return () => cancelAnimation(change);
	}, [change, morph]);
	const ppc = sheet.ppc ?? 6;
	const w = sheet.w / ppc;
	const h = sheet.h / ppc;
	const body = useAnimatedStyle(() => {
		step.value = Math.floor(legPhase(gait.value, x.value) * frames);
		const wave = Math.sin(clock.value / pose.frames * Math.PI * 2);
		const dx = !moving && !quiet && routine && stage === "away" && routine.gallop.value ? routine.hero.value - x.value : 0;
		const glance = Math.abs(dx) > 1 && Math.abs(dx) < 10;
		return { transform: [
			{ translateX: (x.value - w / 2) * scale },
			{ translateY: ((down ? down(x.value) : 0) - (moving ? 0 : cheer.value * .42)) * scale },
			{ scaleX: !moving && alarm.value ? alarm.value : glance ? Math.sign(dx) : moving || face === undefined ? facing.value : face },
			// whole rows go, nothing is tipped or squeezed: he breathes, or bends over his work
			{ scaleY: moving || rest || wave < .1 ? 1 : bend ? BOW_DOWN : BREATH },
		] };
	});
	const before = useAnimatedStyle(() => ({ opacity: 1 - change.value }));
	const after = useAnimatedStyle(() => ({ opacity: change.value }));
	return (
		<Animated.View testID={testID} style={[styles.actor, { transformOrigin: "50% 100%", top: (feet - h) * scale, width: w * scale, height: h * scale }, body]}>
			{morph ? <>
				<Animated.View style={[styles.layer, before]}><SheetView sheet={pose} scale={scale} frame={zero} /></Animated.View>
				<Animated.View style={[styles.layer, after]}><SheetView sheet={RESTING.get(morph) ?? morph} scale={scale} frame={zero} /></Animated.View>
			</> : <SheetView key={moving ? "walk" : "stand"} sheet={moving ? legs : pose} scale={scale} frame={moving ? step : rest ? clock : zero} />}
		</Animated.View>
	);
}

/**
 * An archer of the wall: by day he strolls behind it (or is out after game), from dusk on he stands at his place on the ground and
 * shoots over the top. `spot` is the middle of that place.
 */
export function WallArcher({ who, sheet, scale, spot, inward, from, night, errand, onErrand, alert, faceLeft, delay }: {
	who?: React.ComponentProps<typeof Walker>["who"];
	sheet: PeopleSheet; scale: number; spot: number; /** +1 when the yard is east of his place */ inward: 1 | -1; from?: number; night: boolean;
	errand?: number; onErrand?: (at: number) => void; alert: boolean; faceLeft: boolean; delay: number;
}) {
	const x = useSharedValue(from ?? (night ? spot : spot + inward * 3));
	const [up, setUp] = React.useState<number | undefined>(night && from === undefined ? spot : undefined);
	// day breaks, or his wall is lost: he runs for the next one from where he stood
	if (up !== undefined && (!night || up !== spot)) setUp(undefined);
	if (night && up === spot) return <View testID="camp-wall-perch" style={StyleSheet.absoluteFill}>
		<Perch sheet={sheet} faceLeft={faceLeft} left={spot - 1.5} row={GROUND} scale={scale} delay={delay} alert={alert} />
	</View>;
	const out = !night && errand !== undefined;
	return <Walker testID="camp-wall-walker" who={who} x={x} sheet={sheet} scale={scale} to={night ? spot : errand ?? spot + inward * 3} face={out ? -1 : undefined}
		roam={night || out ? 0 : 3} speed={FOLK_RUN} roamSpeed={1.5} pause={1500}
		onArrive={() => { if (night) setUp(spot); else if (errand !== undefined) onErrand?.(errand); }} />;
}

/** Where the men of a farm work, cells: along the rows by the castle, and around the wheel of an outer farm. The first one there leads. */
const ROWS: Readonly<Record<Farm, readonly number[]>> = {
	mill: [20.5, 13, 16.6, 9.5, 24, 6].map((dx) => FARM_X + dx),
	p7: [-1, 5, -4.4, 8.4, 2, 11.4].map(dx => farmX("p7") + dx), p11: [-1, 5, -4.4, 8.4, 2, 11.4].map(dx => farmX("p11") + dx),
	p0: [-1, 5, -4.4, 8.4, 2, 11.4].map((dx) => farmX("p0") + dx), p3: [-1, 5, -4.4, 8.4, 2, 11.4].map((dx) => farmX("p3") + dx),
};
export const reaperKey = (id: number) => "reap" + id;
/** The number of the farmer behind such a key, or undefined for anybody else. */
export const reaperOf = (key: string) => (key.startsWith("reap") ? Number(key.slice(4)) : undefined);

/**
 * A farmer (constants/Farmers.ts), from the first step he does as a villager: he goes to the stall of the scythes, takes one off the rack,
 * and walks out to his farm. There he follows the field: he sows along the rows, stops to tend them, cuts when the crop is ripe, and the
 * first one of the mill fetches berries in winter. At dusk he runs behind the nearest whole wall; a mill or a stone house lets him in.
 * His place on the way comes from the clock, so it survives a remount.
 */
export function Farmhand({ bush, man, hand, housed, night, shelter, harvest, winter, from, villager, sheet, scale, quiet = false, onBush }: {
	/** where the berries of the winter grow */ bush: number; man: Farmer; /** which of the men of his farm he is */ hand: number; /** the farm has a door to bolt behind him */ housed: boolean; night: boolean; shelter: number; harvest: boolean; winter: boolean;
	/** he comes back from somewhere */ from?: number; /** in what he sets out */ villager: PeopleSheet; sheet: PeopleSheet; scale: number; quiet?: boolean; onBush?: () => void;
}) {
	const spot = ROWS[man.farm][hand % 6], arrives = toField(man.farm);
	const phaseAt = (age: number) => (age < toStall ? "go" : age < toStall + TAKES_MS ? "take" : age < arrives ? "walk" : "work");
	const [phase, setPhase] = React.useState(() => phaseAt(campNow() - man.since));
	const [met] = React.useState(() => {
		const age = campNow() - man.since, along = (a: number, b: number, k: number) => a + (b - a) * Math.max(0, Math.min(1, k)), stall = STANDS.scythe.x;
		return age < toStall ? along(IDLE_X, stall, age / toStall) : age < arrives ? along(stall, farmX(man.farm), (age - toStall - TAKES_MS) / (arrives - toStall - TAKES_MS)) : undefined;
	});
	useEffect(() => {
		const timers = [toStall, toStall + TAKES_MS, arrives].map((ms) => ms - (campNow() - man.since)).filter((ms) => ms > 0).map((ms) => setTimeout(() => setPhase(phaseAt(campNow() - man.since)), ms + 5));
		return () => timers.forEach(clearTimeout);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- his way is laid out once
	}, [man.since, arrives]);
	useEffect(() => { if (phase === "take" && !quiet) emitFx({ t: "spark", x: STANDS.scythe.x }); }, [phase, quiet]);
	const armed = phase === "walk" || phase === "work", home = night && housed && armed;
	const at = useSharedValue(from ?? met ?? (night && !housed ? shelter : spot));
	const [indoors, setIndoors] = React.useState(home && from === undefined && met === undefined);
	if (indoors && !home) setIndoors(false);
	const [tending, setTending] = React.useState(false);
	useEffect(() => {
		setTending(false);
		if (night || harvest) return;
		const timer = setTimeout(() => setTending(true), 3200 + hand * 700);
		return () => clearTimeout(timer);
	}, [night, harvest, hand]);
	const leads = man.farm === "mill" && !hand, berries = leads && winter && harvest && !night;
	const picking = React.useRef<number>(undefined);
	useEffect(() => () => clearTimeout(picking.current), [berries]);
	const who = React.useMemo(() => ({ key: reaperKey(man.id), tool: "scythe" as const }), [man.id]);
	if (indoors && home) return null;
	const works = phase === "work" && !night, stoops = works && (harvest || tending);
	const to = !armed ? STANDS.scythe.x : home ? farmX(man.farm) + (man.farm === "mill" ? 5 : 1) : night ? shelter + (hand % 4) * 1.7 : berries ? bush : leads && winter ? FARM_X + 22 : spot;
	const wide = leads && !winter ? 7.5 : man.farm === "mill" || hand ? 1.6 : 3.5;
	return <Walker testID={!armed ? "camp-reaper" : man.farm !== "mill" ? "camp-plot-farmer-" + man.farm[1] + (hand ? "-" + hand : "") : leads ? "camp-harvester" : "camp-harvester-" + hand}
		who={armed ? who : undefined} x={at} sheet={armed ? sheet : villager} morph={phase === "take" ? sheet : undefined} scale={scale} quiet={quiet} to={to} work={works ? REAPING.get(sheet) : undefined} bend={stoops}
		roam={!works || berries ? 0 : wide} speed={night || berries && Math.abs(bush - FARM_X) > 30 ? FOLK_RUN : armed && phase === "work" ? 6 : FOOT} roamSpeed={1.5 + hand * .1} pause={stoops ? 1700 : 300 + hand * 400}
		onArrive={() => { if (home) setIndoors(true); else if (berries) picking.current = setTimeout(() => onBush?.(), 1500); }} />;
}

/** A builder at work: he stands at the site and swings his hammer in time. */
export function Knocker({ sheet, scale, x, phase, kind = "build", silent = false, flip = false }: { /** he faces west */ flip?: boolean; sheet: PeopleSheet; scale: number; x: number; phase: number; kind?: "build" | "chop"; silent?: boolean }) {
	const t = useSharedValue(0);
	const frame = useSharedValue(0);
	useEffect(() => {
		t.value = withDelay(phase * 1000, withRepeat(withTiming(900, { duration: 900, easing: Easing.linear }), -1, false));
		return () => cancelAnimation(t);
	}, [t, phase]);
	const ppc = sheet.ppc ?? 6;
	const w = sheet.w / ppc;
	const h = sheet.h / ppc;
	const inset = inBox(sheet), at = x + inset + w / 2 + (flip ? -1.16 : 1.16);
	useEffect(() => {
		if (silent) return;
		let beat: number | undefined;
		const strike = () => emitFx({ t: "hammer", x: at, kind });
		// the blow lands at the low point of the swing
		const first = setTimeout(() => { strike(); beat = setInterval(strike, 900); }, phase * 1000 + 360);
		return () => { clearTimeout(first); clearInterval(beat); };
	}, [at, kind, phase, silent]);
	const swing = HAMMERING.get(sheet), baked = !!swing;
	const body = useAnimatedStyle(() => {
		// the sixth picture is the hammer on the wood: it comes with the sound of it, 360 ms into the swing
		const ms = t.value, down = ms / 360;
		frame.value = !baked ? 0 : ms < 360 ? Math.floor(down * down * 5) : ms < 480 ? 5 : ms < 620 ? 6 : ms < 760 ? 7 : 0;
		return { transform: [{ scaleX: flip ? -1 : 1 }, { scaleY: !baked && ms > 250 && ms < 520 ? BOW_DOWN : 1 }] };
	});
	return (
		<Animated.View style={[styles.actor, { transformOrigin: "50% 100%", left: (x + inset) * scale, top: (GROUND - h) * scale, width: w * scale, height: h * scale }, body]}>
			<SheetView sheet={swing ?? sheet} scale={scale} frame={frame} />
		</Animated.View>
	);
}

/** Where the first two of the village take up their tools; the third has no trade, and only comes in to the hall (constants/Farmers.ts). */
const TRAINING = [STANDS.bow.x, STANDS.hammer.x, IDLE_X];
/** Where the vagrants by the tent wait; the pace of a man who has just been hired. */
const RECRUIT_FROM = TENT_X - 8;
const RECRUIT_SPEED = FOOT;
const CHANGE_MS = TAKES_MS;

const walkMs = (a: number, b: number) => Math.round(Math.abs(a - b) / RECRUIT_SPEED * 1000);
/** From the coin to his post: to the stand, a change of clothes, and on to where he serves. */
export const trainingMs = (i: number, post: number = TRAINING[i]) => walkMs(RECRUIT_FROM, TRAINING[i]) + CHANGE_MS + walkMs(TRAINING[i], post);

/** A hired vagrant, followed all the way. The place in his journey comes from the clock, so it survives a remount. */
export function Recruitee({ time, index, post, home, start, night, poor, role, scale, quiet }: {
	time: number; index: number; post: number; home: number; start: () => number; night: boolean; poor: PeopleSheet; role: PeopleSheet; scale: number; quiet: boolean;
}) {
	const stand = TRAINING[index];
	const go = walkMs(RECRUIT_FROM, stand);
	const total = trainingMs(index, post);
	const phaseAt = (age: number) => age < go ? "go" : age < go + CHANGE_MS ? "change" : age < total ? "post" : "done";
	const [plan] = React.useState(() => {
		const age = campNow() - time;
		const tent = start();
		const along = (a: number, b: number, k: number) => a + (b - a) * Math.max(0, Math.min(1, k));
		const at = age < go ? along(tent, stand, age / go) : age < total ? along(stand, post, (age - go - CHANGE_MS) / Math.max(1, total - go - CHANGE_MS)) : post;
		// the first leg is timed for the usual place by the tent: a man who stood farther off walks a little faster
		return { at, pace: Math.max(1, Math.abs(tent - stand) / go * 1000) };
	});
	const [phase, setPhase] = React.useState(() => phaseAt(campNow() - time));
	useEffect(() => {
		const timers = [go, go + CHANGE_MS, total].map(ms => ms - (campNow() - time)).filter(ms => ms > 0)
			.map(ms => setTimeout(() => setPhase(phaseAt(campNow() - time)), ms + 5));
		return () => timers.forEach(clearTimeout);
	}, [time, go, total]);
	useEffect(() => { if (phase === "change" && index < 2 && !quiet) emitFx({ t: "spark", x: stand }); }, [phase, quiet, stand, index]);
	const settled = phase === "done";
	const to = phase === "go" || phase === "change" ? stand : settled && night ? home : post;
	return <Walker testID={"camp-recruit-" + index} sheet={phase === "go" || phase === "change" ? poor : role} morph={phase === "change" ? role : undefined}
		scale={scale} quiet={quiet} from={plan.at} to={to} speed={phase === "go" ? plan.pace : settled && night ? FOLK_RUN : RECRUIT_SPEED}
		roam={settled && !night && index === 2 ? 1.5 : 0} roamSpeed={1.5} />;
}

export function WinterBush({ x, picked, scale }: { x: number; picked: boolean; scale: number }) {
	return <View testID="winter-berries" style={[styles.actor, { left: (x - 1) * scale, top: (GROUND - 3.75) * scale }]}>
		<View style={{opacity: picked ? .42 : 1}}><FrontArt name="berries" height={3.75 * scale}/></View>
	</View>;
}

const GROVE = 440;

/** how long a cut tree lies on the grass before it fades, and the whole of it */
const LIES_MS = 3000, FALL_MS = 760;

/** A tree going over on its stump, `way` 1 to the east. It comes down with a small bounce and lies there for a while. */
function Toppling({ plant, x, way, season, scale, quiet, testID }: { plant: Plant; x: number; way: 1 | -1; season: Season; scale: number; quiet: boolean; testID: string }) {
	const { h } = plantSize(plant);
	const age = useSharedValue(quiet ? FALL_MS : 0);
	useEffect(() => {
		const end = FALL_MS + LIES_MS + 500;
		emitFx({ t: "treeFall", x, h, way });
		if (quiet) return;
		age.value = withTiming(end, { duration: end, easing: Easing.linear });
		return () => cancelAnimation(age);
	}, [age, quiet, x, h, way]);
	const style = useAnimatedStyle(() => {
		const u = Math.min(1, age.value / FALL_MS), after = age.value - FALL_MS;
		const bounce = after > 0 && after < 260 ? 5 * Math.sin(after / 260 * Math.PI) : 0;
		return { opacity: Math.max(0, Math.min(1, 1 - (after - LIES_MS) / 500)), transform: [{ rotate: way * (87 * u * u * u - bounce) + "deg" }] };
	});
	return <Animated.View testID={testID} {...siegeTag({ siege: "back" })} style={[styles.actor, { left: x * scale, top: (GROUND - h) * scale, width: 1, height: h * scale, transformOrigin: "50% 100%" }, style]}>
		<Growing plant={plant} season={season} x={trunkShift(plant)} floor={h} scale={scale} />
	</Animated.View>;
}

/** The tree of a plot or of the edge has just been cut: it goes over, away from the camp, and leaves its coin. */
export function FelledTree({ plant, x, season, over, coin: pays = true, ...drops }: Drops & { plant: Plant; x: number; season: Season; over: () => void; /** nobody has paid for it, so it leaves nothing */ coin?: boolean }) {
	const { scale, quiet } = drops;
	const way = x < KEEP_X ? -1 : 1;
	const [down, setDown] = React.useState(false);
	const done = React.useRef(over);
	done.current = over;
	useEffect(() => {
		const coin = setTimeout(() => setDown(true), quiet ? 0 : FALL_MS);
		const gone = setTimeout(() => done.current(), 5200);
		return () => { clearTimeout(coin); clearTimeout(gone); };
	}, [quiet]);
	return <>
		<Toppling testID="camp-felled" plant={plant} {...{ x, way, season, scale, quiet }} />
		{down && pays && <Litter {...drops} x={x + way * 3} />}
	</>;
}

/** What an island left alone for long shows on the things that stand there: cobweb, a nailed board, grass grown at the foot. */
export function Neglect({ x, w, h, scale, amount, torn = false }: { x: number; w: number; h: number; scale: number; amount: number; /** cloth: holes and a hanging rag instead of boards */ torn?: boolean }) {
	const bit = (key: string, left: number, top: number, width: number, height: number, color: string, turn = 0) =>
		<View key={key} style={[styles.actor, { left: (x - w / 2 + left) * scale, top: (GROUND - h + top) * scale, width: width * scale, height: height * scale, backgroundColor: color, transform: [{ rotate: turn + "deg" }] }]} />;
	return <View testID="camp-neglect" style={StyleSheet.absoluteFill} pointerEvents="none">
		{Array.from({ length: Math.min(5, amount + 2) }, (_, i) => bit("g" + i, seeded(i, x) * (w - .3), h - .4 - seeded(i, 2) * .5, .3, .4 + seeded(i, 2) * .5, i % 2 ? "#6f8f46" : "#4b6b3f"))}
		{torn ? <>
			{bit("h0", w * .3, h * .18, .45, .7, "#1d1424cc", 14)}
			{bit("h1", w * .55, h * .38, .35, .5, "#1d1424cc", -20)}
			{bit("r", w * .7, h * .3, .25, 1.4, "#6b3a34", 24)}
		</> : <>
			{bit("b", w * .18, h * .55, w * .64, .35, "#7a5433", -12)}
			{amount > 2 && bit("m", w * .1, h * .28, w * .3, .3, "#5d7f3d99")}
			<Svg width={1.6 * scale} height={1.6 * scale} viewBox="0 0 8 8" style={{ position: "absolute", left: (x - w / 2) * scale, top: (GROUND - h) * scale, opacity: .6 }}>
				<Path stroke="#e8edf5" strokeWidth=".35" fill="none" d="M0 0L7 7M0 0L2 8M0 0L8 2M0 3Q2 2 3 0M0 6Q4 4 6 0" />
			</Svg>
		</>}
	</View>;
}

/** A worker whose tool was struck out of his hands: a plain villager, who runs for another one. */
export type Loss={x:number;tool:Stand;since:number};
const FLEE_MS=1000/FOLK_RUN; // to a cell
/** Where he is by now. */
export function refugeeX({x,tool,since}:Loss,now:number){
 const end=STANDS[tool].x;
 return x+(end-x)*Math.min(1,Math.max(0,now-since)/Math.max(1,Math.abs(end-x)*FLEE_MS));
}
/** What is knocked out of a resident's hands flies in a short arc and lies there. */
export function Refugee({x,tool,sheet,quiet,scale,returned}:{x:number;tool:Stand;sheet:PeopleSheet;quiet:boolean;scale:number;returned:()=>void}){
 const end=STANDS[tool].x;
 const pos=useSharedValue(x);
 const frame=useSharedValue(0);
 const drop=useSharedValue(0);
 const callback=React.useRef(returned);
 callback.current=returned;
 useEffect(()=>{
  const duration=Math.abs(end-x)*FLEE_MS;
  pos.value=quiet?end:withTiming(end,{duration,easing:Easing.linear});
  drop.value=quiet?1:withTiming(1,{duration:450,easing:Easing.linear});
  // every picture for as long as the next: they are rounded to the nearest
  frame.value=quiet?0:-.49;
  if(!quiet)frame.value=withRepeat(withTiming(sheet.frames-.51,{duration:footStride(1000/FLEE_MS)*FLEE_MS,easing:Easing.linear}),-1,false);
  const spark=setTimeout(()=>emitFx({t:"spark",x:end}),duration+500);
  // it strikes the road at the end of its arc
  const clack=quiet?undefined:setTimeout(()=>emitFx({t:"toolFall",x}),430);
  const timer=setTimeout(()=>callback.current(),duration+1100);
  return ()=>{clearTimeout(timer);clearTimeout(spark);clearTimeout(clack);cancelAnimation(pos);cancelAnimation(frame);cancelAnimation(drop);};
 },[x,end,sheet.frames,pos,frame,drop,quiet]);
 const run=useAnimatedStyle(()=>({left:(pos.value-2.5+inBox(sheet))*scale,transform:[{scaleX:end<x?-1:1}]}));
 const name="drop-"+tool,{w:side}=GRID[name]!,k=scale/GRID_CELL;
 // it is turned over once, on the way down: a drawing is never tilted off the grid
 const fall=useAnimatedStyle(()=>({transform:[{translateX:(end<x?-1.5:1.5)*drop.value*scale},{translateY:(2*drop.value-2-2.5*Math.sin(drop.value*Math.PI))*scale}]}));
 const upright=useAnimatedStyle(()=>({opacity:drop.value<.5?1:0})),lying=useAnimatedStyle(()=>({opacity:drop.value<.5?0:1}));
 const legs=RUNNING.get(sheet)??sheet;
 return <>
  <Animated.View testID={"dropped-"+tool} style={[styles.actor,{left:x*scale-side*k/2,top:GROUND*scale-side*k,width:side*k,height:side*k},fall]}>
   {[upright,lying].map((seen,i)=><Animated.View key={i} style={[styles.layer,seen]}><GridArt name={name} frame={i} k={k}/></Animated.View>)}
  </Animated.View>
  <Animated.View testID="unarmed-resident" style={[styles.actor,{top:(24-sheet.h/(sheet.ppc??6))*scale},run]}>
   <SheetView sheet={legs} frame={frame} scale={scale}/>
  </Animated.View>
 </>;
}

/** The pace `orderPlot` counts on (constants/Frontier.ts). */
const CREW_SPEED = FOLK_RUN;

type WorkProps = Omit<React.ComponentProps<typeof CoinDrop>, "x"> & {
	sheet: PeopleSheet; island: number; season: Season; sites: number[]; stage: GreedStage; side: "left" | "right"; westOnly: boolean;
	/** it is getting dark: nobody goes to the grove any more */ dusk: boolean; /** where he stands behind the wall of each side; by the keep when that is lost */ cover: { west: number; east: number };
	/** the foot of each wall, where he mends it */ mendAt: { west: number; east: number }; westWear: number; eastWear: number; repairWall?: (side: "west" | "east") => void; /** the plot or the tree that is paid for */ marked?: { x: number; tree: boolean };
};

/** A single foreman: paid work first, then the wall the night is coming for, then the grove, then a stroll by the gate. */
export function WorkCrew({ x, island, season, logging, sites, stage, side, dusk, cover, mendAt, westOnly, westWear, eastWear, repairWall, marked, sheet, ...drops }: WorkProps & {x:SharedValue<number>;logging:boolean}) {
	const { scale, quiet } = drops;
	const [cut, setCut] = React.useState(false);
	const [at, setAt] = React.useState<number>();
	// the flank is chosen when the march starts and kept until morning: he never turns round half way
	const flank = React.useRef<"west" | "east">(undefined);
	if (stage === "away") flank.current = undefined;
	else flank.current ??= westOnly || side === "left" ? "west" : "east";
	const wall = flank.current;
	const damaged = wall === "west" ? westWear : wall === "east" ? eastWear : 0;
	const siege = stage === "attack" && damaged > 0 && damaged < 1;
	/** in the morning he goes round the walls the night has hurt */
	const hurt = stage === "away" && !dusk ? westWear > 0 ? "west" : eastWear > 0 ? "east" : undefined : undefined;
	const broken = siege ? wall : marked || sites.length ? undefined : hurt;
	const repair = !!broken;
	const job = repair ? "repair" : marked ? "plot" : wall ? "march" : sites.length ? "build" : logging && !cut && !dusk ? "fell" : "shelter";
	const gatePost = westOnly ? cover.west : cover.east;
	const target = job === "repair" ? mendAt[broken!] : job === "march" ? cover[wall!]
		: job === "plot" ? marked!.x - 2 : job === "build" ? sites[0] + 3 : job === "fell" ? GROVE - 3 : gatePost;
	// where he has got to; forgotten as soon as he is wanted elsewhere, so he can never start work from afar
	const there = at === target;
	if (at !== undefined && !there) setAt(undefined);
	useEffect(() => {
		if (!broken || !there || !repairWall) return;
		const hammer = setInterval(() => repairWall(broken), 1100);
		return () => clearInterval(hammer);
	}, [there, broken, repairWall]);
	useEffect(() => {
		if (stage === "die") setCut(false);
	}, [stage]);
	useEffect(() => {
		if (job !== "fell" || !there) return;
		const chop = setTimeout(() => setCut(true), 2250);
		return () => clearTimeout(chop);
	}, [job, there]);
	const grove = kinOf("fir-lean", island);
	const working = there && !quiet && (job === "repair" || job === "plot" || job === "build" || job === "fell");
	return <>
		{logging && cut && <Spot name="stump" season={season} x={GROVE} scale={scale} tag={siegeTag({ siege: "back" })} />}
		{logging && (cut ? <Toppling testID="camp-timber" plant={grove} x={GROVE} way={1} {...{ season, scale, quiet }} />
			: <View testID="camp-timber" {...siegeTag({ siege: "back" })} style={[styles.actor, { left: GROVE * scale, top: (GROUND - plantSize(grove).h) * scale, width: 1, height: plantSize(grove).h * scale }]}>
				<Growing plant={grove} season={season} x={trunkShift(grove)} floor={plantSize(grove).h} scale={scale} />
			</View>)}
		{cut && logging && <CoinDrop {...drops} x={GROVE} />}
		{working ?
			<View testID={"camp-work-" + job} style={StyleSheet.absoluteFill}><Knocker sheet={sheet} scale={scale} x={target - 2} flip={job === "repair" && broken === "west"} phase={0} kind={job === "fell" || (job === "plot" && marked!.tree) ? "chop" : "build"} /></View> :
			<Walker testID="camp-foreman" x={x} sheet={sheet} scale={scale} quiet={quiet} to={target} speed={CREW_SPEED}
				roam={job === "shelter" && !dusk ? 4 : 0} roamSpeed={2} pause={3000} onArrive={() => setAt(target)} />}
	</>;
}

/** Whoever comes to help the foreman: from the keep to the far side of the work. At dusk he runs behind the wall, to `cover`. */
export function Mate({ sheet, scale, at, quiet, cover }: { sheet: PeopleSheet; scale: number; at: number; quiet: boolean; cover?: number }) {
	const from = Math.abs(at - SITE.keep) < 60 ? SITE.keep : at < SITE.keep ? at + 44 : at - 44;
	const x = useSharedValue(quiet ? at : from);
	const [there, setThere] = React.useState(quiet);
	if (cover !== undefined) return <Walker testID="camp-mate" x={x} sheet={sheet} scale={scale} quiet={quiet} to={cover} speed={FOLK_RUN} />;
	return there && !quiet ? <View testID="camp-mate" style={StyleSheet.absoluteFill}><Knocker sheet={sheet} scale={scale} x={at - 2} phase={.45} /></View>
		: <Walker testID="camp-mate" x={x} sheet={sheet} scale={scale} quiet={quiet} to={at} speed={CREW_SPEED} onArrive={() => setThere(true)} />;
}

/** The wolf is out hunting: `caught` is told where he brought it down. */
export type Prowl={heroX:SharedValue<number>;gallop:SharedValue<number>;caught:(x:number,key:number)=>void};
const HARE_SNAP=2.6;
/** Whoever a galloping wolf comes near is his. */
export function useProwl(prey:Prowl|undefined,at:()=>number,key:number,snap:number){
 const now=React.useRef(at);
 now.current=at;
 useEffect(()=>{
  if(!prey)return;
  const look=setInterval(()=>{
   const x=now.current(),rider=prey.heroX.value;
   if(prey.gallop.value>0&&Math.abs(x-rider)<snap&&pounce(x,x<rider?-1:1))prey.caught(x,key);
  },60);
  return ()=>clearInterval(look);
 },[prey,key,snap]);
}

/** The grass comes back on a cleared plot: two tall tufts the hares like. */
/** A hare at home: he comes out of his tuft, hops about, sits and looks round. */
function Nibbler({x:home,scale,prey}:{x:number;scale:number;prey?:Prowl}){
 const x=useSharedValue(home);
 useProwl(prey,()=>x.value,home,HARE_SNAP);
 const {moving,dir}=useWalk(x,{to:home,roam:3.4,speed:5,roamSpeed:5,pause:2600+seeded(home,5)*2400});
 const {w,h}=spotSize("hare");
 const body=useAnimatedStyle(()=>({transform:[{translateX:(x.value-w/2)*scale},{translateY:-Math.abs(Math.sin(x.value*2.4))*.45*scale}]}));
 return <Animated.View testID="meadow-hare" style={[styles.actor,{top:(GROUND-h)*scale},body]}><SpotArt name="hare" k={scale/6} ms={moving?80:0} flip={dir<0}/></Animated.View>;
}
/** The tall grass of a clearing, and the hare that lives in it. */
export function Meadow({x,since,scale,season,hare=false,prey,dens=[-5.6,5.6]}:{x:number;since:number;scale:number;season:Season;/** he is out */hare?:boolean;prey?:Prowl;/** where the tufts are, cells from `x` */dens?:readonly number[]}){
 const [growth,grow]=React.useState(()=>Math.min(4,Math.floor((campNow()-since)/1800)));
 useEffect(()=>{
  if(growth>=4)return;
  const timer=setTimeout(()=>grow(growth+1),1800);
  return ()=>clearTimeout(timer);
 },[growth]);
 return <>
  {hare&&growth>=4&&<Nibbler x={x+dens[0]+(dens[0]<0?2.5:-2.5)} scale={scale} prey={prey}/>}
  {dens.map((dx,i)=>growth>i*2+1&&<Spot key={dx} testID="camp-tuft" name="tuft" frame={i} season={season} x={x+dx} scale={scale} tag={siegeTag({siege:"back",siegeWind:"bush"})}/>)}
 </>;
}

/** The boar of the winter wood: a meal for the whole village. He has to be led to the archers at the eastern wall. */
const BOAR_COINS=6;
const BARK_MS=6000;
/** drawn one to one: eight frames of his run, then eight of his bark */
const DOG=GRID.dog!;
/** Mice in the snow under the beak of the griffin: that is what he eats in winter. */
function Mice({heroX,scale,quiet}:{heroX:SharedValue<number>;scale:number;quiet:boolean}){
 const [at]=React.useState(()=>heroX.value);
 const run=useSharedValue(0);
 useEffect(()=>{
  if(!quiet)run.value=withTiming(1,{duration:1300,easing:Easing.linear});
  return ()=>cancelAnimation(run);
 },[run,quiet]);
 const flee=useAnimatedStyle(()=>({opacity:run.value<1?1:0,transform:[{translateX:(at+4+run.value*6)*scale}]}));
 return <Animated.View testID="snow-mouse" pointerEvents="none" style={[styles.actor,{width:0,height:0},flee]}><Spot name="mouse" x={0} scale={scale} ms={quiet?0:90}/></Animated.View>;
}

/** Quiet letters over somebody asleep. */
export function Zzz({x,scale,quiet}:{x:number;scale:number;quiet:boolean}){
 const [on,show]=React.useState(quiet);
 // he has to lie down first
 useEffect(()=>{const id=setTimeout(()=>show(true),4500);return ()=>clearTimeout(id);},[]);
 return on?<Spot name="zzz" testID="camp-zzz" x={x+1.2} floor={GROUND-3.6} scale={scale} ms={quiet?0:350} tag={siegeTag({siege:"units",siegeGlow:"yes"})}/>:null;
}

export function Wildlife({eating,front,day,stage,dusk=false,side,winter,gate,mount,gallop,archer,canShoot,...drops}:Drops&{
 /** the mount has its head down in the grass */eating?:boolean;
 front:Front;day:boolean;stage:GreedStage;/** the sun goes down before a raid: he scents them already */dusk?:boolean;side:"left"|"right";winter:boolean;gate:number;mount:string;gallop:SharedValue<number>;archer:PeopleSheet;canShoot:boolean
}){
 const {scale,heroX,quiet,pickup}=drops;
 const set=useSetAtom(frontAtom);
 const [boar,move]=React.useState(606);
 // he looks the way he last went: a charge at a rider east of him is not run backwards
 const boarWest=React.useRef(true);
 const [dead,kill]=React.useState(false);
 const [grazing,graze]=React.useState<number>();
 const today=front.days??0;
 const dog=useSharedValue(heroX?.value??0);
 const lastRider=useSharedValue(heroX?.value??0);
 const trail=useSharedValue(1);
 const stride=useSharedValue(0);
 const face=useSharedValue(1);
 // since the rider last moved, and since the dog reached his place for the night
 const still=useSharedValue(0);
 const barking=useSharedValue(0);
 // a new day brings a new boar; the dog stays where he is
 const seen=React.useRef(today);
 useEffect(()=>{
  if(seen.current===today)return;
  seen.current=today;
  kill(false);move(606);graze(undefined);boarWest.current=true;
 },[today]);
 const warning=dusk||stage==="walk"||stage==="attack";
 const flank=side==="left"?-1:1;
 // he barks at dusk towards the side the night will come from, again when they set out, and when they are at the wall
 useEffect(()=>{barking.value=0;},[stage,dusk,barking]);
 useFrameCallback(({timeSincePreviousFrame})=>{
  if(!heroX)return;
  const dt=timeSincePreviousFrame??16;
  const dx=heroX.value-dog.value;
  const old=dog.value;
  const movement=heroX.value-lastRider.value;
  if(Math.abs(movement)>.001){trail.value=Math.sign(movement);still.value=0;}
  else still.value+=dt;
  lastRider.value=heroX.value;
  const resting=!warning&&still.value>1500;
  const wander=resting?[1.5,0,-1.5,0][Math.floor((still.value-1500)/4000)%4]:0;
  const dest=heroX.value+(warning?flank*5:-trail.value*3.6+wander);
  const speed=dt*(resting?.0016:.021);
  dog.value=quiet||Math.abs(dx)>24?dest:dog.value+Math.max(-speed,Math.min(speed,dest-dog.value));
  const travel=dog.value-old;
  const moving=Math.abs(travel)>.004;
  if(moving)face.value=Math.sign(travel);
  else if(warning){face.value=flank;barking.value+=dt;}
  stride.value=quiet||!moving?0:stride.value+Math.abs(travel)*.75;
 },!!front.dog);
 const unit=scale/GRID_CELL;
 const follower=useAnimatedStyle(()=>({left:(dog.value*scale-DOG.w/2*unit),top:24*scale-unit*DOG.h,width:DOG.w*unit,height:DOG.h*unit,transformOrigin:"50% 100%",transform:[{scaleX:face.value},{scaleY:quiet||still.value<1500?1:1+.04*Math.sin(still.value/350)}]}));
 // he runs in the first eight frames; in the others he stands, and barks three times towards the raid
 const dogFrame=useAnimatedStyle(()=>{
   const pose=Math.floor(stride.value)%8,runs=stride.value>0,barks=warning&&!quiet&&barking.value>0&&barking.value<2700;
   return {left:-(runs?pose:8+(barks?Math.floor(barking.value/112)%8:0))*DOG.w*unit,top:0};
 });
 const flame=useAnimatedStyle(()=>({opacity:gallop.value?1:0,left:((heroX?.value??0)-2)*scale}));
 useEffect(()=>{
  if(!heroX||!winter||dead||front.boarDay===today)return;
  let angry=false;
  const timer=setInterval(()=>{
   move(x=>{
    if(Math.abs(heroX.value-x)<12)angry=true;
    const next=angry?Math.max(gate+4,x+Math.max(-1.15,Math.min(1.15,heroX.value-x))):x;
    if(next!==x)boarWest.current=next<x;
    return next;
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
 // a unicorn that has eaten leaves three coins, once a day
 useEffect(()=>{
  if(!heroX||!eating||mount!=="unicorn"||!day||winter||front.grazed===today)return;
  const id=setTimeout(()=>{graze(heroX.value);set(f=>({...f,grazed:today}));},1100);
  return ()=>clearTimeout(id);
 },[heroX,eating,mount,day,winter,front.grazed,today,set]);
 // the dog has caught the scent of them: a sign over his head while he barks
 const mark=useAnimatedStyle(()=>({opacity:warning&&barking.value<BARK_MS?1:0,transform:[{translateX:(dog.value-1.75+face.value*2)*scale},{translateY:(24-SIZE.dog-2.6)*scale}]}));
 return <>
 {front.dog&&!front.sailing&&<Animated.View testID="camp-dog" style={[styles.actor,follower]}>
 <View style={{overflow:"hidden",width:DOG.w*unit,height:DOG.h*unit}}>
 <Animated.Image source={DOG.src} resizeMode="stretch" style={[styles.actor,{width:DOG.w*DOG.frames*unit,height:DOG.h*unit},PIXELATED,dogFrame]}/>
 </View></Animated.View>}
  {mount==="fire"&&<Animated.View style={[styles.actor,{top:24*scale},flame]}>{[0,1,2,3].map(i=><BurnPatch key={i} scale={scale*.61} quiet={quiet} index={i}/>)}</Animated.View>}
  {front.dog&&!front.sailing&&warning&&<Animated.View testID="dog-bark" pointerEvents="none" style={[styles.actor,mark]}><SpotArt name="barkmark" k={scale/6} ms={quiet?0:160}/></Animated.View>}
  {grazing!==undefined&&[-2.4,0,2.4].map((dx,i)=><CoinDrop key={"unicorn"+dx} {...drops} from={grazing-3} x={grazing-3+dx-(i===1?.6:0)}/>)}
  {eating&&winter&&mount==="griffin"&&heroX&&<Mice heroX={heroX} scale={scale} quiet={quiet}/>}
  {winter&&front.boarDay!==today&&<CoastArt id={7} x={boar*scale} y={24*scale} flip={boarWest.current} h={scale*3.2}/>}
  {aim&&<><Perch sheet={archer} left={gate-4} row={24} alert scale={scale} delay={0}/><Arrow fromX={gate-2} row={22} target={boar} dir={1} delay={100} scale={scale}/></>}
  {dead&&winter&&Array.from({length:BOAR_COINS},(_,i)=><CoinDrop key={i} x={boar-(BOAR_COINS-1)/2+i} {...drops}/>)}
 </>;
}

/** The hare hops in; he is shot once the archer has walked up to him. */
export function Hunt({ patch, ready, onDone, ...drops }: Omit<React.ComponentProps<typeof CoinDrop>, "x"> & { patch: number; /** the archer stands at his mark */ ready: boolean; onDone: () => void }) {
	const { scale, quiet } = drops;
	const [phase, setPhase] = React.useState<"track" | "aim" | "hit">("track");
	const hare = patch;
	const hunter = hare+11;
	const hop = useSharedValue(0);
	const [sits, sit] = React.useState(quiet);
	useEffect(() => {
		const timer = setTimeout(() => sit(true), 4100);
		return () => clearTimeout(timer);
	}, []);
	const { w, h } = spotSize("hare");
	const done = React.useRef(onDone);
	done.current = onDone;
	const [born] = React.useState(() => campNow());
	useEffect(() => {
		if (!quiet) hop.value = withTiming(1, { duration: 4100, easing: Easing.linear });
		return () => cancelAnimation(hop);
	}, [hop, quiet]);
	// the draw, the hit and the time his coin lies there, counted from the moment both are in place
	useEffect(() => {
		if (!ready) return;
		const wait = Math.max(0, born + 4200 - campNow());
		const timers = [setTimeout(() => setPhase("aim"), wait), setTimeout(() => setPhase("hit"), wait + 1700), setTimeout(() => done.current(), wait + 2600)];
		return () => timers.forEach(clearTimeout);
	}, [ready, born]);
	// out of the tuft east of the place and into the open
	const jump = useAnimatedStyle(() => ({
		transform: [{ translateX: quiet ? 0 : (1 - hop.value) * 5 * scale }, { translateY: -Math.abs(Math.sin(hop.value * Math.PI * 6)) * scale * .75 }],
	}));
	return <>
		{phase === "aim" && !quiet && <Arrow fromX={hunter} target={hare - 1} targetRow={GROUND - .6} row={GROUND - 2.3} dir={-1} delay={1050} scale={scale} />}
		{phase === "hit" ? <Litter {...drops} x={hare} /> :
			<Animated.View testID="camp-hare" style={[styles.actor, { left: (hare - w / 2) * scale, top: (GROUND - h) * scale }, jump]}>
				<SpotArt name="hare" k={scale / 6} ms={sits ? 0 : 80} frame={phase === "aim" ? 4 : 0} flip />
			</Animated.View>}
	</>;
}
