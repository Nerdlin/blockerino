import { campNow, setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import React, { useEffect, useState } from "react";
import { Image, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { guides, islandOf, launchShip, LAUNCH_MS, mineOf, passenger, settleLaunch, shipBusy, shipReady, shipStage, SHIP_WORK_MS, type Front, type Guide } from "@/constants/CampFront";
import { CREW_MS, deckDrop, launchX, SITE } from "@/constants/CampLayout";
import { type PeopleSheet } from "@/constants/CampPeople";
import { SIZE } from "@/constants/SceneScale";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag, useSiegeEngineOn } from "@/siege-engine/tag";
import { CoastArt, guideIds } from "../Coast";
import { FrontArt, MarchArt } from "../FrontArt";
import { Knocker, useWalk, Walker } from "./people";
import { GROUND, inBox, PIXELATED, SheetView } from "./parts";
import { Scaffold } from "./Raise";
import { Ship } from "./Ship";
import { Sprite, SpriteLoop } from "./Sprite";
import { Spot } from "./Spot";
import { FOLK_RUN } from "@/constants/Stride";

type Change = (next: (front: Front) => Front) => void;

/** The clock of the stocks: a stage shows when its work is done, and the finished ship rolls once the portal in her way is gone. */
export function useShipyard(front: Front, change: Change, on: boolean) {
	const [now, look] = useState(() => campNow());
	const busy = shipBusy(front, now), ready = shipReady(front, now);
	// an order given after the last look: until its work is done the older hour says "busy" too
	useEffect(() => { look(campNow()); }, [on, front.shipAt]);
	useEffect(() => {
		if (!on || !busy) return;
		const done = setTimeout(() => look(campNow()), Math.max(0, front.shipAt! + SHIP_WORK_MS - campNow()) + 20);
		return () => clearTimeout(done);
	}, [on, busy, front.shipAt]);
	useEffect(() => { if (on && ready && !front.hp.west) change((f) => launchShip(f, campNow())); }, [on, ready, front.hp.west, change]);
	useEffect(() => {
		if (!on || !front.launch) return;
		const afloat = setTimeout(() => change((f) => settleLaunch(f, Math.max(campNow(), (f.launch ?? 0) + LAUNCH_MS))), Math.max(0, front.launch + LAUNCH_MS - campNow()) + 10);
		return () => clearTimeout(afloat);
	}, [on, front.launch, change]);
	return { busy, ready, stage: shipStage(front, now) };
}

/** How far under the grass of the bank her keel lies once she floats, cells. */
const AFLOAT = 3.4;

/** The ship in the wood: the wreck, her stages with the builders at work, and her way down to the water. */
export function Shipyard({ front, stage, busy, scale, quiet, builder }: { front: Front; stage: number; busy: boolean; scale: number; quiet: boolean; builder: PeopleSheet }) {
	const inset = islandOf(front).inset;
	const roll = useSharedValue(0);
	useEffect(() => {
		if (!front.launch) { roll.value = 0; return; }
		const age = Math.max(0, campNow() - front.launch);
		roll.value = quiet ? 0 : age / LAUNCH_MS;
		if (!quiet) roll.value = withTiming(1, { duration: Math.max(0, LAUNCH_MS - age), easing: Easing.linear });
		// the rollers groan, the crew sings out: a knock now and then, and a splash at the end
		const knocks = quiet ? [] : [1200, 3000, 5000, 7000, 9000, 11000].map((ms) => setTimeout(() => emitFx({ t: "hammer", x: launchX(ms / LAUNCH_MS, inset), kind: "build" }), Math.max(0, ms - age)));
		return () => { cancelAnimation(roll); knocks.forEach(clearTimeout); };
	}, [front.launch, quiet, roll, inset]);
	const way = useAnimatedStyle(() => {
		const x = launchX(roll.value, inset);
		// over the shore her bow goes down, then she floats
		const wet = Math.max(0, Math.min(1, (SITE.pier + inset + 22 - x) / 16));
		// off the stocks she sinks to her waterline, on an even keel
		return { transform: [{ translateX: (x - 12.5) * scale }, { translateY: wet * AFLOAT * scale }] };
	});
	// a stage is finished; the last of them sets her free
	const worked = React.useRef(busy);
	useEffect(() => {
		if (worked.current && !busy && !quiet) emitFx({ t: "built", x: SITE.stocks });
		worked.current = busy;
	}, [busy, quiet]);
	if (front.boat) return null;
	// from the first coin until she rolls three men belong to her: one astern, one at the bow, one up on the staging. While a stage is
	// being raised their hammers ring; between two coins they look her over
	const men = front.launch || !front.ship ? [] : [{ x: SITE.stocks - 11.5, up: 0, flip: false }, { x: SITE.stocks + 9, up: 0, flip: true }, { x: SITE.stocks + 1.5, up: 4, flip: false }];
	return <>
		<Animated.View testID={"stocks-" + stage} pointerEvents="none" {...siegeTag({ siege: "back", siegeGlow: "yes" })} style={[{ position: "absolute", left: 0, top: (GROUND - 15) * scale }, way]}>
			{/* the last stage is the ship herself, as she will lie at the pier */}
			{stage < 4 ? <Sprite name="ship" frame={stage} k={scale / 8} /> : <Ship x={12.5} floor={15} water={15} ashore set={false} under={false} quiet scale={scale} />}
		</Animated.View>
		{front.launch && !quiet ? <Pushers way={roll} inset={inset} scale={scale} sheet={builder} /> : null}
		{busy && <Scaffold x={SITE.stocks} w={24} h={12} scale={scale} />}
		{!quiet && men.map(({ x, up, flip }, i) => (busy || !up) && <View key={i} testID="shipwright" pointerEvents="none" style={{ position: "absolute", left: 0, top: -up * scale }}>
			{busy ? <Knocker sheet={builder} scale={scale} x={x} phase={i * .3} flip={flip} /> : <Loiterer sheet={builder} scale={scale} x={x} flip={flip} />}
		</View>)}
	</>;
}
/** Waits for the next coin. */
function Loiterer({ sheet, scale, x, flip }: { sheet: PeopleSheet; scale: number; x: number; flip: boolean }) {
	const still = useSharedValue(0), ppc = sheet.ppc ?? 6;
	return <View style={{ position: "absolute", left: (x + inBox(sheet)) * scale, top: (GROUND - sheet.h / ppc) * scale, transform: [{ scaleX: flip ? -1 : 1 }] }}><SheetView sheet={sheet} scale={scale} frame={still} /></View>;
}
/** Two builders put their shoulders to her stern. */
function Pushers({ way, inset, scale, sheet }: { way: { value: number }; inset: number; scale: number; sheet: PeopleSheet }) {
	const style = useAnimatedStyle(() => ({ opacity: way.value < .82 ? 1 : 0, transform: [{ translateX: (Math.max(SITE.pier + inset + 24, launchX(way.value, inset) + 12)) * scale }] }));
	return <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0 }, style]}>
		{[0, 1].map((i) => <View key={i} style={{ position: "absolute", left: 0, top: 0 }}><Treader sheet={sheet} scale={scale} x={i * 2.6} /></View>)}
	</Animated.View>;
}
/** Walks on the spot, westward. */
function Treader({ sheet, scale, x }: { sheet: PeopleSheet; scale: number; x: number }) {
	const step = useSharedValue(0);
	useEffect(() => {
		step.value = withTiming(800, { duration: 100000, easing: Easing.linear });
		return () => cancelAnimation(step);
	}, [step]);
	const ppc = sheet.ppc ?? 6, k = scale / ppc;
	const legs = useAnimatedStyle(() => ({ transform: [{ translateX: -(Math.floor(step.value) % sheet.frames) * sheet.w * k }] }));
	return <View style={{ position: "absolute", left: (x + inBox(sheet)) * scale, top: (GROUND - sheet.h / ppc) * scale, width: sheet.w * k, height: sheet.h * k, overflow: "hidden", transform: [{ scaleX: -1 }] }}>
		<Animated.Image source={sheet.src} resizeMode="stretch" style={[{ width: sheet.w * sheet.frames * k, height: sheet.h * k }, PIXELATED, legs]} />
	</View>;
}

