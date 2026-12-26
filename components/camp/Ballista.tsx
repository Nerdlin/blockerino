import { campNow, setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import React, { useContext, useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { boltAt, FoesContext, placesOf, type Sweep } from "@/constants/CampFoes";
import type { PeopleSheet } from "@/constants/CampPeople";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { GROUND, HAMMER_SWING, SheetView, styles } from "./parts";
import { SpotArt, spotSize } from "./Spot";

/** From the first look at the enemy to the first bolt, and the winding of the string after each. */
const AIM_MS = 900, WIND_MS = 2900;
/** Half of the platform of a tower, cells; the engine keeps within it but for the nose of its bolt. */
const HALF = 2.3, SMALL = 1;
/** Cells a bolt crosses in a second, and how far the man on the tower sees. */
const BOLT_SPEED = 95, REACH = 96;

/**
 * The heavy ballista of the hermit on the great tower. A builder serves it: he winds, it turns to the side where the raiders
 * stand thickest and looses a bolt that goes through several of them. The bolt itself is a `Sweep`: each raider feels it when it comes.
 */
export function Ballista({ x, row, rail = null, battle, sheet, season, scale, quiet, loose, delay = 0 }: {
	/** so that two of them never shoot in the same moment */ delay?: number;
	x: number; /** the platform */ row: number; /** under a roof: what is below the rail is hidden, and there is no room for the man */ rail?: number | null; battle: boolean; sheet: PeopleSheet; season: React.ComponentProps<typeof SpotArt>["season"]; scale: number; quiet: boolean; loose: (sweep: Sweep) => void;
}) {
	const foes = useContext(FoesContext);
	const [way, setWay] = React.useState<1 | -1>(-1);
	const [state, setState] = React.useState<"ready" | "loosed" | "winding">("ready");
	const [bolt, setBolt] = React.useState<Sweep>();
	const fire = React.useRef(loose);
	fire.current = loose;
	const nose = row - 2.4;
	useEffect(() => {
		if (!battle || !foes) return;
		let next = campNow() + AIM_MS + delay;
		const timers: number[] = [];
		const watch = setInterval(() => {
			const now = campNow();
			if (now < next) return;
			const to = boltAt(x, placesOf(foes).flatMap(at => at ?? []), REACH);
			if (to === null) return;
			next = now + WIND_MS;
			const sweep: Sweep = { id: now + x / 1000, kind: "bolt", x, to, ms: Math.round(Math.abs(to - x) / BOLT_SPEED * 1000) };
			setWay(to > x ? 1 : -1);
			setState("loosed");
			if (!quiet) setBolt(sweep);
			emitFx({ t: "bolt", x, toX: to, flightMs: sweep.ms });
			fire.current(sweep);
			timers.push(setTimeout(() => setBolt(undefined), sweep.ms + 400), setTimeout(() => setState("winding"), 500), setTimeout(() => setState("ready"), WIND_MS - 250));
		}, 120);
		return () => { clearInterval(watch); timers.forEach(clearTimeout); setBolt(undefined); setState("ready"); };
	}, [battle, foes, x, quiet, delay]);
	const { w, h } = spotSize("ballista");
	const t = useSharedValue(0);
	const winding = state === "winding" && !quiet;
	const swing = winding ? HAMMER_SWING : sheet;
	useEffect(() => {
		t.value = 0;
		if (winding) t.value = withRepeat(withTiming(swing.frames - .01, { duration: 620, easing: Easing.linear }), -1, true);
		return () => cancelAnimation(t);
	}, [winding, t, swing.frames]);
	const ppc = swing.ppc ?? 6;
	return <>
		<View testID="camp-ballista" pointerEvents="none" {...siegeTag({ siege: "units", siegeGlow: "yes" })} style={[styles.actor, { left: x * scale, top: 0, width: 0, height: 0 }]}>
			<View style={{ position: "absolute", left: -4 * scale, top: 0, width: 8 * scale, height: (rail ?? row) * scale, overflow: "hidden", transform: [{ scaleX: way }] }}>
				{/* the builder who serves it stands on the same platform, behind the string */}
				{rail === null && <View testID="ballista-builder" style={{ position: "absolute", left: (4 - HALF + .7 - swing.w / ppc / 2) * scale, top: (row - swing.h / ppc) * scale }}><SheetView sheet={swing} scale={scale} frame={t} /></View>}
				<View style={{ position: "absolute", left: (4 + HALF + .2 - w * SMALL) * scale, top: (row - h * SMALL) * scale }}><SpotArt name="ballista" season={season} frame={state === "ready" ? 0 : state === "loosed" ? 1 : 2} k={scale / 6 * SMALL} /></View>
			</View>
		</View>
		{bolt && <Bolt key={bolt.id} sweep={bolt} row={nose} scale={scale} />}
	</>;
}

/** Flat from the tower down to the road; what is left of its way it goes a hand above the grass, and sticks there. */
function Bolt({ sweep, row, scale }: { sweep: Sweep; row: number; scale: number }) {
	const u = useSharedValue(0);
	useEffect(() => {
		u.value = withTiming(1, { duration: sweep.ms, easing: Easing.linear });
		return () => cancelAnimation(u);
	}, [u, sweep.ms]);
	const { w, h } = spotSize("bolt");
	const dx = sweep.to - sweep.x, way = Math.sign(dx), low = GROUND - 2 - row, down = .72;
	const tilt = Math.atan2(low, Math.abs(dx) * down) * 180 / Math.PI;
	const fly = useAnimatedStyle(() => {
		const v = Math.min(1, u.value / down);
		return { transform: [{ translateX: (sweep.x + dx * u.value - w / 2) * scale }, { translateY: (row + low * v - h / 2) * scale }, { scaleX: way }, { rotate: (v < 1 ? tilt : 3) + "deg" }] };
	});
	return <Animated.View testID="ballista-bolt" pointerEvents="none" {...siegeTag({ siege: "front" })} style={[styles.actor, { width: w * scale, height: h * scale }, fly]}><SpotArt name="bolt" k={scale / 6} /></Animated.View>;
}
