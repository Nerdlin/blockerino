import { setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import { ENGINE_X, FIRE_REACH, IMPACT_MS, KEEP_X, MONSTER_SIZE } from "@/constants/CampWorld";
import { SITE } from "@/constants/CampLayout";
import { monsterCount } from "@/constants/CampLife";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { EngineBody } from "../game/VillageOrdersScene";
import { Arrow } from "./arrow";
import { SpinCoin } from "./drops";
import { GREED } from "./greed";
import { GROUND, SheetView, styles } from "./parts";
import { Monster } from "./raiders";

// The camp over the board answers what happens on the board (components/game/SiegeCampStrip.tsx): a cleared line brings down
// the scouts before the wall and their coins leap into the purse, a combo fires the catapult, and at nightfall a whole wave
// runs at the wall. It is a show of what the board has decided: nothing here changes the camp or the run.

/** A move that cleared something. `id` changes with every one of them. */
export type Strike = { id: number; lines: number; combo: number; coins: number };

export type BoardBow = { x: number; row: number };
/** Who shoots: the archers behind the wall, the top of the tower, the towers of the castle. A bare camp has the king's guard only. */
export function boardBows({ wall, archers, bowman, tower, keepRow }: { wall: number; archers: number; bowman: (i: number) => number; tower: number | null; keepRow: number }): BoardBow[] {
	return [
		...(tower === null ? [] : [{ x: SITE.tower, row: tower }]),
		{ x: KEEP_X - 5, row: keepRow },
		...(wall > 0 ? Array.from({ length: Math.min(3, archers) }, (_, i) => ({ x: bowman(i), row: GROUND - 1.9 })) : []),
	];
}

const RUN_MS = 420, FLIGHT_MS = 460, DIE_MS = 760, LEAP_MS = 620;
export const COMBO_FIRES = 2;
/** ms after the move at which scout `i` is hit */
export const hitAt = (i: number) => 520 + i * 130;
export const NIGHT_MS = 3000;
/** How many run at the wall on night `n`. */
export const waveSize = (night: number) => Math.min(8, 3 + Math.floor(night / 2));

/** One of them: runs in, strikes at what stands before him, falls at his hour. */
function Foe({ from, to, runMs, delay = 0, dieAt, still = false, scale }: { /** reduced motion: he only stands there */ still?: boolean; from: number; to: number; runMs: number; delay?: number; /** ms from the start; never, without it */ dieAt?: number; scale: number }) {
	const [pose, setPose] = useState<"walk" | "attack" | "die">("walk");
	const x = useSharedValue(from), frame = useSharedValue(0), seen = useSharedValue(0);
	useEffect(() => {
		if (still) { seen.value = 1; x.value = to; return; }
		seen.value = withDelay(delay, withTiming(1, { duration: 90 }));
		x.value = withDelay(delay, withTiming(to, { duration: runMs, easing: Easing.linear }));
		const marks = [setTimeout(() => setPose((now) => (now === "walk" ? "attack" : now)), delay + runMs)];
		if (dieAt !== undefined) marks.push(setTimeout(() => setPose("die"), dieAt), setTimeout(() => { seen.value = withTiming(0, { duration: 220 }); }, dieAt + DIE_MS - 220));
		return () => { marks.forEach(clearTimeout); cancelAnimation(x); cancelAnimation(seen); };
		// one life, set when he appears
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	const sheet = GREED[pose];
	useEffect(() => {
		frame.value = 0;
		if (still) return;
		const once = withTiming(sheet.frames - 0.51, { duration: pose === "die" ? DIE_MS - 200 : sheet.frames * 62, easing: Easing.linear });
		frame.value = pose === "die" ? once : withRepeat(once, -1, false);
		return () => cancelAnimation(frame);
	}, [pose, frame, sheet.frames]);
	const style = useAnimatedStyle(() => ({ opacity: seen.value, transform: [{ translateX: x.value * scale }] }));
	const size = sheet.h / sheet.ppc!;
	return (
		<Animated.View testID="board-foe" style={[styles.actor, { top: (GROUND - size) * scale, width: (sheet.w / sheet.ppc!) * scale, height: size * scale }, style]}>
			<SheetView full sheet={sheet} scale={scale} frame={frame} />
		</Animated.View>
	);
}

/** The coin of a fallen scout on its way up into the purse. */
function Loot({ x, delay, to, scale }: { x: number; delay: number; to: { x: number; row: number }; scale: number }) {
	const t = useSharedValue(0), turn = useSharedValue(0);
	useEffect(() => {
		t.value = withDelay(delay, withTiming(1, { duration: LEAP_MS, easing: Easing.inOut(Easing.quad) }));
		turn.value = withRepeat(withTiming(4, { duration: 300, easing: Easing.linear }), -1, false);
		return () => { cancelAnimation(t); cancelAnimation(turn); };
	}, [t, turn, delay]);
	const style = useAnimatedStyle(() => {
		const u = t.value;
		return { opacity: u > 0 && u < 1 ? 1 : 0, transform: [{ translateX: (x + (to.x - x) * u) * scale }, { translateY: (GROUND - 2 + (to.row - GROUND + 2) * u - 16 * u * (1 - u)) * scale }] };
	});
	return <Animated.View testID="board-loot" style={[styles.actor, style]}><SpinCoin large size={1.5 * scale} turn={turn} /></Animated.View>;
}

/** Fire on whoever stands before the wall at `x`, to land after `at` ms. */
function Shot({ bow, x, at, scale }: { bow: BoardBow; x: number; at: number; scale: number }) {
	return <Arrow once fromX={bow.x} row={bow.row} target={x} targetRow={GROUND - 1.6} dir={x < bow.x ? -1 : 1} scale={scale} flight={FLIGHT_MS} delay={Math.max(0, at - FLIGHT_MS)} />;
}

/** The stone of a combo has its own clock: the machine stays where it is, whatever the moves bring. */
function useStone(strike: Strike | undefined, west: number, quiet: boolean) {
	const hit = strike && strike.combo >= COMBO_FIRES ? strike.id : 0;
	useEffect(() => {
		if (!hit || quiet) return;
		const target = west - FIRE_REACH / 2;
		emitFx({ t: "catapult", x: west + ENGINE_X, toX: target, flightMs: IMPACT_MS });
		const land = setTimeout(() => { emitFx({ t: "stoneHit", x: target }); emitFx({ t: "shake", px: 2 }); }, IMPACT_MS);
		return () => clearTimeout(land);
	}, [hit, west, quiet]);
	return hit;
}

export function BoardBattle({ strike, surge, threat, night, rest = false, west, bows, purse, scale, quiet, machine }: {
	strike?: Strike;
	/** goes up by one with every night that falls */ surge: number; threat: number; night: number; /** the night of the truce */ rest?: boolean;
	/** the outside of the wall */ west: number; bows: readonly BoardBow[];
	/** where the purse hangs, in cells of the world */ purse: { x: number; row: number };
	scale: number; quiet: boolean; /** the catapult is not on the picture yet */ machine: boolean;
}) {
	const stone = useStone(strike, west, quiet);
	const [show, setShow] = useState<Strike>();
	useEffect(() => {
		if (!strike) return;
		setShow(strike);
		const over = setTimeout(() => setShow((now) => (now === strike ? undefined : now)), 2200);
		return () => clearTimeout(over);
	}, [strike?.id]);
	const [wave, setWave] = useState(0);
	useEffect(() => {
		if (!surge || rest) return;
		setWave(surge);
		const marks = quiet ? [] : [950, 1500, 2050].map((ms) => setTimeout(() => { emitFx({ t: "wallBlow", x: west, breach: false }); emitFx({ t: "shake", px: 2 }); }, ms));
		const over = setTimeout(() => setWave(0), NIGHT_MS);
		return () => { marks.forEach(clearTimeout); clearTimeout(over); };
	}, [surge, rest, west, quiet]);
	const scouts = show ? Math.min(3, show.lines) : 0;
	/** where scout `i` stops, and raider `i` of the wave */
	const spot = (i: number) => west - MONSTER_SIZE - 3 - i * 3.6;
	const rank = (i: number) => west - MONSTER_SIZE - (i % 4) * 2.3 - Math.floor(i / 4) * 1.1;
	return (
		<View style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none" {...siegeTag({ siege: "units" })}>
			{machine && <View testID="board-catapult" {...siegeTag({ siegeGlow: "yes" })} style={{ position: "absolute", left: (west + ENGINE_X) * scale, top: (GROUND - 7) * scale }}>
				<EngineBody scale={scale} offset={ENGINE_X} charge={2} hit={stone} quiet={quiet} incendiary={!!show && show.combo >= 5} />
			</View>}
			{!wave && !rest && Array.from({ length: monsterCount(threat) }, (_, i) => <Monster key={"lurk" + i} index={i} scale={scale} threat={threat} surge={0} startAt={west - 34 - i * 3} endAt={west - 14 - i * 3.4} />)}
			{show && !quiet && <React.Fragment key={show.id}>
				{Array.from({ length: scouts }, (_, i) => <React.Fragment key={i}>
					<Foe from={spot(i) - 11} to={spot(i)} runMs={RUN_MS} dieAt={hitAt(i)} scale={scale} />
					{[0, 1].map((n) => <Shot key={n} bow={bows[(i + n) % bows.length]} x={spot(i) + MONSTER_SIZE / 2 + n * 0.8} at={hitAt(i) + n * 70} scale={scale} />)}
				</React.Fragment>)}
				{show.combo >= COMBO_FIRES && [0, 1].map((i) => <Foe key={"crowd" + i} from={west - 26 - i * 4} to={west - FIRE_REACH / 2 - 3 + i * 3} runMs={IMPACT_MS - 120} dieAt={IMPACT_MS} scale={scale} />)}
				{Array.from({ length: Math.min(6, show.coins) }, (_, i) => <Loot key={"loot" + i} x={spot(i % Math.max(1, scouts)) + 1} delay={hitAt(i % Math.max(1, scouts)) + 60 + i * 80} to={purse} scale={scale} />)}
			</React.Fragment>}
			{!!wave && <React.Fragment key={"wave" + wave}>
				{Array.from({ length: waveSize(night) }, (_, i) => <React.Fragment key={i}>
					<Foe still={quiet} from={west - 30 - i * 2.6} to={rank(i)} runMs={820} delay={i * 55} dieAt={1450 + i * 150} scale={scale} />
					{!quiet && <Shot bow={bows[i % bows.length]} x={rank(i) + MONSTER_SIZE / 2} at={1450 + i * 150} scale={scale} />}
				</React.Fragment>)}
			</React.Fragment>}
		</View>
	);
}
