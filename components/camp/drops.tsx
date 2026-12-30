import { campNow, setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import React, { useEffect, useRef } from "react";
import { Image, View } from "react-native";
import Animated, { Easing, cancelAnimation, runOnJS, useAnimatedStyle, useFrameCallback, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { offered, onRein } from "@/constants/Reins";
import { STREWN } from "@/constants/CampLayout";
import { coinHeight, canCollectDrop, DROP_MS, type Stand } from "@/constants/CampWorld";
import { emitFx } from "@/siege-engine/fx";
import { GRID_CELL } from "@/constants/GridArt";
import { siegeTag } from "@/siege-engine/tag";
import { CoopContext, type CoopHost } from "@/constants/CoopLink";
import { NOBODY, peersAt } from "./HeroLoot";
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
type Loose = { x: number; /** `by`: the raider who snatched it */ take: (by?: string) => boolean; publicOnly?: boolean; /** a tool on the ground: for Greeds only, nobody is hired by it */ tool?: Stand | boolean };
type Seeker = { position: () => number; aim: (x?: number) => void; hired: (x: number) => void; target?: Loose };
type Thief = { position: () => number; flee: (tool?: Stand) => void; by?: string };
/** Which raider this is, for whoever must know what he carries off. */
export const CarrierContext = React.createContext<string | undefined>(undefined);
export class CoinRelay {
	people = new Set<Carrier>();
	seekers = new Set<Seeker>();
	thieves = new Set<Thief>();
	// A runner has a destination, never ownership. Whoever reaches the coin first takes it.
	chase() {
		const busy = new Set<Loose>();
		for (const s of this.seekers) {
			if (!s.target) continue;
			if (this.coins.has(s.target)) busy.add(s.target);
			else { s.target = undefined; s.aim(); }
		}
		const paid = new Set<Seeker>();
		const laden = new Set<Thief>();
		for (const coin of this.coins) {
			let thief: Thief | undefined, reach = 3.5;
			for (const t of this.thieves) {
				if (laden.has(t)) continue;
				const d = Math.abs(t.position() - coin.x);
				if (d <= reach) { reach = d; thief = t; }
			}
			if (thief) {
				this.coins.delete(coin);
				if (coin.take(thief.by)) { laden.add(thief); thief.flee(typeof coin.tool === "string" ? coin.tool : undefined); }
				continue;
			}
			if (coin.tool) continue;
			let runner: Seeker | undefined, distance = 24;
			for (const s of this.seekers) {
				if (paid.has(s) || (s.target && s.target !== coin) || (busy.has(coin) && s.target !== coin)) continue;
				const d = Math.abs(s.position() - coin.x);
				if (d <= distance) { distance = d; runner = s; }
			}
			if (!runner) continue;
			if (distance <= 1.5) {
				this.coins.delete(coin);
				runner.target = undefined;
				runner.aim();
				if (coin.take()) { paid.add(runner); runner.hired(coin.x); }
			} else if (!runner.target) {
				runner.target = coin;
				runner.aim(coin.x);
			}
		}
	}
	coins = new Set<Loose>();
	hasRunners() {
		for (const seeker of this.seekers) if (seeker.target) return true;
		return false;
	}
	hasSavings() {
		for (const person of this.people) if (person.purse) return true;
		return false;
	}
	step(king: number | undefined, shield: (index: number) => boolean, pay: (from: number, n: number) => void) {
		if (this.seekers.size || (this.thieves.size && this.coins.size)) this.chase();
		if (!this.people.size) return;
		const near: { person: Carrier; x: number }[] = [];
		let resources = false;
		for (const coin of this.coins) if (!coin.publicOnly) { resources = true; break; }
		for (const person of this.people) {
			if (!resources && (!person.purse || king === undefined)) continue;
			const x = person.position();
			if (resources) near.push({ person, x });
			if (person.purse && king !== undefined && Math.abs(king - x) <= 7) {
				pay(x, person.purse);
				person.purse = 0;
			}
		}
		for (const coin of this.coins) {
			if (coin.publicOnly) continue;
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
export function useSeeker(x: SharedValue<number>, hired?: (x: number) => void) {
	const relay = React.useContext(Relay);
	const [target, aim] = React.useState<number>();
	const latest = useRef(hired);
	latest.current = hired;
	useEffect(() => {
		if (!relay || !hired) return;
		const seeker: Seeker = { position: () => x.value, aim, hired: at => latest.current?.(at) };
		relay.seekers.add(seeker);
		return () => { relay.seekers.delete(seeker); };
	}, [relay, x, !!hired]);
	return hired ? target : undefined;
}

export function useLoot(active: boolean, position: () => number, flee: (tool?: Stand) => void) {
	const relay = React.useContext(Relay), by = React.useContext(CarrierContext);
	const thief = useRef({ position, flee });
	thief.current = { position, flee };
	useEffect(() => {
		if (!relay || !active) return;
		const t = { by, position: () => thief.current.position(), flee: (tool?: Stand) => thief.current.flee(tool) };
		relay.thieves.add(t);
		return () => { relay.thieves.delete(t); };
	}, [relay, active]);
}

/** A tool that lies at `x`: a Greed who comes by takes it (`take`). */
export function useLooseTool(x: number, take: (by?: string) => boolean, tool: Stand = "bow") {
	const relay = React.useContext(Relay), latest = useRef(take);
	latest.current = take;
	useEffect(() => {
		if (!relay) return;
		const loot: Loose = { x, tool, publicOnly: true, take: by => latest.current(by) };
		relay.coins.add(loot);
		return () => { relay.coins.delete(loot); };
	}, [relay, x, tool]);
}

export function FreeGold({ spend, ...drops }: Drops & { spend: () => Promise<boolean> }) {
	const [coins, setCoins] = React.useState<{ id: number; x: number }[]>([]);
	const serial = useRef(0), latest = useRef(spend);
	latest.current = spend;
	const { heroX, manual } = drops;
	// in a camp for two every coin lies on the host's road: what the guest throws goes there
	const coop = React.useContext(CoopContext);
	useEffect(() => {
		if (coop?.role !== "host") return;
		coop.onToss = x => setCoins(prev => [...prev, { id: ++serial.current, x }]);
		return () => { coop.onToss = null; };
	}, [coop]);
	useEffect(() => onRein(rein => {
		if (!(rein.t === "tap" || (rein.t === "pull" && rein.on)) || offered() || !heroX || !manual?.value) return;
		const x = heroX.value, id = ++serial.current;
		void latest.current().then(ok => {
			if (!ok) return;
			if (coop?.role === "guest") coop.toss(x);
			else setCoins(prev => [...prev, { id, x }]);
		});
	}), [heroX, manual, coop]);
	return <>{coins.map(({ id, x }) => <CoinDrop key={id} {...drops} thrown x={x} from={x}
		onLost={() => setCoins(prev => prev.filter(c => c.id !== id))} />)}</>;
}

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
	const { manual, heroX, pickup } = drops, coop = React.useContext(CoopContext);
	useEffect(() => {
		if (!manual || !heroX || !pickup) return;
		const look = setInterval(() => {
			if (!relay.coins.size && !relay.hasSavings() && !relay.hasRunners()) return;
			const king = manual.value === 1 && !gallop?.value ? heroX.value : undefined;
			relay.step(king, refill.current, (from, n) => {
				const add = Array.from({ length: n }, (_, i) => ({ id: ++next.current, from, x: king! + (i % 5 - 2) * .4 }));
				setGifts(prev => [...prev, ...add]);
			});
			// each of the other riders collects for his own purse
			peersAt.value.forEach((at, seat) => at !== NOBODY && relay.step(at, refill.current, (from, n) => {
				emitFx({ t: "coinPick", x: from });
				for (let i = 0; i < n; i++) if (coop?.role === "host") coop.asRider(seat, pickup); else pickup();
			}));
		}, 180);
		return () => clearInterval(look);
	}, [relay, manual, heroX, gallop, !!pickup, coop]);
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
export function CoinDrop({ mine, ...drop }: React.ComponentProps<typeof RoadCoin> & { /** poured out for this rider alone */ mine?: boolean }) {
	const coop = React.useContext(CoopContext);
	// the guest of a camp for two sees the coins of the host's road (CoopRiders.tsx), or each would be there twice
	if (coop?.role === "guest" && !mine) return <Elsewhere life={drop.life} onLost={drop.onLost} />;
	return <RoadCoin {...drop} host={coop?.role === "host" ? coop : undefined} />;
}
function Elsewhere({ life = DROP_MS, onLost }: { life?: number; onLost?: () => void }) {
	const lost = useRef(onLost);
	lost.current = onLost;
	useEffect(() => {
		const late = setTimeout(() => lost.current?.(), life);
		return () => clearTimeout(late);
	}, [life]);
	return null;
}
let lastCoin = 0;
function RoadCoin({ host, gift, loose, thrown, claimed, life = DROP_MS, quiet, scale, x, from, onLost, heroX, manual, pickup }: { /** the guest of this camp sees it too, and may be first */ host?: CoopHost; gift?: boolean; loose?: boolean; thrown?: boolean; claimed?: () => void; /** ms until it is gone */ life?: number; quiet: boolean; scale: number; x: number; /** who throws it, when it does not fall straight down */ from?: number; /** nobody took it */ onLost?: () => void; heroX?: SharedValue<number>; manual?: SharedValue<number>; pickup?: () => void }) {
	const elapsed = useSharedValue(0);
	const taken = useSharedValue(false);
	const fly = useSharedValue(0);
	const gone = useRef(false);
	useEffect(() => {
		if (quiet && !thrown) {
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
		if (!relay || gift || !pickup || gone.current) return;
		const coin = { x, publicOnly: !loose, take: () => {
			if (gone.current || taken.value) return false;
			gone.current = taken.value = true;
			fly.value = 1;
			cancelAnimation(elapsed);
			claimedRef.current?.();
			lost.current?.();
			emitFx({ t: "coinPick", x });
			return true;
		} };
		const timer = setTimeout(() => { if (!gone.current) relay.coins.add(coin); }, 450);
		const end = setTimeout(() => relay.coins.delete(coin), life);
		return () => { clearTimeout(timer); clearTimeout(end); relay.coins.delete(coin); };
	}, [relay, gift, loose, !!pickup, x, life, taken, fly, elapsed]);
	const claimedRef = useRef(claimed);
	claimedRef.current = claimed;
	const lost = useRef(onLost);
	lost.current = onLost;
	useEffect(() => {
		const late = setTimeout(() => { if (gift || !gone.current) lost.current?.(); }, life);
		return () => clearTimeout(late);
	}, []);
	const collect = () => {
		if (gone.current) return;
		gone.current = true;
		emitFx({ t: "coinPick", x });
		pickup?.();
		if (!gift && lost.current) setTimeout(() => lost.current?.(), 240);
	};
	const collected = useRef(collect);
	collected.current = collect;
	useEffect(() => {
		if (!host || gift || !pickup) return;
		const id = ++lastCoin, since = campNow();
		host.drops.set(id, { id, x, ripe: () => campNow() - since > (thrown ? 1900 : 450), take: () => {
			if (gone.current || taken.value) return;
			taken.value = true;
			fly.value = 1;
			collected.current();
		}, lies: () => !gone.current });
		return () => { host.drops.delete(id); };
	}, [host, gift, thrown, !!pickup, x, taken, fly]);
	// the flag given to useFrameCallback counts only on the first render: a drop that lay there before he took the reins must wake
	const reach = useFrameCallback(() => {
		if (!taken.value && pickup && manual && heroX && (gift ? elapsed.value >= 450 : (!thrown || elapsed.value >= 1900) && canCollectDrop(manual.value, heroX.value, x, elapsed.value, life))) {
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
