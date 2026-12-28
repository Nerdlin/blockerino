import { campNow, setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import React, { useEffect } from "react";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { SITE } from "@/constants/CampLayout";
import { GRID, GRID_CELL } from "@/constants/GridArt";
import { between, FLIGHT_CELLS, FLIGHT_HIGH, FLIGHT_MS, HARE, HIDE_MS, hopAt, HOP_CELLS, HOP_HIGH, HOP_MS, hopsTo, HUNT_FROM, HUNT_HOPS, HUNT_IN_MS, HUNT_REST_MS, HUNT_WAIT_MS, outing, SCARE, SIT_MS, type Hop } from "@/constants/Hare";
import type { Season } from "@/siege-engine/scenery";
import { siegeTag } from "@/siege-engine/tag";
import { Arrow } from "./arrow";
import { type CoinDrop, Litter } from "./drops";
import { GROUND, PIXELATED, seeded, styles } from "./parts";
import { type Prowl, useProwl } from "./people";
import { Spot } from "./Spot";

const HARE_SNAP = 2.6;
/** He sits so many pixels above the roots of the grass, or it would hide his feet and his tail. */
const LIFT = 2;
/** The king on his horse, for one who is afraid of the noise. */
type Rider = { heroX: SharedValue<number>; gallop: SharedValue<number> };

/** One hare: where he is, and the hops and looks he is told to make. A new order puts an end to the last. */
function useHare(start: number, facing: 1 | -1, inside: boolean) {
	const hop = useSharedValue<Hop>({ from: start, to: start, high: 0 }), t = useSharedValue(1), pose = useSharedValue<number>(HARE.sits), way = useSharedValue<number>(facing);
	const [seen, show] = React.useState(!inside);
	const timer = React.useRef<number | undefined>(undefined);
	/** the same as told to the screen, which hears of it a frame later */
	const told = React.useRef({ hop: hop.value, out: !inside, lands: 0 });
	const [act] = React.useState(() => {
		const later = (ms: number, then: () => void) => { clearTimeout(timer.current); timer.current = setTimeout(then, ms); };
		const x = () => hopAt(told.current.hop, t.value).x;
		/** through every place in turn, `rest` ms on each; frightened he stops nowhere */
		const go = (places: readonly number[], frightened: boolean, rest: number, then: () => void) => {
			if (!places.length) { then(); return; }
			// nobody turns round in the air: he lands first
			const air = told.current.lands - campNow();
			if (air > 0) { later(air, () => go(places, frightened, rest, then)); return; }
			const from = x(), [to, ...more] = places, ms = frightened ? FLIGHT_MS : HOP_MS;
			show(told.current.out = true);
			pose.value = HARE.sits;
			if (Math.abs(to - from) > .01) way.value = to < from ? -1 : 1;
			hop.value = told.current.hop = { from, to, high: frightened ? FLIGHT_HIGH : HOP_HIGH };
			told.current.lands = campNow() + ms;
			t.value = 0;
			t.value = withTiming(1, { duration: ms, easing: Easing.linear });
			later(ms + 20, () => { if (more.length && rest) sit(rest, places.length, () => go(more, frightened, rest, then)); else go(more, frightened, rest, then); });
		};
		/** he looks round with his ears up, or has a bite of the grass */
		const sit = (ms: number, mood: number, then: () => void) => {
			const looks = mood % 2 ? [HARE.sits, HARE.earsBack, HARE.sits, HARE.sits] : [HARE.sits, HARE.nibbles, HARE.crouches, HARE.nibbles], until = campNow() + ms;
			const look = (i: number) => {
				const left = until - campNow();
				if (left <= 0) { then(); return; }
				pose.value = looks[i % looks.length];
				later(Math.min(left, i ? 260 : 340), () => look(i + 1));
			};
			look(0);
		};
		return { x, go, sit, later, hide: () => show(told.current.out = false), out: () => told.current.out, stop: () => { clearTimeout(timer.current); cancelAnimation(t); } };
	});
	useEffect(() => act.stop, [act]);
	return { act, body: { hop, t, pose, way, seen } };
}

function Body({ seen, ...body }: ReturnType<typeof useHare>["body"] & { scale: number; testID: string }) {
	return seen ? <Seen {...body} /> : null;
}
function Seen({ hop, t, pose, way, scale, testID }: Omit<ReturnType<typeof useHare>["body"], "seen"> & { scale: number; testID: string }) {
	const { src, w, h } = GRID.hare!, k = scale / GRID_CELL;
	const place = useAnimatedStyle(() => {
		const { x, up } = hopAt(hop.value, t.value);
		return { transform: [{ translateX: Math.round(x * GRID_CELL - w / 2) * k }, { translateY: -Math.round(up * GRID_CELL) * k }, { scaleX: way.value }] };
	});
	const frame = useAnimatedStyle(() => ({ transform: [{ translateX: -(t.value < 1 ? hopAt(hop.value, t.value).frame : pose.value) * w * k }] }));
	return <Animated.View testID={testID} pointerEvents="none" {...siegeTag({ siege: "back" })} style={[styles.actor, { top: GROUND * scale - (h + LIFT) * k, width: w * k, height: h * k, overflow: "hidden" }, place]}>
		<Animated.Image source={src} resizeMode="stretch" style={[{ position: "absolute", left: 0, top: 0, width: w * HARE.frames * k, height: h * k }, PIXELATED, frame]} />
	</Animated.View>;
}

/** Calls `flee` when the rider comes by at a gallop. */
function useFright(rider: Rider | undefined, at: () => number, reach: number, flee: () => void) {
	const now = React.useRef({ at, flee });
	now.current = { at, flee };
	const near = React.useCallback(() => !!rider && rider.gallop.value > 0 && Math.abs(rider.heroX.value - now.current.at()) < reach, [rider?.heroX, rider?.gallop, reach]);
	useEffect(() => {
		if (!rider) return;
		const ears = setInterval(() => { if (near()) now.current.flee(); }, 80);
		return () => clearInterval(ears);
	}, [near, !rider]);
	return near;
}

/** A hare at home: out of his tuft, one to three hops over the clearing, a bite, and back again. The noise of a gallop sends him in at once. */
function Nibbler({ stay, den, way, scale, prey, rider }: { /** else he goes home and is not seen */ stay: boolean; den: number; way: 1 | -1; scale: number; prey?: Prowl; rider?: Rider }) {
	const { act, body } = useHare(den, way, true);
	const turn = React.useRef(0), fleeing = React.useRef(false);
	const chance = () => seeded(den, 5 + turn.current++);
	const life = React.useRef({ out: () => {}, home: (_: boolean) => {} });
	life.current.home = (frightened) => act.go(hopsTo(act.x(), den, frightened ? FLIGHT_CELLS : HOP_CELLS), frightened, 0, () => {
		act.hide();
		act.later(between(HIDE_MS, chance()), () => life.current.out());
	});
	const staying = React.useRef(stay);
	staying.current = stay;
	life.current.out = () => {
		if (!staying.current) return;
		// not while he can still hear him
		if (loud()) { act.later(700, () => life.current.out()); return; }
		fleeing.current = false;
		const stop = (left: number) => act.sit(between(SIT_MS, chance()), turn.current, () => {
			if (!left) { life.current.home(false); return; }
			const goal = outing(den, way, chance()).at(-1)!;
			act.go(hopsTo(act.x(), goal, HOP_CELLS), false, between(SIT_MS, chance()), () => stop(left - 1));
		});
		act.go(outing(den, way, chance()), false, between(SIT_MS, chance()), () => stop(2));
	};
	const loud = useFright(rider, () => (act.out() ? act.x() : den), prey ? HARE_SNAP + 1.5 : SCARE, () => {
		if (fleeing.current || !act.out()) return;
		fleeing.current = true;
		life.current.home(true);
	});
	// in his tuft nobody gets him
	useProwl(prey, () => (act.out() ? act.x() : NaN), den, HARE_SNAP);
	useEffect(() => {
		if (stay) { if (!act.out()) act.later(300 + chance() * 1500, () => life.current.out()); }
		else if (act.out() && !fleeing.current) { fleeing.current = true; life.current.home(true); }
	}, [act, stay]);
	return <Body testID="meadow-hare" {...body} scale={scale} />;
}

/** The tall grass of a clearing, and the hare that lives in it. The grass comes back on a cleared plot. */
export function Meadow({ x, since, scale, season, hare = false, gone = false, prey, rider, dens = [-5.6, 5.6] }: { x: number; since: number; scale: number; season: Season; /** he may be out */ hare?: boolean; /** there is none today */ gone?: boolean; prey?: Prowl; rider?: Rider; /** where the tufts are, cells from `x` */ dens?: readonly number[] }) {
	const [growth, grow] = React.useState(() => Math.min(4, Math.floor((campNow() - since) / 1800)));
	useEffect(() => {
		if (growth >= 4) return;
		const timer = setTimeout(() => grow(growth + 1), 1800);
		return () => clearTimeout(timer);
	}, [growth]);
	return <>
		{/* before the tufts, so that he comes out from behind the grass */}
		{!gone && growth >= 4 && <Nibbler stay={hare} den={x + dens[0]} way={dens[0] < 0 ? 1 : -1} scale={scale} prey={prey} rider={rider} />}
		{dens.map((dx, i) => growth > i * 2 + 1 && <Spot key={dx} testID="camp-tuft" name="tuft" frame={i} season={season} x={x + dx} scale={scale} tag={siegeTag({ siege: "back", siegeWind: "bush" })} />)}
	</>;
}

/** The hare hops in; he is shot once the archer has walked up to him. A gallop past sends him back into the grass, and he comes out anew. */
export function Hunt({ patch, ready, onHit, onDone, rider, ...drops }: Omit<React.ComponentProps<typeof CoinDrop>, "x"> & { patch: number; onHit?: (x: number) => void; /** the archer stands at his mark */ ready: boolean; onDone: () => void; rider?: Rider }) {
	const { scale, quiet } = drops;
	const [phase, setPhase] = React.useState<"track" | "aim" | "hit">("track");
	const dir = patch > SITE.keep ? 1 : -1, hunter = patch - dir * 11, tuft = patch + HUNT_FROM;
	const { act, body } = useHare(quiet ? patch : tuft, -1, !quiet);
	const done = React.useRef(onDone);
	done.current = onDone;
	/** when he came out; none while he hides */
	const [born, setBorn] = React.useState<number | undefined>(() => campNow());
	const loud = useFright(quiet ? undefined : rider, act.x, SCARE, () => { if (phase === "track" && act.out()) setBorn(undefined); });
	useEffect(() => {
		if (quiet) return;
		if (born === undefined) {
			act.go(hopsTo(act.x(), tuft, FLIGHT_CELLS), true, 0, () => {
				act.hide();
				const listen = () => { if (loud()) act.later(700, listen); else setBorn(campNow()); };
				act.later(HIDE_MS[0], listen);
			});
			return;
		}
		const nibble = () => act.sit(1400, 2, () => act.sit(700, 1, nibble));
		act.later(HUNT_WAIT_MS, () => act.go(Array.from({ length: HUNT_HOPS }, (_, i) => tuft + (patch - tuft) * (i + 1) / HUNT_HOPS), false, HUNT_REST_MS, nibble));
	}, [act, born, quiet, patch, tuft]);
	// the draw, the hit and the time his coin lies there, counted from the moment both are in place
	useEffect(() => {
		if (!ready || born === undefined) return;
		const wait = Math.max(0, born + HUNT_IN_MS + 600 - campNow());
		const timers = [setTimeout(() => setPhase("aim"), wait), setTimeout(() => { setPhase("hit"); onHit?.(patch); }, wait + 1700), setTimeout(() => done.current(), wait + 4300)];
		return () => timers.forEach(clearTimeout);
	}, [ready, born]);
	return <>
		{phase === "aim" && !quiet && <Arrow fromX={hunter} target={patch + dir} targetRow={GROUND - .6} row={GROUND - 2.3} dir={dir} delay={1050} scale={scale} />}
		{phase === "hit" ? <Litter {...drops} x={patch} /> : <Body testID="camp-hare" {...body} scale={scale} />}
	</>;
}
