import { campNow, setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import React, { useContext, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import type { PeopleSheet } from "@/constants/CampPeople";
import { GUNNERS, type Front } from "@/constants/CampFront";
import { ENGINE_CUP, ENGINE_ROLL, ENGINE_WIDE, FIRE_REACH, IMPACT_MS, engineAt } from "@/constants/CampWorld";
import { FOLK_RUN } from "@/constants/Stride";
import { FoesContext, placesOf } from "@/constants/CampFoes";
import { SITE } from "@/constants/CampLayout";
import type { Season } from "@/siege-engine/scenery";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { EngineBody } from "../game/VillageOrdersScene";
import { Splinters } from "./Fence";
import { GROUND, HAMMERING, HAMMER_SWING, styles } from "./parts";
import { useWalk, Walker } from "./people";
import { Spot } from "./Spot";

/** how wide the engine is, in cells, and where the two men stand to it: one pushes behind, one holds the shaft in front */
const WIDE = ENGINE_WIDE, PLACES = [WIDE + 1.1, -1.1] as const;
/** its left edge while it stands before the workshop */
const YARD = SITE.workshop - WIDE / 2;
/** between two blows on the engine */
const BLOW_MS = 1700;

/** The barrels nobody has shot yet: a stack by the workshop, three to a row. */
export function BarrelStack({ n, scale }: { n: number; scale: number }) {
	const rows = [[-10, 0], [0, 0], [10, 0], [-5, 11], [5, 11], [0, 22]] as const;
	return <View testID="barrel-stack" pointerEvents="none" {...siegeTag({ siegeGlow: "yes" })} style={StyleSheet.absoluteFill}>
		{rows.slice(0, n).map(([dx, up], i) => <Spot key={i} name="firebarrel" testID="stacked-barrel" x={SITE.barrel + dx / 6} floor={GROUND - up / 6} scale={scale} />)}
	</View>;
}

/**
 * The engine and the two builders who are its crew. A new one is fetched from the workshop: they run there and roll it to the
 * outermost wall, and with the line of the walls it moves again. Two blows break it; at the first they let go and run.
 */
export function Catapult({ front, line, shelter, battle, asleep, shot, incendiary, scale, quiet, sheet, season, gone, back, blow, ready }: {
	front: Front; /** the outermost whole wall in the west */ line: number; /** where the people of that side hide */ shelter: number;
	battle: boolean; asleep: boolean; /** when it last shot */ shot: number; incendiary: boolean; scale: number; quiet: boolean; sheet: PeopleSheet; season: Season;
	/** who has lost his hammer */ gone: Record<string, unknown>; /** where he comes back from, with a new one */ back: (key: string) => number | undefined;
	blow?: () => void; /** may it shoot: it stands in its place with a man at it */ ready?: { current: boolean };
}) {
	const engine = !!front.engine;
	const home = engineAt(line);
	const [had, setHad] = React.useState(engine);
	const [fetching, setFetching] = React.useState(false);
	const [joined, setJoined] = React.useState<Record<string, boolean>>(engine ? { gunner0: true, gunner1: true } : {});
	/** what is left of a broken one, until the next is bought or a day has passed */
	const [wreck, setWreck] = React.useState<{ x: number; day: number }>();
	const at = useSharedValue(engine ? home : YARD);
	const crew = GUNNERS.filter(key => !gone[key]);
	if (had !== engine) {
		setHad(engine);
		setFetching(engine && !quiet);
		setJoined(engine && quiet ? { gunner0: true, gunner1: true } : {});
	}
	const overrun = engine && !!front.cracked && battle;
	if (overrun && Object.keys(joined).length) setJoined({});
	// both are at it (or the only one left): off it goes
	const manned = crew.length > 0 && crew.every(key => joined[key]);
	useEffect(() => {
		if (!fetching || !manned) return;
		const go = setTimeout(() => setFetching(false), 350);
		return () => clearTimeout(go);
	}, [fetching, manned]);
	const rolls = engine && !fetching && !overrun && crew.some(key => joined[key]);
	const [stay, setStay] = React.useState(engine ? home : YARD);
	const last = React.useRef(engine);
	React.useLayoutEffect(() => {
		const was = last.current;
		last.current = engine;
		if (engine && !was) { at.value = quiet ? home : YARD; setStay(at.value); setWreck(undefined); }
		if (!engine && was) {
			setWreck({ x: at.value, day: front.days ?? 0 });
			emitFx({ t: "wallBlow", x: at.value + WIDE / 2, breach: true, wood: true });
			emitFx({ t: "raise", x: at.value + WIDE / 2, w: WIDE });
		}
	}, [engine]);
	React.useLayoutEffect(() => { if (!rolls) setStay(at.value); }, [rolls, at]);
	const target = rolls ? home : stay;
	const { moving } = useWalk(at, { to: target, speed: ENGINE_ROLL, quiet });
	useEffect(() => { if (ready) ready.current = rolls && !moving; }, [ready, rolls, moving]);
	useEffect(() => {
		if (!moving || !engine || quiet) return;
		const roll = () => emitFx({ t: "wheels", x: at.value + WIDE / 2 });
		roll();
		const on = setInterval(roll, 640);
		return () => clearInterval(on);
	}, [moving, engine, quiet, at]);
	useEffect(() => () => { if (ready) ready.current = false; }, [ready]);
	// a raider who has got to it strikes it
	const foes = useContext(FoesContext);
	const [jolt, setJolt] = React.useState(0);
	const strike = React.useRef(blow);
	strike.current = blow;
	useEffect(() => {
		if (!battle || !engine || !foes) return;
		let next = 0;
		const watch = setInterval(() => {
			const now = campNow();
			if (now < next || !strike.current) return;
			const near = placesOf(foes).some(x => { return x !== null && x > at.value - 1.5 && x < at.value + WIDE + 1.5; });
			if (!near) return;
			next = now + BLOW_MS;
			setJolt(now);
			emitFx({ t: "wallBlow", x: at.value + WIDE / 2, breach: false, wood: true });
			strike.current();
		}, 200);
		return () => clearInterval(watch);
	}, [battle, engine, foes, at]);
	const [cranking, setCranking] = React.useState(false);
	useEffect(() => {
		if (!shot || quiet) return;
		setCranking(true);
		// it comes down before the wall in a cloud of its own rubble; a barrel has a fire of its own
		const target = line - FIRE_REACH / 2;
		emitFx({ t: "catapult", x: at.value + ENGINE_CUP.x, toX: target, flightMs: IMPACT_MS });
		const down = setTimeout(() => emitFx({ t: incendiary ? "fireBurst" : "stoneHit", x: target }), IMPACT_MS);
		const done = setTimeout(() => setCranking(false), 2100);
		return () => { clearTimeout(done); clearTimeout(down); setCranking(false); };
	}, [shot, quiet]);
	const place = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * scale }] }));
	const spent = wreck && wreck.day !== (front.days ?? 0);
	const [left, setLeft] = React.useState(false);
	useEffect(() => { if (engine || battle) setLeft(false); }, [engine, battle]);
	// (at the very moment it breaks the wreck is not there yet, and the men must not start anew from the keep)
	if (!engine && !wreck && !last.current) return null;
	return <>
		{wreck && !engine && !spent && [.16, .5, .85].map((dx, i) => <Spot key={i} name="splinters" testID="engine-wreck" frame={i} x={wreck.x + dx * WIDE} season={season} scale={scale} />)}
		{engine && <Animated.View testID="siege-engine" {...siegeTag({ siegeGlow: "yes" })} style={[styles.actor, { top: (GROUND - 7) * scale }, place]}>
			<View style={front.cracked ? { transform: [{ rotate: "-4deg" }] } : undefined}>
				<EngineBody scale={scale} offset={home - line} charge={(front.barrels ?? 0) > 0 && !battle ? 0 : 2} hit={shot} incendiary={incendiary} quiet={quiet} />
			</View>
		</Animated.View>}
		{!!jolt && !quiet && <Broken key={jolt} at={at} scale={scale} />}
		{!quiet && !left && crew.map(key => {
			const i = GUNNERS.indexOf(key), work = engine && !overrun;
			return <Walker key={key} testID="siege-operator" who={{ key, tool: "hammer" }} sheet={sheet} scale={scale} from={back(key) ?? (had && !fetching && joined[key] ? target + PLACES[i] : SITE.keep + i * 2)}
				to={work ? target + PLACES[i] : battle || asleep ? shelter + i * 1.8 : SITE.keep + i * 2} speed={joined[key] ? ENGINE_ROLL : FOLK_RUN} face={i ? 1 : -1} work={work && cranking ? HAMMERING.get(sheet) ?? HAMMER_SWING : undefined}
				onArrive={() => { if (work) setJoined(was => was[key] ? was : { ...was, [key]: true }); else if (!engine && !battle && !asleep) setLeft(true); }} />;
		})}
		{quiet && engine && crew.map(key => <Walker key={key} testID="siege-operator" sheet={sheet} scale={scale} quiet to={home + PLACES[GUNNERS.indexOf(key)]} speed={1} />)}
	</>;
}
/** The chips fly where the engine is at that moment. */
function Broken({ at, scale }: { at: { value: number }; scale: number }) {
	const [x, setX] = React.useState<number>();
	useEffect(() => setX(at.value + WIDE / 2), [at]);
	return x === undefined ? null : <Splinters x={x} w={WIDE} scale={scale} />;
}
