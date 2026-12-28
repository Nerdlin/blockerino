import { campNow, setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import React, { useEffect, useRef } from "react";
import { Image, View } from "react-native";
import Animated, { Easing, cancelAnimation, runOnJS, useAnimatedStyle, useFrameCallback, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { STREWN } from "@/constants/CampLayout";
import { coinHeight, canCollectDrop, DROP_MS } from "@/constants/CampWorld";
import { emitFx } from "@/siege-engine/fx";
import { GRID_CELL } from "@/constants/GridArt";
import { siegeTag } from "@/siege-engine/tag";
import { GROUND, PIXELATED, styles } from "./parts";

/** The hare stops to graze before the archer looses a single shot. */
export type Drops=Omit<React.ComponentProps<typeof CoinDrop>,"x">;

/** The pixel coin that lies on the ground, flies to a stall and drops off a knight. */
export function CoinArt({ size }: { size: number }) {
	return <View style={{ width: size, height: size, overflow: "hidden" }}>
		<Image source={SMALL} resizeMode="stretch" style={[{ position: "absolute", left: 0, top: 0, width: size * 4, height: size }, PIXELATED]} />
	</View>;
}
/** four turns of a coin side by side: the small one of 5 pixels, the large one of 7 */
const SMALL = require("../../assets/camp/purse-small.png"), LARGE = require("../../assets/camp/coin-big.png");

/** A coin that turns; `turn` counts quarter turns of the sheet. */
export function SpinCoin({ size, turn, large = false }: { size: number; turn: SharedValue<number>; large?: boolean }) {
	const roll = useAnimatedStyle(() => ({ transform: [{ translateX: -(Math.floor(Math.max(0, turn.value)) % 4) * size }] }));
	return <View style={{ width: size, height: size, overflow: "hidden" }}>
		<Animated.Image source={large ? LARGE : SMALL} resizeMode="stretch" style={[{ width: size * 4, height: size }, PIXELATED, roll]} />
	</View>;
}

/** nine pixels of the grid, and seven for the small one (scripts/purse-art.py) */
const BIG = 9 / 8;

/** One of them: large, turning, it lies there until the rider comes by and leaps after him into the purse. */
function StrewnCoin({ x, order, scale, quiet, heroX, manual, take }: { x: number; order: number; scale: number; quiet: boolean; heroX: SharedValue<number>; manual: SharedValue<number>; take?: () => void }) {
	const clock = useSharedValue(0);
	const turn = useSharedValue(0);
	const taken = useSharedValue(false);
	const fly = useSharedValue(0);
	const pick = () => {
		emitFx({ t: "coinPick", x });
		take?.();
	};
	const watch = useFrameCallback((frame) => {
		if (!quiet) {
			clock.value += Math.min(100, frame.timeSincePreviousFrame ?? 16);
			// each a moment after its neighbour, with a rest on the face, so the light runs along the row
			const beat = (clock.value / 1000 + order * .18) % 2.2;
			turn.value = fly.value > 0 ? clock.value / 60 : beat < .72 ? beat / .18 : 0;
		}
		if (!taken.value && take && manual.value && Math.abs(heroX.value - x) <= 2.2) {
			taken.value = true;
			fly.value = quiet ? 1 : withTiming(1, { duration: 260, easing: Easing.in(Easing.quad) }, () => { runOnJS(pick)(); });
			if (quiet) runOnJS(pick)();
		}
	}, true);
	useEffect(() => watch.setActive(true), [watch]);
	const style = useAnimatedStyle(() => {
		const u = fly.value;
		return { opacity: u >= 1 ? 0 : 1, transform: [{ translateX: (x + (heroX.value - x) * u - BIG / 2) * scale }, { translateY: (GROUND - BIG + .1 - 5 * u - 2 * Math.sin(Math.PI * u)) * scale }] };
	});
	const glint = useAnimatedStyle(() => ({ opacity: !taken.value && (clock.value / 1000 + order * .18) % 2.2 > 1.0 && (clock.value / 1000 + order * .18) % 2.2 < 1.16 ? 1 : 0 }));
	const p = scale / GRID_CELL;
	return <Animated.View testID="strewn-coin" style={[styles.actor, { top: 0 }, style]}>
		<SpinCoin large size={BIG * scale} turn={turn} />
		{/* a star of light on the rim */}
		{!quiet && <Animated.View testID="coin-glint" style={[{ position: "absolute", left: 1 * p, top: 0 }, glint]}>
			<View style={{ position: "absolute", left: p, top: 0, width: p, height: 3 * p, backgroundColor: "#FFFFFF" }} />
			<View style={{ position: "absolute", left: 0, top: p, width: 3 * p, height: p, backgroundColor: "#FFFFFF" }} />
		</Animated.View>}
	</Animated.View>;
}
/** The first coins of a campaign; `gathered` is a mask of those already in the purse. */
export function StrewnCoins({ gathered, take, ...rest }: { gathered: number; take?: (index: number) => void; scale: number; quiet: boolean; heroX: SharedValue<number>; manual: SharedValue<number> }) {
	return <View style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none" {...siegeTag({ siege: "units" })}>
		{STREWN.map((x, i) => gathered & (1 << i) ? null : <StrewnCoin key={x} x={x} order={i} take={take && (() => take(i))} {...rest} />)}
	</View>;
}

/** the width of a dropped coin, cells */
const DROP = 7 / 8;

/** A coin the rider has thrown before somebody: out of his hand, a few hops on the grass, and there it lies until he picks it up. */
export function TossedCoin({ x, from, scale, quiet }: { x: number; from: SharedValue<number>; scale: number; quiet: boolean }) {
	const ms = useSharedValue(quiet ? TOSS_MS : 0), hand = useSharedValue(from.value);
	useEffect(() => {
		if (quiet) return;
		hand.value = from.value;
		ms.value = withTiming(TOSS_MS, { duration: TOSS_MS, easing: Easing.linear });
		const knocks = COIN_BOUNCES.map(([at, vel]) => setTimeout(() => emitFx({ t: "coinBounce", x, vel }), Math.max(0, at - 225)));
		return () => { knocks.forEach(clearTimeout); cancelAnimation(ms); };
	}, [x, quiet, ms, hand, from]);
	const style = useAnimatedStyle(() => {
		// the arc of coinHeight from its top on: he lets it fall from the saddle
		const u = Math.min(1, ms.value / 225);
		return { transform: [{ translateX: (hand.value + (x - hand.value) * u - DROP / 2) * scale }, { translateY: (GROUND - DROP - coinHeight(ms.value + 225) - 2 * (1 - u)) * scale }] };
	});
	return <Animated.View testID="camp-tossed" style={[styles.actor, { top: 0 }, style]}><CoinArt size={DROP * scale} /></Animated.View>;
}
const TOSS_MS = 563;

/** When the coin of coinHeight meets the ground, and how hard each time. */
export const COIN_BOUNCES: readonly (readonly [number, number])[] = [[450, 1], [675, .55], [788, .3]];

type Carrier = { position: () => number; purse: number; squad?: number };
type Loose = { x: number; take: () => boolean };
export class CoinRelay {
	people = new Set<Carrier>();
	coins = new Set<Loose>();
	hasSavings() {
		for (const person of this.people) if (person.purse) return true;
		return false;
	}
	step(king: number | undefined, shield: (index: number) => boolean, pay: (from: number, n: number) => void) {
		if (!this.people.size) return;
		const near: { person: Carrier; x: number }[] = [];
		for (const person of this.people) {
			if (!this.coins.size && (!person.purse || king === undefined)) continue;
			const x = person.position();
			if (this.coins.size) near.push({ person, x });
			if (person.purse && king !== undefined && Math.abs(king - x) <= 7) {
				pay(x, person.purse);
				person.purse = 0;
			}
		}
		for (const coin of this.coins) {
			let best: Carrier | undefined, distance = 4;
			for (const { person, x } of near) {
				const d = Math.abs(coin.x - x);
				if (d <= distance) { best = person; distance = d; }
			}
			if (!best) continue;
			this.coins.delete(coin);
			if (coin.take() && (best.squad === undefined || !shield(best.squad))) best.purse++;
		}
	}
}

const Relay = React.createContext<CoinRelay | null>(null);
export function useCollector(x: SharedValue<number>, active = true, squad?: number, offset = 0) {
	const relay = React.useContext(Relay), leave = React.useContext(LitterContext);
	const spill = useRef(leave);
	spill.current = leave;
	useEffect(() => {
		if (!relay || !active) return;
		const person = { position: () => x.value + offset, purse: 0, squad };
		relay.people.add(person);
		return () => {
			relay.people.delete(person);
			for (let i = 0; i < person.purse; i++) spill.current?.(person.position());
		};
	}, [relay, active, squad, x, offset]);
}

export function CoinCarriers({ children, gallop, shield, ...drops }: Drops & {
	children: React.ReactNode; gallop?: SharedValue<number>; shield: (index: number) => boolean;
}) {
	const [relay] = React.useState(() => new CoinRelay());
	const [gifts, setGifts] = React.useState<{ id: number; from: number; x: number }[]>([]);
	const next = useRef(0), refill = useRef(shield);
	refill.current = shield;
	const { manual, heroX, pickup } = drops;
	useEffect(() => {
		if (!manual || !heroX || !pickup) return;
		const look = setInterval(() => {
			if (!relay.coins.size && !relay.hasSavings()) return;
			const king = manual.value === 1 && !gallop?.value ? heroX.value : undefined;
			relay.step(king, refill.current, (from, n) => {
				const add = Array.from({ length: n }, (_, i) => ({ id: ++next.current, from, x: king! + (i % 5 - 2) * .4 }));
				setGifts(prev => [...prev, ...add]);
			});
		}, 180);
		return () => clearInterval(look);
	}, [relay, manual, heroX, gallop, !!pickup]);
	return <Relay.Provider value={relay}>{children}
		{gifts.map(({ id, x, from }) => <CoinDrop key={id} {...drops} gift x={x} from={from}
			life={1200} onLost={() => setGifts(prev => prev.filter(g => g.id !== id))} />)}
	</Relay.Provider>;
}

/** What is left lying on the road when the one who had it is gone: the scene keeps it, or it would vanish with him. */
export const LitterContext = React.createContext<((x: number) => void) | null>(null);
export function Litter(drop: Drops & { x: number }) {
	const leave = React.useContext(LitterContext), { x } = drop;
	useEffect(() => { leave?.(x); }, []);
	return leave ? null : <CoinDrop {...drop} />;
}

/** Only a player steering in the foreground hub can collect a drop. */
export function CoinDrop({ gift, loose, life = DROP_MS, quiet, scale, x, from, onLost, heroX, manual, pickup }: { gift?: boolean; loose?: boolean; /** ms until it is gone */ life?: number; quiet: boolean; scale: number; x: number; /** who throws it, when it does not fall straight down */ from?: number; /** nobody took it */ onLost?: () => void; heroX?: SharedValue<number>; manual?: SharedValue<number>; pickup?: () => void }) {
	const elapsed = useSharedValue(0);
	const taken = useSharedValue(false);
	const fly = useSharedValue(0);
	const gone = useRef(false);
	useEffect(() => {
		if (quiet) {
			// Reduced motion can complete withTiming immediately. Keep the pickup window real.
			elapsed.value = 450;
			const expire = setTimeout(() => { elapsed.value = life; }, life - 450);
			return () => clearTimeout(expire);
		}
		elapsed.value = withTiming(life, { duration: life, easing: Easing.linear });
		const bounces = COIN_BOUNCES.map(([ms, vel]) => setTimeout(() => { if (!gone.current) emitFx({ t: "coinBounce", x, vel }); }, ms));
		return () => { cancelAnimation(elapsed); bounces.forEach(clearTimeout); };
	}, [elapsed, quiet]);
	const relay = React.useContext(Relay);
	useEffect(() => {
		if (!relay || !loose || !pickup || gone.current) return;
		const coin = { x, take: () => {
			if (gone.current || taken.value) return false;
			gone.current = taken.value = true;
			fly.value = 1;
			emitFx({ t: "coinPick", x });
			return true;
		} };
		const timer = setTimeout(() => { if (!gone.current) relay.coins.add(coin); }, 550);
		const end = setTimeout(() => relay.coins.delete(coin), life);
		return () => { clearTimeout(timer); clearTimeout(end); relay.coins.delete(coin); };
	}, [relay, loose, !!pickup, x, life, taken, fly]);
	const lost = useRef(onLost);
	lost.current = onLost;
	useEffect(() => {
		const late = setTimeout(() => { if (gift || loose || !gone.current) lost.current?.(); }, life);
		return () => clearTimeout(late);
	}, []);
	const collect = () => {
		if (gone.current) return;
		gone.current = true;
		emitFx({ t: "coinPick", x });
		pickup?.();
	};
	// the flag given to useFrameCallback counts only on the first render: a drop that lay there before he took the reins must wake
	const reach = useFrameCallback(() => {
		if (!taken.value && pickup && manual && heroX && (gift ? elapsed.value >= 450 : canCollectDrop(manual.value, heroX.value, x, elapsed.value, life))) {
			taken.value = true;
			// the purse has it at once; the coin only leaps after him
			if (!quiet) fly.value = withTiming(1, { duration: 220, easing: Easing.in(Easing.quad) });
			runOnJS(collect)();
		}
	}, !!pickup);
	useEffect(() => reach.setActive(!!pickup), [!!pickup, reach]);
	const turn = useSharedValue(0);
	const style = useAnimatedStyle(() => {
		const ms = elapsed.value;
		const hop = coinHeight(ms);
		// it spins in the air and as it is taken, then lies on its face and turns over now and then
		const rest = (ms + Math.abs(x) * 137) % 1400;
		turn.value = quiet ? 0 : taken.value || ms < 788 ? ms / 65 : rest < 420 ? rest / 105 : 0;
		if (taken.value) {
			const u = fly.value;
			const to = heroX ? heroX.value : x;
			return { opacity: quiet || u >= 1 ? 0 : 1,
				transform: [{ translateX: (x + (to - x) * u - DROP / 2) * scale }, { translateY: -(hop + 4 * u + 2 * Math.sin(Math.PI * u)) * scale }] };
		}
		// it winks before it is gone
		const left = life - ms;
		return { opacity: life > 6000 && left < 3000 && left > 0 && left % 500 < 180 ? .25 : Math.min(1, left / 350),
			transform: [{ translateX: (from === undefined ? x - DROP / 2 : from + (x - from) * Math.min(1, ms / 450) - DROP / 2) * scale }, { translateY: -hop * scale }] };
	});
	// a wink now and then, each coin in its own time
	const glint = useAnimatedStyle(() => ({ opacity: !taken.value && (elapsed.value + Math.abs(x) * 137) % 900 < 90 ? 1 : 0 }));
	return (
		<Animated.View testID="camp-drop" style={[styles.actor, { top: (GROUND - DROP + .05) * scale, width: DROP * scale, height: DROP * scale }, style]}>
			<View style={{ position: "absolute", left: 0, top: 0 }}><SpinCoin size={DROP * scale} turn={turn} /></View>
			{!quiet && <Animated.View testID="coin-glint" style={[{ position: "absolute", left: scale / GRID_CELL, top: scale / GRID_CELL, width: 2 * scale / GRID_CELL, height: scale / GRID_CELL, backgroundColor: "#FFFFFF" }, glint]} />}
		</Animated.View>
	);
}
