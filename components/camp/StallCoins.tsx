import { setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import { coinHeight, STANDS } from "@/constants/CampWorld";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import GemArt from "./GemArt";
import { CoinArt } from "./drops";
import { GROUND } from "./parts";
import { SpotArt } from "./Spot";

const ROW = 14.6, HAND = 17, FLY = 190, FALL = 450, BACK = 250, APART = 40;
const coin = { position: "absolute", left: 0, top: 0 } as const;
/** a coin in the price and the thin ring that waits for it, cells */
const COIN = 7 / 8, RING = 9 / 8;

/** how many of the slots the coins paid so far fill */
export const slotsFilled = (count: number, price: number) => Math.floor(count * Math.min(price, SLOTS) / Math.max(1, price) + 1e-9);
/** a ring for every coin, up to three rows of seven; a dearer thing fills each of them with several */
export const SLOTS = 21, ACROSS = 7;
/** the place of ring `i`: rows one over another, the fuller ones above, each a shallow arc with its middle higher */
export function slotAt(slots: number, i: number): { across: number; up: number } {
	const rows = Math.ceil(slots / ACROSS), least = Math.floor(slots / rows), more = slots % rows;
	let row = 0, at = i;
	while (at >= least + (row < more ? 1 : 0)) at -= least + (row++ < more ? 1 : 0);
	const wide = least + (row < more ? 1 : 0), off = at - (wide - 1) / 2;
	return { across: off * 1.5, up: (rows - 1 - row) * 1.45 - .06 * off * off };
}
const slotX = (target: number, slots: number, i: number) => target + slotAt(slots, i).across;
/** gems hang higher: over the thatch of a hut, not in it */
export const slotRow = (target: number, slots: number, i: number, gem = false) => ROW - (gem ? 2.4 : 0) - (Object.values(STANDS).some((it) => Math.abs(it.x - target) < .1) ? OVER_PENNANT : 0) - slotAt(slots, i).up;
/** over a stall of the tools they hang clear of its pennant (Makers.tsx) */
const OVER_PENNANT = 2.2;

type Common = { scale: number; heroX: SharedValue<number>; quiet: boolean; /** gems and not coins */ gem?: boolean };
const Piece = ({ gem, size }: { gem?: boolean; size: number }) => gem ? <GemArt size={size} /> : <CoinArt size={size} />;

/** One place above the stall: empty, until a coin leaves his hand and lands in it. */
function Slot({ x, row, n, full, scale, heroX, quiet, gem }: Common & { x: number; row: number; n: number; full: boolean }) {
	const p = useSharedValue(0);
	const from = useSharedValue(x);
	useEffect(() => {
		if (!full) { p.value = 0; return; }
		from.value = heroX.value;
		p.value = quiet ? 1 : 0;
		if (!quiet) p.value = withTiming(1, { duration: FLY, easing: Easing.linear });
		const land = setTimeout(() => emitFx({ t: "coinSlot", x, row, n }), quiet ? 0 : FLY);
		return () => { clearTimeout(land); cancelAnimation(p); };
	}, [full, quiet]);
	const flight = useAnimatedStyle(() => {
		const u = p.value;
		return {
			opacity: full ? 1 : 0,
			transform: [{ translateX: (from.value + (x - from.value) * u - COIN / 2) * scale }, { translateY: (HAND + (row - HAND) * u - 3 * 4 * u * (1 - u) - COIN / 2) * scale }],
		};
	});
	return <>
		<View testID="stall-slot" style={{ position: "absolute", left: (x - RING / 2) * scale, top: (row - RING / 2) * scale }}>{gem ? <View testID="stall-gem-slot" style={{ opacity: .72, marginLeft: (RING - COIN) / 2 * scale, marginTop: (RING - COIN) / 2 * scale }}><GemArt size={COIN * scale} /></View> : <SpotArt name="ring" k={scale / 6} />}</View>
		<Animated.View testID={full ? "stall-coin" : undefined} style={[coin, flight]}><Piece gem={gem} size={COIN * scale} /></Animated.View>
	</>;
}

/** A coin that was not spent after all: it drops to the ground and hops back to the rider. */
function Spilled({ x, from, order, scale, heroX, gem }: Omit<Common, "quiet"> & { x: number; /** the row of its ring */ from: number; order: number }) {
	const ms = useSharedValue(0);
	useEffect(() => {
		ms.value = withDelay(order * APART, withTiming(FALL + BACK, { duration: FALL + BACK, easing: Easing.linear }));
		const knock = setTimeout(() => emitFx({ t: "coinBounce", x, vel: .55 }), order * APART + FALL / 2);
		return () => { clearTimeout(knock); cancelAnimation(ms); };
	}, [ms, order, x]);
	const style = useAnimatedStyle(() => {
		const t = ms.value, floor = GROUND - COIN / 2;
		let at = x, row = floor;
		if (t < FALL / 2) row = from + (floor - from) * (t / (FALL / 2)) * (t / (FALL / 2));
		else if (t < FALL) row = floor - coinHeight(t + FALL / 2);
		else {
			const u = Math.min(1, (t - FALL) / BACK);
			at = x + (heroX.value - x) * u;
			row = floor + (HAND - floor) * u * u;
		}
		return { opacity: t < FALL + BACK ? 1 : 0, transform: [{ translateX: (at - COIN / 2) * scale }, { translateY: (row - COIN / 2) * scale }] };
	});
	return <Animated.View testID="stall-spill" style={[coin, style]}><Piece gem={gem} size={COIN * scale} /></Animated.View>;
}

/**
 * The coins of a held payment, in the world above what is being paid for: `count` of `price` have left the purse. The scene keeps
 * this mounted, not the pay button, so that coins already out can fall back when he rides off. `paid` marks the drop to 0 as a sale.
 */
export function StallCoins({ offer, target, price, count, paid = false, scale, heroX, quiet, gem = false }: Common & { /** what can be bought here: its rings hang empty until the coins come */ offer?: { target: number; price: number; gem?: boolean } | null; target: number; price: number; count: number; paid?: boolean }) {
	// remembered: the button that knew the target is often gone by the time the coins fall
	const job = useRef({ target, price, gem, count: 0 });
	const [, redraw] = useState(0);
	const [after, setAfter] = useState<{ kind: "sold" | "spilled"; n: number; /** slots that were full */ from: number; key: number }>();
	const turn = useRef(0);
	if (count > 0) job.current = { target, price, gem, count };
	useEffect(() => {
		if (count > 0) { setAfter(undefined); return; }
		const last = job.current;
		if (!last.count) return;
		job.current = { ...last, count: 0 };
		const filled = slotsFilled(last.count, last.price);
		const sold = paid;
		if (quiet && !sold) { redraw(n => n + 1); return; }
		setAfter({ kind: sold ? "sold" : "spilled", n: sold ? Math.min(SLOTS, last.price) : Math.min(6, filled), from: filled, key: ++turn.current });
	}, [count, paid, quiet]);
	useEffect(() => {
		if (!after) return;
		const timer = setTimeout(() => setAfter(undefined), after.kind === "sold" ? 320 : FALL + BACK + after.n * APART);
		return () => clearTimeout(timer);
	}, [after]);
	const waiting = !!offer && count === 0 && !after && !job.current.count;
	const { target: at, price: cost, gem: gems = false } = waiting ? offer : job.current;
	const slots = Math.min(SLOTS, cost);
	// between the drop to 0 and the effect that sorts it out the slots must stay mounted
	const pending = !after && count === 0 && job.current.count > 0;
	const sold = after?.kind === "sold" || (pending && paid);
	const showing = count > 0 || sold || pending || waiting;
	const filled = waiting ? 0 : sold ? slots : after ? 0 : slotsFilled(count || job.current.count, cost);
	if (!showing && after?.kind !== "spilled") return null;
	return (
		<View testID="stall-coins" pointerEvents="none" style={{ position: "absolute", left: 0, top: 0 }} {...siegeTag({ siege: "units" })}>
			{showing && Array.from({ length: slots }, (_, i) => <Slot key={i} x={slotX(at, slots, i)} row={slotRow(at, slots, i, gems)} n={i} full={i < filled} gem={gems} scale={scale} heroX={heroX} quiet={quiet} />)}
			{after?.kind === "spilled" && Array.from({ length: after.n }, (_, i) =>
				// right to left, from the slots that were full
				<Spilled key={after.key * 100 + i} x={slotX(at, slots, after.from - 1 - i)} from={slotRow(at, slots, after.from - 1 - i, gems)} order={i} gem={job.current.gem} scale={scale} heroX={heroX} />)}
		</View>
	);
}
