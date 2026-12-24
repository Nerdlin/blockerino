import { SIZE } from "@/constants/SceneScale";
import { SiegeMachine } from "../SiegeMachine";
import { squadPosition } from "@/constants/Frontier";
import React, { useContext, useEffect } from "react";
import { View } from "react-native";
import { FrontArt, MarchArt } from "../FrontArt";
import { SITE } from "@/constants/CampLayout";
import { useWalk, Walker } from "./people";
import { emitFx } from "@/siege-engine/fx";
import { SHIELDS, SMITH_MS, type Front, type Station, type Assault, ASSAULT_MS } from "@/constants/CampFront";
import Svg, { Path } from "react-native-svg";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import type { PeopleSheet } from "@/constants/CampPeople";
import { CORE_X, RIFT_WEST, RIFT_EAST } from "@/constants/CampWorld";
import { GROUND, SheetView, Perch, Guard, SQUAD_ARCHER, styles } from "./parts";
import type { Season } from "@/siege-engine/scenery";
import { siegeTag } from "@/siege-engine/tag";
import { SpotArt, spotSize } from "./Spot";
import { Arrow } from "./arrow";
import { CoinArt, CoinDrop } from "./drops";

/** What the soldiers need from the world around them and the raid does not pass down: is it day, and where each squad is. */
export const CampDayContext = React.createContext<{ day: boolean; live: Map<string, SharedValue<number>> }>({ day: true, live: new Map() });

/** A man with a spear or a sword: legs going while he walks, the guard's stance and thrust when he stands. `x` is his middle. */
function Soldier({ x, knight = false, squire = false, moving, facing = 1, west, attack, quiet, scale }: {
	x: number; knight?: boolean; squire?: boolean; moving: boolean; facing?: number; west: boolean; attack: boolean; quiet: boolean; scale: number;
}) {
	// a knight's march strip is the guard's own; a spearman's strip doubles as his thrust, so it is drawn without the lunge
	if (!moving || knight || squire || quiet) return <Guard x={x} knight={knight} squire={squire} walking={moving} west={moving ? facing < 0 : west} attack={attack && !moving} quiet={quiet} scale={scale} />;
	const h = SIZE.foot;
	return <View testID="camp-pike" style={[styles.actor, { left: (x - h * 56 / 44 / 2) * scale, top: (GROUND - h) * scale, transform: [{ scaleX: facing }] }]}>
		<MarchArt name="spear" height={h * scale} />
	</View>;
}

/** The west pikeman walks down to the shore by day and fishes with his spear; at night he is back at the gate. */
export function FishingGuard({ gate, daylight, alert, ...drops }: Omit<React.ComponentProps<typeof CoinDrop>, "x"> & {
	gate: number; daylight: boolean; alert: boolean;
}) {
	const { scale, quiet } = drops;
	const post = gate - 4;
	const shore = gate - 16;
	const x = useSharedValue(quiet && daylight ? shore : post);
	const [there, setThere] = React.useState(false);
	const [thrust, setThrust] = React.useState(false);
	const [caught, setCaught] = React.useState(false);
	const to = daylight ? shore : post;
	const { moving, dir } = useWalk(x, { to, speed: 6, quiet, onArrive: () => setThere(daylight) });
	useEffect(() => {
		if (!daylight) { setThere(false); setCaught(false); setThrust(false); }
	}, [daylight]);
	// wait, thrust once, wait again; only the first fish of the day is worth a coin
	useEffect(() => {
		if (!there) return;
		let back: ReturnType<typeof setTimeout>;
		const beat = setInterval(() => {
			setThrust(true);
			setCaught(true);
			back = setTimeout(() => setThrust(false), 750);
		}, 4000);
		return () => { clearInterval(beat); clearTimeout(back); setThrust(false); };
	}, [there]);
	const walk = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * scale }] }));
	return <>
		<Animated.View testID="shore-pike" style={[styles.actor, walk]}>
			<Soldier x={0} west moving={moving} facing={dir} attack={alert || thrust} quiet={quiet} scale={scale} />
		</Animated.View>
		{caught && daylight && <CoinDrop {...drops} x={gate - 17}/>}
	</>;
}

