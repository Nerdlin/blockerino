import { siegeTag } from "@/siege-engine/tag";
import { useHitFlash } from "./useHitFlash";
import { campNow, setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useDerivedValue, useFrameCallback, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { FoesContext, SweepContext } from "@/constants/CampFoes";
import { CoopContext } from "@/constants/CoopLink";
import type { PeopleSheet } from "@/constants/CampPeople";
import { FLOAT_H, HANG, HOVER_MS, awayAt, fallMs, floatAt, gripAt, type Flight, type Prey } from "@/constants/Floater";
import { GUST_REACH, MARCH_MS, MONSTER_SIZE, type Flank } from "@/constants/CampWorld";

import { emitFx } from "@/siege-engine/fx";
import { FoeArt, foeBox } from "./greed";
import { type CoinDrop, Litter } from "./drops";
import { GROUND, SheetView, styles } from "./parts";
import { hpOf } from "@/constants/Raids";
import type { GreedStage } from "./raiders";

/** What the camp answers a flyer: whom it may take, and what becomes of him. */
export type Talons = {
	/** picks somebody out; nobody else of the flock takes him then */ pick: (flank: Flank) => Prey | undefined;
	/** he is off his feet; false when he is no longer there */ take: (prey: Prey) => boolean;
	/** shot down: he falls from `h` cells and lives */ drop: (prey: Prey, x: number, h: number) => void;
	/** carried into the portal */ lose: (prey: Prey) => void;
};
/** Its hands are at the lower edge of the picture, and he hangs in them down to there: on the way down on him the picture comes lower than its own height, cells. */
function sagAt(flight: Flight, ms: number, held: boolean) {
	"worklet";
	if (!flight.prey || ms < HOVER_MS) return 0;
	if (held) return HANG;
	const grip = gripAt(flight), u = (ms - HOVER_MS) / (grip - HOVER_MS);
	return HANG * (u < 1 ? u * u * u : Math.max(0, 1 - (ms - grip) / 400));
}
/** as high as the sword reaches */
const LOW = 9;
/** beyond this no archer reaches it, and the dawn does not either */
const SAFE_CELLS = 30;
/** how long it lies where it fell, and how long it takes to be gone, ms */
const LIES_MS = 1900, SINKS_MS = 700;

/** A flyer of the raid: over the wall, down on somebody of the camp and away with him, unless an archer brings it down (constants/Floater.ts). */
export function Floater(it: React.ComponentProps<typeof Flyer>) {
	return React.useContext(CoopContext)?.role === "guest" ? null : <Flyer {...it} />;
}
function Flyer({ stage, flank, portal, hover, delay, march = MARCH_MS, level, slain, talons, heroX, manual, pickup, scale, quiet }: {
	stage: GreedStage; flank: Flank; portal: number; /** before the wall */ hover: number; delay: number; /** ms from the call to the wall */ march?: number; /** how seasoned it is */ level?: number; talons?: Talons; slain?: (kind: "flyer", x?: number) => void;
	heroX?: SharedValue<number>; manual?: SharedValue<number>; pickup?: () => void; scale: number; quiet: boolean;
}) {
	const coop = React.useContext(CoopContext), foeKey = React.useId();
	const [prey, setPrey] = useState<Prey>();
	const [holding, setHolding] = useState(false);
	const [end, setEnd] = useState<{ x: number; h: number; /** how much lower than that it is seen */ sag: number; face: number; flees?: boolean } | "gone">();
	const flight = useSharedValue<Flight>({ from: hover, portal });
	const start = useSharedValue(0);
	const clock = useSharedValue(0);
	const inbound = useSharedValue(0);
	const frame = useSharedValue(0);
	const fall = useSharedValue(0);
	const now = useRef({ talons, prey, holding, end, stage });
	now.current = { talons, prey, holding, end, stage };
	const plan = useRef<Flight>({ from: hover, portal });
	/** where it is on its way in, and over the camp */
	const place = () => start.value ? floatAt(plan.current, campNow() - start.value) : { x: portal + (hover - portal) * inbound.value, h: 3 + (FLOAT_H - 3) * Math.min(1, inbound.value * 3) };
	const pulse = useHitFlash(!quiet);
	const wounds = useRef(0);

	const settle = useRef<(how: "shot" | "gone" | "flees") => void>(() => {});
	settle.current = how => {
		const { prey: man, holding: held, end: over, talons: camp } = now.current;
		if (over) return;
		const at = place();
		if (man && held) {
			if (how === "gone") camp?.lose(man);
			else camp?.drop(man, at.x, Math.max(0, at.h - HANG));
		}
		const face = start.value ? floatAt(plan.current, campNow() - start.value).face : hover > portal ? 1 : -1;
		const next = how === "gone" ? "gone" as const : { x: at.x, h: at.h, sag: start.value ? sagAt(plan.current, campNow() - start.value, held) : 0, face, flees: how === "flees" };
		now.current = { ...now.current, end: next, holding: false };
		setHolding(false);
		setEnd(next);
		if (how === "shot" && coop?.role === "host") coop.fell(foeKey);
		if (how === "shot") { slain?.("flyer", at.x); emitFx({ t: "foeDown", x: at.x, big: false }); }
	};

	// in out of the dark
	useEffect(() => {
		if (stage !== "walk") return;
		inbound.value = quiet ? 1 : 0;
		if (!quiet) {
			const timer = setTimeout(() => { inbound.value = withTiming(1, { duration: Math.max(1, march - delay), easing: Easing.linear }); }, delay);
			return () => { clearTimeout(timer); cancelAnimation(inbound); };
		}
	}, [stage, delay, march, quiet, inbound]);
	useEffect(() => {
		if (quiet) return;
		frame.value = withRepeat(withTiming(7.99, { duration: 830, easing: Easing.linear }), -1, false);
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
		start.value = campNow();
		const timers: number[] = [];
		const later = (ms: number, run: () => void) => timers.push(setTimeout(() => { if (!now.current.end) run(); }, Math.max(0, ms)));
		later(HOVER_MS - 50, () => {
			const man = now.current.talons?.pick(flank);
			if (!man) return;
			plan.current = { from: hover, portal, prey: { x: man.x, h: man.h } };
			flight.value = plan.current;
			setPrey(man);
			later(gripAt(plan.current) - HOVER_MS + 50, () => {
				// he is no longer there: up again with empty hands
				if (!now.current.talons?.take(man)) { setPrey(undefined); return; }
				setHolding(true);
				emitFx({ t: "grab", x: man.x, row: GROUND - man.h - 2 });
			});
			later(awayAt(plan.current) - HOVER_MS + 50, () => settle.current("gone"));
		});
		return () => timers.forEach(clearTimeout);
	}, [stage]);
	// the night is over for this picture: whoever it still holds is lost
	useEffect(() => () => { if (now.current.holding && now.current.prey && !now.current.end) now.current.talons?.lose(now.current.prey); }, []);


	// a beat of the griffin's wings, or a tongue of fire under it, and it drops what it holds
	const sweep = React.useContext(SweepContext), felt = useRef(sweep?.id);
	useEffect(() => {
		if (!sweep || felt.current === sweep.id) return;
		felt.current = sweep.id;
		if (stage !== "attack" || (sweep.kind !== "gust" && sweep.kind !== "fire")) return;
		const at = place();
		if (sweep.kind === "gust" ? Math.abs(at.x - sweep.x) <= (sweep.reach ?? GUST_REACH) : at.h < LOW && (at.x - sweep.x) * (at.x - sweep.to) <= 0) { pulse.hit(); settle.current("shot"); }
	}, [sweep, stage]);
	// the archers see it all the way; the sword reaches it only while it is down among the people
	const foes = React.useContext(FoesContext);
	useEffect(() => {
		if (!foes || (stage !== "attack" && stage !== "walk") || end) return;
		foes.set(foeKey, { kind: "flyer", look: () => [(start.value ? floatAt(plan.current, campNow() - start.value).face : hover > portal ? 1 : -1) < 0 ? -1 : 1, now.current.holding ? "loot" : now.current.prey ? "dive" : "walk", 0, 0], at: () => { const at = place(); return start.value && at.h < LOW ? at.x : null; }, air: () => place(),
			urgent: () => now.current.holding, left: () => hpOf("flyer", level) - wounds.current, hurt: n => { if (n > 0) pulse.hit(); if ((wounds.current += n) >= hpOf("flyer", level)) settle.current("shot"); } });
		return () => { foes.delete(foeKey); };
	}, [foes, foeKey, stage, end]);

	useFrameCallback(() => { if (start.value) clock.value = campNow() - start.value; }, !quiet);
	useEffect(() => {
		if (!end || end === "gone" || quiet) return;
		fall.value = 0;
		fall.value = withTiming(1, { duration: end.flees ? 1700 : fallMs(end.h), easing: Easing.in(Easing.quad) });
		return () => cancelAnimation(fall);
	}, [end, fall, quiet]);
	// it lies there for a moment, and the ground takes it: a night of dead flyers under the wall hides the living
	const [sunk, setSunk] = useState(false), sinking = useSharedValue(1);
	const shotDown = !!end && end !== "gone" && !end.flees;
	useEffect(() => {
		if (!shotDown) return;
		sinking.value = withDelay(LIES_MS, withTiming(0, { duration: SINKS_MS, easing: Easing.in(Easing.quad) }));
		const over = setTimeout(() => setSunk(true), LIES_MS + SINKS_MS);
		return () => { clearTimeout(over); cancelAnimation(sinking); };
	}, [shotDown, sinking]);
	const down = end && end !== "gone" && !end.flees ? end : undefined, off = end && end !== "gone" && end.flees ? end : undefined;
	const style = useAnimatedStyle(() => {
		if (down) return { opacity: sinking.value, transform: [{ translateX: (down.x - MONSTER_SIZE / 2) * scale }, { translateY: -Math.max(0, down.h - down.sag) * (1 - (quiet ? 1 : fall.value)) * scale }, { scaleX: down.face }] };
		if (off) {
			const u = quiet ? 1 : fall.value, way = portal < off.x ? -1 : 1;
			return { opacity: Math.min(1, (1 - u) * 2.5), transform: [{ translateX: (off.x + way * 26 * u - MONSTER_SIZE / 2) * scale }, { translateY: -(off.h - off.sag * (1 - u) + 7 * u) * scale }, { scaleX: way }] };
		}
		if (!start.value) {
			const u = inbound.value;
			const x = portal + (hover - portal) * u;
			return { opacity: Math.min(1, u * 14), transform: [{ translateX: (x - MONSTER_SIZE / 2) * scale }, { translateY: -(3 + (FLOAT_H - 3) * Math.min(1, u * 3) + Math.sin(u * 60) * .6) * scale }, { scaleX: hover > portal ? 1 : -1 }] };
		}
		const at = floatAt(flight.value, clock.value);
		return { opacity: 1, transform: [{ translateX: (at.x - MONSTER_SIZE / 2) * scale }, { translateY: -(at.h - sagAt(flight.value, clock.value, holding) + (quiet ? 0 : Math.sin(clock.value / 130) * .35)) * scale }, { scaleX: at.face }] };
	});
	/** level over the wall, down on him, his hands out */
	const dives = useDerivedValue<number>(() => {
		const u = (clock.value - HOVER_MS) / (gripAt(flight.value) - HOVER_MS);
		return u < .45 ? 0 : u < .85 ? 1 : 2;
	});
	/** the last of the four pictures is the one on the ground */
	const falls = useDerivedValue(() => quiet || fall.value >= 1 ? 6 : Math.floor(fall.value * 3) * 2);
	const act = down ? "die" : holding ? "loot" : prey && !end ? "dive" : "walk";
	if (stage === "away" || end === "gone") return null;
	return <>
		{!sunk && <Animated.View {...siegeTag({ siegeHit: pulse.lit ? "yes" : undefined })} testID={down ? "camp-flyer-down" : "camp-flyer"} style={[styles.actor, foeBox(scale), { top: (GROUND - MONSTER_SIZE) * scale }, style]}>
			<FoeArt kind="flyer" act={act} scale={scale} frame={act === "die" ? falls : act === "dive" ? dives : frame} />
		</Animated.View>}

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
	const style = useAnimatedStyle(() => ({ transform: [{ translateY: -(quiet ? 0 : h * (1 - t.value)) * scale }] }));
	const w = sheet.w / (sheet.ppc ?? 6), tall = sheet.h / (sheet.ppc ?? 6);
	return <Animated.View testID="falling-villager" style={[styles.actor, { left: (x - w / 2) * scale, top: (GROUND - tall) * scale, width: w * scale, height: tall * scale, transformOrigin: "50% 100%" }, style]}>
		<SheetView sheet={sheet} scale={scale} frame={frame} />
	</Animated.View>;
}
