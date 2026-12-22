import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform, Pressable, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";

// Only animate a small pool, even when the final upgrade costs a hundred coins.
const POOL = 6;
const FLIGHT = 190;
export const paymentMs = (price: number) => Math.max(700, price * 38 + FLIGHT);

export function paymentFlight(index: number, elapsed: number, price: number, duration: number) {
	"worklet";
	if (price <= 0 || elapsed <= 0 || elapsed >= duration) return -1;
	const spacing = (duration - FLIGHT) / Math.max(1, price - 1);
	const group = Math.floor(elapsed / (spacing * POOL));
	const number = group * POOL + index;
	if (number >= price) return -1;
	const phase = (elapsed - number * spacing) / FLIGHT;
	return phase >= 0 && phase < 1 ? phase : -1;
}

type FlightProps = {
	index: number; price: number; duration: number; elapsed: SharedValue<number>;
	width: number; destination: number;
};

function Coin({ index, price, duration, elapsed, width, destination }: FlightProps) {
	const style = useAnimatedStyle(() => {
		const t = paymentFlight(index, elapsed.value, price, duration);
		const u = Math.max(0, t);
		const arc = 4 * u * (1 - u);
		return {
			opacity: t < 0 ? 0 : 1,
			transform: [
				{ translateX: (width / 2 - 33) * (1 - u) },
				{ translateY: 24 + (destination - 24) * u - Math.min(26, destination / 3) * arc },
				{ scaleX: 0.45 + 0.55 * Math.abs(Math.cos(u * Math.PI * 2)) },
			],
		};
	});
	return <Animated.View style={[{ position: "absolute", top: 0, left: width / 2 - 5, width: 10, height: 10, borderWidth: 2, borderColor: "#FFBF31", backgroundColor: "#FFF195", borderRadius: 5 }, style]} />;
}

type Props = {
	flag?: boolean;
	label: string; price: number; animate: boolean; width: number; destination: number;
	pay: () => void; sound?: (cue: "coinOut") => void; affordable: boolean;
};

/** The preview is reversible. Only a completed hold calls the existing atomic purchase. */
export default function CampPayment({ flag, label, price, animate, width, destination, pay, affordable, sound }: Props) {
	const elapsed = useSharedValue(0);
	const duration = paymentMs(price);
	const [count, setCount] = useState<number | null>(null);
	const current = useRef({ pay, sound });
	current.current = { pay, sound };
	const active = useRef("");
	const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const clear = useCallback(() => {
		clearTimeout(timer.current);
		active.current = "";
	}, []);
	const cancel = useCallback((source?: string) => {
		if (!active.current || (source && source !== active.current)) return;
		clear();
		setCount(null);
		elapsed.value = animate ? withTiming(0, { duration: 240, easing: Easing.linear }) : 0;
	}, [animate, clear, elapsed]);
	const start = useCallback((source: string) => {
		if (!affordable || active.current) return;
		active.current = source;
		const started = Date.now();
		if (animate && affordable) {
			elapsed.value = 0;
			elapsed.value = withTiming(duration, { duration, easing: Easing.linear });
			current.current.sound?.("coinOut");
		}
		const tick = () => {
			const ms = Date.now() - started;
			if (ms >= duration) {
				setCount(null);
				elapsed.value = 0;
				current.current.pay();
				return;
			}
			const delivered = ms < FLIGHT ? 0 : 1 + Math.floor((ms - FLIGHT) * (price - 1) / (duration - FLIGHT));
			if (affordable) setCount(delivered);
			timer.current = setTimeout(tick, Math.min(80, duration - ms));
		};
		tick();
	}, [animate, affordable, duration, elapsed, price]);
	useEffect(() => {
		const reset = () => cancel();
		const subscription = AppState.addEventListener("change", state => { if (state !== "active") reset(); });
		const web = Platform.OS === "web" && typeof window !== "undefined";
		const down = (e: KeyboardEvent) => {
			if (e.code !== "KeyS" && e.code !== "Space" && !(flag && e.code === "KeyF")) return;
			if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || (e.target as HTMLElement)?.closest?.("input, textarea, [contenteditable=true]")) return;
			e.preventDefault();
			if (!e.repeat) start(e.code);
		};
		const up = (e: KeyboardEvent) => cancel(e.code);
		if (web) {
			window.addEventListener("keydown", down, true);
			window.addEventListener("keyup", up);
			window.addEventListener("blur", reset);
		}
		return () => {
			clear();
			subscription.remove();
			if (web) {
				window.removeEventListener("keydown", down, true);
				window.removeEventListener("keyup", up);
				window.removeEventListener("blur", reset);
			}
		};
	}, [cancel, clear, start, flag]);
	const fill = useAnimatedStyle(() => ({ width: `${Math.min(1, elapsed.value / duration) * 100}%` }));
	return (
		<>
			{animate && affordable && <View style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }} pointerEvents="none">
				{Array.from({ length: Math.min(POOL, price) }, (_, index) => <Coin key={index} {...{ index, price, duration, elapsed, width, destination }} />)}
			</View>}
			<Pressable testID="camp-hire" accessibilityRole="button" accessibilityLabel={label}
				onPressIn={() => start("touch")} onPressOut={() => cancel("touch")}
				style={({ pressed }) => ({ position: "absolute", bottom: 5, alignSelf: "center", maxWidth: "66%", minHeight: 42, justifyContent: "center", borderRadius: 8, borderWidth: 1, borderColor: affordable ? "#FFD469" : "#EF9079", paddingHorizontal: 8, overflow: "hidden", backgroundColor: pressed || count !== null ? "#67401F" : "#221928" })}>
				<Text style={{ color: "#FFDC79", fontSize: 12, textAlign: "center" }}>{count === null ? "⏳ " + label + (Platform.OS === "web" ? flag ? " [S/F]" : " [S]" : "") : `🪙 ${count} / ${price}`}</Text>
				{animate && <Animated.View testID="camp-hold-progress" style={[{ position: "absolute", bottom: 0, left: 0, height: 4, backgroundColor: "#FFD469" }, fill]} />}
			</Pressable>
		</>
	);
}

