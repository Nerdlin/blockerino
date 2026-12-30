import { useHitFlash } from "./useHitFlash";
import { campNow, setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import React, { useContext, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { COMPANY } from "@/constants/Raids";
import { BOLT_DAMAGE, boltReaches, FoesContext, SpellContext, STONE_REACH, SweepContext, wardPace, WardsContext } from "@/constants/CampFoes";
import type { Flank } from "@/constants/CampWorld";
import { COLOSSUS_HP, COLOSSUS_PACE, COLOSSUS_STANDS, FIST, freshGiant, giantPicture, phaseOf, SKILL_BLOW, SKILL_REACH, SKILL_STUN_MS, stepGiant, type Phase } from "@/constants/Colossus";
import { GRID, GRID_CELL } from "@/constants/GridArt";
import { spellPace } from "@/constants/HeroSkill";
import { CHILL } from "@/constants/Runes";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { Litter } from "./drops";
import { GridArt } from "./GridArt";
import { HUD_TONES, PixelFrame } from "./PixelHud";
import type { Contact, GreedStage } from "./raiders";
import { GROUND, styles } from "./parts";

const TICK = 60;
/** he is at the wall so long after the others, ms; the four pictures of his fall, and his way back into the dark */
const LATE_MS = 3500, FALL_MS = 620, LEAVES_MS = 3200;
/** his fists come down so far before the middle of him, cells */
const ARM = 6.6;
type Sheet = "stand" | "walk" | "hit" | "death";

/** One picture of him with his feet at `x` of its box. Every sheet of both halves of the fight is mounted, so he never blinks as he turns from one to the next. */
const Body = React.memo(function Body({ sheet, frame, phase, scale }: { sheet: Sheet; frame: number; phase: Phase; scale: number }) {
	const k = scale / GRID_CELL;
	return <>{(["stand", "walk", "hit", "death"] as const).flatMap((id) => (id === "death" ? [""] : ["", "-hot"]).map((heat) => {
		const name = `colossus-${id}${heat}`, { w, h } = GRID[name]!, on = id === sheet && (id === "death" || (heat === "") === (phase === 1));
		return <View key={name} testID={on ? "colossus-" + id : undefined} style={{ position: "absolute", left: -w * k / 2, top: -h * k, opacity: on ? 1 : 0 }}><GridArt name={name} frame={on ? frame : 0} k={k} /></View>;
	}))}</>;
});

/**
 * The Siege Colossus (constants/Colossus.ts): he comes out of a portal with the raid, walks up to the wall of that side and beats at it
 * with both fists; half way down his joints catch fire, he calls for help and strikes sooner. Everybody who fights raiders finds
 * him among them. `left` is what he bears as he sets out; what is left of it is told as it falls.
 */
export function Colossus({ side, portal, gate, down, march, stage, left, riders = 1, blow, call, hurt, fell, contact, heroX, manual, pickup, scale, quiet }: {
	side: Flank; portal: number; /** the wall he goes for, and whether there is none left */ gate: number; down: boolean; /** ms the raid takes to that wall */ march: number; stage: GreedStage;
	left: number; /** how many riders stand against him: he bears as much more as a raid is stronger for them */ riders?: number; /** both fists on the wall */ blow: (side: Flank, much: number) => void; /** his guests break out where he stands */ call: (x: number) => void; hurt: (left: number) => void; fell: (x: number) => void;
	contact?: Contact; heroX: SharedValue<number>; manual?: SharedValue<number>; pickup?: () => void; scale: number; quiet: boolean;
}) {
	const out = side === "west" ? -1 : 1, way = -out as 1 | -1;
	const giant = useRef(freshGiant(portal)), hp = useRef(left), held = useRef(0), cold = useRef(0);
	const [look, setLook] = useState<{ sheet: Sheet; frame: number; phase: Phase }>({ sheet: "walk", frame: 0, phase: phaseOf(left) });
	const x = useSharedValue(portal), shown = useSharedValue(0);
	const pulse = useHitFlash(!quiet);
	const foes = useContext(FoesContext), wards = useContext(WardsContext), spell = useContext(SpellContext), sweep = useContext(SweepContext), name = React.useId();
	const [dead, setDead] = useState(false);
	const speed = useRef(Math.max(COLOSSUS_PACE, Math.abs(gate + out * COLOSSUS_STANDS - portal) / ((march + LATE_MS) / 1000)));
	const now = useRef({ gate, down, blow, call, hurt, fell, contact, spell, wards });
	now.current = { gate, down, blow, call, hurt, fell, contact, spell, wards };
	/** every blow comes through here */
	const strike = useRef((_n: number) => {});
	const part = useRef(0);
	strike.current = (n) => {
		if (hp.current <= 0 || stage === "away" || stage === "die") return;
		// whole blows only: what is left of one waits for the next
		part.current += n / (1 + COMPANY.strength * (riders - 1));
		const whole = Math.floor(part.current + 1e-6);
		part.current -= whole;
		hp.current = Math.max(0, hp.current - whole);
		now.current.hurt(hp.current);
		if (n > 0) pulse.hit();
		if (hp.current > 0) return;
		setDead(true);
		now.current.fell(giant.current.x);
	};
	useEffect(() => { shown.value = withTiming(1, { duration: 900 }); return () => { cancelAnimation(shown); cancelAnimation(x); }; }, [shown, x]);
	const works = !dead && (stage === "walk" || stage === "attack");
	useEffect(() => {
		if (!works) return;
		let last = campNow(), foot = -1;
		const tick = setInterval(() => {
			const time = campNow(), dt = Math.min(200, time - last), live = now.current, at = giant.current.x;
			last = time;
			const slow = time < held.current ? 0 : spellPace(live.spell, "colossus", at, time) * wardPace(live.wards?.[side], "colossus", at, time, cold.current);
			const { giant: next, deeds } = stepGiant(giant.current, dt, { goal: live.gate + out * COLOSSUS_STANDS, left: hp.current, pace: slow, speed: speed.current, idle: live.down });
			giant.current = next;
			if (next.x !== at) x.value = withTiming(next.x, { duration: TICK + 20, easing: Easing.linear });
			const { sheet, frame } = giantPicture(next), phase = phaseOf(hp.current);
			setLook((was) => (was.sheet === sheet && was.frame === frame && was.phase === phase ? was : { sheet, frame, phase }));
			// the ground feels every other step of his
			if (sheet === "walk" && frame !== foot) { foot = frame;  }
			for (const deed of deeds) {
				const fists = next.x + way * ARM;
				if (deed === "calls") { emitFx({ t: "growl", x: next.x }); emitFx({ t: "shake", px: 3 }); emitFx({ t: "curse", x: next.x, up: 8, loud: true }); live.call(next.x); continue; }
				emitFx({ t: "stoneHit", x: fists });
				emitFx({ t: "shake", px: 4 });
				if (!live.down) live.blow(side, FIST.blow[phase]);
				live.contact?.(fists, side, { kind: "brute", land: heroX.value + way * 5 });
			}
		}, TICK);
		return () => clearInterval(tick);
	}, [works, side, out, way, x, heroX]);
	// the archers, the sword, the walls and the monolith find him where all the raiders are (constants/CampFoes.ts)
	useEffect(() => {
		if (!foes || !works) return;
		const chest = { x: 0, h: 2.6 };
		foes.set(name, { kind: "colossus", at: () => giant.current.x, air: () => { chest.x = giant.current.x; return chest; }, left: () => hp.current, hurt: (n) => strike.current(n), chill: () => { cold.current = campNow() + CHILL.ms; } });
		return () => void foes.delete(name);
	}, [foes, works, name]);
	// the skill of the rider: one measure for each, and it stops him
	const felt = useRef(0);
	useEffect(() => {
		if (!spell || felt.current === spell.id || !works) return;
		const near = Math.min(Math.abs(spell.x - giant.current.x), Math.abs(spell.to - giant.current.x));
		if (near > SKILL_REACH) return;
		felt.current = spell.id;
		held.current = campNow() + SKILL_STUN_MS;
		emitFx({ t: "clash", x: giant.current.x, by: "blade" });
		strike.current(SKILL_BLOW[spell.kind]);
	}, [spell, works]);
	const swept = useRef(sweep?.id);
	useEffect(() => {
		if (!sweep || swept.current === sweep.id) return;
		swept.current = sweep.id;
		if (sweep.kind === "gust") return;
		const ms = sweep.kind === "bolt" ? boltReaches(sweep, giant.current.x) : sweep.ms;
		if (ms === null) return;
		const hits = setTimeout(() => { if (sweep.kind === "bolt" || Math.abs(giant.current.x - sweep.x) <= STONE_REACH + 4) strike.current(BOLT_DAMAGE); }, ms);
		return () => clearTimeout(hits);
	}, [sweep]);
	// the fall: he staggers, goes down on his knees, comes apart and is a heap of blocks
	useEffect(() => {
		if (!dead) return;
		emitFx({ t: "foeDown", x: giant.current.x, big: true });
		const steps = [0, 1, 2, 3].map((frame) => setTimeout(() => {
			setLook({ sheet: "death", frame, phase: 2 });
			emitFx(frame === 3 ? { t: "collapse", x: giant.current.x, w: 11 } : { t: "shake", px: 2 + frame });
		}, frame * FALL_MS));
		return () => steps.forEach(clearTimeout);
	}, [dead]);
	// the morning has found him on his feet
	const leaves = stage === "die" && !dead;
	useEffect(() => {
		if (!leaves) return;
		x.value = withTiming(giant.current.x + out * 12, { duration: LEAVES_MS, easing: Easing.linear });
		shown.value = withTiming(0, { duration: LEAVES_MS });
		let frame = 0;
		const walk = setInterval(() => setLook((was) => ({ ...was, sheet: "walk", frame: ++frame % 4 })), 420);
		return () => clearInterval(walk);
	}, [leaves, out, x, shown]);
	const body = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateX: x.value * scale }, { scaleX: leaves ? -way : way }] }));
	const heart = !dead || look.frame < 2;
	return <>
		<Animated.View testID="colossus" pointerEvents="none" {...siegeTag({ siege: "units", siegeHit: pulse.lit ? "yes" : undefined })} style={[styles.actor, { top: GROUND * scale, width: 0, height: 0 }, body]}>
			<Body {...look} scale={scale} />
			{heart && <View {...siegeTag({ siegeLight: look.phase === 2 ? "fire" : "rift" })} style={{ position: "absolute", left: .7 * scale, top: -8.8 * scale, width: 1, height: 1, opacity: look.phase === 2 ? .34 : .26 }} />}
		</Animated.View>
		{dead && look.frame === 3 && Array.from({ length: 9 }, (_, i) => <Litter key={i} quiet={quiet} manual={manual} heroX={heroX} pickup={pickup} scale={scale} x={giant.current.x + (i - 4) * 1.5} />)}
	</>;
}

