import React, { useEffect } from "react";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import type { Spell } from "@/constants/HeroSkill";
import { siegeTag } from "@/siege-engine/tag";
import { GROUND, styles } from "./parts";

/** The light a skill throws on the road, the walls and the raiders. The rest of it is drawn by the renderer (siege-engine/effects.ts); the shadow gives none. */
const LIGHT = { cry: "beacon", blaze: "blast", frost: "frost", venom: "venom", dawn: "blast", shade: undefined } as const;
export function SkillGlow({ spell, heroX, scale }: { spell: Spell; heroX: SharedValue<number>; scale: number }) {
	const kind = LIGHT[spell.kind], lasts = spell.until - spell.id, power = useSharedValue(0);
	useEffect(() => {
		// up at once; the cry is over in a moment, the others burn down with the skill
		const most = spell.kind === "cry" ? .55 : 1, stays = spell.kind === "cry" ? 150 : lasts * .55;
		power.value = withSequence(withTiming(most, { duration: 120 }), withDelay(stays, withTiming(0, { duration: spell.kind === "cry" ? 700 : lasts * .4, easing: Easing.linear })));
		return () => cancelAnimation(power);
	}, [spell, lasts, power]);
	const style = useAnimatedStyle(() => ({ opacity: power.value, transform: [{ translateX: (spell.kind === "cry" ? heroX.value : spell.x) * scale }] }));
	return kind ? <Animated.View testID="skill-glow" {...siegeTag({ siegeLight: kind })} style={[styles.actor, { top: (GROUND - 3) * scale, width: 1, height: 1 }, style]} /> : null;
}
