import { LeaderboardAvatar } from "@/components/LeaderboardPodium";
import { usePlayerAvatar } from "@/constants/PlayerAvatars";
import { useDragGain } from "@/constants/DragGain";
import { markOnlineRoom } from "@/constants/OutgoingInvite";
import { getBlockCount } from '@/constants/Piece';
import { DndProvider, DndProviderProps, Rectangle } from '@mgcrea/react-native-dnd';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions, ScrollView, Image } from "react-native";
import PixelLoader from "@/components/PixelLoader";
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView, PointerType, State } from 'react-native-gesture-handler';
import Animated, { ReduceMotion, runOnJS, useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { buzz } from "@/constants/Haptic";
import { CrowdReactionBar, CrowdReactionLayer, type FloatingReaction } from "@/components/CrowdReactions";
import { CROWD_MAX_VISIBLE, crowdEmoji, crowdReady, type CrowdReactionId } from "@/constants/CrowdReactions";
import {
	BoardBlockType, JS_emptyPossibleBoardSpots, breakLines, canPlacePiece, clearHoverBlocks, cloneBoard,
	createPossibleBoardSpots, emptyPossibleBoardSpots, getPlacementPreview, hasAnyPossibleMove,
	newEmptyBoard, placePieceOntoBoard, useGameSizes,
	type Board, type ClearedLines, type PlacementPreview, type PossibleBoardSpots, type XYPoint,
} from '@/constants/Board';
import { StatsGameHud, StickyGameHud } from '@/components/game/GameHud';
import BlockGrid, { ReadOnlyBlockGrid } from '@/components/game/BlockGrid';
import { Hand, createRandomHand, createRandomHandWorklet } from '@/constants/Hand';
import { movedBeyondDropTarget, useWebDragRelease } from '@/hooks/useWebDragRelease';
import { useReportDragging } from '@/hooks/useReportDragging';
import HandPieces, { ReadOnlyHandPieces } from '@/components/game/HandPieces';
import { GameModeType, MenuStateType, useAppState, activeComboAtom } from '@/hooks/useAppState';
import { supabase, getPlayerProfileData } from '@/constants/Supabase';
import { realtime } from '@/constants/RoomSocket';
import { getAccountSession } from '@/constants/AccountSession';
import { gameAlert } from '@/constants/GameDialog';

// A phone drops its socket a few seconds after it is switched away; this long it has to come back before the
// opponent is declared gone (the same grace the More Games rooms give).
const OPPONENT_LEAVE_GRACE_MS = 10_000;
import { useTheme } from '@/constants/Theme';
import StylizedButton from '../StylizedButton';
import { cssColors } from '@/constants/Color';
import { reportVersusResultOrQueue, submitGlobalHighScoreOrQueue } from '@/constants/OfflineSync';
import { recordVersusMatch } from '@/constants/Achievements';
import { track } from '@/constants/Analytics';
import { useLanguage } from '@/constants/Localization';
import { recordSeasonScore } from '@/constants/SeasonScores';
import { useLeaderboardPerk } from '@/constants/LeaderboardPerks';
import { recordLocalMatchHistory } from '@/constants/MatchHistory';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ScorePopup } from './ScorePopup';
import { soundManager, useSoundSettings } from '@/constants/Sound';
import { useAtomValue, useSetAtom } from 'jotai';
import { shopStateAtom } from '@/constants/Shop';
import { remotePieceSkin } from '@/constants/RemoteSkin';
import { getEloBadge } from '@/components/MultiplayerMenu';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getGameModeConfig } from '@/constants/GameModes';
import { MomentRecorder, packBoardCells, packColor } from '@/constants/MomentRecorder';
import { buildMomentShareText } from '@/constants/ShareMoment';
import MomentShareModal from '@/components/MomentShareModal';
import { ELO_LOSS, ELO_WIN } from '@/constants/Elo';
import {
    ActivePlayerRole,
    MatchWinnerRole,
    getMultiplayerViewMode,
    getOpponentPlayerRole,
    getWinnerNameForRole,
    getWinnerRoleByScore,
    DEFAULT_ELO,
    normalizePlayerName,
} from '@/constants/Multiplayer';

interface MultiplayerGameProps {
    roomId: string;
    myRole: 'player1' | 'player2' | 'spectator';
    opponentName: string;
    gameMode: GameModeType;
    initialPlayerElo: number;
}

const SPRING_CONFIG_MISSED_DRAG = {
	mass: 1,
	damping: 1,
	stiffness: 500,
	overshootClamping: true,
	restDisplacementThreshold: 0.01,
	restSpeedThreshold: 0.01,
	reduceMotion: ReduceMotion.Never,
}

function decodeDndId(id: string): XYPoint {
	"worklet";
	const parts = id.split(",");
	return {
		x: parts.length > 0 ? Number(parts[0]) : NaN,
		y: parts.length > 1 ? Number(parts[1]) : NaN
	};
}

function impactAsyncHelper() {
	buzz("light");
}

function runPiecePlacedHaptic() {
	"worklet";
	runOnJS(impactAsyncHelper)();
}

function FloatingEmote({ text, onComplete }: { text: string; onComplete: () => void }) {
    const translateY = useSharedValue(0);
    const opacity = useSharedValue(1);

    useEffect(() => {
        translateY.value = withTiming(-60, { duration: 1500 });
        opacity.value = withTiming(0, { duration: 1500 }, (finished) => {
            if (finished) {
                runOnJS(onComplete)();
            }
        });
    }, []);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: translateY.value }],
        opacity: opacity.value,
    }));

    return (
        <Animated.View style={[styles.emoteBubble, animatedStyle]}>
            <Text style={styles.emoteText}>{text}</Text>
        </Animated.View>
    );
}

// Until the profile is loaded. Saved results use these too, so only the screen shows them translated.
const DEFAULT_NAMES = { player1: 'Player 1', player2: 'Player 2' };