/** The east pikeman beats a path outside his gate by day. */
export function EastPike({ scale, gate, daylight, alert, quiet }: { scale: number; gate: number; daylight: boolean; alert: boolean; quiet: boolean }) {
	const x = useSharedValue(gate + 4);
	const out = daylight && !alert;
	const to = out ? gate + 9 : gate + 4;
	const { moving, dir } = useWalk(x, { to, roam: out ? 5 : 0, speed: 2, roamSpeed: 2, pause: 1500, quiet });
	const walk = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * scale }] }));
	return <Animated.View testID="east-pike" style={[styles.actor, walk]}>
		<Soldier x={0} west={false} moving={moving} facing={dir} attack={alert} quiet={quiet} scale={scale} />
	</Animated.View>;
}

export function BombTrain({ escorts, start, target, scale, quiet, sheet }: { escorts: number; start: number; target: number; scale: number; quiet: boolean; sheet: PeopleSheet }) {
	const t = useSharedValue(0);
	const frame = useSharedValue(0);
	
	useEffect(() => {
		const age = Math.max(0, Date.now() - start);
		t.value = Math.min(1, age / 28000);
		if (!quiet) {
			t.value = withTiming(1, { duration: Math.max(0, 28000 - age), easing: Easing.linear });
			frame.value = withRepeat(withTiming(sheet.frames - .51, { duration: 750, easing: Easing.linear }), -1, false);
		}
		return () => { cancelAnimation(t); cancelAnimation(frame); };
	}, [start, quiet, frame, sheet.frames, t]);
	const march = useAnimatedStyle(() => {
		const d = Math.min(1, t.value * 28 / 22);
		const x = CORE_X + 32 + (target - CORE_X - 32) * d;
		return { transform: [{ translateX: (quiet ? target : x) * scale }] };
	});
	const retreat = useAnimatedStyle(() => ({ transform: [{ translateX: -Math.max(0, 28 * t.value - 22) * 10 * scale }] }));
	// each man turns on his own spot: mirroring the whole file would swap it to the far side of the cart
	const turn = useAnimatedStyle(() => ({ transform: [{ scaleX: t.value > 22 / 28 ? -1 : 1 }] }));
	// One wheel revolution per circumference travelled. Stop the axle at ignition.
	const wheel = useAnimatedStyle(() => {
		const distance = Math.min(1, t.value * 28 / 22) * (target - CORE_X - 32);
		return {transform: [{rotate: distance / .7 + "rad"}]};
	});
	const suspension = useAnimatedStyle(() => ({
		transform: [{translateY: quiet ? 0 : -scale * .14 * Math.abs(Math.sin(t.value * 210))}],
	}));
	return <Animated.View testID="camp-bomb-train" style={[styles.actor, march]}>
		<Animated.View style={[styles.actor, retreat]}>
			{[-10, -6].map(dx => <Animated.View key={dx} style={[styles.actor, { left: dx * scale, top: (GROUND - sheet.h / (sheet.ppc ?? 6)) * scale, width: sheet.w / (sheet.ppc ?? 6) * scale }, turn]}>
				<SheetView sheet={sheet} scale={scale} frame={frame}/>
			</Animated.View>)}
			{Array.from({length: escorts}, (_, i) => <Animated.View key={i} style={[styles.actor, { left: (i ? -18 : -14) * scale, width: 0 }, turn]}>
				<Guard scale={scale} x={0} knight walking quiet={quiet} attack={false} />
			</Animated.View>)}
		</Animated.View>
		<Animated.View style={[styles.actor, { top: (GROUND - 4) * scale }]}>
			<Animated.View testID="bomb-cart" style={suspension}>
				<FrontArt name="bomb" height={4 * scale}/>
				<Animated.View style={[styles.actor, {top: 2.37 * scale, left: .08 * scale, width: 1.6 * scale, height: 1.6 * scale}, wheel]}>
					<Svg width={1.6 * scale} height={1.6 * scale} viewBox="0 0 16 16">
						<Path fill="#241620" stroke="#ac7146" strokeWidth="1.5" d="M5 1h6l4 4v6l-4 4H5l-4-4V5z"/>
						<Path fill="#905330" d="M7 1h2v14H7zM1 7h14v2H1z"/>
						<Path fill="#f4bc69" d="M6 6h4v4H6zM10 1h2v2h-2z"/>
					</Svg>
				</Animated.View>
			</Animated.View>
		</Animated.View>
	</Animated.View>;
}

