import { useEffect, useState } from "react";
import { useAtomValue } from "jotai";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut, interpolate, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { useGameSizes, type Board } from "@/constants/Board";
import { lessonHolds, LESSON_GAP, LESSON_ROW, LESSON_SLOT } from "@/constants/FirstLesson";
import type { Hand } from "@/constants/Hand";
import { useLanguage } from "@/constants/Localization";
import { shopStateAtom } from "@/constants/Shop";
import { useTheme } from "@/constants/Theme";
import { useReducedFx } from "../SkinFx";
import SkinnedBlock from "../SkinnedBlock";
import { defaultGap, SLOT_BLOCKS } from "./HandPieces";

const LOOP_MS = 2200, BORDER = 3, DOT = 22;
// one turn of the ghost, as fractions of it: the finger presses, carries the figure up, lets go, and all of it fades
const T = { press: .12, lift: .2, there: .62, rest: .82, gone: .94 };

/**
 * Lies over the board of the very first game and lets every touch through: a ghost of the figure goes from the hand to the place
 * it is wanted at, for as long as nobody has taken a figure. `praise`: the first line is gone, and that is said.
 */
export default function FirstLesson({ board, hand, dragging, dragGain, boardLength, praise }: { board: SharedValue<Board>; hand: SharedValue<Hand>; dragging: SharedValue<number | null>; dragGain: SharedValue<number>; boardLength: number; praise: boolean }) {
	const { GRID_BLOCK_SIZE: cell, HAND_BLOCK_SIZE, HAND_GAP, DRAG_JUMP_LENGTH: float } = useGameSizes(boardLength);
	const { width, height } = useWindowDimensions();
	const { currentTheme } = useTheme();
	const { t } = useLanguage();
	const still = useReducedFx();
	const turn = useSharedValue(0);
	useEffect(() => {
		// with the effects off the ghost lies where the figure belongs, and only the frame is left of the motion
		if (still) { turn.value = T.there; return; }
		turn.value = 0;
		turn.value = withRepeat(withTiming(1, { duration: LOOP_MS, easing: Easing.linear }), -1, false);
	}, [still, turn]);

	// the figure lies in the middle of its slot under the board; slots stand in a row round the middle of the board
	const slot = HAND_BLOCK_SIZE * SLOT_BLOCKS, rest = HAND_BLOCK_SIZE / cell;
	const placeX = BORDER + (LESSON_GAP.from + LESSON_GAP.cells / 2) * cell, placeY = BORDER + (LESSON_ROW + .5) * cell;
	const startX = BORDER + (boardLength / 2) * cell, startY = BORDER * 2 + boardLength * cell + (HAND_GAP ?? defaultGap(width, height)) + slot / 2;

	const shown = useAnimatedStyle(() => ({ opacity: dragging.value === null && lessonHolds(board.value, hand.value) ? withTiming(1, { duration: 160 }) : withTiming(0, { duration: 90 }) }));
	const ghost = useAnimatedStyle(() => {
		const way = interpolate(turn.value, [T.lift, T.there], [0, 1], "clamp"), eased = way * way * (3 - 2 * way);
		return {
			opacity: interpolate(turn.value, [0, T.press, T.rest, T.gone], [0, .85, .85, 0], "clamp"),
			transform: [{ translateX: (startX - placeX) * (1 - eased) }, { translateY: (startY - placeY) * (1 - eased) }, { scale: rest + (1 - rest) * Math.min(1, eased * 2.5) }],
		};
	});
	// a carried figure floats above the finger and runs a little ahead of it: the finger of the ghost goes as a real one has to
	const dot = useAnimatedStyle(() => {
		const way = interpolate(turn.value, [T.lift, T.there], [0, 1], "clamp"), eased = way * way * (3 - 2 * way);
		return {
			opacity: still ? 0 : interpolate(turn.value, [0, T.press, T.there + .04, T.rest], [0, 1, 1, 0], "clamp"),
			transform: [{ translateX: startX + ((placeX - startX) / dragGain.value) * eased - DOT / 2 }, { translateY: startY + ((placeY - startY + float) / dragGain.value) * eased - DOT / 2 }, { scale: interpolate(turn.value, [0, T.press, T.there, T.rest], [1.5, 1, 1, 1.5], "clamp") }],
		};
	});
	const frame = useAnimatedStyle(() => ({ opacity: still ? .9 : .45 + .45 * Math.cos(turn.value * Math.PI * 4) }));

	if (praise) return (
		<Animated.View testID="lesson-praise" entering={FadeIn.duration(180)} exiting={FadeOut.duration(260)} pointerEvents="none" style={styles.words}>
			<Text style={[styles.title, { color: currentTheme.accent }]}>{t("firstrun.praise")}</Text>
			<Text style={[styles.line, { color: currentTheme.textPrimary }]}>{t("firstrun.goOn")}</Text>
		</Animated.View>
	);
	return (
		<Animated.View testID="first-lesson" pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 60 }, shown]}>
			<View style={styles.words}>
				<Text style={[styles.title, { color: currentTheme.accent }]}>{t("firstrun.dragHere")}</Text>
				<Text style={[styles.line, { color: currentTheme.textPrimary }]}>{t("firstrun.fillRow")}</Text>
			</View>
			<Animated.View style={[styles.frame, { left: BORDER + LESSON_GAP.from * cell, top: BORDER + LESSON_ROW * cell, width: LESSON_GAP.cells * cell, height: cell, borderColor: currentTheme.accent }, frame]} />
			<Animated.View style={[styles.ghost, { left: placeX - (LESSON_GAP.cells * cell) / 2, top: placeY - cell / 2, width: LESSON_GAP.cells * cell, height: cell }, ghost]}>
				<Ghost hand={hand} cell={cell} />
			</Animated.View>
			<Animated.View style={[styles.dot, dot]} />
		</Animated.View>
	);
}

function Ghost({ hand, cell }: { hand: SharedValue<Hand>; cell: number }) {
	const skinId = useAtomValue(shopStateAtom).equipped.piece_skin;
	const [piece] = useState(() => hand.value[LESSON_SLOT]);
	if (!piece) return null;
	return <>{piece.matrix[0].map((_, x) => <SkinnedBlock key={x} color={piece.color} size={cell} skinId={skinId} borderWidth={Math.max(2, Math.round(cell * .15))} style={{ width: cell, height: cell }} />)}</>;
}

const styles = StyleSheet.create({
	words: { position: "absolute", left: 0, right: 0, top: "22%", alignItems: "center", gap: 8, paddingHorizontal: 12, zIndex: 61 },
	title: { fontFamily: "Silkscreen", fontSize: 18, textAlign: "center", textShadowColor: "#000", textShadowRadius: 6 },
	line: { fontFamily: "Silkscreen", fontSize: 12, lineHeight: 18, textAlign: "center", textShadowColor: "#000", textShadowRadius: 6 },
	frame: { position: "absolute", borderWidth: 2, borderRadius: 2 },
	ghost: { position: "absolute", flexDirection: "row" },
	dot: { position: "absolute", left: 0, top: 0, width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: "rgba(255,255,255,0.9)", borderWidth: 2, borderColor: "rgba(0,0,0,0.4)" },
});