export default function MultiplayerGame({ roomId, myRole, opponentName, gameMode, initialPlayerElo }: MultiplayerGameProps) {
    const { width, height } = useWindowDimensions();
    const { t } = useLanguage();
    const tierName = (badge: ReturnType<typeof getEloBadge>) => t(`mp.tierName.${badge.tier}`);
    const safeAreaInsets = useSafeAreaInsets();
    const isLargeScreen = width >= 980;
    const isShortScreen = height < 820;
    const mobileBottomPadding = !isLargeScreen ? Math.max(safeAreaInsets.bottom, Platform.OS === 'web' ? 42 : 22) : 0;
    const modeConfig = getGameModeConfig(gameMode);
    const boardLength = modeConfig.boardLength;
	
    // Game sizes
	const { GRID_BLOCK_SIZE, HITBOX_SIZE, DRAG_JUMP_LENGTH } = useGameSizes(boardLength);
    const handSize = modeConfig.handSize;
	
    // Local player states
	const [opening] = useState(() => ({ board: newEmptyBoard(boardLength), hand: createRandomHand(handSize, gameMode) }));
	const board = useSharedValue(opening.board);
	const dragGain = useDragGain();
	const placementPreview = useSharedValue<PlacementPreview | null>(null);
	const lineClear = useSharedValue<ClearedLines | null>(null);
	const draggingPiece = useSharedValue<number | null>(null);
	const { lastUpdate: lastDragPosition, releasedAt } = useWebDragRelease(draggingPiece);
	useReportDragging(draggingPiece);
	const lastHoveredDropId = useSharedValue<string | null>(null);
	const possibleBoardDropSpots = useSharedValue<PossibleBoardSpots>(JS_emptyPossibleBoardSpots(boardLength));
	const hand = useSharedValue(opening.hand);
	const score = useSharedValue(0);
	const combo = useSharedValue(0);
	const lastBrokenLine = useSharedValue(0);

	// "Share a moment": the last moves of my own board, kept for a GIF after the match (constants/MomentRecorder.ts)
	const momentRecorder = useRef<MomentRecorder | null>(null);
	if (!momentRecorder.current) momentRecorder.current = new MomentRecorder(boardLength);
	const [momentOpen, setMomentOpen] = useState(false);
	const recordMoment = (before: number[], matrix: number[][], color: number, x: number, y: number, lines: number, points: number, scoreNow: number, comboNow: number) => {
		momentRecorder.current?.record(before, matrix, color, x, y, lines, points, scoreNow, comboNow);
	};

	const [isGameOver, setIsGameOver] = useState(false);
    const [isWatchingOpponent, setIsWatchingOpponent] = useState(false);
    
    // ELO states
    const [playerElo, setPlayerElo] = useState<number>(initialPlayerElo);
    const playerEloRef = useRef(initialPlayerElo);
    const [opponentElo, setOpponentElo] = useState<number | null>(null);
    const opponentPerk = useLeaderboardPerk(opponentName);
    const [playerAvatar, setPlayerAvatar] = useState<string | null>(null);
    const [opponentAvatar, setOpponentAvatar] = useState<string | null>(null);
    // the own picture from the signed-in profile, when the nickname lookup finds none
    const myAvatar = usePlayerAvatar(null, true);

    // Opponent states
    const [opponentBoard, setOpponentBoard] = useState(() => newEmptyBoard(boardLength));
    // each side's board is drawn with its owner's piece skin; the skin travels with every state message
    const mySkin = useAtomValue(shopStateAtom).equipped.piece_skin;
    const [opponentSkin, setOpponentSkin] = useState<string | undefined>(undefined);
    const [player1Skin, setPlayer1Skin] = useState<string | undefined>(undefined);
    const [player2Skin, setPlayer2Skin] = useState<string | undefined>(undefined);
    const [opponentHand, setOpponentHand] = useState<Hand>([]);
    const [opponentHover, setOpponentHover] = useState<{ index: number | null, x: number | null, y: number | null }>({ index: null, x: null, y: null });
    const [opponentScore, setOpponentScore] = useState(0);
    const opponentScoreRef = useRef(0);
    const [opponentIsGameOver, setOpponentIsGameOver] = useState(false);
    const [opponentDisconnected, setOpponentDisconnected] = useState(false);

    // Spectator state tracking
    const [player1Board, setPlayer1Board] = useState(() => newEmptyBoard(boardLength));
    const [player1Hand, setPlayer1Hand] = useState<Hand>([]);
    const [player1Score, setPlayer1Score] = useState(0);
    const [player1IsGameOver, setPlayer1IsGameOver] = useState(false);
    const [player1Elo, setPlayer1Elo] = useState<number | null>(null);
    const [player1Name, setPlayer1Name] = useState(DEFAULT_NAMES.player1);
    const [player1Hover, setPlayer1Hover] = useState<{ index: number | null, x: number | null, y: number | null }>({ index: null, x: null, y: null });

    const [player2Board, setPlayer2Board] = useState(() => newEmptyBoard(boardLength));
    const [player2Hand, setPlayer2Hand] = useState<Hand>([]);
    const [player2Score, setPlayer2Score] = useState(0);
    const [player2IsGameOver, setPlayer2IsGameOver] = useState(false);
    const [player2Elo, setPlayer2Elo] = useState<number | null>(null);
    const [player2Name, setPlayer2Name] = useState(DEFAULT_NAMES.player2);
    const [player2Hover, setPlayer2Hover] = useState<{ index: number | null, x: number | null, y: number | null }>({ index: null, x: null, y: null });

    // Emotes overlay tracking
    const [p1Emotes, setP1Emotes] = useState<{ id: number; text: string }[]>([]);
    const [p2Emotes, setP2Emotes] = useState<{ id: number; text: string }[]>([]);
    const emoteCounter = useRef(0);
    // Reactions from spectators: everybody in the room sees them float up.
    const [crowd, setCrowd] = useState<FloatingReaction[]>([]);
    const lastCrowdSend = useRef(0);
    const showCrowd = (emoji: string) => {
        const id = emoteCounter.current++;
        setCrowd(prev => (prev.length >= CROWD_MAX_VISIBLE ? prev : [...prev, { id, emoji, x: Math.random() }]));
    };

    // End game variables
    // a player in a duel answers new invites "busy" (see useInviteListener)
    useEffect(() => {
        if (myRole === 'spectator') return;
        markOnlineRoom(1);
        return () => markOnlineRoom(-1);
    }, [myRole]);
    const [restartRequestStatus, setRestartRequestStatus] = useState<'idle' | 'waiting_for_opponent' | 'received_request'>('idle');
    const restartStatusRef = useRef(restartRequestStatus);
    restartStatusRef.current = restartRequestStatus;
    // Rematches keep a running score against the same opponent.
    const [series, setSeries] = useState({ wins: 0, losses: 0 });
    const [appState, setAppState] = useAppState();
    const { currentTheme } = useTheme();
    const channelRef = useRef<any>(null);
    const lastSentHover = useRef<{ index: number | null, x: number | null, y: number | null }>({ index: null, x: null, y: null });
    const hoverThrottleTimer = useRef<any>(null);
    const pendingHover = useRef<{ index: number | null, x: number | null, y: number | null } | null>(null);
    const disconnectGraceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const roomResultSavedRef = useRef(false);
    const opponentDisconnectedRef = useRef(false);
    const playerNameRef = useRef("");
    const opponentNameRef = useRef(opponentName);
    const opponentEloRef = useRef<number | null>(null);
    const isMounted = useRef(true);
    const [playerName, setPlayerName] = useState("");
    const [scorePopups, setScorePopups] = useState<{id: number, points: number, x: number, y: number}[]>([]);
    const scorePopupIdCounter = useRef(0);

    const addScorePopup = (points: number, x: number, y: number) => {
        const id = scorePopupIdCounter.current++;
        setScorePopups(prev => [...prev, { id, points, x, y }]);
    };

    const removeScorePopup = (id: number) => {
        setScorePopups(prev => prev.filter(p => p.id !== id));
    };

    const { playSfx, playComboSound } = useSoundSettings();
    const setActiveCombo = useSetAtom(activeComboAtom);
    const updateActiveCombo = (val: number) => {
        setActiveCombo(val);
    };

    useEffect(() => {
        playerEloRef.current = playerElo;
    }, [playerElo]);

    useEffect(() => {
        opponentScoreRef.current = opponentScore;
    }, [opponentScore]);

    const isActivePlayerRole = (role: MultiplayerGameProps['myRole']): role is ActivePlayerRole => {
        return role === 'player1' || role === 'player2';
    };

    useEffect(() => {
        playerNameRef.current = playerName;
    }, [playerName]);

    useEffect(() => {
        opponentNameRef.current = opponentName;
    }, [opponentName]);

    useEffect(() => {
        opponentEloRef.current = opponentElo;
    }, [opponentElo]);

    const getPersistentPlayerName = useCallback(() => {
        return normalizePlayerName(playerNameRef.current);
    }, []);

    const getWinnerDisplayName = useCallback((winnerRole: MatchWinnerRole) => {
        if (winnerRole === 'draw') return 'Draw';

        if (isActivePlayerRole(myRole)) {
            if (winnerRole === myRole) {
                return getPersistentPlayerName() || getWinnerNameForRole(winnerRole);
            }

            if (winnerRole === getOpponentPlayerRole(myRole)) {
                return normalizePlayerName(opponentNameRef.current) || getWinnerNameForRole(winnerRole);
            }
        }

        return getWinnerNameForRole(winnerRole);
    }, [getPersistentPlayerName, myRole]);

    // A rating is only ever written by its owner (submit_elo is account-bound), so the winner can
    // no longer lower a leaver's Elo. The leaver pays the penalty themselves in applyForfeitPenalty.
    const submitOpponentForfeitLoss = useCallback(async () => {}, []);

    const persistRoomResult = useCallback(async (winnerRole: MatchWinnerRole) => {
        if (roomResultSavedRef.current) return;

        roomResultSavedRef.current = true;
        const { data: roomInfo } = await supabase.from('matchmaking_rooms').select('player1_id, player2_id').eq('id', roomId).single();

        const { error } = await supabase
            .from('matchmaking_rooms')
            .update({
                status: 'finished',
                winner_name: getWinnerDisplayName(winnerRole),
            })
            .eq('id', roomId);

        if (!error && roomInfo) {
            const winnerId = winnerRole === 'player1' ? roomInfo.player1_id : (winnerRole === 'player2' ? roomInfo.player2_id : null);
            const player1Score = myRole === 'player1' ? score.value : opponentScoreRef.current;
            const player2Score = myRole === 'player2' ? score.value : opponentScoreRef.current;
            const player1EloChange = winnerRole === 'draw' ? 0 : winnerRole === 'player1' ? ELO_WIN : -ELO_LOSS;
            const player2EloChange = winnerRole === 'draw' ? 0 : winnerRole === 'player2' ? ELO_WIN : -ELO_LOSS;
            const historyEntry = {
                room_id: roomId,
                player1_id: roomInfo.player1_id,
                player2_id: roomInfo.player2_id,
                winner_id: winnerId,
                player1_score: player1Score,
                player2_score: player2Score,
                player1_elo_change: player1EloChange,
                player2_elo_change: player2EloChange,
            };

            if (isActivePlayerRole(myRole)) {
                await recordLocalMatchHistory(historyEntry);
            }

            // the server keeps history for accounts only (a guest's anonymous session is refused by policy)
            const { data: { session: accountSession } } = await getAccountSession();
            if (myRole === 'player1' && accountSession) {
                const { error: historyError } = await supabase.from('match_history').insert(historyEntry);
                if (historyError) {
                    console.error('Error saving match history:', historyError);
                }
            }
        }

        if (error) {
            roomResultSavedRef.current = false;
            console.error('Error saving multiplayer result:', error);
        }
    }, [getWinnerDisplayName, roomId, myRole, score]);

    const markOpponentDisconnected = useCallback(() => {
        if (!isActivePlayerRole(myRole) || opponentDisconnectedRef.current) return;

        opponentDisconnectedRef.current = true;
        setOpponentDisconnected(true);
        persistRoomResult(myRole);
    }, [myRole, persistRoomResult]);

    const scheduleOpponentPresenceLeave = useCallback(() => {
        if (disconnectGraceTimer.current) return;

        disconnectGraceTimer.current = setTimeout(() => {
            disconnectGraceTimer.current = null;
            markOpponentDisconnected();
        }, OPPONENT_LEAVE_GRACE_MS);
    }, [markOpponentDisconnected]);

    const clearOpponentPresenceLeave = useCallback(() => {
        if (!disconnectGraceTimer.current) return;

        clearTimeout(disconnectGraceTimer.current);
        disconnectGraceTimer.current = null;
    }, []);

    const leaveRoomAsForfeit = useCallback(async () => {
        if (!isActivePlayerRole(myRole) || roomResultSavedRef.current || opponentDisconnectedRef.current) return;

        await channelRef.current?.send({
            type: 'broadcast',
            event: 'player_left',
            payload: { role: myRole }
        });
        await persistRoomResult(getOpponentPlayerRole(myRole));
    }, [myRole, persistRoomResult]);

    // Elo belongs to the server: report how this match ended and show the rating the server answers
    // with. A lone win is still pending on the server, so the optimistic local value stays until it settles.
    const reportMyResult = useCallback(async (result: 'win' | 'loss') => {
        if (!isActivePlayerRole(myRole)) return;
        track('versus_result', { result, mode: gameMode });
        recordVersusMatch(result === 'win');
        const { outcome } = await reportVersusResultOrQueue(roomId, result);
        if (outcome && outcome.status !== 'pending' && typeof outcome.elo === 'number') {
            AsyncStorage.setItem('PLAYER_ELO', outcome.elo.toString());
            setPlayerElo(outcome.elo);
        }
    }, [gameMode, myRole, roomId]);

    const applyForfeitPenalty = useCallback(() => {
        const currentElo = Number.isFinite(playerEloRef.current) ? playerEloRef.current : DEFAULT_ELO;
        const newElo = Math.max(0, currentElo - 10);
        AsyncStorage.setItem('PLAYER_ELO', newElo.toString());
        setPlayerElo(newElo);
        void reportMyResult('loss');
    }, [reportMyResult]);

    const shouldForfeitOnLeave = useCallback(() => {
        return isActivePlayerRole(myRole) &&
            !roomResultSavedRef.current &&
            !opponentDisconnectedRef.current;
    }, [myRole]);

    const forfeitMatch = useCallback(async () => {
        if (!shouldForfeitOnLeave()) return false;

        await leaveRoomAsForfeit();
        applyForfeitPenalty();
        return true;
    }, [applyForfeitPenalty, leaveRoomAsForfeit, shouldForfeitOnLeave]);

    const sendEmote = (text: string) => {
        if (myRole === 'spectator') return;
        if (channelRef.current) {
            channelRef.current.send({
                type: 'broadcast',
                event: 'live_emote',
                payload: { text, role: myRole }
            });
        }
        const id = emoteCounter.current++;
        if (myRole === 'player1') {
            setP1Emotes(prev => [...prev, { id, text }]);
        } else if (myRole === 'player2') {
            setP2Emotes(prev => [...prev, { id, text }]);
        }
    };

    const sendCrowdReaction = (reaction: CrowdReactionId) => {
        const now = Date.now();
        if (!crowdReady(lastCrowdSend.current, now)) return;
        lastCrowdSend.current = now;
        const emoji = crowdEmoji(reaction);
        if (!emoji) return;
        channelRef.current?.send({ type: 'broadcast', event: 'crowd_react', payload: { reaction } });
        showCrowd(emoji);
    };

    // Setup networking
    useEffect(() => {
        setActiveCombo(0);

        Promise.all([
            AsyncStorage.getItem('PLAYER_NAME')
        ]).then(([nameVal]) => {
            const loadedName = normalizePlayerName(nameVal || '');
            playerNameRef.current = loadedName;

            if (myRole !== 'spectator') {
                getPlayerProfileData(loadedName).then(data => {
                    if (data && isMounted.current) {
                        setPlayerAvatar(data.avatar_url);
                    }
                });
                getPlayerProfileData(opponentName).then(data => {
                    if (data && isMounted.current) {
                        setOpponentAvatar(data.avatar_url);
                    }
                });
            }

            if (!loadedName && isActivePlayerRole(myRole)) {
                setAppState(MenuStateType.MULTIPLAYER);
                return;
            }
            
            if (loadedName) {
                playerNameRef.current = loadedName;
                setPlayerName(loadedName);
            }

            const presenceKey = isActivePlayerRole(myRole) ? myRole : `spectator-${Date.now()}`;
            const channel = realtime.channel(`room:${roomId}`, {
                config: {
                    presence: {
                        key: presenceKey,
                    },
                },
            });
            
            channel
                .on('broadcast', { event: 'game_state' }, (payload) => {
                    const data = payload.payload;
                    if (myRole === 'spectator') {
                        if (data.role === 'player1') {
                            if (data.board) setPlayer1Board(data.board);
                            if (data.hand) setPlayer1Hand(data.hand);
                            if (typeof data.score === 'number') setPlayer1Score(data.score);
                            if (typeof data.isGameOver === 'boolean') setPlayer1IsGameOver(data.isGameOver);
                            if (typeof data.elo === 'number') setPlayer1Elo(data.elo);
                            if (data.playerName) setPlayer1Name(data.playerName);
                            setPlayer1Skin(remotePieceSkin(data.pieceSkin));
                        } else if (data.role === 'player2') {
                            if (data.board) setPlayer2Board(data.board);
                            if (data.hand) setPlayer2Hand(data.hand);
                            if (typeof data.score === 'number') setPlayer2Score(data.score);
                            if (typeof data.isGameOver === 'boolean') setPlayer2IsGameOver(data.isGameOver);
                            if (typeof data.elo === 'number') setPlayer2Elo(data.elo);
                            if (data.playerName) setPlayer2Name(data.playerName);
                            setPlayer2Skin(remotePieceSkin(data.pieceSkin));
                        }
                    } else if (isActivePlayerRole(myRole) && data.role === getOpponentPlayerRole(myRole)) {
                        if (data.board) setOpponentBoard(data.board);
                        if (data.hand) setOpponentHand(data.hand);
                        if (typeof data.score === 'number') setOpponentScore(data.score);
                        if (typeof data.isGameOver === 'boolean') setOpponentIsGameOver(data.isGameOver);
                        if (typeof data.elo === 'number') setOpponentElo(data.elo);
                        if (data.avatarUrl !== undefined) setOpponentAvatar(data.avatarUrl);
                        setOpponentSkin(remotePieceSkin(data.pieceSkin));
                    }
                })
                .on('broadcast', { event: 'hover_state' }, (payload) => {
                    const data = payload.payload;
                    if (myRole === 'spectator') {
                        if (data.role === 'player1') {
                            setPlayer1Hover({ index: data.index, x: data.x, y: data.y });
                        } else if (data.role === 'player2') {
                            setPlayer2Hover({ index: data.index, x: data.x, y: data.y });
                        }
                    } else if (isActivePlayerRole(myRole) && data.role === getOpponentPlayerRole(myRole)) {
                        setOpponentHover(data);
                    }
                })
                .on('broadcast', { event: 'live_emote' }, (payload) => {
                    const data = payload.payload;
                    const id = emoteCounter.current++;
                    if (data.role === 'player1') {
                        setP1Emotes(prev => [...prev, { id, text: data.text }]);
                    } else if (data.role === 'player2') {
                        setP2Emotes(prev => [...prev, { id, text: data.text }]);
                    }
                })
                .on('broadcast', { event: 'crowd_react' }, (payload) => {
                    const emoji = crowdEmoji(payload.payload?.reaction);
                    if (emoji) showCrowd(emoji);
                })
                .on('broadcast', { event: 'restart_request' }, (payload) => {
                    const data = payload.payload;
                    if (data.role !== myRole) {
                        if (myRole === 'player1' && restartStatusRef.current === 'waiting_for_opponent') {
                            // Both asked at the same moment: that is consent, nobody has to tap again.
                            handleRestartAccept();
                        } else {
                            setRestartRequestStatus('received_request');
                        }
                    }
                })
                .on('broadcast', { event: 'restart_accept' }, () => {
                    resetGameLocal();
                })
                .on('broadcast', { event: 'restart_decline' }, (payload) => {
                    handleExit();
                })
                .on('broadcast', { event: 'player_left' }, (payload) => {
                    const data = payload.payload;
                    if (isActivePlayerRole(myRole) && data.role === getOpponentPlayerRole(myRole)) {
                        markOpponentDisconnected();
                    }
                })
                .on('presence', { event: 'join' }, (payload) => {
                    const joinedPresences = payload.newPresences || [];
                    if (
                        isActivePlayerRole(myRole) &&
                        joinedPresences.some((presence: any) => presence.role === getOpponentPlayerRole(myRole))
                    ) {
                        clearOpponentPresenceLeave();
                    }
                })
                .on('presence', { event: 'leave' }, (payload) => {
                    const leftPresences = payload.leftPresences || [];
                    if (
                        isActivePlayerRole(myRole) &&
                        leftPresences.some((presence: any) => presence.role === getOpponentPlayerRole(myRole))
                    ) {
                        scheduleOpponentPresenceLeave();
                    }
                })
                .subscribe((status, err) => {
                    // The room server could not be reached after the quick retries (it keeps trying in the background).
                    if (status === 'CHANNEL_ERROR' && err?.message === 'rooms server unavailable') {
                        gameAlert(t('mp.serverBusyTitle'), t('mp.serverBusy'));
                    }
                    if (status === 'SUBSCRIBED') {
                        if (myRole !== 'spectator') {
                            channel.track({
                                role: myRole,
                                playerName: loadedName,
                                onlineAt: new Date().toISOString(),
                            });
                            channel.send({
                                type: 'broadcast',
                                event: 'game_state',
                                payload: {
                                    board: clearHoverBlocks(cloneBoard(board.value)),
                                    hand: hand.value,
                                    score: score.value,
                                    isGameOver: false,
                                    elo: initialPlayerElo,
                                    playerName: loadedName,
                                    role: myRole
                                }
                            });
                        }
                    }
                });

            channelRef.current = channel;
        });

        return () => {
            isMounted.current = false;
            setActiveCombo(0);
            if (hoverThrottleTimer.current) {
                clearInterval(hoverThrottleTimer.current);
            }
            if (disconnectGraceTimer.current) {
                clearTimeout(disconnectGraceTimer.current);
            }
            const channelToRemove = channelRef.current;
            void (async () => {
                if (shouldForfeitOnLeave()) {
                    await leaveRoomAsForfeit();
                    applyForfeitPenalty();
                }
                if (channelToRemove) {
                    realtime.removeChannel(channelToRemove);
                }
            })();
        };
    }, []);

    const broadcastState = (
        currentBoard: Board, 
        currentHand: any, 
        currentScore: number, 
        currentCombo: number, 
        currentLastBrokenLine: number,
        currentIsGameOver: boolean
    ) => {
        const persistentName = getPersistentPlayerName();
        if (channelRef.current && myRole !== 'spectator' && persistentName) {
            channelRef.current.send({
                type: 'broadcast',
                event: 'game_state',
                payload: {
                    // the shadow of a piece being dragged stays on this screen
                    board: clearHoverBlocks(cloneBoard(currentBoard)),
                    hand: currentHand,
                    score: currentScore,
                    isGameOver: currentIsGameOver,
                    elo: playerElo,
                    avatarUrl: playerAvatar,
                    pieceSkin: mySkin,
                    playerName: persistentName,
                    role: myRole
                }
            });
        }
    };

    const broadcastHoverState = (index: number | null, x: number | null, y: number | null) => {
        if (myRole === 'spectator') return;
        const latest = pendingHover.current ?? lastSentHover.current;
        if (
            latest.index === index &&
            latest.x === x &&
            latest.y === y
        ) {
            return;
        }
        
        pendingHover.current = { index, x, y };

        if (!hoverThrottleTimer.current) {
            hoverThrottleTimer.current = setInterval(() => {
                if (pendingHover.current && channelRef.current) {
                    channelRef.current.send({
                        type: 'broadcast',
                        event: 'hover_state',
                        payload: {
                            ...pendingHover.current,
                            role: myRole
                        }
                    });
                    lastSentHover.current = pendingHover.current;
                    pendingHover.current = null;
                }
            }, 200); // at most five hover updates a second, and only when it changed
        }
    };

    const eloUpdatedRef = useRef(false);

    useEffect(() => {
        if (myRole === 'spectator') return;
        if (eloUpdatedRef.current) return;

        const isGameComplete = (isGameOver && opponentIsGameOver) || opponentDisconnected;
        if (isGameComplete) {
            eloUpdatedRef.current = true;
            soundManager.duckMusic();
            const persistentName = getPersistentPlayerName();
            if (isActivePlayerRole(myRole)) {
                if (opponentDisconnected) {
                    persistRoomResult(myRole);
                    if (persistentName) {
                        submitGlobalHighScoreOrQueue(persistentName, score.value, gameMode);
                        void recordSeasonScore(gameMode, score.value);
                    }
                    submitOpponentForfeitLoss();
                } else {
                    persistRoomResult(getWinnerRoleByScore(myRole, score.value, opponentScore));
                }
            }

            Promise.resolve().then(() => {
                const currentElo = Number.isFinite(playerEloRef.current) ? playerEloRef.current : DEFAULT_ELO;
                let eloDiff = 0;

                if (opponentDisconnected) {
                    eloDiff = 10;
                } else if (isGameOver && opponentIsGameOver) {
                    if (score.value > opponentScore) {
                        eloDiff = 10;
                    } else if (opponentScore > score.value) {
                        eloDiff = -10;
                    } else {
                        eloDiff = 0;
                    }
                }

                const newElo = Math.max(0, currentElo + eloDiff);
                AsyncStorage.setItem('PLAYER_ELO', newElo.toString());
                setPlayerElo(newElo);
                if (eloDiff > 0) setSeries((current) => ({ ...current, wins: current.wins + 1 }));
                else if (eloDiff < 0) setSeries((current) => ({ ...current, losses: current.losses + 1 }));
                if (eloDiff !== 0) void reportMyResult(eloDiff > 0 ? 'win' : 'loss');
            });
        }
    }, [gameMode, getPersistentPlayerName, isGameOver, myRole, opponentDisconnected, opponentIsGameOver, opponentScore, persistRoomResult, reportMyResult, score.value, submitOpponentForfeitLoss]);

    const resetGameLocal = () => {
        placementPreview.value = null;
        lineClear.value = null;
        draggingPiece.value = null;
        lastHoveredDropId.value = null;
        possibleBoardDropSpots.value = JS_emptyPossibleBoardSpots(boardLength);
        board.value = newEmptyBoard(boardLength);
        hand.value = createRandomHandWorklet(handSize, gameMode);
        score.value = 0;
        combo.value = 0;
        lastBrokenLine.value = 0;
        momentRecorder.current?.clear();
        setMomentOpen(false);
        setIsGameOver(false);
        setIsWatchingOpponent(false);

        setOpponentBoard(newEmptyBoard(boardLength));
        setOpponentHand([]);
        setOpponentHover({ index: null, x: null, y: null });
        setOpponentScore(0);
        setOpponentIsGameOver(false);
        setRestartRequestStatus('idle');
        eloUpdatedRef.current = false;

        broadcastState(board.value, hand.value, 0, 0, 0, false);
        broadcastHoverState(null, null, null);
    };

    const handleRestartRequest = () => {
        if (channelRef.current) {
            channelRef.current.send({
                type: 'broadcast',
                event: 'restart_request',
                payload: { role: myRole }
            });
            setRestartRequestStatus('waiting_for_opponent');
        }
    };

    const handleRestartAccept = () => {
        if (channelRef.current) {
            channelRef.current.send({
                type: 'broadcast',
                event: 'restart_accept',
                payload: { role: myRole }
            });
            resetGameLocal();
        }
    };

    const handleRestartDecline = () => {
        if (channelRef.current) {
            channelRef.current.send({
                type: 'broadcast',
                event: 'restart_decline',
                payload: { role: myRole }
            });
            handleExit();
        }
    };

	const pieceOverlapsRectangle = (layout: Rectangle, other: Rectangle) => {
		"worklet";
		if (other.width === 0 && other.height === 0) {
			return false;
		}

		return (
			layout.x < other.x + other.width &&
			layout.x + GRID_BLOCK_SIZE > other.x &&
			layout.y - DRAG_JUMP_LENGTH < other.y + other.height &&
			layout.y - DRAG_JUMP_LENGTH + GRID_BLOCK_SIZE > other.y
		);
	};

	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	const checkForPossibleMoves = () => {
		for (let i = 0; i < hand.value.length; i++) {
			const piece = hand.value[i];
			if (!piece) continue;
			
			const possibleSpots = createPossibleBoardSpots(board.value, piece);
			for (let y = 0; y < possibleSpots.length; y++) {
				for (let x = 0; x < possibleSpots[y].length; x++) {
					if (possibleSpots[y][x] === 1) {
						return true;
					}
				}
			}
		}
		return false;
	};

    const handleGameOver = () => {
        setIsGameOver(true);
        broadcastState(board.value, hand.value, score.value, combo.value, lastBrokenLine.value, true);
        
        // Write winner to database if both finished
        checkAndSaveWinner(score.value, opponentScore, true, opponentIsGameOver);

        // Submit high score to database
        const persistentName = getPersistentPlayerName();
        if (persistentName) {
            submitGlobalHighScoreOrQueue(persistentName, score.value, gameMode);
            void recordSeasonScore(gameMode, score.value);
        }
    };

    const checkAndSaveWinner = async (myScore: number, oppScore: number, myOver: boolean, oppOver: boolean) => {
        if (myOver && oppOver) {
            if (isActivePlayerRole(myRole)) {
                await persistRoomResult(getWinnerRoleByScore(myRole, myScore, oppScore));
            }
        }
    };

	const handleDragEnd: DndProviderProps["onDragEnd"] = ({ over }) => {
		"worklet";
		if (draggingPiece.value == null) return;
		if (over) {
			const dropIdStr = over.id.toString();
			const {x: dropX, y: dropY} = decodeDndId(dropIdStr);
			if (isNaN(dropX) || isNaN(dropY)) {
				draggingPiece.value = null;
				possibleBoardDropSpots.value = emptyPossibleBoardSpots(boardLength);
				runOnJS(broadcastHoverState)(null, null, null);
				return;
			}
			const piece = hand.value[draggingPiece.value];
			const cleanBoard = board.value;
			if (!piece || !canPlacePiece(cleanBoard, piece, dropX, dropY)) {
				draggingPiece.value = null;
				possibleBoardDropSpots.value = emptyPossibleBoardSpots(boardLength);
				runOnJS(broadcastHoverState)(null, null, null);
				return;
			}

			if (Platform.OS !== 'web') {
				runPiecePlacedHaptic();
			} else {
				if (typeof navigator !== 'undefined' && navigator.vibrate) {
					navigator.vibrate(15);
				}
			}

			// Play placement sound
			runOnJS(playSfx)('placeBlock');

			const newBoard = cloneBoard(cleanBoard);
			placePieceOntoBoard(newBoard, piece, dropX, dropY, BoardBlockType.FILLED);

			const cleared: ClearedLines = { rows: [], columns: [] };
			const linesBroken = breakLines(newBoard, cleared);
			
			const pieceBlockCount = getBlockCount(piece);
			let pointsEarned = pieceBlockCount;
			
			if (linesBroken > 0) {
				lastBrokenLine.value = 0;
				combo.value += linesBroken;

				// Play combo/break sound and update global active combo
				runOnJS(playComboSound)(combo.value);
				runOnJS(updateActiveCombo)(combo.value);
				
				if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.vibrate) {
					navigator.vibrate([25, 45, 25]);
				}
				
				pointsEarned += linesBroken * boardLength * (combo.value / 2) * pieceBlockCount;
				score.value += pointsEarned;

			} else {
				score.value += pointsEarned;
				lastBrokenLine.value++;
				if (lastBrokenLine.value >= handSize) {
					combo.value = 0;
					runOnJS(updateActiveCombo)(0);
				}
			}
			
			const newHand = [...hand.value];
			newHand[draggingPiece.value!] = null;

			let empty = true;
			for (let i = 0; i < handSize; i++) {
				if (newHand[i] != null) {
					empty = false;
					break;
				}
			}
			
			let nextHand;
			if (empty) {
				nextHand = createRandomHandWorklet(handSize, gameMode);
			} else {
				nextHand = newHand;
			}
			hand.value = nextHand;
			lineClear.value = linesBroken > 0 ? cleared : null;
			board.value = newBoard;

            // Broadcast changes to opponent
            runOnJS(broadcastState)(newBoard, nextHand, score.value, combo.value, lastBrokenLine.value, false);
			runOnJS(addScorePopup)(pointsEarned, dropX * GRID_BLOCK_SIZE, dropY * GRID_BLOCK_SIZE);
			runOnJS(recordMoment)(packBoardCells(cleanBoard, BoardBlockType.FILLED, BoardBlockType.HOVERED_BREAK_FILLED), piece.matrix, packColor(piece.color), dropX, dropY, linesBroken, pointsEarned, score.value, combo.value);
			
			if (!hasAnyPossibleMove(newBoard, nextHand)) {
				runOnJS(handleGameOver)();
			}
			
		} else {
			runOnJS(playSfx)('invalidPlacement');
		}
		
		draggingPiece.value = null;
		lastHoveredDropId.value = null;
		possibleBoardDropSpots.value = emptyPossibleBoardSpots(boardLength);
		runOnJS(broadcastHoverState)(null, null, null);
	};

	const handleBegin: DndProviderProps["onBegin"] = (_event, meta) => {
		"worklet";
		placementPreview.value = null;
		lastHoveredDropId.value = null;
		if (Platform.OS === "web") {
			lastDragPosition.value = null;
			releasedAt.value = null;
		}
		const handIndex = Number(meta.activeId.toString());
		if (hand.value[handIndex] != null) {
			draggingPiece.value = handIndex;
			possibleBoardDropSpots.value = createPossibleBoardSpots(board.value, hand.value[handIndex]);
		}
	};

	const handleFinalize: DndProviderProps["onFinalize"] = ({ state }) => {
		"worklet";
		placementPreview.value = null;
		lastHoveredDropId.value = null;
		if (state !== State.END || (Platform.OS === "web" && movedBeyondDropTarget(lastDragPosition.value, releasedAt.value, GRID_BLOCK_SIZE + HITBOX_SIZE))) {
			draggingPiece.value = null;
			possibleBoardDropSpots.value = emptyPossibleBoardSpots(boardLength);
			runOnJS(broadcastHoverState)(null, null, null);
		}
	};

	const handleUpdate: DndProviderProps["onUpdate"] = (event, { droppableActiveId }) => {
		"worklet";
		const index = draggingPiece.value;
		if (index == null) return;
		if (Platform.OS === "web" && event.pointerType === PointerType.MOUSE) {
			lastDragPosition.value = { x: event.absoluteX, y: event.absoluteY };
		}
		const currentDropId = droppableActiveId?.toString() ?? null;
		if (currentDropId === lastHoveredDropId.value) return;
		lastHoveredDropId.value = currentDropId;

		const { x: dropX, y: dropY } = decodeDndId(currentDropId ?? "");
		const piece = hand.value[index];
		const canFit = piece != null && possibleBoardDropSpots.value[dropY]?.[dropX] === 1;
		placementPreview.value = canFit ? getPlacementPreview(board.value, piece, dropX, dropY) : null;
		runOnJS(broadcastHoverState)(index, canFit ? dropX : null, canFit ? dropY : null);
	};

    const handleExit = async () => {
        await forfeitMatch();

        setAppState(MenuStateType.MENU);
    };

    const renderSpectatorBoard = (
        name: string,
        elo: number | null,
        boardData: Board,
        handData: Hand,
        scoreVal: number,
        isOver: boolean,
        hoverData: any,
        roleKey: 'player1' | 'player2'
    ) => {
        const badge = elo !== null ? getEloBadge(elo) : null;
        const emotesList = roleKey === 'player1' ? p1Emotes : p2Emotes;
        return (
            <View style={styles.spectatorBoardCol}>
                <View style={styles.opponentHeader}>
                    <Text style={[styles.opponentNameText, { color: currentTheme.textPrimary }]}>
                        {name} {badge ? `[${tierName(badge)} - ${elo}]` : ""} {isOver && t("mp.isOut")}
                    </Text>
                    <Text style={[styles.opponentScoreText, { color: currentTheme.accent }]}>
                        {t("mp.score", { score: scoreVal })}
                    </Text>
                </View>
                <View style={styles.spectatorGridWrapper}>
                    <ReadOnlyBlockGrid 
                        board={boardData} 
                        pieceSkinId={roleKey === 'player1' ? player1Skin : player2Skin}
                        gridBlockSize={isLargeScreen ? GRID_BLOCK_SIZE * 0.8 : 14} 
                        hoverIndex={hoverData.index}
                        hoverX={hoverData.x}
                        hoverY={hoverData.y}
                        hand={handData}
                    />
                    <View style={styles.emotesOverlay}>
                        {emotesList.map(e => (
                            <FloatingEmote 
                                key={e.id} 
                                text={e.text} 
                                onComplete={() => {
                                    if (roleKey === 'player1') {
                                        setP1Emotes(prev => prev.filter(x => x.id !== e.id));
                                    } else {
                                        setP2Emotes(prev => prev.filter(x => x.id !== e.id));
                                    }
                                }} 
                            />
                        ))}
                    </View>
                </View>
                <View style={{ marginTop: 10, alignItems: 'center' }}>
                    <ReadOnlyHandPieces hand={handData} pieceSkinId={roleKey === 'player1' ? player1Skin : player2Skin} boardSize={boardLength} scale={isLargeScreen ? 0.65 : 0.5} />
                </View>
            </View>
        );
    };

    const renderOpponentWatch = () => {
        const opponentEmotes = myRole === 'player1' ? p2Emotes : p1Emotes;

        return (
            <View style={styles.opponentWatchContainer}>
                <ScrollView
                    style={styles.opponentWatchScroll}
                    contentContainerStyle={[
                        styles.opponentWatchContent,
                        !isLargeScreen && { paddingBottom: mobileBottomPadding + 12 },
                    ]}
                    nestedScrollEnabled={true}
                >
                    <View style={styles.liveContainer}>
                        <LiveDot />
                        <Text style={[styles.spectatorTitle, { color: currentTheme.accent }]}>
                            {t("mp.watchingOpponent")}
                        </Text>
                    </View>

                    <View style={styles.opponentHeader}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            {opponentAvatar && opponentAvatar.startsWith("http") ? (
                                <Image source={{ uri: opponentAvatar }} style={{ width: 24, height: 24, borderRadius: 12, marginRight: 6, backgroundColor: 'transparent' }} />
                            ) : opponentAvatar ? (
                                <Text style={{ fontSize: 18, marginRight: 6 }}>{opponentAvatar}</Text>
                            ) : (
                                <View style={{ width: 24, height: 24, borderRadius: 12, marginRight: 6, backgroundColor: "rgba(255,255,255,0.1)", alignItems: "center", justifyContent: "center" }}>
                                    <Text style={{ fontFamily: 'SilkscreenBold', fontSize: 12, color: '#fff' }}>{opponentName.charAt(0).toUpperCase()}</Text>
                                </View>
                            )}
                            <Text style={[styles.opponentNameText, { color: opponentPerk?.tier.color ?? currentTheme.textPrimary, flexShrink: 1 }]} numberOfLines={1}>
                                {opponentName} {oppBadge ? `[${tierName(oppBadge)} - ${opponentElo}]` : ""} {opponentIsGameOver && t("mp.isOut")}
                            </Text>
                        </View>
                        <Text style={[styles.opponentScoreText, { color: currentTheme.accent }]}>
                            {t("mp.score", { score: opponentScore })}
                        </Text>
                        <Text style={[styles.finalScoreText, { color: currentTheme.textSecondary }]}>
                            {t("mp.scoreYou")} {score.value}
                        </Text>
                    </View>

                    <View style={styles.opponentWatchGridWrapper}>
                        <ReadOnlyBlockGrid
                            board={opponentBoard}
                            pieceSkinId={opponentSkin}
                            gridBlockSize={GRID_BLOCK_SIZE}
                            hoverIndex={opponentHover.index}
                            hoverX={opponentHover.x}
                            hoverY={opponentHover.y}
                            hand={opponentHand}
                        />
                        <View style={styles.emotesOverlay}>
                            {opponentEmotes.map(e => (
                                <FloatingEmote
                                    key={e.id}
                                    text={e.text === "Oops" ? t("mp.emote.Oops") : e.text}
                                    onComplete={() => {
                                        if (myRole === 'player1') {
                                            setP2Emotes(prev => prev.filter(x => x.id !== e.id));
                                        } else {
                                            setP1Emotes(prev => prev.filter(x => x.id !== e.id));
                                        }
                                    }}
                                />
                            ))}
                        </View>
                    </View>

                    <View style={styles.opponentWatchHand}>
                        <Text style={[styles.opponentHandLabel, { color: currentTheme.textSecondary }]}>{t("mp.opponentHand")}</Text>
                        <ReadOnlyHandPieces hand={opponentHand} pieceSkinId={opponentSkin} boardSize={boardLength} scale={isShortScreen ? 0.75 : 1} />
                    </View>

                    <StylizedButton
                        text={t("mp.exitLobby")}
                        onClick={handleExit}
                        backgroundColor={cssColors.spaceGray}
                    />
                </ScrollView>
            </View>
        );
    };

    const showWinnerOverlay = (isGameOver && opponentIsGameOver) || opponentDisconnected;
    
    let winnerMessage = "";
    if (opponentDisconnected) {
        winnerMessage = t("mp.opponentLeft");
    } else if (isGameOver && opponentIsGameOver) {
        if (score.value > opponentScore) {
            winnerMessage = t("mp.victory");
        } else if (opponentScore > score.value) {
            winnerMessage = t("mp.defeat");
        } else {
            winnerMessage = t("mp.draw");
        }
    }

    const myBadge = getEloBadge(playerElo);
    const oppBadge = opponentElo !== null ? getEloBadge(opponentElo) : null;
    const viewMode = getMultiplayerViewMode(myRole, isWatchingOpponent);

	return (        
		<SafeAreaView style={[styles.root, { backgroundColor: 'transparent' }]}>
			<CrowdReactionLayer items={crowd} onDone={(id) => setCrowd(prev => prev.filter(item => item.id !== id))} />
			<GestureHandlerRootView style={styles.root}>
                <StickyGameHud gameMode={gameMode} score={score}></StickyGameHud>
				
				{viewMode === "live_spectator" ? (
					<View style={styles.spectatorContainer}>
                        <View style={styles.liveContainer}>
                            <LiveDot />
                            <Text style={[styles.spectatorTitle, { color: currentTheme.accent }]}>
                                {t("mp.liveSpectator")}
                            </Text>
                        </View>
                        <Text style={[styles.spectatorRoomTitle, { color: currentTheme.textSecondary }]}>
                            {t("mp.watching", { names: opponentName })}
                        </Text>

                        <ScrollView contentContainerStyle={isLargeScreen ? styles.spectatorRow : styles.spectatorStack} style={{ width: '100%', flex: 1 }} nestedScrollEnabled={true}>
                            {renderSpectatorBoard(player1Name === DEFAULT_NAMES.player1 ? t("mp.playerNumber", { n: 1 }) : player1Name, player1Elo, player1Board, player1Hand, player1Score, player1IsGameOver, player1Hover, 'player1')}
                            {renderSpectatorBoard(player2Name === DEFAULT_NAMES.player2 ? t("mp.playerNumber", { n: 2 }) : player2Name, player2Elo, player2Board, player2Hand, player2Score, player2IsGameOver, player2Hover, 'player2')}
                        </ScrollView>

						<CrowdReactionBar onReact={sendCrowdReaction} />
						<View style={{ marginVertical: 15 }}>
							<StylizedButton text={t("mp.exitLobby")} onClick={handleExit} backgroundColor={cssColors.spaceGray} />
						</View>
					</View>
				) : viewMode === "opponent_watch" ? (
                    renderOpponentWatch()
				) : (
					<View style={[
                        isLargeScreen ? styles.sideBySideContainer : styles.stackedContainer,
                        !isLargeScreen && { paddingBottom: mobileBottomPadding }
                    ]}>
						
						{/* On mobile, render opponent's board at the top */}
						{!isLargeScreen && (
							<View style={[styles.opponentMiniContainer, isShortScreen && { padding: 6, marginTop: 6 }]}>
								<View style={[styles.opponentMiniTopRow, isShortScreen && { marginBottom: 2, paddingRight: 54 }]}>
									<View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
										<View style={{ marginRight: 6 }}>
											<LeaderboardAvatar name={opponentName} url={opponentAvatar} size={isShortScreen ? 20 : 26} />
										</View>
										<Text style={[styles.opponentNameText, { color: opponentPerk?.tier.color ?? currentTheme.textSecondary }, isShortScreen && { fontSize: 14 }]} numberOfLines={1}>
											{opponentName} {oppBadge ? `[${tierName(oppBadge)}]` : ""} {opponentIsGameOver && t("mp.isOut")}
										</Text>
									</View>
									<Text style={[styles.opponentScoreText, { color: currentTheme.accent }, isShortScreen && { fontSize: 16 }]}>
										{t("mp.points", { points: opponentScore })}
									</Text>
								</View>

								<View style={styles.opponentMiniBottomRow}>
									<View style={styles.miniGridScale}>
										<ReadOnlyBlockGrid 
											board={opponentBoard} 
											pieceSkinId={opponentSkin} 
											gridBlockSize={isShortScreen ? 12 : 20} 
											hoverIndex={opponentHover.index}
											hoverX={opponentHover.x}
											hoverY={opponentHover.y}
											hand={opponentHand}
										/>
										<View style={styles.emotesOverlay}>
											{(myRole === 'player1' ? p2Emotes : p1Emotes).map(e => (
												<FloatingEmote 
													key={e.id} 
													text={e.text} 
													onComplete={() => {
														if (myRole === 'player1') {
															setP2Emotes(prev => prev.filter(x => x.id !== e.id));
														} else {
															setP1Emotes(prev => prev.filter(x => x.id !== e.id));
														}
													}} 
												/>
											))}
										</View>
									</View>

									<View style={{ alignItems: 'center', marginTop: 8 }}>
										<ReadOnlyHandPieces hand={opponentHand} pieceSkinId={opponentSkin} boardSize={boardLength} scale={isShortScreen ? 0.45 : 0.8} />
									</View>
								</View>
							</View>
						)}

						{/* Local Player's board */}
						<View style={styles.gameColumn}>
							{isLargeScreen && (
								<View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
									{playerAvatar && playerAvatar.startsWith("http") ? (
										<Image source={{ uri: playerAvatar }} style={{ width: 24, height: 24, borderRadius: 12, marginRight: 6, backgroundColor: 'transparent' }} />
									) : playerAvatar ? (
										<Text style={{ fontSize: 18, marginRight: 6 }}>{playerAvatar}</Text>
									) : (
										<View style={{ width: 24, height: 24, borderRadius: 12, marginRight: 6, backgroundColor: "rgba(255,255,255,0.1)", alignItems: "center", justifyContent: "center" }}>
											<Text style={{ fontFamily: 'SilkscreenBold', fontSize: 12, color: '#fff' }}>{t("mp.youName").charAt(0)}</Text>
										</View>
									)}
									<Text style={[styles.playerNameText, { color: currentTheme.textPrimary, marginBottom: 0 }]}>
										{t("mp.youName")} [{tierName(myBadge)} - {playerElo}]
									</Text>
								</View>
							)}
							{!isLargeScreen && !isShortScreen && (
								<View style={styles.myMiniRow}>
									<LeaderboardAvatar name={playerNameRef.current || "?"} url={playerAvatar ?? myAvatar} size={26} />
									<Text style={[styles.myMiniName, { color: currentTheme.textPrimary }]} numberOfLines={1}>{playerNameRef.current}</Text>
								</View>
							)}
							<DndProvider disabled={appState.current !== MenuStateType.MULTIPLAYER_GAME} dragGain={dragGain} shouldDropWorklet={pieceOverlapsRectangle} springConfig={SPRING_CONFIG_MISSED_DRAG} onBegin={handleBegin} onFinalize={handleFinalize} onDragEnd={handleDragEnd} onUpdate={handleUpdate}>
								<StatsGameHud score={score} combo={combo} lastBrokenLine={lastBrokenLine} handSize={handSize} />
								<View style={{ position: 'relative', alignSelf: 'center' }}>
                                    <BlockGrid board={board} placementPreview={placementPreview} lineClear={lineClear} possibleBoardDropSpots={possibleBoardDropSpots} hand={hand} draggingPiece={draggingPiece} combo={combo}></BlockGrid>
                                    <View style={styles.emotesOverlay}>
                                        {(myRole === 'player1' ? p1Emotes : p2Emotes).map(e => (
                                            <FloatingEmote 
                                                key={e.id} 
                                                text={e.text} 
                                                onComplete={() => {
                                                    if (myRole === 'player1') {
                                                        setP1Emotes(prev => prev.filter(x => x.id !== e.id));
                                                    } else {
                                                        setP2Emotes(prev => prev.filter(x => x.id !== e.id));
                                                    }
                                                }} 
                                            />
                                        ))}
                                    </View>
                                    <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none', zIndex: 9999 }]}>
                                        {scorePopups.map(popup => (
                                            <ScorePopup 
                                                key={popup.id} 
                                                points={popup.points} 
                                                x={popup.x} 
                                                y={popup.y} 
                                                gridBlockSize={GRID_BLOCK_SIZE}
                                                boardLength={boardLength}
                                                onComplete={() => removeScorePopup(popup.id)} 
                                            />
                                        ))}
                                    </View>
                                </View>
                                
								<HandPieces 
									hand={hand} 
									boardSize={boardLength}
									onHandChange={(newHand) => {
										broadcastState(board.value, newHand, score.value, combo.value, lastBrokenLine.value, false);
									}}
								/>
							</DndProvider>
                            <View style={styles.emoteButtonsRow}>
                                <StylizedButton text={t("mp.emote.Oops")} onClick={() => sendEmote("Oops")} backgroundColor="rgba(0,0,0,0.4)" style={styles.emoteBtn} textStyle={styles.emoteBtnText} />
                                <StylizedButton text="OMG" onClick={() => sendEmote("OMG")} backgroundColor="rgba(0,0,0,0.4)" style={styles.emoteBtn} textStyle={styles.emoteBtnText} />
                                <StylizedButton text="EZ" onClick={() => sendEmote("EZ")} backgroundColor="rgba(0,0,0,0.4)" style={styles.emoteBtn} textStyle={styles.emoteBtnText} />
                                <StylizedButton text="GG" onClick={() => sendEmote("GG")} backgroundColor="rgba(0,0,0,0.4)" style={styles.emoteBtn} textStyle={styles.emoteBtnText} />
                            </View>
						</View>

						{/* On desktop, render opponent's board on the right */}
						{isLargeScreen && (
							<View style={styles.opponentColumn}>
								<View style={styles.opponentHeader}>
									<View style={{ flexDirection: 'row', alignItems: 'center' }}>
										{opponentAvatar && opponentAvatar.startsWith("http") ? (
											<Image source={{ uri: opponentAvatar }} style={{ width: 24, height: 24, borderRadius: 12, marginRight: 6, backgroundColor: 'transparent' }} />
										) : opponentAvatar ? (
											<Text style={{ fontSize: 18, marginRight: 6 }}>{opponentAvatar}</Text>
										) : (
											<View style={{ width: 24, height: 24, borderRadius: 12, marginRight: 6, backgroundColor: "rgba(255,255,255,0.1)", alignItems: "center", justifyContent: "center" }}>
												<Text style={{ fontFamily: 'SilkscreenBold', fontSize: 12, color: '#fff' }}>{opponentName.charAt(0).toUpperCase()}</Text>
											</View>
										)}
										<Text style={[styles.opponentNameText, { color: opponentPerk?.tier.color ?? currentTheme.textSecondary, flexShrink: 1 }]}>
											{opponentName} {oppBadge ? `[${tierName(oppBadge)} - ${opponentElo}]` : ""} {opponentIsGameOver && t("mp.isOut")}
										</Text>
									</View>
									<Text style={[styles.opponentScoreText, { color: currentTheme.accent }]}>
										{t("mp.score", { score: opponentScore })}
									</Text>
								</View>

								<View style={{ position: 'relative', alignSelf: 'center' }}>
									<ReadOnlyBlockGrid 
										board={opponentBoard} 
										pieceSkinId={opponentSkin} 
										gridBlockSize={GRID_BLOCK_SIZE} 
										hoverIndex={opponentHover.index}
										hoverX={opponentHover.x}
										hoverY={opponentHover.y}
										hand={opponentHand}
									/>
                                    <View style={styles.emotesOverlay}>
                                        {(myRole === 'player1' ? p2Emotes : p1Emotes).map(e => (
                                            <FloatingEmote 
                                                key={e.id} 
                                                text={e.text} 
                                                onComplete={() => {
                                                    if (myRole === 'player1') {
                                                        setP2Emotes(prev => prev.filter(x => x.id !== e.id));
                                                    } else {
                                                        setP1Emotes(prev => prev.filter(x => x.id !== e.id));
                                                    }
                                                }} 
                                            />
                                        ))}
                                    </View>
								</View>

								<View style={{ marginTop: 20, alignItems: 'center' }}>
									<Text style={{ fontFamily: 'Silkscreen', color: currentTheme.textSecondary, fontSize: 14, marginBottom: 5 }}>{t("mp.opponentHand")}</Text>
									<ReadOnlyHandPieces hand={opponentHand} pieceSkinId={opponentSkin} boardSize={boardLength} />
								</View>
							</View>
						)}

					</View>
				)}

                {/* Winner Overlay Modal */}
                {showWinnerOverlay && (
                    <View style={[styles.overlay, { backgroundColor: 'rgba(0,0,0,0.85)' }]}>
                        <View style={[styles.modalBox, { backgroundColor: currentTheme.menuBackground }]}>
                            <Text style={[styles.modalTitle, { color: currentTheme.buttonPrimary }]}>{t("mp.matchOver")}</Text>
                            <Text style={[styles.modalMessage, { color: currentTheme.textPrimary }]}>{winnerMessage}</Text>
                            
                            <View style={styles.scoresComparison}>
                                <Text style={[styles.finalScoreText, { color: currentTheme.textSecondary }]}>
                                    {t("mp.scoreYou")} <Text style={{ color: currentTheme.textPrimary }}>{score.value}</Text>
                                </Text>
                                <Text style={[styles.finalScoreText, { color: currentTheme.textSecondary }]}>
                                    {t("mp.scoreOpp", { name: opponentName })} <Text style={{ color: currentTheme.textPrimary }}>{opponentScore}</Text>
                                </Text>
                                {series.wins + series.losses > 0 && (
                                    <Text style={[styles.finalScoreText, { color: currentTheme.accent }]}>
                                        {t("mp.series", { me: series.wins, opp: series.losses })}
                                    </Text>
                                )}
                            </View>

                            {momentRecorder.current && momentRecorder.current.size > 0 && (
                                <StylizedButton
                                    text={t("moment.button")}
                                    onClick={() => setMomentOpen(true)}
                                    backgroundColor={cssColors.spaceGray}
                                    style={{ marginBottom: 10 }}
                                />
                            )}

                            {restartRequestStatus === 'idle' && !opponentDisconnected && (
                                <>
                                    <StylizedButton 
                                        text={t("mp.rematch")} 
                                        onClick={handleRestartRequest} 
                                        backgroundColor={currentTheme.buttonPrimary} 
                                        style={{ marginBottom: 10 }}
                                    />
                                    <StylizedButton 
                                        text={t("mp.exitLobby")} 
                                        onClick={handleExit} 
                                        backgroundColor={cssColors.spaceGray} 
                                    />
                                </>
                            )}
                            {(restartRequestStatus === 'idle' && opponentDisconnected) && (
                                <StylizedButton 
                                    text={t("mp.exitLobby")} 
                                    onClick={handleExit} 
                                    backgroundColor={currentTheme.buttonPrimary} 
                                />
                            )}
                            {restartRequestStatus === 'waiting_for_opponent' && (
                                <>
                                    <Text style={[styles.modalMessage, { color: currentTheme.accent, marginBottom: 10 }]}>{t("mp.rematchWaiting")}</Text>
                                    <StylizedButton 
                                        text={t("mp.cancel")} 
                                        onClick={handleRestartDecline} 
                                        backgroundColor={cssColors.spaceGray} 
                                    />
                                </>
                            )}
                            {restartRequestStatus === 'received_request' && (
                                <>
                                    <Text style={[styles.modalMessage, { color: currentTheme.accent, marginBottom: 10 }]}>{t("mp.rematchAsked")}</Text>
                                    <View style={{ flexDirection: 'row', gap: 10 }}>
                                        <StylizedButton 
                                            text={t("mp.accept")} 
                                            onClick={handleRestartAccept} 
                                            backgroundColor={currentTheme.buttonPrimary} 
                                        />
                                        <StylizedButton 
                                            text={t("mp.decline")} 
                                            onClick={handleRestartDecline} 
                                            backgroundColor={cssColors.spaceGray} 
                                        />
                                    </View>
                                </>
                            )}
                        </View>
                    </View>
                )}

                {/* Waiting for opponent to finish */}
                {isGameOver && !opponentIsGameOver && !opponentDisconnected && viewMode === "active_player" && (
                    <View style={[styles.overlay, { backgroundColor: 'rgba(0,0,0,0.7)' }]}>
                        <View style={[styles.modalBox, { backgroundColor: currentTheme.menuBackground }]}>
                            <Text style={[styles.modalTitle, { color: currentTheme.accent }]}>{t("mp.matchOver")}</Text>
                            <Text style={[styles.modalMessage, { color: currentTheme.textPrimary }]}>{t("mp.waitingFinish")}</Text>
                            <Text style={[styles.finalScoreText, { color: currentTheme.textSecondary }]}>{t("mp.scoreYou")} {score.value}</Text>
                            <Text style={[styles.finalScoreText, { color: currentTheme.textSecondary }]}>{t("mp.scoreOpp", { name: opponentName })} {opponentScore}</Text>
                            <PixelLoader size="large" color={currentTheme.accent} style={{ marginVertical: 15 }} />
                            
                            <StylizedButton 
                                text={t("mp.watchOpponent")} 
                                onClick={() => setIsWatchingOpponent(true)} 
                                backgroundColor={currentTheme.buttonPrimary} 
                                style={{ marginBottom: 5 }}
                            />
                            
                            <StylizedButton text={t("mp.exitLobby")} onClick={handleExit} backgroundColor={cssColors.spaceGray} />
                        </View>
                    </View>
                )}

				{momentOpen && momentRecorder.current && momentRecorder.current.size > 0 && (
					<MomentShareModal
						log={momentRecorder.current.snapshot()}
						caption={opponentDisconnected || score.value > opponentScore ? t("moment.captionWin") : score.value < opponentScore ? t("moment.captionLose") : t("moment.captionDraw")}
						dimLastFrame
						message={buildMomentShareText(t("moment.text"), Math.floor(score.value), t("mp.matchOver"))}
						source="versus"
						onClose={() => setMomentOpen(false)}
					/>
				)}

			</GestureHandlerRootView>
		</SafeAreaView>
	);
}