/** The sword on the rack by the anvil: bought, and waiting for the squire who comes for it. */
function Blade({ forge, start, scale, quiet }: { forge: number; start: number; scale: number; quiet: boolean }) {
	const p = useSharedValue(0);
	useEffect(() => {
		const age = Math.max(0, Date.now() - start);
		p.value = quiet ? 1 : Math.min(1, age / SMITH_MS);
		if (!quiet) p.value = withTiming(1, {duration: Math.max(1, SMITH_MS - age), easing: Easing.linear});
		return () => cancelAnimation(p);
	}, [start, quiet, p]);
	const blade = useAnimatedStyle(() => ({transform: [{translateY: -.5 * scale * Math.sin(p.value * Math.PI)}]}));
	return <Animated.View testID="forged-sword" style={[styles.actor, {left: (forge - spotSize("sword").w / 2) * scale, top: (GROUND - 1.7 - spotSize("sword").h) * scale}, blade]}>
		<SpotArt name="sword" k={scale / 6} />
	</Animated.View>;
}

/** Where squad `index` keeps watch: the middle of its knight. The paid assault sets out from here. */
export function squadPostX(front: Front, stations: Record<Station, number>, index: number) {
	const team = front.squads![index];
	const rank = front.horn ? index : front.squads!.slice(0, index).filter(other => other.side === team.side).length;
	const west = (front.horn ?? team.side) === "west";
	return (west ? stations.westCoin : stations.eastCoin) + (west ? 1 : -1) * 17 * rank;
}

/** How far behind the man with the shield archer `j` stands: close, one behind another. */
const fileX = (j: number) => 3 + j * 1.9;

/** The one who answers a bought shield: a villager runs to the keep, takes it off the wall and is a squire from then on. */
function Volunteer({ from, to, sheet, scale, taken }: { from: number; to: number; sheet: PeopleSheet; scale: number; taken: () => void }) {
	return <Walker testID="squire-to-be" sheet={sheet} scale={scale} from={from} to={to} speed={12} onArrive={() => { emitFx({ t: "spark", x: to }); taken(); }} />;
}