/** The bell on the shore. It swings for as long as the crew is on its way. */
export function Bell({ front, scale, quiet }: { front: Front; scale: number; quiet: boolean }) {
	const x = SITE.bell + islandOf(front).inset;
	const [ringing, ring] = useState(false);
	useEffect(() => {
		const left = front.bell ? front.bell + 3600 - campNow() : 0;
		if (left <= 0 || quiet) { ring(false); return; }
		ring(true);
		const still = setTimeout(() => ring(false), left);
		return () => clearTimeout(still);
	}, [front.bell, quiet]);
	const [side, swing] = useState(1);
	useEffect(() => {
		if (!ringing) { swing(1); return; }
		// left, middle, right and back again, a stroke at either end
		let n = 0;
		const beat = setInterval(() => { n++; swing([1, 0, 1, 2][n % 4]); }, 170);
		return () => clearInterval(beat);
	}, [ringing]);
	return <Spot name="redbell" testID="ship-bell" x={x} frame={side} scale={scale} tag={siegeTag({ siege: "back", siegeGlow: "yes" })} />;
}

/** The mine of the island: boarded up until it is paid for, then at work for good. */
export function MineSite({ front, scale, quiet, builder }: { front: Front; scale: number; quiet: boolean; builder: PeopleSheet }) {
	const mine = mineOf(front);
	if (!mine) return null;
	const first = mine.tech === 1 ? 0 : 3, open = (front.mine ?? 0) >= mine.coins, k = scale / 8;
	return <>
		<View testID={"mine-" + (open ? "open" : "shut")} pointerEvents="none" {...siegeTag({ siege: "back", siegeGlow: "yes", ...(open ? { siegeLight: "window" as const } : {}) })} style={{ position: "absolute", left: SITE.mine * scale - 56 * k, top: GROUND * scale - 85 * k }}>
			{open && !quiet ? <SpriteLoop name="mine" from={first + 1} count={2} ms={620} k={k} /> : <Sprite name="mine" frame={first + Number(open)} k={k} />}
		</View>
		{!quiet && (open || !!front.mine) && <Knocker sheet={builder} scale={scale} x={SITE.mine - 9} phase={.2} silent={open} />}
	</>;
}

