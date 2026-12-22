import React, { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { PixelEmoji } from "@/components/PixelEmoji";
import { CROWD_REACTIONS, type CrowdReactionId } from "@/constants/CrowdReactions";
import { useLanguage } from "@/constants/Localization";

export interface FloatingReaction {
	id: number;
	emoji: string;
	/** 0..1 across the width. */
	x: number;
}

function Floater({ reaction, onDone }: { reaction: FloatingReaction; onDone: (id: number) => void }) {
	const lift = useSharedValue(0);
	const opacity = useSharedValue(1);
	useEffect(() => {
		lift.value = withTiming(-260, { duration: 2200 });
		opacity.value = withTiming(0, { duration: 2200 }, (finished) => {
			if (finished) runOnJS(onDone)(reaction.id);
		});
	}, []);
	const style = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }], opacity: opacity.value }));
	return (
		<Animated.View style={[styles.floater, { left: `${Math.round(reaction.x * 80 + 4)}%` }, style]}>
			<PixelEmoji emoji={reaction.emoji} size={36} />
		</Animated.View>
	);
}

/** Emoji drifting up over the match; it never takes touches. */
export function CrowdReactionLayer({ items, onDone }: { items: FloatingReaction[]; onDone: (id: number) => void }) {
	return (
		<View style={styles.layer} pointerEvents="none">
			{items.map((item) => <Floater key={item.id} reaction={item} onDone={onDone} />)}
		</View>
	);
}

/** The row of reaction buttons a spectator taps. */
export function CrowdReactionBar({ onReact }: { onReact: (id: CrowdReactionId) => void }) {
	const { t } = useLanguage();
	return (
		<View style={styles.bar} accessibilityLabel={t("mp.reactions")}>
			{CROWD_REACTIONS.map((reaction) => (
				<Pressable key={reaction.id} onPress={() => onReact(reaction.id)} accessibilityRole="button" accessibilityLabel={t(`mp.react.${reaction.id}`)} style={({ pressed }) => [styles.button, pressed && { transform: [{ scale: 1.2 }] }]}>
					<PixelEmoji emoji={reaction.emoji} size={36} />
				</Pressable>
			))}
		</View>
	);
}

const styles = StyleSheet.create({
	layer: { ...StyleSheet.absoluteFillObject, zIndex: 10000, overflow: "hidden" },
	floater: { position: "absolute", bottom: 90 },
	bar: { flexDirection: "row", justifyContent: "center", gap: 8, flexWrap: "wrap", paddingVertical: 6 },
	button: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.45)", borderWidth: 2, borderColor: "rgba(255,255,255,0.25)" },
});
