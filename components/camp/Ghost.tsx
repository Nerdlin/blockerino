import { setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Animated, { Easing, cancelAnimation, runOnJS, useAnimatedStyle, useFrameCallback, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { ghostSpot, LESSON_X, type Lesson } from "@/constants/Mentor";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { GROUND } from "./parts";
import { CoinArt } from "./drops";
import { Sprite, SpriteLoop } from "./Sprite";
import { CAMPAIGN } from "@/constants/CampaignArt";

/** Cells from the grass to the hem of his robe, and his height. */
const LIFT = .7, SIZE = 1, TALL = 6 * SIZE, WIDE = CAMPAIGN.ghost.w / CAMPAIGN.ghost.cell * SIZE;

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
	const k = scale / 6, g = scale / CAMPAIGN.ghost.cell * SIZE;
	return <>
		<Animated.View testID="ghost-mentor" pointerEvents="none" {...siegeTag({ siege: "hero", siegeLight: "gem" })} style={[{ position: "absolute", left: 0, top: 0 }, float]}>
			{quiet ? <Sprite name="ghost" frame={pose.leads ? 9 : 0} k={g} flip={pose.dir < 0} />
				: pose.leads ? <SpriteLoop name="ghost" from={8} count={4} ms={170} k={g} flip={pose.dir < 0} /> : <SpriteLoop name="ghost" count={8} ms={150} k={g} flip={pose.dir < 0} />}
		</Animated.View>
		{target !== undefined && <Animated.View testID="ghost-target" pointerEvents="none" {...siegeTag({ siege: "ui" })} style={[{ position: "absolute", left: (target - 1.17) * scale, top: 12.4 * scale }, arrow]}>
			{/* a golden arrow, dark around the edge */}
			{ARROW.map(([from, to], row) => <React.Fragment key={row}>
				<View style={{ position: "absolute", left: from * k, top: row * k, width: (to - from) * k, height: k, backgroundColor: "#3A2130" }} />
				{to - from > 2 && row > 0 && <View style={{ position: "absolute", left: (from + 1) * k, top: row * k, width: (to - from - 2) * k, height: k, backgroundColor: row < 4 ? "#FFE58A" : "#F4B73B" }} />}
			</React.Fragment>)}
		</Animated.View>}
	</>;
}
const ARROW = [[4, 10], [4, 10], [4, 10], [4, 10], [0, 14], [1, 13], [2, 12], [3, 11], [4, 10], [5, 9], [6, 8]] as const;

/** One word of his: it rides the wave a little after the one before it, and lights up as the wave goes by. */
function Word({ text, order, size, clock }: { text: string; order: number; size: number; clock: SharedValue<number> }) {
	const wave = useAnimatedStyle(() => {
		const phase = clock.value * Math.PI * 2 - order * .7;
		// whole steps: the letters are pixels, and move by pixels
		return { opacity: .86 + .14 * Math.max(0, Math.sin(phase)), transform: [{ translateY: Math.round(Math.sin(phase) * size * .09) }] };
	});
	return <Animated.View style={wave}>
		<Text style={{ fontFamily: "Silkscreen", color: "#F4F8FF", fontSize: size, lineHeight: Math.round(size * 1.35), textShadowColor: "#0C1428", textShadowOffset: { width: 0, height: Math.max(1, Math.round(size / 11)) }, textShadowRadius: 4 }}>{text}</Text>
	</Animated.View>;
}

/**
 * What he says stands in the sky itself, over the place he means: thin letters that sway and glimmer, and under them a small
 * sign: a coin where something is to be paid, an arrow where there is a way to go. No box, and nothing behind it is hidden.
 */
export function GhostWords({ text, big, step, targetX, hushed = 0, heroX, width, scale, top, quiet, small = false, mirrored = false }: {
	/** a quiet line in small letters */ small?: boolean; /** its picture in the water */ mirrored?: boolean;
	/** he says nothing to a rider so near the target, cells */ hushed?: number;
	text: string; big: boolean; step: Lesson | "bye"; /** explicit world X to point toward instead of LESSON_X[step] */ targetX?: number; heroX: SharedValue<number>; width: number; scale: number; /** from the top of the scene, pixels */ top: number; quiet: boolean;
}) {
	const target = targetX ?? (step === "bye" ? undefined : LESSON_X[step]);
	const clock = useSharedValue(.25);
	useEffect(() => {
		if (!quiet) clock.value = withRepeat(withTiming(1.25, { duration: 3400, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(clock);
	}, [clock, quiet]);
	const wayTo = () => target === undefined || Math.abs(target - heroX.value) < 14 ? 0 : Math.sign(target - heroX.value);
	const [way, setWay] = useState(wayTo);
	const arrived = () => hushed > 0 && target !== undefined && Math.abs(target - heroX.value) < hushed;
	const [silent, setSilent] = useState(arrived);
	useEffect(() => {
		const say = () => { setWay(wayTo()); setSilent(arrived()); };
		say();
		const look = setInterval(say, 300);
		return () => clearInterval(look);
	}, [target, hushed]);
	// over the target when it is in view, leaning toward it when it is not
	const maxWidth = big ? Math.min(560, width * .76) : width * .62;
	const room = Math.max(0, Math.min(width * (big ? .24 : .1), (width - maxWidth) / 2 - 10));
	const over = useAnimatedStyle(() => ({ transform: [{ translateX: target === undefined ? 0 : Math.round(Math.max(-room, Math.min(room, (target - heroX.value) * scale))) }, { scaleY: mirrored ? -1 : 1 }] }));
	const seen = useSharedValue(quiet ? 1 : 0);
	useEffect(() => {
		if (quiet) { seen.value = 1; return; }
		seen.value = 0;
		seen.value = withTiming(1, { duration: 900 });
	}, [text, quiet, seen]);
	const fade = useAnimatedStyle(() => ({ opacity: seen.value }));
	const size = small ? (big ? 15 : 11) : big ? 20 : 12, dot = big ? 3 : 2;
	if (silent) return null;
	return <Animated.View testID={mirrored ? "ghost-words-water" : "ghost-words"} pointerEvents="none" accessible={!mirrored} accessibilityLabel={mirrored ? undefined : text} style={[{ position: "absolute", top, alignSelf: "center", maxWidth, alignItems: "center" }, mirrored && { opacity: .3 }, over]}>
		<Animated.View style={[{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: size * .5 }, fade]}>
			{text.split(" ").map((word, i) => <Word key={i + word} text={word} order={i} size={size} clock={clock} />)}
		</Animated.View>
		{target !== undefined && <View testID={way ? "ghost-way" : "ghost-coin"} style={{ marginTop: dot * 2, height: 7 * dot, transform: [{ scaleX: way || 1 }] }}>
			{way ? <View style={{ width: 7 * dot, height: 7 * dot }}>
				{[1, 2, 3, 4, 3, 2, 1].map((w, row) => <View key={row} style={{ position: "absolute", left: (w - 1) * dot, top: row * dot, width: 2 * dot, height: dot, backgroundColor: "#F4F8FF", opacity: .9 }} />)}
			</View> : <CoinArt size={7 * dot} />}
		</View>}
	</Animated.View>;
}
