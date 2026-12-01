import React, { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import type { CampState } from "@/constants/Camp";
import {
	ARCHER_SPRITE,
	KNIGHT_FRAMES,
	MONSTER_FRAMES,
	archerCount,
	knightCount,
	monsterCount,
	residentCount,
	spriteRects,
	spriteSize,
	towerPerchRow,
	villagerFrames,
	type Sprite,
} from "@/constants/CampLife";

// The living layer of the camp scene. Each kind of figure has its own place so it is clear who is who:
//   villagers (coloured tunics) walk in front of the tent, pausing now and then, turning round at each end;
//   knights (grey armour) patrol slowly by the wall;
//   archers (green) stand on top of the tower and loose arrows at the monsters when the night is near;
//   monsters (purple, red eyes) gather in front of the wall as the night nears and lunge at it when it falls.
// The campfire glows and throws sparks. Everything is placed in cells of the scene grid (constants/CampArt.ts), `scale`
// screen pixels each.

const GROUND = 24;
const STEP_MS = 190;

function seeded(i: number, salt: number): number {
	const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
	return v - Math.floor(v);
}

function SpriteView({ sprite, scale }: { sprite: Sprite; scale: number }) {
	const rects = useMemo(() => spriteRects(sprite), [sprite]);
	const { w, h } = spriteSize(sprite);
	return (
		<Svg width={w * scale} height={h * scale} viewBox={`0 0 ${w} ${h}`}>
			{rects.map(([x, y, rw, rh, color], i) => (
				<Rect key={i} x={x} y={y} width={rw} height={rh} fill={color} />
			))}
		</Svg>
	);
}

/** Where a figure is on its walk (0 at one end, 1 at the other), which way it faces, and whether it is on the move. */
function pose(t: number): { pos: number; dir: number; moving: boolean } {
	"worklet";
	const smooth = (x: number) => x * x * (3 - 2 * x);
	if (t < 0.4) return { pos: smooth(t / 0.4), dir: 1, moving: true };
	if (t < 0.5) return { pos: 1, dir: 1, moving: false };
	if (t < 0.9) return { pos: 1 - smooth((t - 0.5) / 0.4), dir: -1, moving: true };
	return { pos: 0, dir: -1, moving: false };
}

/** Walks between two spots and back, pausing at each end, with a step and a small lift in time with the legs. */
function Mover({ frames, scale, from, to, cycleMs, delay }: { frames: [Sprite, Sprite]; scale: number; from: number; to: number; cycleMs: number; delay: number }) {
	const { w, h } = spriteSize(frames[0]);
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = 0;
		t.value = withDelay(delay, withRepeat(withTiming(1, { duration: cycleMs, easing: Easing.linear }), -1, false));
		return () => cancelAnimation(t);
	}, [t, cycleMs, delay]);
	const body = useAnimatedStyle(() => {
		const p = pose(t.value);
		const lift = p.moving ? Math.abs(Math.sin((t.value * cycleMs * Math.PI) / STEP_MS)) * 0.5 : 0;
		return { transform: [{ translateX: (from + (to - from) * p.pos) * scale }, { translateY: -lift * scale }, { scaleX: p.dir }] };
	});
	const legsApart = useAnimatedStyle(() => ({ opacity: pose(t.value).moving && Math.floor((t.value * cycleMs) / STEP_MS) % 2 === 1 ? 0 : 1 }));
	const legsTogether = useAnimatedStyle(() => ({ opacity: pose(t.value).moving && Math.floor((t.value * cycleMs) / STEP_MS) % 2 === 1 ? 1 : 0 }));
	return (
		<Animated.View style={[styles.actor, { top: (GROUND - h) * scale, width: w * scale, height: h * scale }, body]}>
			<Animated.View style={[StyleSheet.absoluteFill, legsApart]}>
				<SpriteView sprite={frames[0]} scale={scale} />
			</Animated.View>
			<Animated.View style={[StyleSheet.absoluteFill, legsTogether]}>
				<SpriteView sprite={frames[1]} scale={scale} />
			</Animated.View>
		</Animated.View>
	);
}

