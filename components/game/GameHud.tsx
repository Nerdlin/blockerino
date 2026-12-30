import { memo, ReactNode, useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { cancelAnimation, Easing, interpolateColor, runOnJS, SharedValue, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from "react-native-reanimated";
import PixelIcon from "@/components/PixelIcon";
import { useGameSizes } from "@/constants/Board";
import { useEffectsProfile } from "@/constants/EffectsProfile";
import { getGameModeConfig } from "@/constants/GameModes";
import { buzz } from "@/constants/Haptic";
import { useLanguage } from "@/constants/Localization";
import { getHighScores } from "@/constants/Storage";
import { GameModeType, MenuStateType, useSetAppState } from "@/hooks/useAppState";
import { useEscapeKey } from "@/hooks/useEscapeKey";

/** Desktop, phone, and a phone so low that every line counts. */
function useHudSize(): "wide" | "phone" | "low" {
	const { width, height } = useWindowDimensions();
	if (height < 700) return "low";
	return width < 600 ? "phone" : "wide";
}

/** The best saved score of a mode (0 until one is saved), loaded once. */
function useBestScore(gameMode?: GameModeType): number {
	const [best, setBest] = useState(0);
	useEffect(() => {
		if (gameMode === undefined) return;
		let shown = true;
		getHighScores(gameMode).then(([top]) => {
			if (shown && top) setBest(top.score);
		}).catch(() => undefined);
		return () => {
			shown = false;
		};
	}, [gameMode]);
	return best;
}

/** A number of the game's worklets as something React can print; it renders only when the printed number changes. */
function useShown(source: SharedValue<number> | undefined, initial: number, round: "up" | "down"): number {
	const [shown, setShown] = useState(initial);
	useAnimatedReaction(
		() => (source ? (round === "up" ? Math.ceil(source.value) : Math.floor(source.value)) : null),
		(now, before) => {
			if (now !== null && now !== before) runOnJS(setShown)(now);
		},
	);
	return shown;
}

type Scale = [at: number[], colors: string[]];
const RED = "rgb(255, 51, 51)";
const ORANGE = "rgb(255, 153, 51)";
const COMBO_SCALE: Scale = [[0, 0.2, 1], ["transparent", "#ff3333", "#00ff00"]];
const TIME_SCALE: Scale = [[0, 0.25, 0.5, 1], [RED, ORANGE, "rgb(0, 255, 100)", "rgb(0, 255, 100)"]];
const MOVES_SCALE: Scale = [[0, 0.25, 0.6, 1], [RED, ORANGE, "rgb(255, 215, 0)", "rgb(0, 255, 204)"]];

/** A bar that empties to the left and changes its colour on the way. `beat` stretches it when it has to be noticed. */
function Gauge({ left, scale: [at, colors], slim, beat }: { left: SharedValue<number>; scale: Scale; slim?: boolean; beat?: SharedValue<number> }) {
	const fill = useAnimatedStyle(() => {
		const share = Math.max(0, Math.min(1, left.value));
		return {
			backgroundColor: interpolateColor(share, at, colors),
			transform: [{ scaleX: share }, { scaleY: beat ? beat.value : 1 }],
		};
	});
	return (
		<View style={[styles.gauge, slim && styles.slimGauge]}>
			<Animated.View style={[styles.gaugeFill, fill]} />
		</View>
	);
}

const BEAT = { duration: 150 };

/** How many moves are left to clear a line before the combo is lost. */
const ComboGauge = memo(function ComboGauge({ lastBrokenLine, handSize, width }: { lastBrokenLine: SharedValue<number>; handSize: number; width: number }) {
	const { t } = useLanguage();
	const slim = useHudSize() !== "wide";
	const left = useSharedValue(1);
	const beat = useSharedValue(1);

	useAnimatedReaction(() => lastBrokenLine.value, (idleMoves) => {
		left.value = withSpring(1 - idleMoves / handSize, { duration: 800, overshootClamping: true });
		const lastChance = idleMoves === handSize - 1;
		// no helper function for the four steps: the React compiler would lift it out of the worklet, and the UI thread has no
		// access to it there (constants/WorkletHelpers.test.ts)
		beat.value = lastChance
			? withRepeat(withSequence(
				withDelay(500, withTiming(1.1, BEAT)), withTiming(1, BEAT),
				withTiming(1.1, BEAT), withTiming(1, BEAT),
			), -1)
			: withTiming(1, { duration: 200 });
	});

	return (
		<View style={{ width, alignItems: "center" }}>
			<Gauge left={left} scale={COMBO_SCALE} slim={slim} beat={beat} />
			<Text style={styles.comboCaption}>{t("hud.comboBar")}</Text>
		</View>
	);
});

/** What a run can spend, the time or the moves: a line of words over its gauge. */
function BudgetGauge({ source, full, scale, color, width, children }: { source: SharedValue<number>; full: number; scale: Scale; color: string; width: number; children: ReactNode }) {
	const left = useDerivedValue(() => source.value / full);
	const wide = useHudSize() === "wide";
	return (
		<View style={{ width, alignItems: "center", marginVertical: 4 }}>
			<Text style={[styles.budget, { color, fontSize: wide ? 24 : 18 }]}>{children}</Text>
			<Gauge left={left} scale={scale} />
		</View>
	);
}

const RECORD_HUES = ["#FF6BD6", "#FFD36B", "#6BFFB0", "#6BC7FF", "#FF6BD6"];

/** The score. It runs up to its new value, beats on a combo and shimmers once it is past the saved best. */
function Score({ score, combo, gameMode, headed }: { score: SharedValue<number>; combo: SharedValue<number>; gameMode?: GameModeType; headed: boolean }) {
	const { t } = useLanguage();
	const size = useHudSize();
	const plain = useEffectsProfile() === "light";
	const best = useBestScore(gameMode);

	const running = useSharedValue(0);
	const beat = useSharedValue(1);
	const isRecord = useSharedValue(false);
	const hue = useSharedValue(0);
	const label = useSharedValue(0);
	const shown = useShown(running, 0, "down");

	// only a score that was at or below the saved best during this session can beat it (a resumed game already past it stays quiet)
	const wasBelow = useRef(false);
	if (best > 0 && shown <= best) wasBelow.current = true;
	const beaten = best > 0 && shown > best && wasBelow.current;

	useAnimatedReaction(() => score.value, (now) => {
		running.value = withTiming(now, { duration: 200 });
	});
	useAnimatedReaction(() => combo.value, (now, before) => {
		if (before === null || now <= before) return;
		beat.value = withSequence(withTiming(Math.min(1.3, 1.1 + now * 0.02), { duration: 90 }), withTiming(1, { duration: 220 }));
	});

	useEffect(() => {
		if (!beaten) return;
		isRecord.value = true;
		buzz("success");
		beat.value = withSequence(withTiming(1.3, { duration: 140 }), withTiming(1, { duration: 260 }));
		label.value = withSequence(withTiming(1, { duration: 150 }), withDelay(2200, withTiming(0, { duration: 400 })));
		if (!plain) hue.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.linear }), -1);
		return () => {
			for (const motion of [hue, label]) {
				cancelAnimation(motion);
				motion.value = 0;
			}
			isRecord.value = false;
			beat.value = 1;
		};
	}, [beat, beaten, hue, isRecord, label, plain]);

	const digits = useAnimatedStyle(() => {
		const shimmer = plain ? "#FFD700" : interpolateColor(hue.value, [0, 0.25, 0.5, 0.75, 1], RECORD_HUES);
		return { color: isRecord.value ? shimmer : "white", transform: [{ scale: beat.value }] };
	});
	const labelFade = useAnimatedStyle(() => ({ opacity: label.value }));

	return (
		<View style={[styles.scoreLine, styles[`${size}Score`], headed && styles.headedScore]}>
			<Animated.Text style={[styles.score, { fontSize: { wide: 50, phone: 32, low: 24 }[size] }, digits]}>{shown}</Animated.Text>
			<Animated.Text pointerEvents="none" style={[styles.recordLabel, headed && styles.recordNarrow, labelFade]}>{t("hud.newRecord")}</Animated.Text>
		</View>
	);
}