/** The man with the shield and his archers move as one: out from the keep, up and down their stretch by day, across the yard on the horn. */
function Squad({ hunter, fresh, post, from, west, knight, gone, armour, archers, forge, start, horn, alert, quiet, scale, sheet, lead }: {
	/** the archers of the village: they join a new squad one after another and change into its colours */ hunter: PeopleSheet; fresh: boolean;
	post: number; from?: number; west: boolean; knight: boolean; /** the knight is away with the bomb */ gone: boolean; armour: number; archers: number;
	/** where the anvil is, while this squire is being knighted */ forge?: number; start?: number; horn: boolean; alert: boolean; quiet: boolean; scale: number; sheet: PeopleSheet; /** the side he speaks for */ lead?: string;
}) {
	const { day, live } = useContext(CampDayContext);
	const x = useSharedValue(from ?? post);
	const [joined, setJoined] = React.useState(fresh && !quiet ? 0 : 4);
	const patrol = day && !alert && forge === undefined && joined >= archers;
	const { moving, dir: heading } = useWalk(x, { to: post, roam: patrol ? 5 : 0, speed: horn ? 10 : 6, roamSpeed: 1.5, pause: 4000, quiet });
	const errand = useSharedValue(0);
	const away = forge === undefined ? 0 : forge - post;
	const smith = useWalk(errand, { to: away, speed: forge === undefined ? 8 : Math.max(8, Math.abs(away) / SMITH_MS * 1250), quiet });
	useEffect(() => {
		if (!lead) return;
		live.set(lead, x);
		return () => { live.delete(lead); };
	}, [lead, live, x]);
	const step = useSharedValue(0);
	useEffect(() => {
		if (moving && !quiet) step.value = withRepeat(withTiming(sheet.frames - .51, { duration: 760, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(step);
	}, [moving, quiet, sheet.frames, step]);
	const group = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * scale }] }));
	const own = useAnimatedStyle(() => ({ transform: [{ translateX: errand.value * scale }] }));
	const dir = west ? 1 : -1;
	// a sword from the forge, a coin for his shield: both show on him at once
	const worn = React.useRef({ knight, armour });
	useEffect(() => {
		const was = worn.current;
		worn.current = { knight, armour };
		if (!quiet && ((knight && !was.knight) || (forge === undefined && armour > was.armour))) emitFx({ t: "spark", x: x.value + errand.value });
	}, [knight, armour]);
	return <>
		{Array.from({ length: Math.max(0, archers - joined) }, (_, k) => joined + k).map(j => <Walker key={"join" + j} testID="archer-joins" sheet={hunter} scale={scale} speed={11}
			from={post - dir * (7 + j * 2)} to={post + dir * fileX(j)} onArrive={() => { emitFx({ t: "spark", x: post + dir * fileX(j) }); setJoined(n => n + 1); }} />)}
		<Animated.View testID="camp-squad" style={[styles.actor, group]}>
			<Animated.View testID={forge === undefined ? undefined : "squire-at-forge"} style={[styles.actor, own]}>
				{!gone && <Soldier x={0} knight={knight} squire moving={moving || smith.moving} facing={smith.moving ? smith.dir : heading}
					west={forge === undefined ? west : forge < post} attack={alert && forge === undefined} quiet={quiet} scale={scale} />}
			</Animated.View>
			{Array.from({ length: gone ? 0 : armour }, (_, j) => <View key={j} testID="squad-shield" style={[styles.actor, { top: (GROUND - 4.8) * scale, left: (.75 * j - armour * .375) * scale }]}><CoinArt size={.6 * scale} /></View>)}
			{!quiet && Array.from({ length: Math.min(joined, archers) }, (_, j) => moving
				? <View key={"walk" + j} style={[styles.actor, { left: (dir * fileX(j) - sheet.w / (sheet.ppc ?? 6) / 2) * scale, top: (GROUND - sheet.h / (sheet.ppc ?? 6)) * scale, transform: [{ scaleX: heading }] }]}>
					<SheetView sheet={sheet} frame={step} scale={scale} />
				</View>
				: <Perch key={"guard" + j} sheet={sheet} faceLeft={west} left={dir * fileX(j) - 1.5} row={GROUND} scale={scale} alert={alert} delay={j * 230} />)}
		</Animated.View>
		{forge !== undefined && <Blade forge={forge} start={start!} scale={scale} quiet={quiet} />}
	</>;
}