/** An archer on the tower, breathing; the bow is drawn a little when monsters are about. */
function Perch({ left, row, scale, delay, alert }: { left: number; row: number; scale: number; delay: number; alert: boolean }) {
	const { w, h } = spriteSize(ARCHER_SPRITE);
	const breathe = useSharedValue(0);
	useEffect(() => {
		breathe.value = withDelay(delay, withRepeat(withSequence(withTiming(-0.4, { duration: 1100 }), withTiming(0, { duration: 1100 })), -1, false));
		return () => cancelAnimation(breathe);
	}, [breathe, delay]);
	const style = useAnimatedStyle(() => ({ transform: [{ translateY: breathe.value * scale }, { translateX: alert ? -0.6 * scale : 0 }] }));
	return (
		<Animated.View style={[styles.actor, { left: left * scale, top: (row - h) * scale, width: w * scale, height: h * scale }, style]}>
			<SpriteView sprite={ARCHER_SPRITE} scale={scale} />
		</Animated.View>
	);
}

/** An arrow flying from the tower towards the monsters, over and over while the night is near. */
function Arrow({ fromX, row, scale, delay }: { fromX: number; row: number; scale: number; delay: number }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = 0;
		t.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 650, easing: Easing.linear }), withDelay(1500, withTiming(0, { duration: 0 }))), -1, false));
		return () => cancelAnimation(t);
	}, [t, delay]);
	const style = useAnimatedStyle(() => ({
		opacity: t.value > 0 && t.value < 1 ? 1 : 0,
		// a shallow arc: it rises a little, then drops towards the wall
		transform: [{ translateX: (fromX - 34 * t.value) * scale }, { translateY: (-3 * Math.sin(t.value * Math.PI) + 2 * t.value) * scale }],
	}));
	return (
		<Animated.View style={[styles.actor, { top: row * scale, width: 4 * scale, height: scale }, style]}>
			<Svg width={4 * scale} height={scale} viewBox="0 0 4 1">
				<Rect x={0} y={0} width={3} height={1} fill="#B8793B" />
				<Rect x={3} y={0} width={1} height={1} fill="#E2E8F0" />
			</Svg>
		</Animated.View>
	);
}

/** The campfire's glow and a few sparks climbing from it. */
function FireLife({ scale, level }: { scale: number; level: number }) {
	const glow = useSharedValue(0);
	useEffect(() => {
		glow.value = withRepeat(withSequence(withTiming(1, { duration: 650, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 800, easing: Easing.inOut(Easing.quad) })), -1, false);
		return () => cancelAnimation(glow);
	}, [glow]);
	const glowStyle = useAnimatedStyle(() => ({ opacity: 0.16 + glow.value * 0.14, transform: [{ scale: 1 + glow.value * 0.06 }] }));
	const sparks = Math.min(4, 1 + level);
	return (
		<>
			<Animated.View
				style={[styles.actor, { left: 31 * scale, top: 11 * scale, width: 22 * scale, height: 16 * scale, borderRadius: 11 * scale, backgroundColor: "#FF9A2B" }, glowStyle]}
			/>
			{Array.from({ length: sparks }, (_, i) => (
				<Spark key={i} index={i} scale={scale} />
			))}
		</>
	);
}

function Spark({ index, scale }: { index: number; scale: number }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = 0;
		t.value = withDelay(index * 520, withRepeat(withTiming(1, { duration: 1900 + seeded(index, 4) * 700, easing: Easing.out(Easing.quad) }), -1, false));
		return () => cancelAnimation(t);
	}, [t, index]);
	const x0 = 40 + index * 1.6;
	const style = useAnimatedStyle(() => ({ opacity: 1 - t.value, transform: [{ translateX: (x0 + Math.sin(t.value * 6 + index) * 1.2) * scale }, { translateY: (17 - t.value * 9) * scale }] }));
	return <Animated.View style={[styles.actor, { width: scale, height: scale, backgroundColor: index % 2 ? "#FFE066" : "#FFA62B" }, style]} />;
}

