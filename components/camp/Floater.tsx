import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useFrameCallback, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { FoesContext, SweepContext } from "@/constants/CampFoes";
import type { PeopleSheet } from "@/constants/CampPeople";
import { FLOAT_H, HANG, HOVER_MS, awayAt, fallMs, floatAt, gripAt, type Flight, type Prey } from "@/constants/Floater";
import { GUST_REACH, MARCH_MS, MONSTER_SIZE, type Flank } from "@/constants/CampWorld";
import { STRIKE_REACH } from "@/constants/HeroHit";
import { emitFx } from "@/siege-engine/fx";
import { AbyssCreature } from "../IslandArt";
import { Arrow } from "./arrow";
import { type CoinDrop, Litter } from "./drops";
import { GROUND, SheetView, styles } from "./parts";
import type { GreedStage } from "./raiders";

/** What the camp answers a flyer: whom it may take, and what becomes of him. */
export type Talons = {
	/** picks somebody out; nobody else of the flock takes him then */ pick: (flank: Flank) => Prey | undefined;
	/** he is off his feet; false when he is no longer there */ take: (prey: Prey) => boolean;
	/** shot down: he falls from `h` cells and lives */ drop: (prey: Prey, x: number, h: number) => void;
	/** carried into the portal */ lose: (prey: Prey) => void;
	sheet: (prey: Prey) => PeopleSheet;
};
type Shooter = { x: number; row: number; side: Flank; reach?: number };
const FLIGHT_MS = 650, AGAIN_MS = 900;
/** beyond this no archer reaches it, and the dawn does not either */
const SAFE_CELLS = 30;