export function MilitaryPosts({ front, stations, scale, tier, quiet, sheet, alert, season, villager }: {
	/** who comes for a bought shield */ villager: PeopleSheet; season: Season; front: Front; stations: Record<Station, number>; scale: number; tier: number; quiet: boolean; sheet: PeopleSheet; alert: boolean;
}) {
	// squads that were here when the scene opened stand at their posts; one bought later walks out from the keep
	const [known] = React.useState(() => new Set(front.squads?.map((_, i) => i)));
	const [armed, setArmed] = React.useState(() => new Set(known));
	const enlisted = (i: number) => quiet || armed.has(i) || front.assault?.squad === front.squads?.[i];
	/** what hangs on hook `n` of a side: the shield, or the banner of the squad that has taken it */
	const taken = (side: string) => front.squads?.filter((s, i) => s.side === side && enlisted(i)).length ?? 0;
	if (tier < 2) return null;
	// a man is 3.2 cells: the anvil comes to his waist and a little over
	const rack = (slot: Station, kind: "forge" | "barrel") =>
		<View testID={"post-" + slot} {...siegeTag({ siegeGlow: "yes" })} style={[styles.actor, { left: (stations[slot] - 3) * scale, top: (GROUND - 7) * scale }]}>
			<View style={{ width: scale * 6, height: scale * 7, alignItems: "center", justifyContent: "flex-end" }}>
				<FrontArt name={slot === "bomb" ? "bomb" : kind === "forge" ? "anvil" : "barrel"} height={scale * (slot === "bomb" ? 3.2 : kind === "forge" ? 1.8 : 2.1)} />
			</View>
		</View>;
	// the border: a banner on a pole, a lantern under it and a board that points the way out
	const post = (slot: "westFlag" | "eastFlag") => {
		const west = slot === "westFlag", { w, h } = spotSize("post"), pole = 9 / 6;
		return <View testID={"post-" + slot} {...siegeTag({ siege: "build", siegeGlow: "yes", siegeLight: "torch" })} style={[styles.actor, { left: (stations[slot] - (west ? w - pole : pole)) * scale, top: (GROUND - h) * scale }]}>
			<SpotArt name="post" season={season} k={scale / 6} flip={west} ms={quiet ? 0 : 190} />
		</View>;
	};
	return <>
		{tier>=3&&!front.engine&&<View testID="engine-workshop" {...siegeTag({ siegeGlow: "yes" })} style={[styles.actor,{left:(stations.engine-4.95)*scale,top:(GROUND-SIZE.rider)*scale}]}><SiegeMachine scale={scale}/></View>}
		{!front.pikes && <View testID="pike-outfitter" {...siegeTag({ siegeGlow: "yes" })} style={[styles.actor, {left: (stations.pikes - 2) * scale, top: (GROUND - 3.6) * scale}]}>
			<Svg width={3 * scale} height={3.6 * scale} viewBox="0 0 15 18">
				<Path fill="#2b1a22" d="M0 8h15v3H0zM0 15h15v3H0z"/>
				<Path fill="#8b5a33" d="M1 9h13v1H1zM1 16h13v1H1zM3 3h1v15H3zM7 3h1v15H7zM11 3h1v15h-1z"/>
				<Path fill="#cfd8e6" d="M3.5 0l1.5 3H2zM7.5 0L9 3H6zM11.5 0l1.5 3h-3z"/>
			</Svg>
		</View>}
		{(["west","east"] as const).map(side=>{
			const slot=side==="west"?"westShield":"eastShield";
			// on the front wall of the keep: over a man's head, clear of the gate below the middle
			return <View key={side} testID={"post-"+slot} {...siegeTag({ siegeGlow: "yes" })} style={[styles.actor,{left:stations[slot]*scale,top:(GROUND-8)*scale}]}>
				{Array.from({length:SHIELDS},(_,n)=>{
					const art=n<taken(side)?"banner":"shield";
					return <View key={n} testID={"keep-"+art} style={[styles.actor,{left:((n-(SHIELDS-1)/2)*2.7-spotSize(art).w/2)*scale,top:(art==="shield"?1:0)*scale}]}><SpotArt name={art} k={scale/6}/></View>;
				})}
			</View>
		})}
		{post("westFlag")}{post("eastFlag")}
		{tier === 6 && !front.hp.east && !front.bomb && !front.detonated && rack("bomb", "barrel")}
		{tier >= 5 && rack("forge", "forge")}{tier >= 4 && rack("barrel", "barrel")}
		{!front.sailing && front.squads?.map((team, i, all) => {
			if (front.assault?.squad === team) return null;
			const escort = !!front.bomb && team.knight && all.slice(0, i).filter(t => t.knight).length < 2;
			const smithing = front.forging?.index === i;
			const shield = stations[team.side === "west" ? "westShield" : "eastShield"];
			if (!enlisted(i)) return <Volunteer key={"new" + i} from={shield + (team.side === "west" ? -20 : 24)} to={shield} sheet={villager} scale={scale} taken={() => setArmed(set => new Set(set).add(i))} />;
			return <Squad key={i} post={squadPostX(front, stations, i)} hunter={sheet} fresh={!known.has(i)} from={known.has(i) ? undefined : shield}
				west={(front.horn ?? team.side) === "west"} horn={!!front.horn} knight={team.knight} gone={escort} armour={smithing ? 0 : team.armour} archers={team.archers}
				forge={smithing ? stations.forge : undefined} start={front.forging?.start} alert={alert} quiet={quiet} scale={scale} sheet={SQUAD_ARCHER}
				lead={all.findIndex(t => t.side === team.side) === i ? team.side : undefined} />;
		})}
	</>;
}