/** A monster: it waits off the left edge, comes up to its spot in front of the wall as the night nears, shuffles its legs, and lunges when the night falls. */
function Monster({ index, scale, threat, surge }: { index: number; scale: number; threat: number; surge: number }) {
	const { w, h } = spriteSize(MONSTER_FRAMES[0]);
	const near = useSharedValue(0);
	const lunge = useSharedValue(0);
	const tick = useSharedValue(0);
	useEffect(() => {
		near.value = withTiming(Math.max(0, Math.min(1, threat)), { duration: 700 });
	}, [threat, near]);
	useEffect(() => {
		if (surge <= 0) return;
		lunge.value = withSequence(withTiming(1, { duration: 260, easing: Easing.in(Easing.quad) }), withTiming(0, { duration: 900, easing: Easing.out(Easing.quad) }));
	}, [surge, lunge]);
	useEffect(() => {
		tick.value = withDelay(seeded(index, 3) * 300, withRepeat(withTiming(1, { duration: 2 * STEP_MS, easing: Easing.linear }), -1, false));
		return () => cancelAnimation(tick);
	}, [index, tick]);
	const startX = -9 - index * 6;
	const endX = 2 + index * 5;
	const style = useAnimatedStyle(() => ({
		opacity: Math.min(1, near.value * 3),
		transform: [{ translateX: (startX + (endX - startX) * near.value + lunge.value * 4) * scale }, { translateY: tick.value < 0.5 ? 0 : -0.5 * scale }],
	}));
	const a = useAnimatedStyle(() => ({ opacity: tick.value < 0.5 ? 1 : 0 }));
	const b = useAnimatedStyle(() => ({ opacity: tick.value < 0.5 ? 0 : 1 }));
	return (
		<Animated.View style={[styles.actor, { top: (GROUND - h) * scale, width: w * scale, height: h * scale }, style]}>
			<Animated.View style={[StyleSheet.absoluteFill, a]}>
				<SpriteView sprite={MONSTER_FRAMES[0]} scale={scale} />
			</Animated.View>
			<Animated.View style={[StyleSheet.absoluteFill, b]}>
				<SpriteView sprite={MONSTER_FRAMES[1]} scale={scale} />
			</Animated.View>
		</Animated.View>
	);
}

/**
 * The people and the monsters over a camp scene. `threat` is how close the night is (0..1, constants/CampLife.threatOf);
 * `surge` goes up by one every time a night falls and sends the monsters at the wall. `lively` false draws nothing (weak devices).
 */
export default function CampLife({ camp, scale, threat = 0, surge = 0, lively = true }: { camp: Pick<CampState, "earned" | "levels">; scale: number; threat?: number; surge?: number; lively?: boolean }) {
	if (!lively) return null;
	const villagers = residentCount(camp);
	const knights = knightCount(camp);
	const archers = archerCount(camp);
	const monsters = monsterCount(threat) + (surge > 0 ? 1 : 0);
	const alert = threat > 0.6;
	const perch = towerPerchRow(camp.levels.tower);
	return (
		<View style={StyleSheet.absoluteFill} pointerEvents="none" testID="camp-life">
			{camp.levels.fire > 0 && <FireLife scale={scale} level={camp.levels.fire} />}
			{Array.from({ length: villagers }, (_, i) => (
				<Mover key={`v${i}`} frames={villagerFrames(i)} scale={scale} from={22 + i * 3} to={32 + i * 4} cycleMs={9000 + i * 2300} delay={i * 1400} />
			))}
			{Array.from({ length: knights }, (_, i) => (
				<Mover key={`k${i}`} frames={KNIGHT_FRAMES} scale={scale} from={3 + i * 8} to={10 + i * 8} cycleMs={13000 + i * 3000} delay={i * 2200} />
			))}
			{Array.from({ length: archers }, (_, i) => (
				<Perch key={`a${i}`} left={46 + i * 4} row={perch} scale={scale} delay={i * 500} alert={alert} />
			))}
			{alert && archers > 0 && <Arrow fromX={46} row={perch - 3} scale={scale} delay={200} />}
			{Array.from({ length: monsters }, (_, i) => (
				<Monster key={`m${i}`} index={i} scale={scale} threat={Math.max(threat, 0.6)} surge={surge} />
			))}
		</View>
	);
}

const styles = StyleSheet.create({
	actor: { position: "absolute", left: 0 },
});
