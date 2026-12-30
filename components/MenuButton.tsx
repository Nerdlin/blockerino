import { useEffect } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { buzz } from "@/constants/Haptic";
import { useStillMotion } from "./PixelLoop";

/** How a button asks for attention while nobody touches the menu. */
export type MenuButtonIdle = "hop" | "shake";

export interface MenuButtonProps {
	title: string;
	note?: string;
	fill: string;
	/** Black where the fill has no outline of its own. */
	outline?: string;
	ink?: string;
	/** A small mark on the button's upper edge. */
	tag?: string;
	idle?: MenuButtonIdle;
	onPress: () => void;
}

const HOP = { rest: 2500, up: 200, down: 1000, height: -8 };
const SHAKE = { rest: 2900, swing: 160, angle: 2.5 };

/** A big button of the main menu: a game mode with a line about it. */
export default function MenuButton({ title, note, fill, outline = "black", ink, tag, idle, onPress }: MenuButtonProps) {
	const { height } = useWindowDimensions();
	const still = useStillMotion();
	const compact = height < 700;
	const lively = !still && height >= 760;

	const hop = useSharedValue(0);
	const tilt = useSharedValue(0);
	const hover = useSharedValue(0);
	const press = useSharedValue(1);

	useEffect(() => {
		if (!lively) return;
		if (idle === "hop") {
			hop.value = withRepeat(withSequence(
				withDelay(HOP.rest, withTiming(HOP.height, { duration: HOP.up })),
				withTiming(0, { duration: HOP.down, easing: Easing.bounce }),
			), -1);
		}
		if (idle === "shake") {
			const swing = (angle: number) => withTiming(angle, { duration: SHAKE.swing, easing: Easing.inOut(Easing.sin) });
			const { angle } = SHAKE;
			tilt.value = withRepeat(withDelay(SHAKE.rest, withSequence(swing(-angle), swing(angle), swing(-angle), swing(angle), swing(0))), -1);
		}
		return () => {
			for (const motion of [hop, tilt]) {
				cancelAnimation(motion);
				motion.value = 0;
			}
		};
	}, [hop, idle, lively, tilt]);

	const motion = useAnimatedStyle(() => ({
		transform: [{ translateY: hop.value + hover.value }, { rotate: `${tilt.value}deg` }, { scale: press.value }],
	}));

	const activate = () => {
		buzz("tap");
		if (!still) press.value = withSequence(withTiming(0.96, { duration: 80 }), withTiming(1, { duration: 120 }));
		onPress();
	};
	const lean = (to: number) => () => {
		if (!still || to === 0) hover.value = withSpring(to, { duration: 400 });
	};

	return (
		<Pressable accessibilityRole="button" onPress={activate} onHoverIn={lean(-3)} onHoverOut={lean(0)} style={[styles.place, compact && styles.compactPlace]}>
			<Animated.View style={[styles.face, { backgroundColor: fill, borderColor: outline }, motion]}>
				<Text style={[styles.title, compact && { fontSize: 18 }, ink ? { color: ink } : null]}>{title}</Text>
				{note ? <Text style={[styles.note, compact && { fontSize: 10 }, ink ? { color: ink } : null]}>{note}</Text> : null}
				{tag ? <View style={styles.tag}><Text style={styles.tagText} numberOfLines={1}>{tag}</Text></View> : null}
			</Animated.View>
		</Pressable>
	);
}

const lettering = { fontFamily: "Silkscreen", textAlign: "center" } as const;

const styles = StyleSheet.create({
	place: { width: "80%", maxWidth: 420, height: 56, marginBottom: 14 },
	compactPlace: { height: 44, marginBottom: 8 },
	face: { flex: 1, alignItems: "center", justifyContent: "center", borderWidth: 2, borderRadius: 8 },
	title: { ...lettering, fontSize: 24, color: "black" },
	note: { ...lettering, fontSize: 14, color: "rgb(30, 30, 30)" },
	tag: { position: "absolute", top: -18, right: 10, height: 20, justifyContent: "center", paddingHorizontal: 8, borderWidth: 2, borderColor: "#1C1626", backgroundColor: "#FFD700" },
	tagText: { fontFamily: "Silkscreen", fontSize: 11, color: "#1C1626" },
});
