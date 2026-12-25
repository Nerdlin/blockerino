import { getHighScores, HighScore } from "@/constants/Storage";
import PixelAnim from "@/components/PixelAnim";
import Bob from "@/components/Bob";
import { getGlobalHighScores, GlobalHighScore } from "@/constants/Supabase";
import SimplePopupView from "./SimplePopupView";
import { useCallback, useEffect, useState, useRef } from "react";
import { StyleSheet, Text, View, Pressable, useWindowDimensions } from "react-native";
import PixelLoader from "@/components/PixelLoader";
import OfflineNotice from "@/components/OfflineNotice";
import SavedDataNote from "@/components/SavedDataNote";
import { loadLastKnown, saveLastKnown } from "@/constants/LastKnown";
import { isOnline } from "@/constants/NetworkStatus";
import StylizedButton from "./StylizedButton";
import { cssColors } from "@/constants/Color";
import { GameModeType, MenuStateType, useAppStateValue, useSetAppState } from "@/hooks/useAppState";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from "@/constants/Theme";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { normalizePlayerName } from "@/constants/Multiplayer";
import { submitGlobalHighScoreOrQueue } from "@/constants/OfflineSync";
import { getGameModeConfig, MAIN_LEADERBOARD_GAME_MODES } from "@/constants/GameModes";
import { useLanguage } from "@/constants/Localization";
import { syncLocalHighScores } from "@/constants/LocalScoreSync";
import GlobalScoreRow from "./GlobalScoreRow";
import SegmentedControl, { type SegmentItem } from "./SegmentedControl";
import UiIcon from "./UiIcon";
import ScoreGainPill from "./ScoreGainPill";
import { getFriendsAllTimeLeaderboard, getSeasonBoard, getSeasonEndsAt, getSeasonLeaderboard } from "@/constants/SeasonScores";
import { useAccountIdentity } from "@/hooks/useAccountIdentity";
import { LeaderboardMeCard, LeaderboardPodium } from "./LeaderboardPodium";
import { rankChange, usePrevRanks } from "@/constants/RankChanges";
import { useOpenPlayerProfile } from "@/constants/PlayerProfile";
import { setProfileAuthIntent } from "@/constants/ProfileIntent";

const LEADERBOARD_LIMIT = 100;
const LEADERBOARD_REFRESH_MS = 30000;

