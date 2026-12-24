import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Animated, { Easing, cancelAnimation, runOnJS, useAnimatedStyle, useFrameCallback, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { ghostSpot, LESSON_X, type Lesson } from "@/constants/Mentor";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { GROUND } from "./parts";
import { Sprite, SpriteLoop } from "./Sprite";

/** Cells from the grass to the hem of his robe, and his height. */
const LIFT = .7, SIZE = .75, TALL = 8 * SIZE, WIDE = 34 / 6 * SIZE;

/**
 * The spirit of the old king: he floats ahead of the rider to the place of the next lesson and waits there, a small arrow over
 * what he means. When all is taught he thins out into the air.
 */
export function Ghost({ step, heroX, scale, quiet, gone }: { step: Lesson | "bye"; heroX: SharedValue<number>; scale: number; quiet: boolean; /** he has said goodbye and is no more to be seen */ gone: () => void }) {
	const x = useSharedValue(heroX.value + 9);
	const bob = useSharedValue(0);
	const seen = useSharedValue(0);
	const target = step === "bye" ? undefined : LESSON_X[step];
	const [pose, setPose] = useState({ leads: false, dir: 1 });
	const last = useSharedValue(0);
	useEffect(() => {
		if (!quiet) bob.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(bob);
	}, [bob, quiet]);
	useEffect(() => {
		if (step !== "bye") { seen.value = withTiming(1, { duration: quiet ? 0 : 1400 }); return; }
		// long enough to read his last words
		const fade = setTimeout(() => { seen.value = withTiming(0, { duration: quiet ? 0 : 1800 }); }, 4200);
		const over = setTimeout(gone, 6200);
		return () => { clearTimeout(fade); clearTimeout(over); };
	}, [step === "bye", quiet]);
	useEffect(() => { if (step !== "fire") emitFx({ t: "coinSlot", x: x.value, row: 16, n: 3 }); }, [step]);
	useFrameCallback((frame) => {
		const at = target === undefined ? { x: heroX.value + 7, leads: false } : ghostSpot(heroX.value, target);
		const dt = Math.min(100, frame.timeSincePreviousFrame ?? 16) / 1000;
		x.value = quiet ? at.x : x.value + (at.x - x.value) * Math.min(1, dt * 2.6);
		// he looks where he leads; waiting, he looks at the rider
		const dir = at.leads ? Math.sign((target ?? 0) - heroX.value) : heroX.value >= x.value ? 1 : -1;
		const key = (at.leads ? 2 : 1) * dir;
		if (key !== last.value) {
			last.value = key;
			runOnJS(setPose)({ leads: at.leads, dir });
		}
	});
	const float = useAnimatedStyle(() => ({
		opacity: .74 * seen.value,
		transform: [{ translateX: (x.value - WIDE / 2) * scale }, { translateY: (GROUND - LIFT - TALL - .5 * Math.sin(bob.value * Math.PI * 2) - 3 * (1 - seen.value)) * scale }],
	}));
	const arrow = useAnimatedStyle(() => ({ transform: [{ translateY: (Math.abs(Math.sin(bob.value * Math.PI * 4)) * -.7) * scale }] }));
	const k = scale / 6, g = k * SIZE;
	return <>
		<Animated.View testID="ghost-mentor" pointerEvents="none" {...siegeTag({ siege: "hero", siegeLight: "gem" })} style={[{ position: "absolute", left: 0, top: 0 }, float]}>
			{quiet ? <Sprite name="ghost" frame={pose.leads ? 9 : 0} k={g} flip={pose.dir < 0} />
				: pose.leads ? <SpriteLoop name="ghost" from={8} count={4} ms={170} k={g} flip={pose.dir < 0} /> : <SpriteLoop name="ghost" count={8} ms={150} k={g} flip={pose.dir < 0} />}
		</Animated.View>
		{target !== undefined && <Animated.View testID="ghost-target" pointerEvents="none" {...siegeTag({ siege: "front" })} style={[{ position: "absolute", left: (target - 1.17) * scale, top: 12.4 * scale }, arrow]}>
			{/* a golden arrow, dark around the edge */}
			{ARROW.map(([from, to], row) => <React.Fragment key={row}>
				<View style={{ position: "absolute", left: from * k, top: row * k, width: (to - from) * k, height: k, backgroundColor: "#3A2130" }} />
				{to - from > 2 && row > 0 && <View style={{ position: "absolute", left: (from + 1) * k, top: row * k, width: (to - from - 2) * k, height: k, backgroundColor: row < 4 ? "#FFE58A" : "#F4B73B" }} />}
			</React.Fragment>)}
		</Animated.View>}
	</>;
}
const ARROW = [[4, 10], [4, 10], [4, 10], [4, 10], [0, 14], [1, 13], [2, 12], [3, 11], [4, 10], [5, 9], [6, 8]] as const;

/** What he says, on the glass and not in the world: it is to be read on a phone too. */
export function GhostWords({ text, big }: { text: string; big: boolean }) {
	return <View testID="ghost-words" pointerEvents="none" style={{ position: "absolute", top: big ? 58 : 38, ...(big ? { alignSelf: "center" as const, maxWidth: 520 } : { left: 8, right: 118 }), flexDirection: "row", alignItems: "center", gap: 8,
		backgroundColor: "#141B34E8", borderColor: "#8FC3FF", borderWidth: 1, borderRadius: 8, paddingHorizontal: big ? 12 : 8, paddingVertical: big ? 6 : 3 }}>
		<Sprite name="ghost" k={big ? 1 : .55} />
		<Text style={{ color: "#DCEBFF", flexShrink: 1, fontSize: big ? 15 : 10.5, lineHeight: big ? 20 : 13 }}>{text}</Text>
	</View>;
}
