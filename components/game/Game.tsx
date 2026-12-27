import { getBlockCount } from '@/constants/Piece';
import { useDragGain } from "@/constants/DragGain";
import { DndProvider, DndProviderProps, Rectangle } from '@mgcrea/react-native-dnd';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useReducedFx } from '../SkinFx';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView, PointerType, State } from 'react-native-gesture-handler';
import { ReduceMotion, runOnJS, useAnimatedReaction, useSharedValue } from 'react-native-reanimated';
import { buzz } from "@/constants/Haptic";
import {
	BoardBlockType, JS_emptyPossibleBoardSpots, breakLines, canPlacePiece, clearHoverBlocks, cloneBoard,
	createPossibleBoardSpots, createSeededBoard, emptyPossibleBoardSpots, getPlacementPreview,
	SIEGE_STRIP_FROM, hasAnyPossibleMove, isBoardEmpty, newEmptyBoard, placePieceOntoBoard, useGameSizes,
	type Board, type ClearedLines, type PlacementPreview, type PossibleBoardSpots, type XYPoint,
} from '@/constants/Board';
import { StatsGameHud, StickyGameHud } from '@/components/game/GameHud';
import BlockGrid from '@/components/game/BlockGrid';
import { createRandomHand, createRandomHandWorklet, createSeededHand, getDailyPuzzleKey, getNumericSeedFromDate } from '@/constants/Hand';
import { movedBeyondDropTarget, useWebDragRelease } from '@/hooks/useWebDragRelease';
import { useReportDragging } from '@/hooks/useReportDragging';
import HandPieces from '@/components/game/HandPieces';
import { GameModeType, activeComboAtom, nightDepthAtom, useAppStateValue, useSetAppState } from '@/hooks/useAppState';
import { nightDepth } from '@/constants/NightSky';
import { applyPerk, buyPerk, initialSiegeState, perkPrice, pickPerkOffer, siegeLines, siegeAfterMove, siegeDifficulty, type SiegePerk, type SiegeState } from '@/constants/Siege';
import { recordNights } from '@/constants/SiegeRecord';
import { bringGift, countFeats, giftOf, NO_FEATS, type Feats, type Gift } from '@/constants/SortieGift';
import { frontAtom, manned } from '@/constants/CampFront';
import { freshRunes, harvestRunes, runeMove } from '@/constants/RuneBlocks';
import { holds } from '@/constants/Doctrines';
import { bankRun, closeRun, loadCamp, nightPay } from '@/constants/CampStore';
import { leaveSortieAtom, siegeState } from '@/constants/SortieExit';
import { payRun } from '@/constants/RunPayout';
import { gameAlert } from '@/constants/GameDialog';
import { reportWinterGame } from '@/constants/WinterEvent';
import { recordChallengeResult } from '@/constants/ChallengeProgress';
import { useShopState } from '@/constants/Shop';
import { NIGHT_MS, type Strike } from '../camp/BoardBattle';
import { syncSiegeNights } from '@/constants/SiegeSync';
import { bonusCamp, toolsOf } from '@/constants/Works';
import { START_PERK_EXCLUDE, siegeBonuses, sortieAid, type SortieAid } from '@/constants/Camp';
import { siegeEventAt } from '@/constants/SiegeEvent';
import { siegeParts } from '@/constants/SiegeLoader';
import { markSiegeIntroSeen, wasSiegeIntroSeen } from '@/constants/SiegeIntro';
import { createHighScore, HighScoreId, updateHighScore, SavedGameState, type SiegeOffer, saveActiveGame, clearActiveGame } from '@/constants/Storage';
import { useSoundSettings } from '@/constants/Sound';
import GameOverModal from '../GameOverModal';
import { ScorePopup } from './ScorePopup';
import { useAtom, useSetAtom, useStore } from 'jotai';
import FirstRunCoach from './FirstRunCoach';
import { firstRunCoachAtom, markFirstRunDone, markGameFinished } from '@/constants/FirstRun';
import { track } from '@/constants/Analytics';
import { useDiscordGamePresence } from '@/hooks/useDiscordGamePresence';
import SecondChanceModal from '../SecondChanceModal';
import { applySecondChancePenalty, canUseSecondChance, getSecondChanceCost, SECOND_CHANCE_COSTS } from '@/constants/SecondChance';
import { getRandomPieceColor } from '@/constants/Piece';
import { getDifficulty, hasRunGoals, isDangerFill } from '@/constants/RunGoals';
import { countGems, createLevelBoard, currentLevelAtom, getLevel, isLevelGoalMet, starsForWin } from '@/constants/Levels';
import LevelHud from './LevelHud';
import LevelResultModal from '../LevelResultModal';
import { useAtomValue } from 'jotai';
import RunGoalBar from './RunGoalBar';
import DangerFrame from './DangerFrame';
import { setMusicRate } from '@/constants/Sound';
import { recordAchievementProgress } from '@/constants/Achievements';
import { recordQuestProgress } from '@/constants/DailyQuests';
import { recordSeasonPassGame, sourceForGameMode } from '@/constants/SeasonPass';
import { consumeMoveLimitMove, GameOverReason, getGameModeConfig, getInitialMovesRemaining, getInitialTimeRemaining, isMoveLimitComplete } from '@/constants/GameModes';
import { MomentRecorder, isBigComboMove, packBoardCells, packColor, type MomentLog } from '@/constants/MomentRecorder';
import { releaseMomentRecorder, setActiveMomentRecorder } from '@/constants/MomentStore';
import { buildMomentShareText } from '@/constants/ShareMoment';
import { useLanguage } from '@/constants/Localization';
import MomentToast from '../MomentToast';
import MomentShareModal from '../MomentShareModal';