export default function HighScores() {
    const { width, height } = useWindowDimensions();
    const isMobile = width < 600 || height < 700;
    const { t } = useLanguage();
    const { currentTheme } = useTheme();
    const [ setAppState, appendAppState, popAppState ] = useSetAppState();
    const appState = useAppStateValue();
    const [ highScores, setHighScores ] = useState<HighScore[]>([]);
    const [ globalHighScores, setGlobalHighScores ] = useState<GlobalHighScore[]>([]);
    const [ gameMode, setGameMode ] = useState(GameModeType.Classic);
    const [ loading, setLoading ] = useState(false);
    const [ offline, setOffline ] = useState(false);
    const [ savedAt, setSavedAt ] = useState<number | null>(null);
    const [ syncing, setSyncing ] = useState(false);
    const [ playerName, setPlayerName ] = useState('');
    
    // Secret states
    const currentModeConfig = getGameModeConfig(gameMode);
    const localBestScore = highScores[0]?.score ?? 0;
    const [scope, setScope] = useState<"season" | "alltime" | "friends">("season");
    const { checked: authChecked, signedIn, name: accountName } = useAccountIdentity();
    const openProfile = useOpenPlayerProfile();
    const seasonBoard = getSeasonBoard(gameMode);
    const showSeason = scope === "season" && seasonBoard !== null;
    const showFriends = scope === "friends" && seasonBoard !== null && signedIn;
    const seasonDaysLeft = Math.ceil((getSeasonEndsAt().getTime() - Date.now()) / 86400000);

    const handleModeClick = (mode: GameModeType) => {
        setGameMode(mode);
    };

    const syncInProgress = useRef(false);
    const refreshInProgress = useRef(false);
    const isMounted = useRef(true);
    const isActive = appState.current === MenuStateType.HIGH_SCORES;
    const handleBack = useCallback(() => {
        popAppState();
    }, [popAppState]);

    useEscapeKey(handleBack);

    // arrows only on the running season's table (the all-time and friends tables have no snapshots)
    const prevRanks = usePrevRanks(showSeason && !showFriends && seasonBoard ? (`season_${seasonBoard}` as "season_classic" | "season_chaos") : null);

    const refreshScores = useCallback(async (showLoader: boolean = false) => {
        if (refreshInProgress.current) return;
        refreshInProgress.current = true;

        if (showLoader) {
            setLoading(true);
        }

        try {
            // No network: show what is on the device and say so, instead of waiting for requests to time out.
            const online = await isOnline();
            if (isMounted.current) setOffline(!online);
            const boardKey = `board:${gameMode}:${showFriends ? "friends" : showSeason ? "season" : "all"}:${seasonBoard ?? ""}`;
            if (!online) {
                const offlineScores = await getHighScores(gameMode, true, true, LEADERBOARD_LIMIT);
                const saved = await loadLastKnown<GlobalHighScore[]>(boardKey);
                if (isMounted.current) {
                    setHighScores(offlineScores);
                    // the last table the server gave, marked with its age, instead of an empty one
                    if (saved) setGlobalHighScores(saved.value);
                    setSavedAt(saved?.savedAt ?? null);
                }
                return;
            }
            await syncLocalHighScores();
            const [localScores, remoteScores] = await Promise.all([
                getHighScores(gameMode, true, true, LEADERBOARD_LIMIT),
                showFriends && seasonBoard
                    ? getFriendsAllTimeLeaderboard(seasonBoard)
                    : showSeason && seasonBoard
                        ? getSeasonLeaderboard(seasonBoard, LEADERBOARD_LIMIT)
                        : getGlobalHighScores(gameMode, LEADERBOARD_LIMIT)
            ]);

            if (!isMounted.current) return;

            setHighScores(localScores);
            setGlobalHighScores(remoteScores);
            setSavedAt(null);
            if (remoteScores.length > 0) void saveLastKnown(boardKey, remoteScores);
        } finally {
            refreshInProgress.current = false;
            if (showLoader && isMounted.current) {
                setLoading(false);
            }
        }
    }, [gameMode, showSeason, showFriends, seasonBoard]);

    useEffect(() => {
        isMounted.current = true;

        return () => {
            isMounted.current = false;
        };
    }, []);

    useEffect(() => {
        AsyncStorage.getItem('PLAYER_NAME').then((val) => {
            if (val) {
                setPlayerName(val);
            }
        });
    }, []);

    const handlePlayerNameChange = (name: string) => {
        setPlayerName(name);
    };

    const handlePlayerNameBlur = async () => {
        if (syncInProgress.current) return;
        syncInProgress.current = true;
        
        try {
            const finalName = normalizePlayerName(playerName);
            
            if (!finalName) {
                await AsyncStorage.removeItem('PLAYER_NAME');
                return;
            }

            setPlayerName(finalName);
            await AsyncStorage.setItem('PLAYER_NAME', finalName);
            
            // Auto-sync best local score if they have one
            if (highScores.length > 0) {
                setSyncing(true);
                const bestScore = highScores[0].score;
                await submitGlobalHighScoreOrQueue(finalName, bestScore, gameMode);
                setSyncing(false);
                
                await refreshScores(true);
            }
        } catch (error) {
            console.error('Error syncing score:', error);
            setSyncing(false);
            setLoading(false);
        } finally {
            syncInProgress.current = false;
        }
    };

    useEffect(() => {
        if (!isActive) {
            return;
        }

        refreshScores(true);
        const timer = setInterval(() => refreshScores(false), LEADERBOARD_REFRESH_MS);

        return () => {
            clearInterval(timer);
        };
    }, [isActive, refreshScores]);

    const hasScores = globalHighScores.length > 0;
    const myName = (signedIn && accountName) || playerName;
    const isMe = (name: string) => Boolean(myName) && name.toLowerCase() === myName.toLowerCase();
    const myIndex = globalHighScores.findIndex((score) => isMe(score.player_name));
    // the score on this board since the last time it was looked at: a growth floats over the row as "+N"
    const [gain, setGain] = useState<number | null>(null);
    const myBoardScore = myIndex >= 0 ? globalHighScores[myIndex].score : null;
    useEffect(() => {
        if (myBoardScore === null || !isActive) return;
        let cancelled = false;
        const key = `SCORE_SEEN:${gameMode}:${scope}`;
        void (async () => {
            try {
                const stored = await AsyncStorage.getItem(key);
                const seen = stored === null ? null : Number(stored);
                if (stored === null || myBoardScore !== seen) await AsyncStorage.setItem(key, String(myBoardScore));
                if (!cancelled && seen !== null && Number.isFinite(seen) && myBoardScore > seen) setGain(myBoardScore - seen);
            } catch {
                // no pill this time
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [myBoardScore, gameMode, scope, isActive]);
    const modeColor = gameMode === GameModeType.Chaos ? "#7C3AED" : currentModeConfig.challenge?.color ?? currentTheme.buttonPrimary;

    const modeItems: SegmentItem<GameModeType>[] = MAIN_LEADERBOARD_GAME_MODES.map((mode) => ({
        key: mode,
        label: mode === GameModeType.Chaos ? t("mp.chaos") : mode === GameModeType.Classic ? t("mp.classic") : getGameModeConfig(mode).shortTitle,
        color: mode === GameModeType.Chaos ? "#7C3AED" : getGameModeConfig(mode).challenge?.color ?? currentTheme.buttonPrimary,
    }));
    const scopeItems: SegmentItem<"season" | "friends" | "alltime">[] = [
        { key: "season", label: t("hs.scopeSeason") },
        ...(signedIn ? [{ key: "friends" as const, label: t("hs.scopeFriends") }] : []),
        { key: "alltime", label: t("hs.scopeAllTime") },
    ];

    return <SimplePopupView style={[{justifyContent: 'flex-start', backgroundColor: currentTheme.menuBackground}]}>
        <View style={styles.topBar}>
            <StylizedButton text={t("hs.back")} onClick={handleBack} backgroundColor={cssColors.spaceGray} style={styles.backButton}></StylizedButton>
            <Text style={[styles.topTitle, { color: currentTheme.textPrimary }]}>{t("hs.title")}</Text>
            <Pressable
                onPress={() => refreshScores(true)}
                disabled={loading}
                accessibilityLabel={t("hs.refresh")}
                style={[styles.refreshIcon, loading && { opacity: 0.5 }]}
            >
                {loading ? <PixelLoader size="small" color={currentTheme.textPrimary} /> : <UiIcon name="refresh" size={18} />}
            </Pressable>
        </View>

        <SegmentedControl items={modeItems} value={gameMode} onChange={handleModeClick} />
        {seasonBoard && (
            <View style={styles.scopeSpacing}>
                <SegmentedControl items={scopeItems} value={scope} onChange={setScope} small />
            </View>
        )}

        <View style={styles.infoRow}>
            <Text style={[styles.seasonEndsText, { color: currentTheme.textSecondary }]}>
                {showSeason
                    ? (seasonDaysLeft <= 1 ? t("hs.seasonEndsToday") : t("hs.seasonEndsIn", { days: seasonDaysLeft }))
                    : ""}
            </Text>
            <Pressable onPress={() => appendAppState(MenuStateType.SEASON_RESULTS)}>
                <Text style={[styles.seasonLink, { color: currentTheme.accent }]}>{t("hs.pastSeasonShort")}</Text>
            </Pressable>
        </View>
        {(localBestScore > 0 || myIndex >= 0) && (
            <View style={{ width: '100%', alignItems: 'center' }}>
            {gain !== null ? <ScoreGainPill key={`${gameMode}-${scope}-${gain}`} gain={gain} onDone={() => setGain(null)} /> : null}
            <LeaderboardMeCard
                name={myName || t("hs.enterNickname")}
                avatarUrl={myIndex >= 0 ? globalHighScores[myIndex].avatar_url : null}
                hint={t("hs.localBest", { score: localBestScore })}
                place={myIndex >= 0 ? myIndex + 1 : null}
                placeHint={myIndex >= 0 ? String(globalHighScores[myIndex].score) : t("hs.notInTop")}
                color={modeColor}
            />
            </View>
        )}

        {authChecked && !signedIn && (
            // Guests easily take the local record for an account: say plainly that it does not reach the board.
            <Pressable
                onPress={() => { setProfileAuthIntent("login"); appendAppState(MenuStateType.PROFILE); }}
                accessibilityRole="button"
                style={styles.guestBanner}
            >
                <View style={{ flex: 1 }}>
                    <Text style={styles.guestBannerTitle}>{t("hs.guestTitle")}</Text>
                    <Text style={styles.guestBannerText}>{t("hs.guestText")}</Text>
                </View>
                <Text style={styles.guestBannerButton}>{t("hs.guestSignIn")}</Text>
            </Pressable>
        )}

        {offline && <OfflineNotice feature="records" compact onRetry={() => void refreshScores(true)} checking={loading} />}
        {offline && savedAt !== null && <SavedDataNote savedAt={savedAt} />}

        {loading && <PixelLoader size="large" color={currentTheme.textPrimary} />}

        {!loading && hasScores && (
            <View style={styles.scoreList}>
                <LeaderboardPodium
                    onOpen={openProfile}
                    metaColor="#E5E7EB"
                    top={globalHighScores.slice(0, 3).map((score, idx) => ({
                        key: String(score.id ?? `${idx}-${score.player_name}`),
                        name: score.player_name,
                        avatarUrl: score.avatar_url,
                        meta: String(score.score),
                        isMe: isMe(score.player_name),
                        change: rankChange(prevRanks, score.player_name, idx + 1),
                    }))}
                />
                {globalHighScores.slice(3).map((score, idx) => (
                    <GlobalScoreRow key={score.id || idx} rank={idx + 4} score={score} highlightTop isMe={isMe(score.player_name)} accent={modeColor} change={rankChange(prevRanks, score.player_name, idx + 4)} />
                ))}
            </View>
        )}


        { !hasScores && !loading && !offline &&
            <>
                <View style={{ marginTop: 24 }}><Bob><PixelAnim name="cup" size={56} /></Bob></View>
                <Text style={[styles.noScoresText, { color: currentTheme.textPrimary }, isMobile && { fontSize: 16 }]}>
                    {showFriends ? t("hs.noFriendsScores") : showSeason ? t("hs.noSeasonScores") : t("hs.noGlobalScores")}
                </Text>
                <StylizedButton text={t("hs.play", { mode: gameMode === GameModeType.Chaos ? t("mp.chaos") : gameMode === GameModeType.Classic ? t("mp.classic") : currentModeConfig.shortTitle })} onClick={() => {
                    setAppState(gameMode)
                }} backgroundColor={currentModeConfig.challenge?.color ?? currentTheme.buttonPrimary}></StylizedButton>
            </>
        }

        {authChecked && !signedIn && (
            <View style={styles.guestNickname}>
                <Text style={[styles.guestNicknameLabel, { color: currentTheme.textSecondary }]}>{t("hs.yourNickname")}</Text>
                {/* Shown only; the name is changed in the profile */}
                <Text
                    style={[styles.guestNicknameInput, {
                        color: currentTheme.textPrimary,
                        borderColor: currentTheme.textSecondary,
                        backgroundColor: 'rgba(0, 0, 0, 0.4)',
                        textAlignVertical: 'center',
                    }]}
                    numberOfLines={1}
                >{playerName || t("hs.enterNickname")}</Text>
                {syncing && (
                    <Text style={{ fontFamily: 'Silkscreen', fontSize: 11, color: currentTheme.textSecondary }}>
                        {t("hs.syncingBest")}
                    </Text>
                )}
            </View>
        )}
    </SimplePopupView>
}

const styles = StyleSheet.create({
    guestBanner: {
        width: "92%",
        maxWidth: 420,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginTop: 10,
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderRadius: 10,
        borderWidth: 2,
        borderColor: "#FFB300",
        backgroundColor: "rgba(255, 179, 0, 0.12)",
    },
    guestBannerTitle: { fontFamily: "Silkscreen", fontSize: 13, color: "#FFD54F" },
    guestBannerText: { fontFamily: "Silkscreen", fontSize: 10, lineHeight: 15, color: "rgba(255, 255, 255, 0.85)", marginTop: 3 },
    guestBannerButton: {
        fontFamily: "Silkscreen",
        fontSize: 13,
        color: "#111",
        backgroundColor: "#FFB300",
        borderRadius: 6,
        paddingVertical: 8,
        paddingHorizontal: 12,
        overflow: "hidden",
    },
    topTitle: {
        flex: 1,
        textAlign: 'center',
        fontFamily: 'Silkscreen',
        fontSize: 18,
    },
    topBar: {
        width: '92%',
        maxWidth: 420,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 14,
    },
    backButton: {
        minWidth: 100,
    },
    refreshIcon: {
        width: 44,
        height: 44,
        borderRadius: 10,
        borderWidth: 2,
        borderColor: 'rgba(255, 255, 255, 0.25)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    scopeSpacing: {
        width: '100%',
        alignItems: 'center',
        marginTop: 8,
    },
    infoRow: {
        width: '92%',
        maxWidth: 420,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 10,
        marginBottom: 6,
    },
    seasonLink: {
        fontFamily: 'Silkscreen',
        fontSize: 11,
    },
    guestNickname: {
        width: '92%',
        maxWidth: 420,
        alignItems: 'center',
        marginTop: 16,
        gap: 6,
    },
    guestNicknameLabel: {
        fontFamily: 'Silkscreen',
        fontSize: 11,
    },
    guestNicknameInput: {
        width: '100%',
        fontSize: 14,
        fontFamily: 'Silkscreen',
        padding: 8,
        borderWidth: 2,
        borderRadius: 5,
        textAlign: 'center',
    },
    noScoresText: {
        color: 'white',
        fontSize: 20,
        fontFamily: 'Silkscreen',
        textAlign: 'center',
        marginTop: 14,
        marginBottom: 20
    },
    header: {
        color: 'white',
        fontSize: 30,
        fontFamily: 'Silkscreen'
    },
    subHeader: {
        color: 'rgb(100, 100, 100)',
        fontSize: 24,
        fontFamily: 'Silkscreen'
    },
    nicknameContainer: {
        width: '80%',
        alignItems: 'center',
        marginVertical: 15,
        gap: 5
    },
    nicknameInput: {
        width: '100%',
        fontSize: 20,
        fontFamily: 'Silkscreen',
        padding: 10,
        borderWidth: 2,
        borderRadius: 5,
        textAlign: 'center',
    },
    modeRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        justifyContent: 'center',
        width: '90%',
    },
    modeHeaderRow: {
        width: '90%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        marginTop: 4,
    },
    modeHeaderText: {
        flex: 1,
        textAlign: 'center',
    },
    modeButton: {
        minWidth: 112,
        maxWidth: 150,
        flexGrow: 1,
        flexBasis: 112,
    },
    scopeRow: {
        flexDirection: 'row',
        gap: 10,
        justifyContent: 'center',
        marginTop: 8,
    },
    scopeButton: {
        minWidth: 112,
        minHeight: 32,
        height: 32,
        paddingHorizontal: 8,
        paddingVertical: 4,
        margin: 0,
    },
    scopeButtonText: {
        fontSize: 10,
    },
    seasonEndsText: {
        fontFamily: 'Silkscreen',
        fontSize: 11,
        marginTop: 6,
        textAlign: 'center',
    },
    leaderboardMetaRow: {
        width: '94%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        marginTop: 2,
        marginBottom: 6,
    },
    leaderboardSortText: {
        flex: 1,
        marginBottom: 0,
    },
    refreshLeaderboardButton: {
        minWidth: 92,
        minHeight: 32,
        height: 32,
        paddingHorizontal: 8,
        paddingVertical: 4,
        margin: 0,
    },
    refreshLeaderboardButtonText: {
        fontSize: 10,
    },
    mobileButtonText: {
        fontSize: 14,
    },
    scoreList: {
        width: '94%',
        gap: 6,
        marginTop: 4,
    },
});