// ---- the crew -------------------------------------------------------------------------------------------------------

export type Hand = { kind: "knight" | "spear" | "archer" | "builder"; } | { kind: "sage"; guide: Guide } | { kind: "dog" };
/** Who sails with the rider: his squads, an archer and a builder of the village, the hermit who follows him and the dog. */
export function crewOf(front: Front, levels: { wall: number; tower: number }): Hand[] {
	const guide = passenger(front) ?? guides(front)[0];
	const hands: Hand[] = [
		...(front.squads ?? []).map((team) => ({ kind: team.knight ? "knight" as const : "spear" as const })),
		...(levels.tower ? [{ kind: "archer" as const }] : []), ...(levels.wall ? [{ kind: "builder" as const }] : []),
		...(guide ? [{ kind: "sage" as const, guide }] : []), ...(front.dog ? [{ kind: "dog" as const }] : []),
	];
	return hands.slice(0, 8);
}
/** The place of hand `i` of `n` on the deck, cells from the middle of the ship: from the bow to the mast, and the rider behind it. */
export const deckSpot = (i: number, n: number) => -7.2 + i * Math.min(1.3, 5.6 / Math.max(1, n - 1));

/** One of the crew in a box four cells wide, his feet at its lower edge, looking west with `flip`. */
export function HandArt({ hand, scale, walk = false, flip = false, folk }: { hand: Hand; scale: number; walk?: boolean; flip?: boolean; folk: { archer: PeopleSheet; builder: PeopleSheet } }) {
	const still = useSharedValue(0);
	const h = SIZE.foot;
	const box = { position: "absolute" as const, left: 0, top: (GROUND - h) * scale, width: 4 * scale, height: h * scale, alignItems: "center" as const, justifyContent: "flex-end" as const, transform: [{ scaleX: flip ? -1 : 1 }] };
	if (hand.kind === "dog") return <View style={box}><CoastArt id={6} x={2 * scale} y={h * scale} h={SIZE.dog * scale} /></View>;
	if (hand.kind === "sage") return <View style={box}><CoastArt id={guideIds.indexOf(hand.guide)} x={2 * scale} y={h * scale} h={h * scale} /></View>;
	if (hand.kind === "archer" || hand.kind === "builder") {
		const sheet = folk[hand.kind], ppc = sheet.ppc ?? 6;
		return <View style={box}><View style={{ width: sheet.w / ppc * scale, height: sheet.h / ppc * scale }}><SheetView sheet={sheet} scale={scale} frame={still} /></View></View>;
	}
	return <View style={box}>{walk ? <MarchArt run name={hand.kind} height={h * scale} /> : <FrontArt name={hand.kind} height={h * scale} />}</View>;
}
function Boarder({ hand, from, to, berth, scale, quiet, wait, folk }: { hand: Hand; from: number; to: number; /** the middle of the ship */ berth: number; scale: number; quiet: boolean; wait: number; folk: { archer: PeopleSheet; builder: PeopleSheet } }) {
	const x = useSharedValue(quiet ? to : from);
	const [goal, setGoal] = useState(quiet ? to : from);
	useEffect(() => {
		const go = setTimeout(() => setGoal(to), quiet ? 0 : wait);
		return () => clearTimeout(go);
	}, [to, wait, quiet]);
	const { moving, dir } = useWalk(x, { to: goal, speed: FOLK_RUN, quiet });
	const engine = useSiegeEngineOn();
	const down = (at: number) => { "worklet"; return engine ? deckDrop(at - berth, true) : 0; };
	const place = useAnimatedStyle(() => ({ transform: [{ translateX: (x.value - 2) * scale }, { translateY: down(x.value) * scale }] }));
	if (hand.kind === "archer" || hand.kind === "builder") return <Walker testID="crew" down={down} sheet={folk[hand.kind]} scale={scale} from={from} to={goal} speed={FOLK_RUN} quiet={quiet} face={-1} />;
	return <Animated.View testID="crew" pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0 }, place]}>
		<HandArt hand={hand} scale={scale} walk={moving && !quiet} flip={moving ? dir < 0 : true} folk={folk} />
	</Animated.View>;
}

/** After the bell they come out of the wood one after another and go aboard; `ashore` turns the same way round after a landing. */
export function Crew({ hands, inset, since, ashore = false, scale, quiet, folk }: { hands: Hand[]; inset: number; since: number; ashore?: boolean; scale: number; quiet: boolean; folk: { archer: PeopleSheet; builder: PeopleSheet } }) {
	const berth = SITE.pier + inset;
	// whoever opens the scene later finds them where they went
	const [late] = useState(() => campNow() - since > CREW_MS);
	return <View testID={ashore ? "crew-ashore" : "crew-boarding"} pointerEvents="none" style={{ position: "absolute", left: 0, top: 0 }} {...siegeTag({ siege: "units" })}>
		{hands.map((hand, i) => {
			const deck = berth + deckSpot(i, hands.length), inland = berth + (ashore ? 110 : 34) + i * 2.4;
			return <Boarder key={i} berth={berth} hand={hand} scale={scale} quiet={quiet} folk={folk} from={ashore ? deck : late ? deck : inland} to={ashore ? inland : deck} wait={late ? 0 : i * 180} />;
		})}
	</View>;
}