export function Sortie({ scale, order, quiet }: { scale: number; order: Assault; quiet: boolean }) {
	const sheet = SQUAD_ARCHER;
	const age = useSharedValue(0);
	const dir = order.side === "east" ? 1 : -1;
	
	const destination = (order.target ?? (dir === 1 ? RIFT_EAST : RIFT_WEST)) - dir * 7;
	const [march, setMarch] = React.useState(true);
	useEffect(() => {
		const elapsed = Math.max(0, Date.now() - order.start);
		const end = 2 * ASSAULT_MS + 6000;
		age.value = elapsed;
		if (!quiet) age.value = withTiming(end, { duration: Math.max(0, end - elapsed), easing: Easing.linear });
		setMarch(elapsed < ASSAULT_MS);
		const stop = setTimeout(() => setMarch(false), Math.max(0, ASSAULT_MS - elapsed));
		return () => { clearTimeout(stop); cancelAnimation(age); };
	}, [order.start, age, quiet]);
	// it sets out from wherever the patrol had got to, and falls into step with its orders
	const { live } = useContext(CampDayContext);
	const ease = useSharedValue(0);
	useEffect(() => {
		const at = live.get(order.side);
		const off = at && !quiet && Date.now() - order.start < 1500 ? at.value - (order.origin ?? at.value) : 0;
		if (Math.abs(off) > 8) return;
		ease.value = off;
		// even steps, slower than the march, so that closing the gap never carries them backwards
		ease.value = withTiming(0, { duration: 1500, easing: Easing.linear });
		return () => cancelAnimation(ease);
	}, [order.start]);
	const position = useAnimatedStyle(() => {
		return { transform: [{ translateX: (quiet ? destination : squadPosition(order, order.start + age.value) + ease.value) * scale }] };
	});
	// the coins on his armour are drawn, and lost, by ShieldCoins (Invaders.tsx)
	const strength = (order.squad?.archers ?? 0) + Number(order.squad?.knight ?? false);
	const before = React.useRef(strength);
	const [lost, setLost] = React.useState(0);
	useEffect(() => {
		const hurt = strength < before.current;
		before.current = strength;
		if (!hurt || quiet) return;
		setLost(n => n + 1);
	}, [strength, quiet]);
	const returning = order.hits >= 3;
	const firing = !march && !returning;
	const frame = useSharedValue(0);
	useEffect(() => {
		if (!quiet) frame.value = withRepeat(withTiming(sheet.frames - .51, { duration: 760, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(frame);
	}, [sheet.frames, quiet, frame]);
	return <Animated.View testID="camp-sortie" style={[styles.actor, position]}>
		<Guard walking={!firing} scale={scale} knight={order.squad?.knight ?? true} squire x={0} west={returning ? dir === 1 : dir === -1} attack={firing} quiet={quiet} />
		{lost > 0 && <LostCoin key={lost} scale={scale} />}
		{[0, 1, 2, 3].map(fileX).slice(0, order.squad?.archers ?? 2).map((d, i) => <React.Fragment key={d}>
			{firing && !quiet ? <>
				<Perch scale={scale} row={GROUND} left={-dir * d - 1.5} faceLeft={dir < 0} sheet={sheet} delay={i * 320} alert />
				<Arrow fromX={-dir * d} target={dir * 6} row={GROUND - 2.3} targetRow={GROUND - 4} dir={dir} scale={scale} delay={950 + i * 320} />
			</> : <View style={[styles.actor, { top: (GROUND - sheet.h / (sheet.ppc ?? 6)) * scale, left: (-dir * d - 2) * scale, transform: [{ scaleX: returning ? -dir : dir }] }]}>
				<SheetView sheet={sheet} frame={frame} scale={scale} />
			</View>}
		</React.Fragment>)}
	</Animated.View>;
}

/** A piece of armour knocked off: it drops and is gone, there is nothing to pick up. */
function LostCoin({ scale }: { scale: number }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withTiming(1, { duration: 700, easing: Easing.linear });
		return () => cancelAnimation(t);
	}, [t]);
	const fall = useAnimatedStyle(() => ({ opacity: 1 - t.value * t.value, transform: [{ translateX: t.value * 1.6 * scale }, { translateY: (t.value * t.value * 7 - t.value * 3) * scale }] }));
	return <Animated.View testID="lost-armour" style={[styles.actor, { top: (GROUND - SIZE.foot - .9) * scale }, fall]}><CoinArt size={.7 * scale} /></Animated.View>;
}