/** A flyer of the raid: over the wall, down on somebody of the camp and away with him, unless an archer brings it down (constants/Floater.ts). */
export function Floater({ stage, flank, portal, hover, delay, dieAfter, bows, talons, strike, heroX, manual, pickup, scale, quiet }: {
	stage: GreedStage; flank: Flank; portal: number; /** before the wall */ hover: number; delay: number; dieAfter: number; bows: Shooter[]; talons?: Talons;
	strike?: number; heroX?: SharedValue<number>; manual?: SharedValue<number>; pickup?: () => void; scale: number; quiet: boolean;
}) {
	const [prey, setPrey] = useState<Prey>();
	const [holding, setHolding] = useState(false);
	const [end, setEnd] = useState<{ x: number; h: number; flees?: boolean } | "gone">();
	const [shot, setShot] = useState<{ key: number; from: number; row: number; x: number; h: number }>();
	const flight = useSharedValue<Flight>({ from: hover, portal });
	const start = useSharedValue(0);
	const clock = useSharedValue(0);
	const inbound = useSharedValue(0);
	const frame = useSharedValue(0);
	const fall = useSharedValue(0);
	const now = useRef({ bows, talons, prey, holding, end, stage });
	now.current = { bows, talons, prey, holding, end, stage };
	const plan = useRef<Flight>({ from: hover, portal });
	const place = () => floatAt(plan.current, start.value ? Date.now() - start.value : 0);

	const settle = useRef<(how: "shot" | "gone" | "flees") => void>(() => {});
	settle.current = how => {
		const { prey: man, holding: held, end: over, talons: camp } = now.current;
		if (over) return;
		const at = place();
		if (man && held) {
			if (how === "gone") camp?.lose(man);
			else camp?.drop(man, at.x, Math.max(0, at.h - HANG));
		}
		const next = how === "gone" ? "gone" as const : { x: at.x, h: at.h, flees: how === "flees" };
		now.current = { ...now.current, end: next, holding: false };
		setHolding(false);
		setShot(undefined);
		setEnd(next);
	};

	// in out of the dark
	useEffect(() => {
		if (stage !== "walk") return;
		inbound.value = quiet ? 1 : 0;
		if (!quiet) {
			const timer = setTimeout(() => { inbound.value = withTiming(1, { duration: MARCH_MS - delay, easing: Easing.linear }); }, delay);
			return () => { clearTimeout(timer); cancelAnimation(inbound); };
		}
	}, [stage, delay, quiet, inbound]);
	useEffect(() => {
		if (quiet) return;
		frame.value = withRepeat(withTiming(5.49, { duration: 620, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(frame);
	}, [frame, quiet]);
	useEffect(() => {
		if (stage === "die") {
			// the morning finds it over the camp: it lets go of whoever it holds and makes for the dark. Or it has got away with its prey
			settle.current(now.current.holding && Math.abs(place().x - hover) > SAFE_CELLS ? "gone" : "flees");
			return;
		}
		if (stage !== "attack") return;
		cancelAnimation(inbound);
		inbound.value = 1;
		plan.current = { from: hover, portal };
		flight.value = plan.current;
		start.value = Date.now();
		const timers: ReturnType<typeof setTimeout>[] = [];
		const later = (ms: number, run: () => void) => timers.push(setTimeout(() => { if (!now.current.end) run(); }, Math.max(0, ms)));
		later(HOVER_MS - 50, () => {
			const man = now.current.talons?.pick(flank);
			if (!man) return;
			plan.current = { from: hover, portal, prey: { x: man.x, h: man.h } };
			flight.value = plan.current;
			setPrey(man);
			later(gripAt(plan.current) - HOVER_MS + 50, () => {
				if (!now.current.talons?.take(man)) return;
				setHolding(true);
				emitFx({ t: "grab", x: man.x, row: GROUND - man.h - 2 });
			});
			later(awayAt(plan.current) - HOVER_MS + 50, () => settle.current("gone"));
		});
		// the archers try when they are ready, and again for as long as one of them can reach it
		const aim = (at: number, n: number) => later(at - FLIGHT_MS - (Date.now() - start.value), () => {
			const target = floatAt(plan.current, at);
			const bow = now.current.bows.filter(b => b.side === flank && Math.abs(b.x - target.x) < (b.reach ?? 34)).sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
			if (!bow) { aim(at + AGAIN_MS, n + 1); return; }
			if (!quiet) setShot({ key: n, from: bow.x, row: bow.row, x: target.x, h: target.h });
			later(FLIGHT_MS, () => settle.current("shot"));
		});
		aim(Math.max(FLIGHT_MS, dieAfter), 0);
		return () => timers.forEach(clearTimeout);
	}, [stage]);
	// the night is over for this picture: whoever it still holds is lost
	useEffect(() => () => { if (now.current.holding && now.current.prey && !now.current.end) now.current.talons?.lose(now.current.prey); }, []);

	const handled = useRef(strike);
	useEffect(() => {
		if (handled.current === strike) return;
		handled.current = strike;
		const at = place();
		if (stage === "attack" && heroX && at.h < 9 && Math.abs(heroX.value - at.x) <= STRIKE_REACH) settle.current("shot");
	}, [strike, stage, heroX]);
	// a beat of the griffin's wings, or a tongue of fire under it, and it drops what it holds
	const sweep = React.useContext(SweepContext), felt = useRef(sweep?.id);
	useEffect(() => {
		if (!sweep || felt.current === sweep.id) return;
		felt.current = sweep.id;
		if (stage !== "attack" || (sweep.kind !== "gust" && sweep.kind !== "fire")) return;
		const at = place();
		if (sweep.kind === "gust" ? Math.abs(at.x - sweep.x) <= GUST_REACH : at.h < 9 && (at.x - sweep.x) * (at.x - sweep.to) <= 0) settle.current("shot");
	}, [sweep, stage]);
	// the sword reaches it only while it is down among the people
	const foes = React.useContext(FoesContext), foeKey = React.useId();
	useEffect(() => {
		if (!foes || !heroX || stage !== "attack" || end) return;
		foes.set(foeKey, () => { const at = place(); return at.h < 9 ? at.x : null; });
		return () => { foes.delete(foeKey); };
	}, [foes, foeKey, heroX, stage, end]);

	useFrameCallback(() => { if (start.value) clock.value = Date.now() - start.value; }, !quiet);
	useEffect(() => {
		if (!end || end === "gone" || quiet) return;
		fall.value = 0;
		fall.value = withTiming(1, { duration: end.flees ? 1700 : fallMs(end.h), easing: Easing.in(Easing.quad) });
		return () => cancelAnimation(fall);
	}, [end, fall, quiet]);
	const down = end && end !== "gone" && !end.flees ? end : undefined, off = end && end !== "gone" && end.flees ? end : undefined;
	const style = useAnimatedStyle(() => {
		if (down) return { opacity: 1, transform: [{ translateX: (down.x - MONSTER_SIZE / 2) * scale }, { translateY: -(down.h - 1) * (1 - (quiet ? 1 : fall.value)) * scale }, { scaleX: 1 }] };
		if (off) {
			const u = quiet ? 1 : fall.value, way = portal < off.x ? -1 : 1;
			return { opacity: Math.min(1, (1 - u) * 2.5), transform: [{ translateX: (off.x + way * 26 * u - MONSTER_SIZE / 2) * scale }, { translateY: -(off.h + 7 * u) * scale }, { scaleX: way }] };
		}
		if (!start.value) {
			const u = inbound.value;
			const x = portal + (hover - portal) * u;
			return { opacity: Math.min(1, u * 14), transform: [{ translateX: (x - MONSTER_SIZE / 2) * scale }, { translateY: -(3 + (FLOAT_H - 3) * Math.min(1, u * 3) + Math.sin(u * 60) * .6) * scale }, { scaleX: hover > portal ? 1 : -1 }] };
		}
		const at = floatAt(flight.value, clock.value);
		return { opacity: 1, transform: [{ translateX: (at.x - MONSTER_SIZE / 2) * scale }, { translateY: -(at.h + (quiet ? 0 : Math.sin(clock.value / 130) * .35)) * scale }, { scaleX: at.face }] };
	});
	if (stage === "away" || end === "gone") return null;
	const sheet = holding && prey ? talons?.sheet(prey) : undefined;
	return <>
		<Animated.View testID={down ? "camp-flyer-down" : "camp-flyer"} style={[styles.actor, { transformOrigin: "50% 100%", top: (GROUND - MONSTER_SIZE) * scale, width: MONSTER_SIZE * scale, height: MONSTER_SIZE * scale }, style]}>
			<AbyssCreature kind="flyer" scale={scale} frame={frame} attack={holding} dying={!!down} />
			{sheet && <View testID="carried-villager" style={{ position: "absolute", left: (MONSTER_SIZE / 2 - sheet.w / (sheet.ppc ?? 6) / 2) * scale, top: (MONSTER_SIZE + HANG - sheet.h / (sheet.ppc ?? 6)) * scale }}>
				<SheetView sheet={sheet} scale={scale} frame={frame} />
			</View>}
		</Animated.View>
		{shot && !end && !quiet && <Arrow key={shot.key} once flight={FLIGHT_MS} fromX={shot.from} target={shot.x} row={shot.row} targetRow={GROUND - shot.h - 1.5} dir={shot.x > shot.from ? 1 : -1} scale={scale} delay={0} />}
		{down && <Litter quiet={quiet} manual={manual} heroX={heroX} pickup={pickup} scale={scale} x={down.x} />}
	</>;
}

/** Let go in the air: he comes down on his feet, a little shaken, and runs for a new tool. */
export function Falling({ x, h, sheet, scale, quiet, landed }: { x: number; h: number; sheet: PeopleSheet; scale: number; quiet: boolean; landed: () => void }) {
	const t = useSharedValue(0), frame = useSharedValue(0);
	const done = useRef(landed);
	done.current = landed;
	useEffect(() => {
		const ms = quiet ? 0 : fallMs(h);
		if (!quiet) t.value = withTiming(1, { duration: ms, easing: Easing.in(Easing.quad) });
		const thud = setTimeout(() => emitFx({ t: "hoof", x, gait: "gallop", surface: "grass", gain: .8 }), ms);
		const up = setTimeout(() => done.current(), ms + 420);
		return () => { clearTimeout(thud); clearTimeout(up); cancelAnimation(t); };
	}, [t, h, x, quiet]);
	const style = useAnimatedStyle(() => ({ transform: [{ translateY: -(quiet ? 0 : h * (1 - t.value)) * scale }, { rotate: (t.value < 1 ? 18 : 0) + "deg" }, { scaleY: t.value < 1 ? 1 : .8 }] }));
	const w = sheet.w / (sheet.ppc ?? 6), tall = sheet.h / (sheet.ppc ?? 6);
	return <Animated.View testID="falling-villager" style={[styles.actor, { left: (x - w / 2) * scale, top: (GROUND - tall) * scale, width: w * scale, height: tall * scale, transformOrigin: "50% 100%" }, style]}>
		<SheetView sheet={sheet} scale={scale} frame={frame} />
	</Animated.View>;
}
