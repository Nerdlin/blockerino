import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { useLanguage } from "@/constants/Localization";
import { onGlass } from "@/siege-engine/phone/shell";
import { onRein } from "@/constants/Reins";
import { useClean } from "./camp/Reins";
import { ActionButton } from "./camp/ActionButton";
import { HudStrip } from "./camp/PixelHud";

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
	/** sends a squad out */ flag?: boolean; /** paid in gems and not in coins */ gem?: boolean; big?: boolean;
	/** what the money is for */ label: string; price: number; animate: boolean; width: number; destination: number;
	pay: () => void; sound?: (cue: "coinOut") => void; affordable: boolean;
	/** coins out of the purse so far, for the stall and the purse; 0 takes them back, `paid` marks the 0 after a sale */
	onCount?: (delivered: number, paid?: boolean) => void;
	/** the offer stands under the horse, or is gone */ onOffer?: (on: boolean) => void;
	/** pressed without the money for it */ onDenied?: () => void;
	/** what to say, and why, while it cannot be afforded */ short?: { title: string; detail: string };
	/** the wide camp flies the coins in the world (camp/StallCoins), not over the screen */ wide?: boolean;
};

/** The preview is reversible. Only a completed hold calls the existing atomic purchase. */
export default function CampPayment({ flag, gem = false, big, label, price, animate, width, destination, pay, affordable, sound, onCount, onDenied, onOffer, wide, short }: Props) {
	const { t } = useLanguage();
	const elapsed = useSharedValue(0);
	// let go too early: the button says for a moment that it wants to be held
	const [hasty, setHasty] = useState(false);
	useEffect(() => {
		if (!hasty) return;
		const calm = setTimeout(() => setHasty(false), 1400);
		return () => clearTimeout(calm);
	}, [hasty]);
	const duration = paymentMs(price);
	const [count, setCount] = useState<number | null>(null);
	const current = useRef({ pay, sound, onCount, onDenied, onOffer });
	current.current = { pay, sound, onCount, onDenied, onOffer };
	useEffect(() => {
		current.current.onOffer?.(true);
		return () => current.current.onOffer?.(false);
	}, []);
	const told = useRef(0);
	const report = useCallback((delivered: number) => {
		if (delivered === told.current) return;
		told.current = delivered;
		current.current.onCount?.(delivered);
	}, []);
	const takeBack = useCallback(() => { if (told.current > 0) report(0); }, [report]);
	const active = useRef("");
	const sold = useRef(false);
	const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const clear = useCallback(() => {
		clearTimeout(timer.current);
		active.current = "";
	}, []);
	const cancel = useCallback((source?: string) => {
		if (!active.current || (source && source !== active.current)) return;
		clear();
		// after a sale the release means nothing
		if (source && !sold.current) setHasty(true);
		setCount(null);
		takeBack();
		elapsed.value = animate ? withTiming(0, { duration: 240, easing: Easing.linear }) : 0;
	}, [animate, clear, elapsed, takeBack]);
	const start = useCallback((source: string) => {
		if (!affordable) { current.current.onDenied?.(); return; }
		if (active.current) return;
		active.current = source;
		setHasty(false);
		sold.current = false;
		told.current = -1;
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
				report(price);
				sold.current = true;
				current.current.pay();
				told.current = 0;
				current.current.onCount?.(0, true);
				return;
			}
			const delivered = ms < FLIGHT ? 0 : 1 + Math.floor((ms - FLIGHT) * (price - 1) / (duration - FLIGHT));
			if (affordable) { setCount(delivered); report(delivered); }
			timer.current = setTimeout(tick, Math.min(80, duration - ms));
		};
		tick();
	}, [animate, affordable, duration, elapsed, price, report]);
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
			takeBack();
			subscription.remove();
			if (web) {
				window.removeEventListener("keydown", down, true);
				window.removeEventListener("keyup", up);
				window.removeEventListener("blur", reset);
			}
		};
	}, [cancel, clear, start, flag, takeBack]);
	// a single coin is thrown with a touch, nobody holds a finger for that
	const clean = useClean(), thrown = useRef(false);
	useEffect(() => {
		if (!clean || price !== 1) return;
		return onRein((rein) => {
			if (rein.t !== "tap" || thrown.current || active.current) return;
			if (!affordable) { current.current.onDenied?.(); return; }
			thrown.current = true;
			current.current.sound?.("coinOut");
			current.current.onCount?.(1);
			setTimeout(() => {
				thrown.current = false;
				current.current.pay();
				current.current.onCount?.(0, true);
			}, FLIGHT);
		});
	}, [clean, price, affordable]);
	const fill = useAnimatedStyle(() => ({ width: `${Math.min(1, elapsed.value / duration) * 100}%` }));
	return (
		<>
			{animate && affordable && !wide && !gem && <View style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }} pointerEvents="none">
				{Array.from({ length: Math.min(POOL, price) }, (_, index) => <Coin key={index} {...{ index, price, duration, elapsed, width, destination }} />)}
			</View>}
			<ActionButton testID="camp-hire" stay={gem} icon={flag ? "swords" : gem ? "gem" : "coin"} tone={affordable ? flag ? "fight" : gem ? "find" : "pay" : "short"} big={big} active={count !== null}
				label={label + ", " + price} onPressIn={() => start("touch")} onPressOut={() => cancel("touch")}
				title={count !== null ? `${count} / ${price}` : !affordable ? short?.title ?? t(gem ? "camp.act.needGem" : "camp.act.need", { n: price }) : hasty ? t("camp.act.hold") : flag ? t("camp.act.assault", { n: price }) : t(gem ? "camp.act.payGem" : "camp.act.pay", { n: price })}
				detail={!affordable && short ? short.detail : label} keys={onGlass() ? undefined : flag ? "F" : "S"}>
				{animate && <HudStrip testID="camp-hold-progress" fill={fill} />}
			</ActionButton>
		</>
	);
}

