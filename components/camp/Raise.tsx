import { campNow, setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import type { Season } from "@/siege-engine/scenery";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { GROUND } from "./parts";
import { SpotArt } from "./Spot";

/** True from the hour `at` on (ms, as Date.now); looked at again when it strikes. */
export function usePast(at: number | undefined) {
	const [past, setPast] = useState(() => at !== undefined && campNow() >= at);
	useEffect(() => {
		const left = at === undefined ? Infinity : at - campNow();
		setPast(left <= 0);
		if (left <= 0 || left === Infinity) return;
		const strike = setTimeout(() => setPast(true), left);
		return () => clearTimeout(strike);
	}, [at]);
	return past;
}

/** A bay of the scaffold is four cells square. */
const BAY = 4;
/** How much of a building stands after each step of the work. */
export const RAISED = [0, .38, .72] as const;
/** The step the work is on `age` ms after its first blow, of `ms` in all. */
export const raisedStep = (age: number, ms: number) => age < ms * .25 ? 0 : age < ms * .62 ? 1 : 2;

/** The builders' scaffold: bays side by side and on each other, as wide and high as what is being built. */
export function Scaffold({ x, w, h, scale, season, testID }: { x: number; w: number; h: number; scale: number; season?: Season; testID?: string }) {
	const cols = Math.max(1, Math.round(w / BAY)), rows = Math.max(1, Math.ceil(h / BAY - .3)), k = scale / 6;
	return <View testID={testID} pointerEvents="none" {...siegeTag({ siege: "build", siegeCold: "no" })} style={{ position: "absolute", left: (x - cols * BAY / 2) * scale, top: (GROUND - rows * BAY) * scale, width: cols * BAY * scale, height: rows * BAY * scale }}>
		{Array.from({ length: cols * rows }, (_, i) => <View key={i} style={{ position: "absolute", left: (i % cols) * BAY * scale, top: Math.floor(i / cols) * BAY * scale }}>
			<SpotArt name="scaffold" season={season} k={k} flip={(i + Math.floor(i / cols)) % 2 === 1} />
		</View>)}
	</View>;
}

/**
 * What is being built rises from the ground in steps, `h` cells high in the end; every step throws up dust. `start` is the first
 * blow of the hammer, `ms` the length of the work. The children keep their places in the world.
 */
export function Raise({ x, w, h, start, ms, scale, quiet, least = 0, children }: { x: number; w: number; h: number; start: number; ms: number; /** what stands from the first: something was here before */ least?: number; scale: number; quiet: boolean; children: React.ReactNode }) {
	const [step, setStep] = useState(() => raisedStep(campNow() - start, ms));
	useEffect(() => {
		const timers = [.25, .62].map((part, i) => [start + ms * part - campNow(), i + 1] as const).filter(([left]) => left > 0)
			.map(([left, next]) => setTimeout(() => { setStep(next); if (!quiet) emitFx({ t: "raise", x, w: w * .7 }); }, left));
		// a hair before the scaffold is taken away together with this
		const over = start + ms - campNow() - 40;
		if (over > 0 && !quiet) timers.push(setTimeout(() => emitFx({ t: "built", x }), over));
		return () => timers.forEach(clearTimeout);
	}, [start, ms, x, w, quiet]);
	const part = Math.max(least, RAISED[step]);
	if (!part) return null;
	const left = (x - w) * scale, top = (GROUND - h * part) * scale;
	return <View testID="camp-raising" pointerEvents="none" style={{ position: "absolute", left, top, width: 2 * w * scale, height: h * part * scale, overflow: "hidden" }}>
		<View style={{ position: "absolute", left: -left, top: -top, width: 1, height: 1 }}>{children}</View>
	</View>;
}