interface StatsProps {
	score: SharedValue<number>;
	combo: SharedValue<number>;
	lastBrokenLine: SharedValue<number>;
	handSize: number;
	gameMode?: GameModeType;
	timeRemaining?: SharedValue<number>;
	movesRemaining?: SharedValue<number>;
}

/** Over the board: the score, and under it what the run is about to lose. */
export const StatsGameHud = memo(function StatsGameHud({ score, combo, lastBrokenLine, handSize, gameMode, timeRemaining, movesRemaining }: StatsProps) {
	const { t } = useLanguage();
	const size = useHudSize();
	const mode = gameMode ? getGameModeConfig(gameMode) : undefined;
	const boardLength = mode?.boardLength ?? 8;
	const width = useGameSizes(boardLength).GRID_BLOCK_SIZE * boardLength + 6;
	const seconds = useShown(timeRemaining, 60, "up");
	const moves = useShown(movesRemaining, 30, "up");
	// over the camp's strip the score stands on the line of the crown and the gear, and the bar passes under both
	const headed = gameMode === GameModeType.Siege && size === "phone";

	let gauge = <ComboGauge lastBrokenLine={lastBrokenLine} handSize={handSize} width={width} />;
	if (movesRemaining && mode?.moveLimit !== undefined) {
		gauge = <BudgetGauge source={movesRemaining} full={mode.moveLimit} scale={MOVES_SCALE} color="#FF5A66" width={width}>{t("hud.moves", { count: String(moves) })}</BudgetGauge>;
	} else if (timeRemaining && mode?.timeLimitSeconds !== undefined) {
		gauge = <BudgetGauge source={timeRemaining} full={60} scale={TIME_SCALE} color="#FFD700" width={width}>{t("hud.time", { seconds: String(seconds) })}</BudgetGauge>;
	}

	return (
		<View style={[styles.stats, { height: { wide: 120, phone: 90, low: 70 }[size] }, headed && [styles.headed, { width }]]}>
			<Score score={score} combo={combo} gameMode={gameMode} headed={headed} />
			{gauge}
		</View>
	);
});

