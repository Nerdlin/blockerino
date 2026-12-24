import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import { coinHeight } from "@/constants/CampWorld";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { GROUND } from "./parts";

const ROW = 18, HAND = 17, FLY = 190, FALL = 450, BACK = 250, APART = 40;
const coin = { position: "absolute", left: 0, top: 0, backgroundColor: "#F5B82E", borderColor: "#FFF0A8", borderWidth: 1 } as const;

/** how many of the slots the coins paid so far fill */
export const slotsFilled = (count: number, price: number) => Math.floor(count * Math.min(price, 10) / Math.max(1, price) + 1e-9);
const slotX = (target: number, slots: number, i: number) => target + (i - (slots - 1) / 2) * .9;

type Common = { scale: number; heroX: SharedValue<number>; quiet: boolean };

/** One place above the stall: empty, until a coin leaves his hand and lands in it. */
function Slot({ x, n, full, scale, heroX, quiet }: Common & { x: number; n: number; full: boolean }) {
	const p = useSharedValue(0);
	const from = useSharedValue(x);
	useEffect(() => {
		if (!full) { p.value = 0; return; }
		from.value = heroX.value;
		p.value = quiet ? 1 : 0;
		if (!quiet) p.value = withTiming(1, { duration: FLY, easing: Easing.linear });
		const land = setTimeout(() => emitFx({ t: "coinSlot", x, row: ROW, n }), quiet ? 0 : FLY);
		return () => { clearTimeout(land); cancelAnimation(p); };
	}, [full, quiet]);
	const flight = useAnimatedStyle(() => {
		const u = p.value;
		return {
			opacity: full ? 1 : 0,
			transform: [{ translateX: (from.value + (x - from.value) * u - .35) * scale }, { translateY: (HAND + (ROW - HAND) * u - 3 * 4 * u * (1 - u) - .35) * scale }],
		};
	});
	return <>
		<View testID="stall-slot" style={{ position: "absolute", left: (x - .4) * scale, top: (ROW - .4) * scale, width: .8 * scale, height: .8 * scale, backgroundColor: "#221928", borderColor: "#B98F45", borderWidth: 1 }} />
		<Animated.View testID={full ? "stall-coin" : undefined} style={[coin, { width: .7 * scale, height: .7 * scale }, flight]} />
	</>;
}

/** A coin that was not spent after all: it drops to the ground and hops back to the rider. */
function Spilled({ x, order, scale, heroX }: Omit<Common, "quiet"> & { x: number; order: number }) {
	const ms = useSharedValue(0);
	useEffect(() => {
		ms.value = withDelay(order * APART, withTiming(FALL + BACK, { duration: FALL + BACK, easing: Easing.linear }));
		const knock = setTimeout(() => emitFx({ t: "coinBounce", x, vel: .55 }), order * APART + FALL / 2);
		return () => { clearTimeout(knock); cancelAnimation(ms); };
	}, [ms, order, x]);
	const style = useAnimatedStyle(() => {
		const t = ms.value, floor = GROUND - .35;
		let at = x, row = floor;
		if (t < FALL / 2) row = ROW + (floor - ROW) * (t / (FALL / 2)) * (t / (FALL / 2));
		else if (t < FALL) row = floor - coinHeight(t + FALL / 2);
		else {
			const u = Math.min(1, (t - FALL) / BACK);
			at = x + (heroX.value - x) * u;
			row = floor + (HAND - floor) * u * u;
		}
		return { opacity: t < FALL + BACK ? 1 : 0, transform: [{ translateX: (at - .35) * scale }, { translateY: (row - .35) * scale }] };
	});
	return <Animated.View testID="stall-spill" style={[coin, { width: .7 * scale, height: .7 * scale }, style]} />;
}

/**
 * The coins of a held payment, in the world above what is being paid for: `count` of `price` have left the purse. The scene keeps
 * this mounted, not the pay button, so that coins already out can fall back when he rides off. `paid` marks the drop to 0 as a sale.
 */
export function StallCoins({ target, price, count, paid = false, scale, heroX, quiet }: Common & { target: number; price: number; count: number; paid?: boolean }) {
	// remembered: the button that knew the target is often gone by the time the coins fall
	const job = useRef({ target, price, count: 0 });
	const [, redraw] = useState(0);
	const [after, setAfter] = useState<{ kind: "sold" | "spilled"; n: number; /** slots that were full */ from: number; key: number }>();
	const turn = useRef(0);
	if (count > 0) job.current = { target, price, count };
	useEffect(() => {
		if (count > 0) { setAfter(undefined); return; }
		const last = job.current;
		if (!last.count) return;
		job.current = { ...last, count: 0 };
		const filled = slotsFilled(last.count, last.price);
		const sold = paid;
		if (quiet && !sold) { redraw(n => n + 1); return; }
		setAfter({ kind: sold ? "sold" : "spilled", n: sold ? Math.min(10, last.price) : Math.min(6, filled), from: filled, key: ++turn.current });
	}, [count, paid, quiet]);
	useEffect(() => {
		if (!after) return;
		const timer = setTimeout(() => setAfter(undefined), after.kind === "sold" ? 320 : FALL + BACK + after.n * APART);
		return () => clearTimeout(timer);
	}, [after]);
	const { target: at, price: cost } = job.current;
	const slots = Math.min(10, cost);
	// between the drop to 0 and the effect that sorts it out the slots must stay mounted
	const pending = !after && count === 0 && job.current.count > 0;
	const sold = after?.kind === "sold" || (pending && paid);
	const showing = count > 0 || sold || pending;
	const filled = sold ? slots : after ? 0 : slotsFilled(count || job.current.count, cost);
	if (!showing && after?.kind !== "spilled") return null;
	return (
		<View testID="stall-coins" pointerEvents="none" style={{ position: "absolute", left: 0, top: 0 }} {...siegeTag({ siege: "units" })}>
			{showing && Array.from({ length: slots }, (_, i) => <Slot key={i} x={slotX(at, slots, i)} n={i} full={i < filled} scale={scale} heroX={heroX} quiet={quiet} />)}
			{after?.kind === "spilled" && Array.from({ length: after.n }, (_, i) =>
				// right to left, from the slots that were full
				<Spilled key={after.key * 100 + i} x={slotX(at, slots, after.from - 1 - i)} order={i} scale={scale} heroX={heroX} />)}
		</View>
	);
}