const SPRING_CONFIG_MISSED_DRAG = {
	mass: 1,

type SecondChanceReason = "moves" | "time";

function countFilled(board: Board): number {
	"worklet";
	let filled = 0;
	for (const row of board) {
		for (const cell of row) {
			if (cell.blockType === BoardBlockType.FILLED) filled++;
		}
	}
	return filled;
}

function decodeDndId(id: string): XYPoint {
	"worklet";
	const parts = id.split(",");
	return {
		x: parts.length > 0 ? Number(parts[0]) : NaN,
		y: parts.length > 1 ? Number(parts[1]) : NaN
	};
}

/** What a placed piece feels like: a tick, a push for a line, a thump for two lines at once or a long combo. */
function placedHaptic(lines: number, combo: number) {
	buzz(lines === 0 ? "light" : lines >= 2 || combo >= 4 ? "heavy" : "medium");
}

export const Game = (({gameMode, initialState}: {gameMode: GameModeType, initialState?: SavedGameState}) => {
	const modeConfig = getGameModeConfig(gameMode);
	// no menu is open over the game
	const inFront = useAppStateValue().current === gameMode;
	// Siege (constants/Siege.ts): night falls every few moves and raises rubble from below
	const isSiege = gameMode === GameModeType.Siege;
	// loaded before a Siege run opens (app/index.tsx)
	const [siegeUi] = useState(() => (gameMode === GameModeType.Siege ? siegeParts() : null));
	// A level of the map brings its own board, pieces, goal and limit (constants/Levels.ts).
	const levelId = useAtomValue(currentLevelAtom);
	const level = gameMode === GameModeType.Level && levelId ? getLevel(levelId) : undefined;
	const boardLength = modeConfig.boardLength;
	const { GRID_BLOCK_SIZE, HITBOX_SIZE, DRAG_JUMP_LENGTH } = useGameSizes(boardLength);
	const { height } = useWindowDimensions();
	const stillFx = useReducedFx();
	const handSize = modeConfig.handSize;
	const timeLimitSeconds = level ? level.time : modeConfig.timeLimitSeconds;
	const allowSecondChance = modeConfig.allowSecondChance;
	const comboResetMoves = modeConfig.comboResetMoves ?? handSize;
	const lineScoreMultiplier = modeConfig.lineScoreMultiplier ?? 1;
	const perfectClearBonus = modeConfig.perfectClearBonus ?? 0;
	const startBoard = modeConfig.startBoard;

	const isDaily = modeConfig.seedKind === "daily";
	const dailyKey = isDaily ? getDailyPuzzleKey() : undefined;
	const dailySeed = isDaily ? getNumericSeedFromDate(`${dailyKey}:${modeConfig.seedSalt}`) : 0;
	const canUseInitialState = Boolean(
		!level &&
		initialState &&
		Array.isArray(initialState.board) &&
		initialState.board.length === boardLength &&
		Array.isArray(initialState.hand) &&
		initialState.hand.length === handSize &&
		(!isDaily || initialState.dailyKey === dailyKey)
	);
	const validInitialState = canUseInitialState ? initialState! : null;
	const [opening] = useState(() => {
		const board = validInitialState ? clearHoverBlocks(cloneBoard(validInitialState.board))
			: level ? createLevelBoard(level)
			: isDaily ? createSeededBoard(boardLength, dailySeed)
			: startBoard ? createSeededBoard(boardLength, Math.floor(Math.random() * 1000000000), startBoard.minBlocks, startBoard.maxBlocks)
			: newEmptyBoard(boardLength);
		const handCount = validInitialState?.handCount ?? 0;
		const hand = validInitialState?.hand
			?? (level ? createSeededHand(handSize, level.seed + 1)
				: isDaily ? createSeededHand(handSize, dailySeed + 1 + handCount)
				: createRandomHand(handSize, gameMode));
		return { board, hand, handCount, danger: isDangerFill(countFilled(board), boardLength * boardLength) };
	});
	const dragGain = useDragGain();
	const handCount = useSharedValue(opening.handCount);
	const board = useSharedValue(opening.board);
	const placementPreview = useSharedValue<PlacementPreview | null>(null);
	const lineClear = useSharedValue<ClearedLines | null>(null);
	const draggingPiece = useSharedValue<number | null>(null);
	const { lastUpdate: lastDragPosition, releasedAt } = useWebDragRelease(draggingPiece);
	useReportDragging(draggingPiece);
	const lastHoveredDropId = useSharedValue<string | null>(null);
	const possibleBoardDropSpots = useSharedValue<PossibleBoardSpots>(JS_emptyPossibleBoardSpots(boardLength));
	const hand = useSharedValue(opening.hand);
	const score = useSharedValue(validInitialState ? validInitialState.score : 0);
	const combo = useSharedValue(validInitialState ? validInitialState.combo : 0);
	// How many moves ago was the last broken line?
	const lastBrokenLine = useSharedValue(validInitialState ? validInitialState.lastBrokenLine : 0);

	// Time Attack mode timer remaining state
	const timeRemaining = useSharedValue(level ? level.time ?? 0 : validInitialState ? validInitialState.timeRemaining ?? getInitialTimeRemaining(gameMode) : getInitialTimeRemaining(gameMode));
	useDiscordGamePresence(gameMode, score, timeRemaining);
	const movesRemaining = useSharedValue(level ? level.moves ?? 0 : validInitialState ? validInitialState.movesRemaining ?? getInitialMovesRemaining(gameMode) : getInitialMovesRemaining(gameMode));
	// what a level run has done: lines cleared, best combo, gems still on the board
	const levelLines = useSharedValue(0);
	const levelBestCombo = useSharedValue(0);
	const levelGems = useSharedValue(level ? level.gems : 0);
	const [levelResult, setLevelResult] = useState<{ won: boolean; stars: number } | null>(null);

	// Состояние для отображения модального окна проигрыша
	const [isGameOver, setIsGameOver] = useState(false);
	const [secondChanceReason, setSecondChanceReason] = useState<SecondChanceReason | null>(null);
	const [gameOverReason, setGameOverReason] = useState<GameOverReason | null>(null);
	const secondChancesUsed = useSharedValue(validInitialState ? validInitialState.secondChancesUsed || 0 : 0);

	// "Share a moment": the last few moves are kept so a big combo or the end of the game can be shared as a GIF.
	// Nothing is drawn until the player asks (constants/MomentFrames.ts). Levels have gems the GIF does not draw, so they skip it.
	const { t } = useLanguage();
	const momentRecorder = useRef<MomentRecorder | null>(null);
	if (!momentRecorder.current) momentRecorder.current = new MomentRecorder(boardLength);
	const momentOfferCount = useRef(0);
	const [momentOffer, setMomentOffer] = useState<{ id: number; log: MomentLog } | null>(null);
	const [momentOpen, setMomentOpen] = useState<{ log: MomentLog; caption: string } | null>(null);
	useEffect(() => {
		const recorder = momentRecorder.current!;
		if (!level) setActiveMomentRecorder(recorder);
		return () => releaseMomentRecorder(recorder);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	const recordMoment = (before: number[], matrix: number[][], color: number, x: number, y: number, lines: number, points: number, scoreNow: number, comboNow: number) => {
		const recorder = momentRecorder.current;
		if (!recorder || level) return;
		recorder.record(before, matrix, color, x, y, lines, points, scoreNow, comboNow);
		// a big combo offers the GIF for a few seconds; timed modes are not interrupted
		if (timeLimitSeconds === undefined && isBigComboMove(lines, comboNow)) {
			momentOfferCount.current += 1;
			setMomentOffer({ id: momentOfferCount.current, log: recorder.snapshot() });
		}
	};
	const [scorePopups, setScorePopups] = useState<{id: number, points: number, x: number, y: number, combo: number}[]>([]);
	const scorePopupIdCounter = useRef(0);

	const addScorePopup = (points: number, x: number, y: number, comboNow: number) => {
		const id = scorePopupIdCounter.current++;
		setScorePopups(prev => [...prev, { id, points, x, y, combo: comboNow }]);
	};
	
	const removeScorePopup = (id: number) => {
		removeScorePopupHelper(id);
	};

	const removeScorePopupHelper = (id: number) => {
		setScorePopups(prev => prev.filter(p => p.id !== id));
	};

	// The board is almost full: a red frame pulses around it and the music speeds up.
	const danger = useSharedValue(opening.danger);
	const [dangerOn, setDangerOn] = useState(opening.danger);
	useEffect(() => {
		setMusicRate(dangerOn && !isGameOver ? 1.12 : 1);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [dangerOn, isGameOver]);
	useEffect(() => () => setMusicRate(1), []);

	const scoreStorageId = useSharedValue<HighScoreId | undefined>(validInitialState ? validInitialState.scoreStorageId : undefined);
	const { playSfx, playComboSound, initialize } = useSoundSettings();

	const setActiveCombo = useSetAtom(activeComboAtom);
	// The background darkens as a Classic or Chaos run grows (a few updates per run: the depth moves in steps).
	const setNightDepth = useSetAtom(nightDepthAtom);
	useAnimatedReaction(
		() => nightDepth(gameMode, score.value),
		(depth, previous) => {
			if (depth !== previous) runOnJS(setNightDepth)(depth);
		},
		[gameMode]
	);
	useEffect(() => () => setNightDepth(0), [setNightDepth]);

	// Siege: the state lives on the UI thread with the board; the screen mirrors what it shows.
	const savedSiege = isSiege ? validInitialState?.siege : undefined;
	const siege = useSharedValue<SiegeState>(savedSiege?.state ?? initialSiegeState());
	// the same on this side: what was just handed to the UI thread cannot be read back at once on a phone
	const siegeNow = useRef<SiegeState>(savedSiege?.state ?? initialSiegeState());
	const setSiege = (state: SiegeState) => {
		siegeNow.current = state;
		siege.value = state;
		setSiegeView(state);
	};
	const [siegeView, setSiegeView] = useState<SiegeState>(() => savedSiege?.state ?? initialSiegeState());
	/** what stands in the camp and fights along: told on the first day */
	const [siegeAid, setSiegeAid] = useState<(SortieAid & { firstNight: number }) | undefined>();
	/** the last move that cleared lines: the camp over the board answers it */
	const [siegeStrike, setSiegeStrike] = useState<Strike>();
	/** every coin this run has brought into the camp's purse, and the part that was the bonus of the day */
	const siegeHaul = useRef({ coins: savedSiege?.haul ?? 0, bonus: savedSiege?.bonus ?? 0 });
	/** big clears and long combos of this run, and what they have sent into the camp once it is over */
	const siegeFeats = useRef<Feats>(savedSiege?.feats ?? NO_FEATS);
	const [siegeGift, setSiegeGift] = useState<Gift | undefined>();
	const jotai = useStore();
	// goes up by one every time a night falls: the camp strip storms the wall and flashes on it
	const [siegeSurge, setSiegeSurge] = useState(0);
	const [siegeRecord, setSiegeRecord] = useState(false);
	const [siegeOffer, setOffer] = useState<SiegeOffer | null>(savedSiege?.offer ?? null);
	const siegeOfferRef = useRef<SiegeOffer | null>(savedSiege?.offer ?? null);
	const setSiegeOffer = (offer: SiegeOffer | null) => { siegeOfferRef.current = offer; setOffer(offer); };
	// the offer waits a moment so the rising rubble can be seen before the choice covers it
	const [siegeOfferShown, setSiegeOfferShown] = useState(!!savedSiege?.offer);
	// the first run ever starts with a short explanation; the board waits for it
	const [siegeIntro, setSiegeIntro] = useState(false);
	// Lock immediately on the UI thread, including the delay before the offer mounts.
	const siegeLocked = useSharedValue(!!savedSiege?.offer);
	useEffect(() => {
		siegeLocked.value = siegeOffer !== null || siegeIntro || isGameOver;
	}, [siegeLocked, siegeOffer, siegeIntro, isGameOver]);
	useEffect(() => {
		if (!isSiege) return;
		let alive = true;
		void wasSiegeIntroSeen().then((seen) => alive && !seen && setSiegeIntro(true));
		return () => {
			alive = false;
		};
	}, [isSiege]);
	const finishSiegeIntro = () => {
		setSiegeIntro(false);
		void markSiegeIntroSeen();
		track("siege_intro_done", {});
	};
	const onSiegeStep = (state: SiegeState, night: number, overflow: boolean, stolen: number, proceeds: number, shot: number, gain: number, lines: number, comboNow: number) => {
		// the purse is the camp's own: what the move earned is in it at once, even if the player leaves right after
		if (!overflow && (gain > 0 || stolen > 0)) {
			siegeHaul.current.coins += Math.max(0, gain);
			void bankRun(gain, stolen);
		}
		// a shard of a rune is heard at once
		if ((state.runes?.won.length ?? 0) > (siegeNow.current.runes?.won.length ?? 0)) playSfx('coinIn');
		siegeNow.current = state;
		siegeFeats.current = countFeats(siegeFeats.current, lines, comboNow);
		if (!isMountedRef.current) return;
		setSiegeView(state);
		if (lines > 0) setSiegeStrike((last) => ({ id: (last?.id ?? 0) + 1, lines, combo: comboNow, coins: gain }));
		if (night <= 0) {
			if (gain > 0) playSfx('coinIn');
			return;
		}
		setSiegeSurge((n) => n + 1);
		playSfx('siegeHorn');
		buzz('heavy');
		track("siege_night", { night, score: Math.floor(score.value), overflow });
		if (overflow) return;
		setSiegeOffer({ night, stolen, proceeds, shot, perks: pickPerkOffer() });
		// the board is locked until the choice is made, so the pay of the night cannot meet a move halfway
		void nightPay(night).then(async ({ coins, bonus }) => {
			siegeHaul.current.coins += coins + bonus;
			siegeHaul.current.bonus += bonus;
			const camp = await bankRun(coins + bonus);
			if (!isMountedRef.current) return;
			setSiege({ ...siegeNow.current, coins: camp.stones });
			saveCurrentGame();
		});
		// first the wave at the wall, then the question
		setTimeout(() => isMountedRef.current && setSiegeOfferShown(true), siegeUi && !stillFx && height >= SIEGE_STRIP_FROM ? NIGHT_MS - 300 : 900);
	};
	// The camp (constants/Camp.ts) gives a run a later first night, calm hands and free perk picks before the first move.
	const freePicksLeftRef = useRef(0);
	const buySiegePerk = (perk: SiegePerk) => {
		if (!siegeOffer || !siegeOffer.night) return;
		const price = perkPrice(siegeNow.current, perk) ?? 0;
		const bought = buyPerk(siegeNow.current, board.value, perk);
		if (!bought) return;
		void bankRun(0, price);
		setSiege(bought.state);
		board.value = bought.board;
		track("siege_buy", { night: bought.state.nights, perk });
		playSfx('coinOut');
		saveCurrentGame(bought.board);
	};
	const pickSiegePerk = (perk: SiegePerk) => {
		if (!siegeOffer) return;
		const result = applyPerk(siegeNow.current, board.value, perk);
		setSiege(result.state);
		board.value = result.board;
		track("siege_perk", { night: siegeOffer.night, perk });
		playSfx('achievement');
		if (siegeOffer.night === 0 && freePicksLeftRef.current > 1) {
			freePicksLeftRef.current -= 1;
			setSiegeOffer({ night: 0, perks: pickPerkOffer(Math.random, START_PERK_EXCLUDE) });
			return;
		}
		freePicksLeftRef.current = 0;
		setSiegeOffer(null);
		setSiegeOfferShown(false);
		saveCurrentGame(result.board);
	};
	useEffect(() => {
		if (!isSiege) return;
		let alive = true;
		void loadCamp().then((camp) => {
			if (!alive || !isMountedRef.current) return;
			const front = jotai.get(frontAtom), active = bonusCamp(camp, front);
			const bonus = siegeBonuses(active), aid = { ...sortieAid(camp, front.squads, toolsOf(front, camp.levels, "bow")), sturdyShield: active.levels.wall >= 3 };
			// a run that goes on, or a move made already on a slow device: the bonuses are for the start only, the purse is the camp's
			if (savedSiege || movedRef.current) {
				setSiege({ ...siegeNow.current, coins: camp.stones });
				return;
			}
			const nightShift = siegeEventAt().nightShift + aid.longerDays;
			setSiege({ ...initialSiegeState({ firstNightExtra: bonus.firstNightExtra + aid.longerDays, calmHands: bonus.calmHands, nightShift, coins: camp.stones, sturdy: aid.sturdyShield, archerRows: aid.archerRows }), districts: camp.districts, runes: freshRunes(holds(front, 'runes')) });
			setSiegeAid({ ...aid, firstNight: bonus.firstNightExtra });
			track("siege_start", { event: siegeEventAt().id, wall: camp.levels.wall, tower: camp.levels.tower, fire: camp.levels.fire, stones: camp.stones });
			if (bonus.freePicks > 0) {
				freePicksLeftRef.current = bonus.freePicks;
				setSiegeOffer({ night: 0, perks: pickPerkOffer(Math.random, START_PERK_EXCLUDE) });
				setSiegeOfferShown(true);
			}
		});
		return () => {
			alive = false;
		};
		// once, when the run starts
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	// First launch only: the hint stays until the first block is placed (or the game is left).
	const [coachActive, setCoachActive] = useAtom(firstRunCoachAtom);
	const coachActiveRef = useRef(coachActive);
	coachActiveRef.current = coachActive;
	const dismissCoach = () => {
		if (!coachActiveRef.current) return;
		coachActiveRef.current = false;
		setCoachActive(false);
		void markFirstRunDone();
		track("first_run_coach_done");
	};
	useEffect(() => {
		return () => {
			if (coachActiveRef.current) {
				coachActiveRef.current = false;
				setCoachActive(false);
				void markFirstRunDone();
			}
			// Usage statistics: where players leave. A game left before it ended says how long it lasted and how far it got.
			if (!isGameOverRef.current) {
				track("game_exit", {
					mode: gameMode,
					score: Math.floor(score.value),
					seconds: Math.round((Date.now() - gameStartedAtRef.current) / 1000),
					lines: clearedLinesRef.current,
					first_run: firstRunGameRef.current,
				});
			}
		};
		// Only on leaving the game.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	const isMountedRef = useRef(true);
	const movedRef = useRef(false);
	const isGameOverRef = useRef(false);
	// when this game began on this device: the season pass wants a minimum length (a resumed game counts from the resume)
	const gameStartedAtRef = useRef(Date.now());
	// whether this is the new player's very first game, and how many lines it has cleared (statistics only)
	const firstRunGameRef = useRef(coachActive);
	const clearedLinesRef = useRef(0);
	const onLinesCleared = (lines: number) => {
		if (!isMountedRef.current) return;
		clearedLinesRef.current += lines;
		if (firstRunGameRef.current && clearedLinesRef.current === lines) {
			track("first_run_first_clear", { seconds: Math.round((Date.now() - gameStartedAtRef.current) / 1000) });
		}
	};
	const secondChanceDecisionLockedRef = useRef(false);

	const updateActiveCombo = (val: number) => {
		if (!isMountedRef.current || isGameOverRef.current) return;
		setActiveCombo(val);
	};

	const createSecondChanceHand = () => {
		const nextHand = createRandomHand(handSize, gameMode);
		nextHand[0] = {
			matrix: [[1]],
			distributionPoints: 6,
			color: getRandomPieceColor(),
		};
		return nextHand;
	};

	const createSecondChanceBoard = () => {
		const nextBoard = board.value.map((row) => row.map((cell) => ({ ...cell })));
		const start = Math.max(0, Math.floor(boardLength / 2) - 1);
		const end = Math.min(boardLength, start + 3);

		for (let y = start; y < end; y++) {
			for (let x = start; x < end; x++) {
				nextBoard[y][x] = {
					...nextBoard[y][x],
					blockType: BoardBlockType.EMPTY,
					color: getRandomPieceColor(),
					hoveredBreakColor: { r: 0, g: 0, b: 0 },
				};
			}
		}

		return nextBoard;
	};

	const saveCurrentGame = (
		nextBoard = board.value,
		nextHand = hand.value,
		nextSecondChancesUsed = secondChancesUsed.value,
		nextMovesRemaining = movesRemaining.value,
		immediate = false,
	) => {
		if (isGameOverRef.current || level) return;
		movedRef.current = true;
		saveActiveGame({
			gameMode,
			// a save made mid-drag must not keep the dragged piece's shadow
			board: clearHoverBlocks(cloneBoard(nextBoard)),
			hand: nextHand,
			score: score.value,
			combo: combo.value,
			lastBrokenLine: lastBrokenLine.value,
			scoreStorageId: scoreStorageId.value,
			timeRemaining: timeRemaining.value,
			movesRemaining: nextMovesRemaining,
			handCount: handCount.value,
			dailyKey,
			secondChancesUsed: nextSecondChancesUsed,
			...(isSiege ? { siege: { state: siegeNow.current, offer: siegeOfferRef.current ?? undefined, haul: siegeHaul.current.coins, bonus: siegeHaul.current.bonus, feats: siegeFeats.current } } : {}),
		}, { immediate });
	};

	/** `quietly`: the player leaves by himself, so the run is counted and paid without the window of the end */
	const finishGame = (reason?: GameOverReason, quietly = false) => {
		if (isGameOverRef.current) return;
		isGameOverRef.current = true;
		setActiveCombo(0);
		secondChanceDecisionLockedRef.current = true;
		setSecondChanceReason(null);
		if (!quietly) {
			setGameOverReason(reason ?? null);
			setIsGameOver(true);
		}
		recordAchievementProgress({ soloGamesFinished: 1 });
		if (isSiege) {
			const survived = siege.value.nights;
			void recordNights(survived).then((isRecord) => {
				if (isMountedRef.current) setSiegeRecord(isRecord);
				return syncSiegeNights();
			});
			// however a sortie ends, the camp and its islands stay as they are: the crown is lost only in the camp itself.
			// What it has earned besides coins is laid down there at once: the hero's skill sooner, the shards of the runes, and
			// after a strong one three cards to pick from, here or later in the camp
			const gift = giftOf(siegeFeats.current, manned(jotai.get(frontAtom)), siegeNow.current.runes?.won), brings = gift.haste > 0 || !!gift.won;
			if (brings) jotai.set(frontAtom, bringGift(jotai.get(frontAtom), gift));
			setSiegeGift(brings ? gift : undefined);
			closeRun({ nights: survived, coins: siegeHaul.current.coins, bonus: siegeHaul.current.bonus, ...(brings ? { gift } : {}) });
			track("siege_over", { nights: survived, score: Math.floor(score.value), reason: quietly ? "left" : reason ?? null });
		}
		recordSeasonPassGame(sourceForGameMode(gameMode), { score: Math.floor(score.value), durationMs: Date.now() - gameStartedAtRef.current });
		if (gameMode === GameModeType.Rescue) recordQuestProgress('rescue');
		if (gameMode === GameModeType.ComboTrial) recordQuestProgress('combo');
		if (scoreStorageId.value) {
			updateHighScore(scoreStorageId.value, {
				score: score.value,
				date: new Date().getTime(),
				type: gameMode,
			}, { immediate: true });
		}
		clearActiveGame();
	};

	const [setAppState] = useSetAppState();
	const { awardCoins } = useShopState();
	/** Out of the sortie and straight back into the Siege: the coins of its nights are in the camp's purse already, the rest is paid here. */
	const leaveSortie = () => {
		if (!isGameOverRef.current) {
			const points = Math.floor(score.value);
			if (points > 0 || siegeNow.current.nights > 0) {
				finishGame(undefined, true);
				void reportWinterGame();
				void markGameFinished();
				void recordChallengeResult(gameMode, points);
				void payRun(awardCoins, gameMode, points, jotai);
			} else clearActiveGame(); // not a move made: nothing to count
		}
		setAppState(siegeState());
	};
	const askToLeave = () => gameAlert(t("siege.leaveTitle"), t("siege.leaveText"), [
		{ text: t("siege.stay"), style: "cancel" },
		{ text: t("siege.leave"), style: "destructive", onPress: () => leaveRef.current() },
	]);
	// the settings lie over the game and call the same way out
	const leaveRef = useRef(leaveSortie);
	useEffect(() => { leaveRef.current = leaveSortie; });
	const offerExit = useSetAtom(leaveSortieAtom);
	useEffect(() => {
		if (!isSiege) return;
		offerExit({ leave: () => leaveRef.current() });
		return () => offerExit(null);
	}, [isSiege, offerExit]);

	// a level ends won (the goal is met) or lost (no limit left, no room for a piece)
	const finishLevel = (won: boolean, left: number) => {
		if (isGameOverRef.current || !level) return;
		isGameOverRef.current = true;
		setActiveCombo(0);
		setIsGameOver(true);
		setLevelResult({ won, stars: won ? starsForWin(level, left) : 0 });
		track(won ? "level_won" : "level_lost", { level: level.id, score: Math.floor(score.value) });
	};

	const startSecondChanceOrFinish = (reason: SecondChanceReason) => {
		if (isGameOverRef.current) return;
		if (level) {
			finishLevel(false, 0);
			return;
		}
		if (allowSecondChance && canUseSecondChance(secondChancesUsed.value)) {
			secondChanceDecisionLockedRef.current = false;
			setSecondChanceReason(reason);
			return;
		}

		finishGame(reason);
	};

	const acceptSecondChance = () => {
		if (isGameOverRef.current || secondChanceDecisionLockedRef.current || !secondChanceReason) return;
		secondChanceDecisionLockedRef.current = true;
		const nextSecondChancesUsed = secondChancesUsed.value + 1;
		const nextScore = applySecondChancePenalty(score.value, secondChancesUsed.value);
		const nextBoard = createSecondChanceBoard();
		const nextHand = createSecondChanceHand();

		momentRecorder.current?.clear();
		setMomentOffer(null);
		score.value = nextScore;
		placementPreview.value = null;
		lineClear.value = null;
		draggingPiece.value = null;
		lastHoveredDropId.value = null;
		possibleBoardDropSpots.value = JS_emptyPossibleBoardSpots(boardLength);
		board.value = nextBoard;
		danger.value = isDangerFill(countFilled(nextBoard), boardLength * boardLength);
		setDangerOn(danger.value);
		hand.value = nextHand;
		combo.value = 0;
		lastBrokenLine.value = 0;
		if (timeLimitSeconds !== undefined) {
			timeRemaining.value = Math.max(timeRemaining.value, 15);
		}

		setActiveCombo(0);
		secondChancesUsed.value = nextSecondChancesUsed;
		setSecondChanceReason(null);
		recordAchievementProgress({ secondChancesUsed: 1 });

		if (scoreStorageId.value) {
			updateHighScore(scoreStorageId.value, {
				score: nextScore,
				date: new Date().getTime(),
				type: gameMode,
			});
		}

		saveCurrentGame(nextBoard, nextHand, nextSecondChancesUsed, movesRemaining.value, true);
	};

	const pieceOverlapsRectangle = (layout: Rectangle, other: Rectangle) => {
		"worklet";
		if (other.width === 0 && other.height === 0) {
			return false;

			layout.y - DRAG_JUMP_LENGTH < other.y + other.height &&
			layout.y - DRAG_JUMP_LENGTH + GRID_BLOCK_SIZE > other.y
		);
	};

	useEffect(() => {
		isMountedRef.current = true;
		initialize();
		setActiveCombo(0);
		return () => {
			isMountedRef.current = false;
			setActiveCombo(0);
		};
	}, []);

	useEffect(() => {
		if (timeLimitSeconds === undefined || isGameOver || secondChanceReason) return;
		
		const timer = setInterval(() => {
			if (timeRemaining.value > 0) {
				timeRemaining.value = Math.max(0, timeRemaining.value - 1);
			}
			if (timeRemaining.value <= 0) startSecondChanceOrFinish("time");
			else if (level) return;
			else saveCurrentGame();
		}, 1000);

		return () => clearInterval(timer);
	}, [timeLimitSeconds, isGameOver, secondChanceReason]);

	useEffect(() => {
		if (scoreStorageId.value !== undefined || level) return;

	// Проверка наличия возможных ходов
	const checkForPossibleMoves = () => {
		// Проверяем каждую фигуру в руке
		for (let i = 0; i < hand.value.length; i++) {
			const piece = hand.value[i];
			if (!piece) continue;
			
			// Получаем возможные места для этой фигуры
			const possibleSpots = createPossibleBoardSpots(board.value, piece);
			
			// Проверяем, есть ли хоть одно возможное место
			for (let y = 0; y < possibleSpots.length; y++) {
				for (let x = 0; x < possibleSpots[y].length; x++) {
					if (possibleSpots[y][x] === 1) {
						return true; // Есть хотя бы одно возможное место
					}
				}
			}
		}
		
		// Если дошли до сюда, значит нет возможных ходов
		return false;
	};

	// Development on the web only: lets the promo-video bot read the board and the hand (scripts/promo).
	useEffect(() => {
		if (!__DEV__ || Platform.OS !== "web" || typeof window === "undefined") return;
		(window as any).__blockerino = {
			board: () => board.value.map((row) => row.map((cell) => cell.blockType === BoardBlockType.FILLED ? 1 : 0)),
			hand: () => hand.value.map((piece) => piece ? piece.matrix : null),
			blockSize: GRID_BLOCK_SIZE,
			// development checks only (this hook does not exist in a production build): look at the score-driven parts
			score: () => score.value,
			setScore: (value: number) => { score.value = value; },
			siege: () => siege.value,
			setSiege: (patch: Partial<SiegeState>) => { siege.value = { ...siege.value, ...patch }; },
			fillTopCell: () => { const next = board.value.map((row) => row.map((cell) => ({ ...cell }))); next[0][0].blockType = BoardBlockType.FILLED; board.value = next; },
		};
		return () => { delete (window as any).__blockerino; };
	}, [GRID_BLOCK_SIZE]);

	const handleDragEnd: DndProviderProps["onDragEnd"] = ({ over }) => {
		"worklet";
		if (draggingPiece.value == null) return;
		if (over) {
			const dropIdStr = over.id.toString();
			const {x: dropX, y: dropY} = decodeDndId(dropIdStr);
			if (isNaN(dropX) || isNaN(dropY)) {
				draggingPiece.value = null;
				possibleBoardDropSpots.value = emptyPossibleBoardSpots(boardLength);
				return;
			}
			const piece = hand.value[draggingPiece.value];
			const cleanBoard = board.value;
			if (!piece || !canPlacePiece(cleanBoard, piece, dropX, dropY) || isGameOver || secondChanceReason || (isSiege && siegeLocked.value)) {
				draggingPiece.value = null;
				possibleBoardDropSpots.value = emptyPossibleBoardSpots(boardLength);
				return;
			}

			// the block is gonna fit, let's place the block
			// (the phone's vibration waits for the lines, a few steps below)
			if (Platform.OS === 'web') {
				if (typeof navigator !== 'undefined' && navigator.vibrate) {
					navigator.vibrate(15);
				}
			}
			
			// Звук размещения блока
			runOnJS(playSfx)('placeBlock');

			let newBoard = cloneBoard(cleanBoard);
			placePieceOntoBoard(newBoard, piece, dropX, dropY, BoardBlockType.FILLED);

			const cleared: ClearedLines = { rows: [], columns: [] };
			const linesBroken = breakLines(newBoard, cleared);
			
			// add score from placing block
			const pieceBlockCount = getBlockCount(piece);
			let pointsEarned = pieceBlockCount;
			
			if (linesBroken > 0) {
				lastBrokenLine.value = 0;
				combo.value += linesBroken;
				
				 // Улучшенный звук разрушения линий с учетом комбо
				runOnJS(playComboSound)(combo.value);
				runOnJS(onLinesCleared)(linesBroken);
				runOnJS(updateActiveCombo)(combo.value);
				
				if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.vibrate) {
					navigator.vibrate([25, 45, 25]);
				}
				
				// line break score + combo multiplier stuff
				pointsEarned += linesBroken * boardLength * (combo.value / 2) * pieceBlockCount * lineScoreMultiplier;
				if (perfectClearBonus > 0 && isBoardEmpty(newBoard)) {
					pointsEarned += perfectClearBonus;
				}
				score.value += pointsEarned;

				// Time Attack: +5s per broken line
				if (timeLimitSeconds !== undefined && !level) {
					timeRemaining.value = Math.min(99, timeRemaining.value + linesBroken * 5);
				}
			} else {
				score.value += pointsEarned;
				lastBrokenLine.value++;
				if (lastBrokenLine.value >= comboResetMoves) {
					combo.value = 0;
					runOnJS(updateActiveCombo)(0);
				}
			}

			if (Platform.OS !== 'web') runOnJS(placedHaptic)(linesBroken, combo.value);

			// Time Attack: +1s per 15 points
			if (timeLimitSeconds !== undefined && !level) {
				timeRemaining.value = Math.min(99, timeRemaining.value + Math.floor(pointsEarned / 15));
			}
			runOnJS(recordAchievementProgress)({ totalPiecesPlaced: 1, totalLinesCleared: linesBroken });
			runOnJS(dismissCoach)();
			
			runOnJS(addScorePopup)(pointsEarned, dropX * GRID_BLOCK_SIZE, dropY * GRID_BLOCK_SIZE, linesBroken > 0 ? combo.value : 0);
			if (!level) {
				runOnJS(recordMoment)(packBoardCells(cleanBoard, BoardBlockType.FILLED, BoardBlockType.HOVERED_BREAK_FILLED), piece.matrix, packColor(piece.color), dropX, dropY, linesBroken, pointsEarned, score.value, combo.value);
			}
			
			if (scoreStorageId.value) {
				runOnJS(updateHighScore)(scoreStorageId.value!, {
					score: score.value, 
					date: new Date().getTime(), 
					type: gameMode
				});
			

			let empty = true;
			for (let i = 0; i < handSize; i++) {
				if (newHand[i] != null) {
					empty = false;
					break;
				}
			}
			
			let nextHand;
			if (empty) {
				if (level) {
					handCount.value += 1;
					nextHand = createSeededHand(handSize, level.seed + 1 + handCount.value);
				} else if (isDaily) {
					handCount.value += 1;
					nextHand = createSeededHand(handSize, dailySeed + 1 + handCount.value);
				} else {
					nextHand = createRandomHandWorklet(handSize, gameMode, isSiege ? siegeDifficulty(siege.value) : getDifficulty(gameMode, score.value));
				}
			} else {
				nextHand = newHand;
			}
			// Siege: every move counts down to the night; when it falls the whole board is pushed up by rubble
			let siegeNight = 0;
			let siegeOver = false;
			if (isSiege) {
				const purse = siege.value.coins;
				// a line through a rune gives its shard; now and then another block wakes, before the rubble lifts them all
				const runes = runeMove(siege.value.runes ?? freshRunes(), newBoard, linesBroken > 0 ? harvestRunes(newBoard, cleared) : []);
				const step = siegeAfterMove(siegeLines({ ...siege.value, runes }, cleared.rows.length, cleared.columns.length), newBoard, empty);
				siege.value = step.state;
				if (step.night) {
					siegeLocked.value = true;
					newBoard = step.board;
					siegeNight = step.night;
					siegeOver = step.overflow;
				}
				runOnJS(onSiegeStep)(step.state, step.night ?? 0, step.overflow, step.stolen, step.proceeds ?? 0, step.shot ?? 0, step.state.coins + step.stolen - purse, linesBroken, combo.value);
			}
			hand.value = nextHand;
			
			// the cleared rows of a move that brought the night are gone with the shifted board: no clear animation then
			lineClear.value = linesBroken > 0 && siegeNight === 0 ? cleared : null;
			board.value = newBoard;
			const nowDanger = isDangerFill(countFilled(newBoard), boardLength * boardLength);
			if (nowDanger !== danger.value) {
				danger.value = nowDanger;
				runOnJS(setDangerOn)(nowDanger);
			}
			const nextMovesRemaining = level ? (level.moves !== undefined ? Math.max(0, movesRemaining.value - 1) : 0) : consumeMoveLimitMove(gameMode, movesRemaining.value, linesBroken, combo.value);
			movesRemaining.value = nextMovesRemaining;
			if (level) {
				levelLines.value += linesBroken;
				levelBestCombo.value = Math.max(levelBestCombo.value, combo.value);
				levelGems.value = countGems(newBoard);
				const run = { score: score.value, lines: levelLines.value, bestCombo: levelBestCombo.value, gemsLeft: levelGems.value };
				if (isLevelGoalMet(level, run)) {
					runOnJS(finishLevel)(true, level.moves !== undefined ? nextMovesRemaining : timeRemaining.value);
				} else if ((level.moves !== undefined && nextMovesRemaining <= 0) || !hasAnyPossibleMove(newBoard, nextHand)) {
					runOnJS(finishLevel)(false, 0);
				}
				draggingPiece.value = null;
				lastHoveredDropId.value = null;
				possibleBoardDropSpots.value = emptyPossibleBoardSpots(boardLength);
				return;
			}

			// Сохраняем состояние текущей игры
			runOnJS(saveCurrentGame)(newBoard, nextHand, secondChancesUsed.value, nextMovesRemaining);
			
			// Проверка игры на окончание после обновления руки
			if (siegeOver) {
				runOnJS(finishGame)("breach");
			} else if (isMoveLimitComplete(gameMode, nextMovesRemaining)) {
				runOnJS(finishGame)("move_limit");
			} else if (!hasAnyPossibleMove(newBoard, nextHand)) {
				runOnJS(startSecondChanceOrFinish)("moves");
			}
		} else {
			// Звук неудачного размещения
			runOnJS(playSfx)('invalidPlacement');
		}
		
		draggingPiece.value = null;
		lastHoveredDropId.value = null;
		possibleBoardDropSpots.value = emptyPossibleBoardSpots(boardLength);
	};

	const handleBegin: DndProviderProps["onBegin"] = (_event, meta) => {
		"worklet";
		placementPreview.value = null;
		lastHoveredDropId.value = null;
		if (Platform.OS === "web") {
			lastDragPosition.value = null;
			releasedAt.value = null;
		}

		placementPreview.value = null;
		lastHoveredDropId.value = null;
		if (state !== State.END || (Platform.OS === "web" && movedBeyondDropTarget(lastDragPosition.value, releasedAt.value, GRID_BLOCK_SIZE + HITBOX_SIZE))) {
			draggingPiece.value = null;
			possibleBoardDropSpots.value = emptyPossibleBoardSpots(boardLength);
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
	};
	
	const shareMoment = momentOffer && !isGameOver && !secondChanceReason && !momentOpen && (
		<MomentToast compact={isSiege}
			offerId={momentOffer.id}
			onPress={() => {
				setMomentOpen({ log: momentOffer.log, caption: t("moment.captionCombo") });
				setMomentOffer(null);
			}}
			onExpire={() => setMomentOffer(null)}
		/>
	);

	// A window over the game leaves the edge of the hand in sight: a piece could be taken from there and put down unseen.
	const covered = !inFront || isGameOver || !!secondChanceReason || !!momentOpen || siegeIntro || siegeOffer !== null;

	return (
		<SafeAreaView style={[styles.root, { backgroundColor: 'transparent' }]}>
			<GestureHandlerRootView style={styles.root}>
				<View style={styles.root}>
					<StickyGameHud gameMode={gameMode} score={score} onLeave={isSiege && !isGameOver ? askToLeave : undefined}></StickyGameHud>
					<DndProvider disabled={covered} dragGain={dragGain} shouldDropWorklet={pieceOverlapsRectangle} springConfig={SPRING_CONFIG_MISSED_DRAG} onBegin={handleBegin} onFinalize={handleFinalize} onDragEnd={handleDragEnd} onUpdate={handleUpdate}>
						<StatsGameHud score={score} combo={combo} lastBrokenLine={lastBrokenLine} handSize={handSize} gameMode={gameMode} timeRemaining={timeRemaining} movesRemaining={movesRemaining} />
						{level && <LevelHud level={level} score={score} lines={levelLines} bestCombo={levelBestCombo} gemsLeft={levelGems} movesRemaining={movesRemaining} timeRemaining={timeRemaining} width={GRID_BLOCK_SIZE * boardLength + 6} />}
						{siegeUi && !isGameOver && <siegeUi.SiegeCampStrip strike={siegeStrike} nightShift={siegeView.nightShift} activity={{ charge: siegeView.charge, route: siegeView.route, deposit: siegeView.deposit, shot: siegeOffer?.shot, proceeds: siegeOffer?.proceeds }} coins={siegeView.coins} stolen={siegeOffer?.stolen} nights={siegeView.nights} movesToNight={siegeView.movesToNight} surge={siegeSurge} farms={siegeView.farms} builders={siegeView.builders} width={GRID_BLOCK_SIZE * boardLength + 6} />}
						{siegeUi && <siegeUi.SiegeHud shards={siegeView.runes?.won} share={shareMoment} aid={siegeAid} nightShift={siegeView.nightShift} orders={siegeView} relief={(siegeView.volley ?? 0) + (siegeView.repairs ?? 0)} coins={siegeView.coins} farms={siegeView.farms} builders={siegeView.builders} wall={siegeView.wallNext} nights={siegeView.nights} movesToNight={siegeView.movesToNight} width={GRID_BLOCK_SIZE * boardLength + 6} />}
						{hasRunGoals(gameMode) && <RunGoalBar gameMode={gameMode} score={score} initialScore={validInitialState ? validInitialState.score : 0} width={GRID_BLOCK_SIZE * boardLength + 6} />}
						<View style={{ position: 'relative', alignSelf: 'center' }}>
							<BlockGrid board={board} placementPreview={placementPreview} lineClear={lineClear} possibleBoardDropSpots={possibleBoardDropSpots} hand={hand} draggingPiece={draggingPiece} combo={combo} runes={isSiege}></BlockGrid>
							<DangerFrame active={dangerOn && !isGameOver} />
							{!isSiege && shareMoment}
							<View style={[StyleSheet.absoluteFill, { pointerEvents: 'none', zIndex: 9999 }]}>
								{scorePopups.map(popup => (
									<ScorePopup 
										key={popup.id} 
										points={popup.points} 
										combo={popup.combo}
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
								saveCurrentGame(board.value, newHand, secondChancesUsed.value, movesRemaining.value);
							}}
						/>
					</DndProvider>

					{coachActive && !isGameOver && <FirstRunCoach onDismiss={dismissCoach} />}

					{secondChanceReason && (
						<SecondChanceModal
							cost={getSecondChanceCost(secondChancesUsed.value)}
							currentScore={Math.floor(score.value)}
							chancesRemaining={Math.max(0, SECOND_CHANCE_COSTS.length - secondChancesUsed.value - 1)}
							reason={secondChanceReason}
							onAccept={acceptSecondChance}
							onDecline={() => finishGame(secondChanceReason)}
						/>
					)}
					
					{isGameOver && level && levelResult && (
						<LevelResultModal level={level} won={levelResult.won} stars={levelResult.stars} score={Math.floor(score.value)} />
					)}
					{isGameOver && !level && (
						<GameOverModal score={Math.floor(score.value)} gameMode={gameMode} reason={gameOverReason} nights={isSiege ? siege.value.nights : undefined} crew={isSiege ? siegeView : undefined} haul={isSiege ? siegeHaul.current.coins : undefined} gift={siegeGift} newRecord={isSiege && siegeRecord} />
					)}
					{siegeUi && siegeIntro && !isGameOver && <siegeUi.SiegeIntroModal onDone={finishSiegeIntro} />}
					{siegeUi && siegeOffer && siegeOfferShown && !siegeIntro && !isGameOver && (
						<siegeUi.SiegePerkModal aid={siegeAid} prices={(perk) => perkPrice(siegeView, perk) ?? 0} rows={siegeView.archerRows} sturdy={siegeView.sturdy} orders={siegeView} proceeds={siegeOffer.proceeds} shot={siegeOffer.shot} stolen={siegeOffer.stolen} night={siegeOffer.night} perks={siegeOffer.perks} onPick={pickSiegePerk} coins={siegeView.coins} onBuy={buySiegePerk} />
					)}
					{momentOpen && (
						<MomentShareModal
							log={momentOpen.log}
							caption={momentOpen.caption}
							message={buildMomentShareText(t("moment.text"), Math.floor(score.value), t(`mode.${gameMode}`))}
							source="combo"
							onClose={() => setMomentOpen(null)}
						/>
					)}
				</View>
			</GestureHandlerRootView>
		</SafeAreaView>
	);
});

const styles = StyleSheet.create({
	root: {
		width: '100%',
		flex: 1,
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

export default Game;
