import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { buzz } from "@/constants/Haptic";
import SimplePopupView from "./SimplePopupView";
import ChallengeLeaderboard from "./ChallengeLeaderboard";
import StylizedButton from "./StylizedButton";
import { GameModeType, useAppState } from "@/hooks/useAppState";
import { useTheme } from "@/constants/Theme";
import { getHighScores } from "@/constants/Storage";
import { claimDailyPuzzleReward, getMyServerHighScore, submitDailyPuzzleScore } from "@/constants/Supabase";
import { loadShopState, useShopState } from "@/constants/Shop";
import { useSoundSettings } from "@/constants/Sound";
import { cssColors } from "@/constants/Color";
import Animated, { FadeIn } from "react-native-reanimated";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { shouldCheckConnectionBeforeStart } from "@/constants/GameStart";
import { CHALLENGE_MODE_CARDS, ChallengeCard, getGameModeConfig, hasGlobalBoard } from "@/constants/GameModes";
import { loadBestNights } from "@/constants/SiegeRecord";
import { useLanguage } from "@/constants/Localization";
import UiIcon from "./UiIcon";
import LevelMap from "./LevelMap";
import CampMenu from "./CampMenu";
import { noteAchievementHighWater } from "@/constants/Achievements";
import { countChallengeStars, DAILY_THREE_STAR_COINS, CHALLENGE_GOALS, dailyStreak, getClaimedDailyRewards, getDailyPuzzleDays, rememberDailyReward, MAX_CHALLENGE_STARS, msUntilNextPuzzle, nextGoal, puzzleDayKey, starsForScore } from "@/constants/ChallengeProgress";

type BestScoreMap = Partial<Record<GameModeType, number>>;

function isPlayableCard(card: ChallengeCard): card is Extract<ChallengeCard, { type: "playable" }> {
    return card.type === "playable";
}