/** What he still bears, over the picture and only while he fights: his name and one bar, with a notch where he turns. */
export function ColossusBar({ left, name, width }: { left: number; name: string; width: number }) {
	const hot = phaseOf(left) === 2, long = Math.min(340, Math.round(width * .36));
	return <PixelFrame testID="colossus-bar" pointerEvents="none" tone={hot ? "danger" : "slate"} style={{ position: "absolute", top: 8, alignSelf: "center", alignItems: "center", paddingHorizontal: 10, paddingTop: 5, paddingBottom: 8, gap: 4 }}>
		<Text accessibilityLabel={`${name}, ${Math.round(left / COLOSSUS_HP * 100)}%`} style={{ color: hot ? HUD_TONES.danger.text : "#E7D6FF", fontFamily: "SilkscreenBold", fontSize: 13, lineHeight: 16 }}>{name}</Text>
		<View style={{ width: long, height: 8, backgroundColor: "#171220" }}>
			<View testID="colossus-hp" style={{ width: Math.round(long * left / COLOSSUS_HP / 4) * 4, height: 8, backgroundColor: hot ? "#FF8A2A" : "#C04AE0" }} />
			<View style={{ position: "absolute", left: 0, top: 0, right: 0, height: 2, backgroundColor: "#FFFFFF30" }} />
			<View style={{ position: "absolute", left: "50%", top: 0, width: 2, height: 8, backgroundColor: "#171220" }} />
		</View>
	</PixelFrame>;
}
