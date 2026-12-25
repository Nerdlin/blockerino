import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import { useLanguage } from "@/constants/Localization";
import { useTheme } from "@/constants/Theme";
import type { MoreGameRatingResult } from "@/constants/Supabase";
import StylizedButton from "../StylizedButton";
import UiIcon from "../UiIcon";
import type { GameOutcome } from "./feedback";

const TONES = { win: "#22C55E", loss: "#F87171", draw: "#E2E8F0" };

/** The player's own row of a rating answer: "1210 (+10)"; null when the rating did not move. */
export function ratingLineOf(results: MoreGameRatingResult[], playerName: string): string | null {
	const mine = results.find((row) => row.player_name?.toLowerCase() === playerName.trim().toLowerCase());
	if (!mine?.elo_change) return null;
	return `${mine.elo} (${mine.elo_change > 0 ? "+" : ""}${mine.elo_change})`;
}

/**
 * The end of a board game as a card over its board, the way chess shows it: who won, what it brought, and one more game.
 * It waits a moment so the last move is seen landing, and closes to leave the final position in view.
 * `title` replaces "You won" where two people share a device and there is no "you".
 */
export function GameResultCard({ outcome, title, detail, rating, againLabel, onAgain, delay = 700 }: {
	outcome: Exclude<GameOutcome, null>;
	title?: string;
	detail?: string;
	rating?: string | null;
	againLabel?: string;
	onAgain?: () => void;
	delay?: number;
}) {
	const { currentTheme } = useTheme();
	const { t } = useLanguage();
	const [stage, setStage] = useState<"waiting" | "open" | "closed">("waiting");
	useEffect(() => {
		const timer = setTimeout(() => setStage("open"), delay);
		return () => clearTimeout(timer);
	}, [delay]);
	if (stage !== "open") return null;
	const tone = title ? currentTheme.accent : TONES[outcome];
	return (
		<View pointerEvents="box-none" style={local.layer}>
			<Animated.View testID="game-result" entering={ZoomIn.springify().damping(13)} style={[local.card, { borderColor: tone }]}>
				<Pressable testID="game-result-close" accessibilityRole="button" accessibilityLabel={t("chess.close")} hitSlop={8} onPress={() => setStage("closed")} style={local.close}>
					<Text style={[local.closeText, { color: currentTheme.textSecondary }]}>X</Text>
				</Pressable>
				{outcome !== "loss" ? <UiIcon name={outcome === "win" ? "crown" : "scales"} size={36} /> : null}
				<Text style={[local.title, { color: tone }]}>{title ?? t(outcome === "win" ? "chess.won" : outcome === "loss" ? "chess.lost" : "chess.drawn")}</Text>
				{detail ? <Text style={[local.small, { color: currentTheme.textSecondary }]}>{detail}</Text> : null}
				{rating ? <Animated.Text entering={FadeInDown.delay(150)} style={[local.rating, { color: currentTheme.textPrimary }]}>{t("moregames.ratingNow", { rating })}</Animated.Text> : null}
				{onAgain && againLabel ? <StylizedButton text={againLabel} onClick={onAgain} backgroundColor="#16A34A" style={local.button} textStyle={local.buttonText} /> : null}
			</Animated.View>
		</View>
	);
}

const local = StyleSheet.create({
	layer: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", zIndex: 30 },
	card: { minWidth: 196, maxWidth: "92%", alignItems: "center", gap: 6, borderWidth: 2, borderRadius: 10, paddingVertical: 14, paddingHorizontal: 22, backgroundColor: "rgba(5,5,16,0.96)", shadowColor: "#000", shadowOpacity: 0.6, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 12 },
	close: { position: "absolute", top: 2, right: 2, width: 30, height: 30, alignItems: "center", justifyContent: "center", zIndex: 2 },
	closeText: { fontFamily: "SilkscreenBold", fontSize: 14 },
	title: { fontFamily: "SilkscreenBold", fontSize: 18, textAlign: "center" },
	small: { fontFamily: "Silkscreen", fontSize: 10, textAlign: "center" },
	rating: { fontFamily: "SilkscreenBold", fontSize: 14, textAlign: "center" },
	button: { minWidth: 130, height: 38, minHeight: 38, margin: 0, marginTop: 6, paddingHorizontal: 14 },
	buttonText: { fontSize: 12 },
});