/** The corners of the screen: the best score on the left, the way to the settings on the right. */
export function StickyGameHud({ gameMode, score, onLeave }: { gameMode: GameModeType; score: SharedValue<number>; /** a sortie of the Siege can be left from here */ onLeave?: () => void }) {
	const { t } = useLanguage();
	const [, openScreen] = useSetAppState();
	const isMobile = useHudSize() !== "wide";
	const best = Math.max(useBestScore(gameMode), useShown(score, 0, "down"));
	const openSettings = () => openScreen(MenuStateType.OPTIONS);
	useEscapeKey(openSettings);

	return (
		<>
			{gameMode !== GameModeType.Level && (
				<View style={[styles.best, isMobile && { top: 15, left: 15 }]}>
					<PixelIcon name="crown" size={isMobile ? 24 : 34} color="#F0AF0C" secondaryColor="#FFE68A" />
					<Text style={[styles.bestText, isMobile && { fontSize: 22 }]}>{best}</Text>
				</View>
			)}
			{onLeave && <Pressable testID="sortie-leave" accessibilityRole="button" accessibilityLabel={t("siege.leave")} hitSlop={6} onPress={onLeave} style={({ pressed }) => [styles.leaveButton, isMobile && styles.leaveMobile, pressed && { opacity: 0.6 }]}>
				<Text style={styles.leaveText} numberOfLines={2} maxFontSizeMultiplier={1}>{t("siege.leave")}</Text>
			</Pressable>}
			<Pressable onPress={openSettings} style={[styles.settings, isMobile && styles.settingsMobile]}>
				<PixelIcon name="gear" size={isMobile ? 24 : 30} color="#D7D7D7" secondaryColor="#FFFFFF" />
			</Pressable>
		</>
	);
}

const lettering = { fontFamily: "Silkscreen" } as const;
const corner = { position: "absolute", zIndex: 1000 } as const;
const chip = { ...corner, alignItems: "center", justifyContent: "center", height: 50, borderRadius: 18, backgroundColor: "rgba(20, 20, 20, 0.8)" } as const;
const chipMobile = { top: 15, height: 40, borderRadius: 12 } as const;

const styles = StyleSheet.create({
	stats: { width: "100%", alignItems: "center", justifyContent: "center" },
	headed: { height: 100, justifyContent: "flex-start", alignSelf: "center" },
	scoreLine: { width: "100%", alignItems: "center", justifyContent: "center" },
	wideScore: { height: 54, marginVertical: 14 },
	phoneScore: { height: 38, marginVertical: 2 },
	lowScore: { height: 28, marginVertical: 2 },
	headedScore: { height: 44, marginTop: 13, marginBottom: 4 },
	score: {
		...lettering,
		...Platform.select({
			web: { textShadow: "3px 3px 10px rgb(0, 0, 0)" } as object,
			default: { textShadowColor: "black", textShadowOffset: { width: 3, height: 3 }, textShadowRadius: 10 },
		}),
	},
	recordLabel: { ...lettering, position: "absolute", top: -12, fontSize: 11, letterSpacing: 2, color: "#FFD700" },
	/** the way out of a sortie stands to the right of it */
	recordNarrow: { fontSize: 9, letterSpacing: 0 },
	gauge: { width: "100%", height: 16, borderWidth: 2, borderColor: "gray", borderRadius: 10 },
	slimGauge: { height: 8, borderWidth: 1 },
	gaugeFill: { flex: 1, borderRadius: 10, transformOrigin: "0% 50%" },
	comboCaption: { ...lettering, marginTop: 2, fontSize: 10, color: "rgba(255, 255, 255, 0.85)" },
	budget: { ...lettering, marginBottom: 4 },
	best: { ...corner, top: 50, left: 50, flexDirection: "row", alignItems: "center", gap: 8 },
	bestText: { ...lettering, fontSize: 35, color: "rgb(240, 175, 12)" },
	settings: { ...chip, top: 50, right: 50, width: 50 },
	settingsMobile: { ...chipMobile, right: 15, width: 40 },
	leaveButton: { ...chip, top: 50, right: 112, width: 92, paddingHorizontal: 6 },
	leaveMobile: { ...chipMobile, right: 61, width: 70, paddingHorizontal: 3 },
	leaveText: { ...lettering, fontSize: 9, lineHeight: 12, color: "#D7D7D7", textAlign: "center" },
});
