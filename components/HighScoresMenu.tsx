import { getHighScores, HighScore } from "@/constants/Storage";
import { getGlobalHighScores, GlobalHighScore } from "@/constants/Supabase";
import SimplePopupView from "./SimplePopupView";
import { useCallback, useEffect, useState, useRef } from "react";
import { StyleSheet, Text, View, ActivityIndicator, TextInput, useWindowDimensions } from "react-native";
import StylizedButton from "./StylizedButton";
import { cssColors } from "@/constants/Color";
import { GameModeType, useSetAppState } from "@/hooks/useAppState";
import { submitGlobalHighScore } from "@/constants/Supabase";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from "@/constants/Theme";
import { useEscapeKey } from "@/hooks/useEscapeKey";

export default function HighScores() {
    const { width, height } = useWindowDimensions();
    const isMobile = width < 600 || height < 700;
    const { currentTheme } = useTheme();
    const [ setAppState, , popAppState ] = useSetAppState();
    const [ highScores, setHighScores ] = useState<HighScore[]>([]);
    const [ globalHighScores, setGlobalHighScores ] = useState<GlobalHighScore[]>([]);
    const [ gameMode, setGameMode ] = useState(GameModeType.Classic);
    const [ loading, setLoading ] = useState(false);
    const [ syncing, setSyncing ] = useState(false);
    const [ playerName, setPlayerName ] = useState('Anonymous');
    const syncInProgress = useRef(false);
    const handleBack = useCallback(() => {
        popAppState();
    }, [popAppState]);

    useEscapeKey(handleBack);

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
            const trimmedName = playerName.trim();
            const finalName = trimmedName || 'Anonymous';
            
            await AsyncStorage.setItem('PLAYER_NAME', finalName);
            
            // Auto-sync best local score if they have one
            if (highScores.length > 0) {
                setSyncing(true);
                const bestScore = highScores[0].score;
                await submitGlobalHighScore(finalName, bestScore, gameMode);
                setSyncing(false);
                
                // Refresh global leaderboard
                setLoading(true);
                const updatedScores = await getGlobalHighScores(gameMode, 10);
                setGlobalHighScores(updatedScores);
                setLoading(false);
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
        let isMounted = true;

        const refreshScores = async (showLoader: boolean = false) => {
            if (showLoader) {
                setLoading(true);
            }

            const [localScores, remoteScores] = await Promise.all([
                getHighScores(gameMode, true, true, 10),
                getGlobalHighScores(gameMode, 10)
            ]);

            if (!isMounted) {
                return;
            }

            setHighScores(localScores);
            setGlobalHighScores(remoteScores);
            if (showLoader) {
                setLoading(false);
            }
        };

        refreshScores(true);
        const timer = setInterval(() => refreshScores(false), 10000);

        return () => {
            isMounted = false;
            clearInterval(timer);
        };
    }, [gameMode]);

    const hasScores = globalHighScores.length > 0;

    return <SimplePopupView style={[{justifyContent: 'flex-start', backgroundColor: currentTheme.menuBackground}]}>
        <StylizedButton text="Back" onClick={handleBack} backgroundColor={cssColors.spaceGray}></StylizedButton>

        <View style={styles.nicknameContainer}>
            <Text style={[styles.subHeader, { color: currentTheme.textSecondary, fontSize: 18, marginBottom: 5 }, isMobile && { fontSize: 14 }]}>
                {"Your Nickname:"}
            </Text>
            <TextInput
                style={[styles.nicknameInput, {
                    color: currentTheme.textPrimary,
                    borderColor: currentTheme.textSecondary,
                    backgroundColor: 'rgba(0, 0, 0, 0.4)'
                }, isMobile && { fontSize: 16, padding: 6 }]}
                value={playerName}
                onChangeText={handlePlayerNameChange}
                onBlur={handlePlayerNameBlur}
                onSubmitEditing={handlePlayerNameBlur}
                placeholder="Enter Nickname"
                placeholderTextColor={currentTheme.textSecondary}
                maxLength={20}
            />
            {syncing && (
                <Text style={{ fontFamily: 'Silkscreen', fontSize: 12, color: currentTheme.textSecondary, marginTop: 5 }}>
                    Syncing best score...
                </Text>
            )}
        </View>

        { hasScores &&
            <>
                <Text style={[styles.subHeader, { color: currentTheme.textSecondary }, isMobile && { fontSize: 18 }]}>
                    {"Select a game mode..."}
                </Text>
                <View style={{flexDirection: 'row', gap: 10}}>
                    <StylizedButton
                        text="Classic"
                        onClick={() => { setGameMode(GameModeType.Classic) }}
                        backgroundColor={gameMode === GameModeType.Classic ? currentTheme.buttonPrimary : cssColors.spaceGray}
                    />
                    <StylizedButton
                        text="Chaos"
                        onClick={() => { setGameMode(GameModeType.Chaos) }}
                        backgroundColor={gameMode === GameModeType.Chaos ? cssColors.pitchBlack : cssColors.spaceGray}
                        borderColor={gameMode === GameModeType.Chaos ? "white" : undefined}
                    />
                </View>
                <Text style={[styles.header, { color: currentTheme.textPrimary }, isMobile && { fontSize: 22 }]}>
                    {"Global Leaderboard (Top 10)"}
                </Text>
                <Text style={[styles.subHeader, { color: currentTheme.textSecondary }, isMobile && { fontSize: 16 }]}>
                    {"Sorted from high to low."}
                </Text>

                {loading && <ActivityIndicator size="large" color={currentTheme.textPrimary} />}

                {!loading && globalHighScores.map((score, idx) => {
                    return <GlobalScore key={idx} rank={idx + 1} score={score}/>
                })}
            </>
        }
        { !hasScores && !loading &&
            <>
                <Text style={[styles.noScoresText, { color: currentTheme.textPrimary }, isMobile && { fontSize: 20 }]}>
                    {"No global scores yet. Be the first!"}
                </Text>
                <StylizedButton text="Play Classic" onClick={() => {
                    setAppState(GameModeType.Classic)
                }} backgroundColor={currentTheme.buttonPrimary}></StylizedButton>
}

function GlobalScore({score, rank}: {score: GlobalHighScore, rank: number}) {
    const { currentTheme } = useTheme();
    const { width, height } = useWindowDimensions();
    const isMobile = width < 600 || height < 700;
    return <>
        <Text style={[styles.scoreValueText, { color: currentTheme.textPrimary }, isMobile && { fontSize: 20 }]} numberOfLines={1} adjustsFontSizeToFit>
            {"#" + String(rank) + " - " + score.player_name + " - " + String(score.score)}
        </Text>
        <Text style={[styles.scoreTimeText, { color: currentTheme.textSecondary }, isMobile && { fontSize: 12 }]}>
            {score.created_at ? createTimeAgoString(new Date(score.created_at).getTime()) : 'Unknown time'}
        </Text>

  
    }
  }

        fontFamily: 'Silkscreen',
        textAlign: 'center',
        marginBottom: 20
    },
    scoreValueText: {
        color: 'white',
        fontSize: 30,
        fontFamily: 'Silkscreen'
    },
    },
    header: {
        color: 'white',
        fontSize: 30,
        fontFamily: 'Silkscreen'
    },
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
    }
});
