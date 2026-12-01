import React, { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import type { CampState } from "@/constants/Camp";
import {
	ARCHER_SPRITE,
	KNIGHT_SPRITE,
	MONSTER_SPRITE,
	archerCount,
	knightCount,
	monsterCount,
	residentCount,
	spriteRects,
	spriteSize,
	villagerSprite,
	type Sprite,
} from "@/constants/CampLife";

// The living layer of the camp scene: villagers walk about, guards and archers keep their posts, and when the night is
// near monsters gather at the wall. When a night falls they throw themselves at it. Everything is positioned in cells of
// the scene grid (see constants/CampArt.ts) and scaled by `scale` screen pixels per cell.

const GROUND = 24;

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

function seeded(i: number, salt: number): number {
	const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
	return v - Math.floor(v);
}

/** A villager walking back and forth between two spots, hopping a little with every step. */
function Walker({ index, scale, from, to }: { index: number; scale: number; from: number; to: number }) {
	const sprite = useMemo(() => villagerSprite(index), [index]);
	const { w, h } = spriteSize(sprite);
	const x = useSharedValue(from);
	const hop = useSharedValue(0);
	useEffect(() => {
		const duration = 5200 + seeded(index, 1) * 4200;
		x.value = from;
		x.value = withDelay(seeded(index, 2) * 2500, withRepeat(withSequence(withTiming(to, { duration, easing: Easing.inOut(Easing.quad) }), withTiming(from, { duration, easing: Easing.inOut(Easing.quad) })), -1, false));
		hop.value = withRepeat(withSequence(withTiming(-0.8, { duration: 260 }), withTiming(0, { duration: 260 })), -1, false);
		return () => {
			cancelAnimation(x);
			cancelAnimation(hop);
		};
	}, [from, to, index, x, hop]);
	const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * scale }, { translateY: hop.value * scale }] }));
	return (
		<Animated.View style={[styles.actor, { top: (GROUND - h) * scale, width: w * scale, height: h * scale }, style]}>
			<SpriteView sprite={sprite} scale={scale} />
		</Animated.View>
	);
}

/** Someone standing at a post, breathing. */
function Guard({ sprite, left, scale, delay }: { sprite: Sprite; left: number; scale: number; delay: number }) {
	const { w, h } = spriteSize(sprite);
	const breathe = useSharedValue(0);
	useEffect(() => {
		breathe.value = withDelay(delay, withRepeat(withSequence(withTiming(-0.5, { duration: 900 }), withTiming(0, { duration: 900 })), -1, false));
		return () => cancelAnimation(breathe);
	}, [breathe, delay]);
	const style = useAnimatedStyle(() => ({ transform: [{ translateY: breathe.value * scale }] }));
	return (
		<Animated.View style={[styles.actor, { left: left * scale, top: (GROUND - h) * scale, width: w * scale, height: h * scale }, style]}>
			<SpriteView sprite={sprite} scale={scale} />
		</Animated.View>
	);
}

/** A monster: it waits outside the wall, edging closer as the night nears, and lunges at the wall when the night falls. */
function Monster({ index, scale, threat, surge }: { index: number; scale: number; threat: number; surge: number }) {
	const { w, h } = spriteSize(MONSTER_SPRITE);
	const near = useSharedValue(0);
	const lunge = useSharedValue(0);
	const sway = useSharedValue(0);
	useEffect(() => {
		near.value = withTiming(Math.max(0, Math.min(1, threat)), { duration: 700 });
	}, [threat, near]);
	useEffect(() => {
		if (surge <= 0) return;
		lunge.value = withSequence(withTiming(1, { duration: 260, easing: Easing.in(Easing.quad) }), withTiming(0, { duration: 900, easing: Easing.out(Easing.quad) }));
	}, [surge, lunge]);
	useEffect(() => {
		sway.value = withDelay(seeded(index, 3) * 800, withRepeat(withSequence(withTiming(-0.6, { duration: 420 }), withTiming(0, { duration: 420 })), -1, false));
		return () => cancelAnimation(sway);
	}, [index, sway]);
	// each monster waits off the left edge and comes up to a spot in front of the wall as the night nears
	const startX = -9 - index * 6;
	const endX = 2 + index * 5;
	const style = useAnimatedStyle(() => ({
		opacity: Math.min(1, near.value * 3),
		transform: [{ translateX: (startX + (endX - startX) * near.value + lunge.value * 4) * scale }, { translateY: sway.value * scale }],
	}));
	return (
		<Animated.View style={[styles.actor, { top: (GROUND - h) * scale, width: w * scale, height: h * scale }, style]}>
			<SpriteView sprite={MONSTER_SPRITE} scale={scale} />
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
	return (
		<View style={StyleSheet.absoluteFill} pointerEvents="none" testID="camp-life">
			{Array.from({ length: villagers }, (_, i) => (
				<Walker key={`v${i}`} index={i} scale={scale} from={13 + i * 2} to={31 + (i % 3) * 3} />
			))}
			{Array.from({ length: knights }, (_, i) => (
				<Guard key={`k${i}`} sprite={KNIGHT_SPRITE} left={24 + i * 5} scale={scale} delay={i * 300} />
			))}
			{Array.from({ length: archers }, (_, i) => (
				<Guard key={`a${i}`} sprite={ARCHER_SPRITE} left={43 + i * 6} scale={scale} delay={i * 450 + 150} />
			))}
			{Array.from({ length: monsters }, (_, i) => (
				<Monster key={`m${i}`} index={i} scale={scale} threat={Math.max(threat, 0.6)} surge={surge} />
			))}
		</View>
	);
}

const styles = StyleSheet.create({
	actor: { position: "absolute", left: 0 },
});