const LiveDot = () => {
    const pulse = useSharedValue(0.5);
    useEffect(() => {
        pulse.value = withRepeat(
            withSequence(
                withTiming(1.0, { duration: 600 }),
                withTiming(0.4, { duration: 600 })
            ),
            -1,
            true
        );
    }, []);
    const animatedStyle = useAnimatedStyle(() => ({
        opacity: pulse.value
    }));
    return (
        <Animated.View style={[styles.liveDot, animatedStyle]} />
    );
};

const styles = StyleSheet.create({
    myMiniRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        alignSelf: 'center',
        marginBottom: 4,
    },
    myMiniName: {
        fontFamily: 'Silkscreen',
        fontSize: 14,
        maxWidth: 220,
    },
	root: {
		width: '100%',
		flex: 1,
		justifyContent: 'center',
		alignItems: 'center',
		padding: 0,
		overflow: 'hidden',
	},
    sideBySideContainer: {
        flexDirection: 'row',
        width: '100%',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 20,
        gap: 50
    },
    stackedContainer: {
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: 5
    },
    gameColumn: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    opponentColumn: {
        alignItems: 'center',
        justifyContent: 'center',
        opacity: 0.8
    },
    opponentWatchContainer: {
        width: '100%',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
    },
    opponentWatchScroll: {
        width: '100%',
        flex: 1,
    },
    opponentWatchContent: {
        minHeight: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 18,
    },
    opponentWatchGridWrapper: {
        position: 'relative',
        marginTop: 8,
    },
    opponentWatchHand: {
        alignItems: 'center',
        marginTop: 18,
        marginBottom: 16,
    },
    opponentHandLabel: {
        fontFamily: 'Silkscreen',
        fontSize: 14,
        marginBottom: 5,
    },
    opponentMiniContainer: {
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0,0,0,0.6)',
        width: '95%',
        padding: 8,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#333',
        marginTop: 20,
        marginBottom: 5,
        gap: 6,
		maxWidth: 400,
        zIndex: 10
    },
    opponentMiniTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        paddingHorizontal: 10
    },
    opponentMiniBottomRow: {
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        gap: 5
    },
    miniGridScale: {
        transform: [{ scale: 1.0 }],
        position: 'relative'
    },
    opponentHeader: {
        alignItems: 'center',
        marginBottom: 10
    },
    playerNameText: {
        fontSize: 18,
        fontFamily: 'Silkscreen',
        marginBottom: 5
    },
    opponentNameText: {
        fontSize: 15,
        fontFamily: 'Silkscreen',
    },
    opponentScoreText: {
        fontSize: 16,
        fontFamily: 'SilkscreenBold',
    },
    overlay: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000
    },
    modalBox: {
        width: '80%',
        maxWidth: 400,
        borderRadius: 12,
        borderWidth: 3,
        borderColor: '#555',
        padding: 25,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 15
    },
    modalTitle: {
        fontSize: 32,
        fontFamily: 'Silkscreen',
        ...Platform.select({
            web: {
                textShadow: "2px 2px 3px rgba(0, 0, 0, 0.75)"
            },
            default: {
                textShadowColor: 'rgba(0, 0, 0, 0.75)',
                textShadowOffset: { width: 2, height: 2 },
                textShadowRadius: 3
            }
        })
    },
    modalMessage: {
        fontSize: 18,
        fontFamily: 'Silkscreen',
        textAlign: 'center',
        lineHeight: 24
    },
    scoresComparison: {
        marginVertical: 10,
        alignItems: 'center',
        gap: 5
    },
    finalScoreText: {
        fontSize: 16,
        fontFamily: 'Silkscreen',
    },
    spectatorContainer: {
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: 5
    },
    spectatorTitle: {
        fontSize: 24,
        fontFamily: 'Silkscreen',
        textAlign: 'center'
    },
    spectatorScore: {
        fontSize: 18,
        fontFamily: 'SilkscreenBold',
        marginBottom: 15,
        textAlign: 'center'
    },
    liveDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: 'red',
        marginRight: 8
    },
    liveContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 5
    },
    emoteButtonsRow: {
        flexDirection: 'row',
        gap: 6,
        marginTop: 4,
        marginBottom: 0,
        justifyContent: 'center',
        alignItems: 'center',
        width: '100%',
        paddingHorizontal: 12,
    },
    emoteBtn: {
        minWidth: 62,
        minHeight: 34,
        height: 34,
        paddingHorizontal: 8,
        paddingVertical: 8,
        margin: 0,
    },
    emoteBtnText: {
        fontSize: 11,
    },
    emotesOverlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
        pointerEvents: 'none',
        zIndex: 9999
    },
    emoteBubble: {
        position: 'absolute',
        backgroundColor: 'rgba(0,0,0,0.85)',
        borderColor: '#ff00ff',
        borderWidth: 1.5,
        borderRadius: 15,
        paddingHorizontal: 12,
        paddingVertical: 6,
        alignSelf: 'center',
    },
    emoteText: {
        color: '#fff',
        fontFamily: 'SilkscreenBold',
        fontSize: 14,
    },
    spectatorRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'flex-start',
        gap: 30,
        paddingVertical: 10
    },
    spectatorStack: {
        flexDirection: 'column',
        alignItems: 'center',
        gap: 20,
        paddingVertical: 10
    },
    spectatorBoardCol: {
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.4)',
        padding: 10,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#333',
    },
    spectatorGridWrapper: {
        position: 'relative',
        marginVertical: 8
    },
    spectatorRoomTitle: {
        fontFamily: 'Silkscreen',
        fontSize: 14,
        marginBottom: 10
    },
    handRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        width: '100%',
        gap: 15,
        marginTop: 10,
    }
});