export default function DailyChallengesMenu() {
    const { currentTheme } = useTheme();
    const { t } = useLanguage();
    const [, setAppState, , popAppState] = useAppState();
    const { width } = useWindowDimensions();
    const isMobile = width < 600;

    const [bestScores, setBestScores] = useState<BestScoreMap>({});
    // the level map first; the five old challenges live under "Modes"
    const [tab, setTab] = useState<"levels" | "modes" | "camp">("levels");
    const [streak, setStreak] = useState(0);
    const [bestNights, setBestNights] = useState(0);
    useEffect(() => {
        let alive = true;
        void loadBestNights().then((n) => alive && setBestNights(n));
        return () => { alive = false; };
    }, []);
    // the three-star coins of today's Daily Puzzle: paid by the server once per puzzle day
    const { commit: commitShopState } = useShopState();
    const { playSfx } = useSoundSettings();
    const [rewardClaimed, setRewardClaimed] = useState(false);
    const [claiming, setClaiming] = useState(false);
    const [rewardNote, setRewardNote] = useState<string | null>(null);
    useEffect(() => {
        void getClaimedDailyRewards().then((days) => setRewardClaimed(days.includes(puzzleDayKey())));
    }, []);
    const claimDailyReward = useCallback(async (score: number) => {
        if (claiming) return;
        setClaiming(true);
        setRewardNote(null);
        const day = puzzleDayKey();
        // the server pays only for a score it has: send today's best first (it may have been offline)
        await submitDailyPuzzleScore(day, score);
        const result = await claimDailyPuzzleReward(day);
        setClaiming(false);
        if (!result) {
            setRewardNote(t("ch.rewardFailed"));
            return;
        }
        if (result.status === "unauthenticated" || result.status === "no_profile") {
            setRewardNote(t("ch.rewardSignIn"));
            return;
        }
        if (result.status === "ok" || result.status === "already") {
            await rememberDailyReward(day);
            setRewardClaimed(true);
            if (result.coins !== null) {
                const latest = await loadShopState();
                await commitShopState({ ...latest, balance: result.coins }, []);
            }
            if (result.status === "ok") {
                setRewardNote(t("ch.rewardPaid", { coins: DAILY_THREE_STAR_COINS }));
                void playSfx("achievement");
                buzz("success");
            }
            return;
        }
        setRewardNote(t("ch.rewardFailed"));
    }, [claiming, commitShopState, playSfx, t]);
    const [untilNext, setUntilNext] = useState(msUntilNextPuzzle());
    useEffect(() => {
        const timer = setInterval(() => setUntilNext(msUntilNextPuzzle()), 30000);
        return () => clearInterval(timer);
    }, []);
    const [checkingMode, setCheckingMode] = useState<GameModeType | null>(null);
    const [showRating, setShowRating] = useState(false);
    const handleBack = useCallback(() => {
        if (showRating) {
            setShowRating(false);
            return;
        }
        popAppState();
    }, [popAppState, showRating]);

    useEscapeKey(handleBack);

    const playableCards = useMemo(
        () => CHALLENGE_MODE_CARDS.filter(isPlayableCard),
        []
    );

    useEffect(() => {
        let isMounted = true;

        Promise.all(
            playableCards.map(async (card) => {
                // the Daily Puzzle is a new board every day: its card shows today's best
                if (card.mode === GameModeType.DailyPuzzle) {
                    const days = await getDailyPuzzleDays();
                    if (isMounted) setStreak(dailyStreak(days));
                    return [card.mode, days[puzzleDayKey()] ?? 0] as const;
                }
                const scores = await getHighScores(card.mode, true, true, 1);
                const local = scores[0]?.score ?? 0;
                // a fresh install or another device has no local record: the account's record from the server counts too
                const server = hasGlobalBoard(card.mode) ? await getMyServerHighScore(card.mode) : null;
                return [card.mode, Math.max(local, server ?? 0)] as const;
            })
        ).then((entries) => {
            if (!isMounted) return;
            const best = Object.fromEntries(entries) as BestScoreMap;
            setBestScores(best);
            noteAchievementHighWater("challengeStars", countChallengeStars(best));
        });

        return () => {
            isMounted = false;
        };
    }, [playableCards]);

    const startMode = async (mode: GameModeType) => {
        if (checkingMode) return;
        if (!shouldCheckConnectionBeforeStart(mode)) {
            setAppState(mode);
            return;
        }
        setCheckingMode(mode);
        setCheckingMode(null);
    };

    const totalStars = countChallengeStars(bestScores);
    const hours = Math.floor(untilNext / 3600000);
    const minutes = Math.floor((untilNext % 3600000) / 60000);
    const nextPuzzleIn = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;

    const renderCard = (card: ChallengeCard) => {
        const isDaily = card.mode === GameModeType.DailyPuzzle;
        const config = getGameModeConfig(card.mode);
        const color = config.challenge?.color ?? currentTheme.buttonPrimary;
        const bestScore = bestScores[card.mode] ?? 0;
        const stars = starsForScore(card.mode, bestScore);
        const goal = nextGoal(card.mode, bestScore);
        const isChecking = checkingMode === card.mode;

        return (
            <View
                key={card.mode}
                style={[
                    styles.challengeRow,
                    { borderColor: color, backgroundColor: isDaily ? "rgba(255, 215, 0, 0.08)" : "rgba(0, 0, 0, 0.24)" },
                    isDaily && styles.featuredRow,
                    isMobile && styles.mobileChallengeRow,
                ]}
            >
                <View style={styles.cardMain}>
                    <Text style={[styles.cardTitle, isMobile && styles.mobileCardTitle, { color }]} numberOfLines={1} adjustsFontSizeToFit>
                        {t(`ch.title.${card.mode}`)}
                    </Text>
                    <Text style={[styles.cardDesc, { color: currentTheme.textPrimary }]} numberOfLines={2}>
                        {t(`ch.desc.${card.mode}`)}
                    </Text>
                    {card.mode === GameModeType.Siege ? (
                        <View style={styles.starRow}>
                            <Text style={[styles.goalText, { color: bestNights > 0 ? color : currentTheme.textSecondary }]}>
                                {bestNights > 0 ? t("siege.bestNights", { n: bestNights }) : t("siege.noNights")}
                            </Text>
                        </View>
                    ) : (
                    <View style={styles.starRow}>
                        {[0, 1, 2].map((slot) => (
                            <View key={slot} style={{ opacity: slot < stars ? 1 : 0.22 }}>
                                <UiIcon name="starGold" size={18} />
                            </View>
                        ))}
                        <Text style={[styles.goalText, { color: stars === 3 ? color : currentTheme.textSecondary }]}>
                            {goal === null ? t("ch.allStars") : t("ch.goals", { goals: CHALLENGE_GOALS[card.mode].join(" \u00B7 ") })}
                        </Text>
                    </View>
                    )}
                    {isDaily && (
                        <View style={styles.dailyMeta}>
                            {streak > 0 && (
                                <View style={styles.streakChip}>
                                    <UiIcon name="fire" size={12} />
                                    <Text style={[styles.metaText, { color: "#FDBA74" }]}>{t("ch.streak", { days: streak })}</Text>
                                </View>
                            )}
                            <Text style={[styles.metaText, { color: currentTheme.textSecondary }]}>{t("ch.newIn", { time: nextPuzzleIn })}</Text>
                        </View>
                    )}
                    {isDaily && (
                        <View style={styles.rewardRow}>
                            {stars < 3 ? (
                                <View style={styles.rewardHint}>
                                    <UiIcon name="coin" size={12} />
                                    <Text style={[styles.metaText, { color: currentTheme.textSecondary }]}>{t("ch.rewardHint", { coins: DAILY_THREE_STAR_COINS })}</Text>
                                </View>
                            ) : rewardClaimed ? (
                                <View style={styles.rewardHint}>
                                    <UiIcon name="coin" size={12} />
                                    <Text style={[styles.metaText, { color: "#4ADE80" }]}>{t("ch.rewardDone")}</Text>
                                </View>
                            ) : (
                                <Pressable onPress={() => void claimDailyReward(bestScore)} disabled={claiming} style={[styles.rewardButton, claiming && { opacity: 0.6 }]}>
                                    <UiIcon name="coin" size={14} />
                                    <Text style={styles.rewardButtonText}>{claiming ? t("ch.checking") : t("ch.rewardClaim", { coins: DAILY_THREE_STAR_COINS })}</Text>
                                </Pressable>
                            )}
                            {rewardNote && <Text style={[styles.metaText, { color: "#FACC15" }]}>{rewardNote}</Text>}
                        </View>
                    )}
                </View>

                <View style={[styles.cardAction, isMobile && styles.mobileCardAction]}>
                    <Text style={[styles.bestScoreValue, { color: currentTheme.accent }]} numberOfLines={1} adjustsFontSizeToFit>
                        {isDaily ? t("ch.today", { score: bestScore }) : `${t("ch.best")} ${bestScore}`}
                    </Text>
                    <StylizedButton
                        text={isChecking ? t("ch.checking") : t("ch.play")}
                        onClick={() => startMode(card.mode)}
                        backgroundColor={color}
                        disabled={isChecking}
                        style={[styles.playBtn, isMobile && styles.mobilePlayBtn]}
                        textStyle={styles.playBtnText}
                    />
                </View>
            </View>
        );
    };

    return (
        <SimplePopupView style={[
            { justifyContent: "flex-start", backgroundColor: currentTheme.menuBackground },
            isMobile && { width: "92%", height: "90%", paddingHorizontal: 8 }
        ]}>
            <Animated.View entering={FadeIn} style={styles.contentContainer}>
                <View style={styles.topRow}>
                    <StylizedButton text={t("ch.back")} onClick={handleBack} backgroundColor={cssColors.spaceGray} style={styles.backBtn} textStyle={styles.topBtnText} />
                    <Text style={[styles.header, { color: currentTheme.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>{showRating ? t("ch.rating") : t("ch.header")}</Text>
                    {!showRating ? (
                        <StylizedButton
                            text={t("ch.rating")}
                            onClick={() => setShowRating(true)}
                            backgroundColor={currentTheme.buttonSecondary}
                            style={styles.backBtn}
                            textStyle={styles.topBtnText}
                        />
                    ) : (
                        <View style={styles.backBtn} />
                    )}
                </View>
                {!showRating && (
                    <View style={styles.tabs}>
                        {(["levels", "modes", "camp"] as const).map((key) => (
                            <Pressable
                                key={key}
                                testID={`challenges-tab-${key}`}
                                onPress={() => setTab(key)}
                                style={[styles.tab, tab === key && { backgroundColor: currentTheme.buttonPrimary }]}
                            >
                                <Text style={[styles.tabText, { color: tab === key ? "#fff" : currentTheme.textSecondary }]}>{t(key === "levels" ? "levels.tabLevels" : key === "modes" ? "levels.tabModes" : "camp.tab")}</Text>
                            </Pressable>
                        ))}
                    </View>
                )}
                {!showRating && tab === "modes" && (
                    <View style={styles.subHeaderRow}>
                        <Text style={[styles.subHeader, { color: currentTheme.textSecondary }]} numberOfLines={2}>{t("ch.subHeader")}</Text>
                        <View style={styles.totalStars}>
                            <UiIcon name="starGold" size={18} />
                            <Text style={[styles.metaText, { color: "#FACC15" }]}>{t("ch.starsTotal", { stars: totalStars, max: MAX_CHALLENGE_STARS })}</Text>
                        </View>
                    </View>
                )}

                {showRating ? (
                    <ChallengeLeaderboard />
                ) : tab === "levels" ? (
                    <LevelMap />
                ) : tab === "camp" ? (
                    <CampMenu onPlaySiege={() => void startMode(GameModeType.Siege)} />
                ) : (
                    <View style={styles.challengeList}>
                        {CHALLENGE_MODE_CARDS.map((card) => renderCard(card))}
                    </View>
                )}
            </Animated.View>
        </SimplePopupView>
    );
}

const styles = StyleSheet.create({
    tabs: {
        flexDirection: "row",
        alignSelf: "center",
        borderRadius: 10,
        borderWidth: 2,
        borderColor: "rgba(255,255,255,0.15)",
        overflow: "hidden",
        marginBottom: 10,
    },
    tab: {
        paddingHorizontal: 22,
        paddingVertical: 8,
    },
    tabText: {
        fontFamily: "Silkscreen",
        fontSize: 13,
    },
    contentContainer: {
        width: "100%",
        alignItems: "center",
    },
    topRow: {
        width: "100%",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
    },
    backBtn: {
        width: 78,
        minWidth: 78,
        height: 38,
        minHeight: 38,
        margin: 0,
        paddingHorizontal: 8,
    },
    topBtnText: {
        fontSize: 12,
    },
    header: {
        flex: 1,
        fontSize: 16,
        fontFamily: "Silkscreen",
        textAlign: "center",
    },
    subHeaderRow: {
        width: "94%",
        alignItems: "center",
        gap: 6,
        marginTop: 2,
        marginBottom: 12,
    },
    subHeader: {
        fontSize: 11,
        fontFamily: "Silkscreen",
        textAlign: "center",
    },
    totalStars: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: "rgba(250, 204, 21, 0.5)",
        backgroundColor: "rgba(250, 204, 21, 0.08)",
    },
    starRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        marginTop: 1,
        flexWrap: "wrap",
    },
    goalText: {
        marginLeft: 4,
        flexShrink: 1,
        flexBasis: 90,
        flexGrow: 1,
        fontSize: 9,
        fontFamily: "Silkscreen",
    },
    dailyMeta: {
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 8,
    },
    streakChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
        backgroundColor: "rgba(249, 115, 22, 0.16)",
    },
    metaText: {
        fontSize: 9,
        fontFamily: "Silkscreen",
    },
    rewardRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 8,
    },
    rewardHint: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    rewardButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
        backgroundColor: "#FACC15",
    },
    rewardButtonText: {
        fontSize: 10,
        fontFamily: "SilkscreenBold",
        color: "#1F1300",
    },
    challengeList: {
        width: "94%",
        gap: 8,
    },
    featuredRow: {
        minHeight: 112,
        borderWidth: 2.5,
    },
    soonRow: {
        opacity: 0.55,
    },
    challengeRow: {
        width: "100%",
        minHeight: 84,
        borderWidth: 1.5,
        borderRadius: 10,
        padding: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    mobileChallengeRow: {
        minHeight: 76,
        paddingHorizontal: 8,
        gap: 7,
    },
    cardMain: {
        flex: 1,
        minWidth: 0,
        gap: 5,
    },
    cardTitle: {
        fontSize: 18,
        fontFamily: "SilkscreenBold",
    },
    mobileCardTitle: {
        fontSize: 14,
        lineHeight: 17,
    },
    cardDesc: {
        fontSize: 10,
        fontFamily: "Silkscreen",
        lineHeight: 14,
    },
    tagRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 4,
        marginTop: 1,
    },
    tag: {
        borderWidth: 1,
        borderRadius: 4,
        paddingHorizontal: 5,
        paddingVertical: 2,
        backgroundColor: "rgba(255, 255, 255, 0.04)",
        maxWidth: 82,
    },
    tagText: {
        fontSize: 8,
        fontFamily: "Silkscreen",
    },
    cardAction: {
        width: 112,
        alignItems: "center",
        gap: 2,
    },
    mobileCardAction: {
        width: 96,
    },
    bestScoreText: {
        fontSize: 9,
        fontFamily: "Silkscreen",
    },
    bestScoreValue: {
        width: "100%",
        fontSize: 15,
        fontFamily: "SilkscreenBold",
        textAlign: "center",
    },
    playBtn: {
        minWidth: 102,
        width: 102,
        minHeight: 36,
        height: 36,
        paddingHorizontal: 4,
        paddingVertical: 3,
        marginTop: 4,
    },
    mobilePlayBtn: {
        minWidth: 90,
        width: 90,
    },
    playBtnText: {
        fontSize: 10,
    },
});
