import { campNow, setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useFrameCallback, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import type { Sweep } from "@/constants/CampFoes";
import type { Assault, Front } from "@/constants/CampFront";
import type { PeopleSheet } from "@/constants/CampPeople";
import { squadPosition } from "@/constants/Frontier";
import { AEGIS_REACH, BREATH_BURNS, type Aegis } from "@/constants/MountPowers";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { GRID_CELL } from "@/constants/GridArt";
import { GROUND, SheetView, styles } from "./parts";

// The pictures come from scripts/powers_art.py.
const strip = (src: number, w: number, h: number, frames: number): PeopleSheet => ({ src, w, h, frames, ppc: GRID_CELL });
const DOME = strip(require("../../assets/camp/power-aegis.png"), 88, 61, 8);
const JET = strip(require("../../assets/camp/power-breath.png"), 114, 48, 4);
const BLAZE = strip(require("../../assets/camp/power-blaze.png"), 87, 36, 6);
const GLOOM = strip(require("../../assets/camp/power-gloom.png"), 88, 33, 6);

/** A strip that runs round and round; the middle of its foot at the place it is put. */
function Loop({ sheet, ms, scale, quiet, start = 0 }: { sheet: PeopleSheet; /** to a frame */ ms: number; scale: number; quiet: boolean; start?: number }) {
	const frame = useSharedValue(start % sheet.frames);
	useEffect(() => {
		if (quiet) return;
		frame.value = -.49;
		frame.value = withRepeat(withTiming(sheet.frames - .51, { duration: sheet.frames * ms, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(frame);
	}, [frame, quiet, sheet, ms]);
	return <View style={{ position: "absolute", left: -sheet.w / GRID_CELL / 2 * scale, top: -sheet.h / GRID_CELL * scale }}><SheetView full sheet={sheet} scale={scale} frame={frame} /></View>;
}

type Place = { scale: number; quiet: boolean };

/** One golden dome, up in a moment and gone when its time is over; `at` moves it. */
function Dome({ at, until, scale, quiet, testID }: Place & { at: () => number; until: number; testID?: string }) {
	const x = useSharedValue(at());
	const show = useSharedValue(quiet ? 1 : 0);
	useEffect(() => {
		const left = Math.max(0, until - campNow());
		if (!quiet) show.value = withTiming(1, { duration: 180 });
		const move = setInterval(() => { x.value = at(); }, 40);
		const fade = setTimeout(() => { if (!quiet) show.value = withTiming(0, { duration: 320 }); }, Math.max(0, left - 320));
		return () => { clearInterval(move); clearTimeout(fade); cancelAnimation(show); };
	}, [until]);
	const style = useAnimatedStyle(() => ({ opacity: show.value, transform: [{ translateX: x.value * scale }] }));
	return <Animated.View testID={testID} {...siegeTag({ siege: "front" })} style={[styles.actor, { width: 0, height: 0, top: GROUND * scale }, style]}>
		<Loop sheet={DOME} ms={120} scale={scale} quiet={quiet} />
	</Animated.View>;
}

/** cells between two domes that do not run into one another */
const DOME_APART = 11;
/** The shield of the fire horse: over the rider, and one more over the men he saves when they stand apart from him. */
function Shield({ aegis, heroX, walls, order, ...place }: Place & { aegis: Aegis; heroX: SharedValue<number>; walls: { west: number; east: number }; order?: Assault }) {
	const gate = ([[walls.west, 1], [walls.east, -1]] as const).find(([x]) => Math.abs(x - aegis.x) <= AEGIS_REACH);
	const post = gate && gate[0] + gate[1] * 9;
	const squad = aegis.squad && order ? order : undefined;
	return <>
		<Dome testID="aegis-rider" at={() => heroX.value} until={aegis.until} {...place} />
		{squad ? <Dome testID="aegis-squad" at={() => squadPosition(squad, campNow())} until={aegis.until} {...place} />
			: post !== undefined && Math.abs(post - aegis.x) > DOME_APART && <Dome testID="aegis-gate" at={() => post} until={aegis.until} {...place} />}
	</>;
}

/** The breath of the crocodile: a jet out of his mouth, and the ground it has passed over goes on burning. */
function Breath({ sweep, scale, quiet }: Place & { sweep: Sweep }) {
	const way = sweep.to > sweep.x ? 1 : -1, long = Math.abs(sweep.to - sweep.x);
	const [stage, setStage] = React.useState<"jet" | "burn" | "out">("jet");
	const grow = useSharedValue(quiet ? 1 : .35), left = useSharedValue(1);
	useEffect(() => {
		if (!quiet) grow.value = withTiming(1, { duration: sweep.ms * .6, easing: Easing.out(Easing.quad) });
		const burn = setTimeout(() => setStage("burn"), sweep.ms + 260);
		const low = setTimeout(() => { left.value = withTiming(0, { duration: 700 }); }, sweep.ms + BREATH_BURNS - 700);
		const out = setTimeout(() => setStage("out"), sweep.ms + BREATH_BURNS);
		return () => { [burn, low, out].forEach(clearTimeout); cancelAnimation(grow); cancelAnimation(left); };
	}, []);
	const jet = useAnimatedStyle(() => ({ transform: [{ scaleX: way * grow.value }, { scaleY: .5 + grow.value / 2 }] }));
	const fire = useAnimatedStyle(() => ({ opacity: left.value }));
	if (stage === "out") return null;
	const patches = Math.max(1, Math.round(long / 9)), step = long / patches;
	return <>
		<Animated.View testID="breath-fire" {...siegeTag({ siege: "fire" })} style={[styles.actor, { width: 0, height: 0, left: sweep.x * scale, top: GROUND * scale }, fire]}>
			{Array.from({ length: patches }, (_, i) => <Patch key={i} at={way * (i + .5) * step} after={sweep.ms * (i + .5) / patches} index={i} scale={scale} quiet={quiet} />)}
		</Animated.View>
		{stage === "jet" && <Animated.View testID="breath-jet" {...siegeTag({ siege: "front", siegeLight: "blaze" })}
			style={[styles.actor, { left: sweep.x * scale, top: (GROUND - 6.1) * scale, width: JET.w / GRID_CELL * scale, height: JET.h / GRID_CELL * scale, transformOrigin: "0% 50%" }, jet]}>
			<View style={{ position: "absolute", left: JET.w / GRID_CELL / 2 * scale, top: JET.h / GRID_CELL * scale }}><Loop sheet={JET} ms={70} scale={scale} quiet={quiet} /></View>
		</Animated.View>}
	</>;
}
function Patch({ at, after, index, scale, quiet }: Place & { at: number; after: number; index: number }) {
	const [lit, light] = React.useState(quiet);
	useEffect(() => {
		const timer = setTimeout(() => light(true), after);
		return () => clearTimeout(timer);
	}, []);
	return lit ? <View {...siegeTag({ siege: "fire", siegeLight: "blaze" })} style={{ position: "absolute", left: at * scale, top: .3 * scale }}><Loop sheet={BLAZE} ms={85 + index * 7} scale={scale} quiet={quiet} start={index * 2} /></View> : null;
}

/** The mist that creeps about the feet of the bone horse. */
function Mist({ heroX, scale, quiet }: Place & { heroX: SharedValue<number> }) {
	const style = useAnimatedStyle(() => ({ transform: [{ translateX: heroX.value * scale }] }));
	return <Animated.View testID="bone-gloom" {...siegeTag({ siege: "units" })} style={[styles.actor, { width: 0, height: 0, top: (GROUND + .4) * scale, opacity: .7 }, style]}>
		<Loop sheet={GLOOM} ms={150} scale={scale} quiet={quiet} />
	</Animated.View>;
}

/** Everything the powers of the ridden mount show in the world. */
export function MountPowers({ mount, dark, aegis, breath, heroX, gallop, walls, front, ...place }: Place & {
	mount: string; /** night, or a raid is on */ dark: boolean; aegis: Aegis | null; breath: Sweep | null; heroX: SharedValue<number>; gallop: SharedValue<number>;
	walls: { west: number; east: number }; front?: Front;
}) {
	const way = useSharedValue<1 | -1>(1), last = useSharedValue(heroX.value);
	const sparks = mount === "fire" && !place.quiet;
	useFrameCallback(() => {
		const dx = heroX.value - last.value;
		last.value = heroX.value;
		if (Math.abs(dx) > .002) way.value = dx > 0 ? 1 : -1;
	}, sparks);
	useEffect(() => {
		if (!sparks) return;
		const strike = setInterval(() => { if (gallop.value > 0) emitFx({ t: "hoofFire", x: heroX.value, dir: way.value }); }, 80);
		return () => clearInterval(strike);
	}, [sparks, gallop, heroX, way]);
	return <>
		{mount === "bone" && dark && <Mist heroX={heroX} {...place} />}
		{breath && <Breath key={breath.id} sweep={breath} {...place} />}
		{aegis && <Shield key={aegis.id} aegis={aegis} order={front?.assault} {...{ heroX, walls }} {...place} />}
	</>;
}
