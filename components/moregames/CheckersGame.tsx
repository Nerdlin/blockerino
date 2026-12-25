import { AdminWinButton } from "./AdminWinButton";
import { useTheme } from "@/constants/Theme";
import { useLanguage } from "@/constants/Localization";
import { useState, useRef, useCallback, useEffect, useLayoutEffect, useMemo } from "react";
import { submitMoreGameMatchResult } from "@/constants/Supabase";
import { Animated, Easing, View, Text, Pressable, StyleSheet, useWindowDimensions } from "react-native";
import StylizedButton from "../StylizedButton";
import Collapsible from "../Collapsible";
import UiIcon from "../UiIcon";
import { recordMoreGameWin } from "@/constants/Achievements";
import { recordGameOutcome } from "@/constants/GameStats";
import { chooseCheckersMove } from "@/constants/bots/CheckersBot";
import { applyMove, bothSidesMoved, CheckersBoard, CheckersMove, CheckersState, gameResult, initialState, isDarkSquare, isKing, isValidState, legalMoves, Piece, Side, sideOf } from "@/constants/checkers/Rules";
import { BotPanel, useBotSettings } from "./BotPanel";
import { HintButton } from "./HintButton";
import { OnlineRole } from "./types";
import { LeaveGameButton, LocalDuoLine, OnlineRoomControls, isDuelRole, normalizeStoredPlayerName, reportLeftGame, roleLabel, useLeaveGuard, useMiniGameRoom } from "./shared";
import { styles } from "./styles";
import { CHECKERS_SKINS, pixelTile, tone, type ExtraGameCosmetics } from "./cosmetics";
import { GameResultCard, ratingLineOf } from "./GameResultCard";
import { useIncomingGameInvite } from "@/constants/GameInvite";
import { buzz, useGameSfx, useOutcomeSound } from "./feedback";

type CheckersSkin = (typeof CHECKERS_SKINS)[keyof typeof CHECKERS_SKINS];

// The host (player1) plays white and moves first; against the computer the player is white.
const sideOfRole = (role: OnlineRole | null): Side => (role === "player2" ? "b" : "w");

/** Time for the moving piece to cross one leg of its path (a step, or a jump over a piece). */
const LEG_MS = 170;

/** A move being shown: the piece slides along its path and the pieces it took fade as it passes them. */
interface MoveAnimation {
	id: number;
	move: CheckersMove;
	piece: Piece;
	crowned: boolean;
	taken: { square: number; piece: Piece }[];
}

function PieceView({ piece, cell, skin, borderColor, borderWidth = 2 }: { piece: Piece; cell: number; skin: CheckersSkin; borderColor?: string; borderWidth?: number }) {
	const white = sideOf(piece) === "w";
	const colors = white ? skin.white : skin.black;
	return (
		<View style={[
			local.piece,
			{
				width: cell * 0.78,
				height: cell * 0.78,
				borderRadius: cell * 0.39,
				backgroundColor: colors.fill,
				borderWidth,
				// pixel skins: a lit top-left rim and a shaded bottom-right one, like a game block; the others have one even rim
				...(borderColor ? { borderColor } : skin.pixel ? { borderTopColor: tone(colors.fill, 0.45), borderLeftColor: tone(colors.fill, 0.3), borderBottomColor: colors.rim, borderRightColor: colors.rim } : { borderColor: colors.rim }),
			},
			skin.glow && { shadowColor: colors.fill, shadowOpacity: 0.9, shadowRadius: cell * 0.18, elevation: 6 },
		]}>
			<View style={[local.pieceInner, { width: cell * 0.5, height: cell * 0.5, borderRadius: cell * 0.25, borderColor: colors.rim }]}>
				{isKing(piece) ? <UiIcon name="crown" size={Math.max(9, Math.floor(cell * 0.4 / 9) * 9)} /> : null}
			</View>
		</View>
	);
}

/** The moving piece and the taken ones, drawn over the board while a move is shown. */
function MoveOverlay({ animation, cell, flipped, skin, onLeg, onDone }: { animation: MoveAnimation; cell: number; flipped: boolean; skin: CheckersSkin; onLeg: (leg: number) => void; onDone: () => void }) {
	const at = (square: number) => {
		const index = flipped ? 63 - square : square;
		return { x: (index % 8) * cell, y: Math.floor(index / 8) * cell };
	};
	const { path } = animation.move;
	const position = useRef(new Animated.ValueXY(at(path[0]))).current;
	const fades = useRef(animation.taken.map(() => new Animated.Value(1))).current;
	useEffect(() => {
		let leg = 0;
		let stopped = false;
		const runLeg = () => {
			if (stopped) return;
			if (leg >= path.length - 1) {
				onDone();
				return;
			}
			Animated.timing(position, { toValue: at(path[leg + 1]), duration: LEG_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start(({ finished }) => {
				if (!finished || stopped) return;
				onLeg(leg);
				if (fades[leg]) Animated.timing(fades[leg], { toValue: 0, duration: 160, useNativeDriver: true }).start();
				leg += 1;
				runLeg();
			});
		};
		runLeg();
		return () => {
			stopped = true;
			position.stopAnimation();
		};
		// one run per move (the overlay is keyed by the animation id)
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	const box = { position: "absolute" as const, width: cell, height: cell, alignItems: "center" as const, justifyContent: "center" as const };
	return (
		<>
			{animation.taken.map(({ square, piece }, index) => (
				<Animated.View key={square} pointerEvents="none" style={[box, { left: at(square).x, top: at(square).y, opacity: fades[index] }]}>
					<PieceView piece={piece} cell={cell} skin={skin} />
				</Animated.View>
			))}
			<Animated.View pointerEvents="none" style={[box, { left: 0, top: 0, zIndex: 5, transform: position.getTranslateTransform() }]}>
				<PieceView piece={animation.piece} cell={cell} skin={skin} />
			</Animated.View>
		</>
	);
}

export function CheckersGame({ cosmetics, playerName, onRatingChange }: { cosmetics: ExtraGameCosmetics; playerName: string; onRatingChange: () => void }) {
	const skin = CHECKERS_SKINS[cosmetics.checkersSkin] ?? CHECKERS_SKINS.classic;
	const { currentTheme } = useTheme();
	const { t } = useLanguage();
	const { width } = useWindowDimensions();
	const boardSize = Math.min(440, Math.max(240, width - 28));
	const BOARD_BORDER = 3;
	// whole pixels per square, so eight of them always fit inside the frame
	const cell = Math.floor((boardSize - BOARD_BORDER * 2) / 8);

	const [state, setState] = useState<CheckersState>(initialState);
	const [lastMove, setLastMove] = useState<CheckersMove | null>(null);
	// the piece being moved and the squares already stepped on during a multi-capture
	const [path, setPath] = useState<number[]>([]);
	const [opponentReady, setOpponentReady] = useState(false);
	const [opponentName, setOpponentName] = useState("Opponent");
	const [remoteResult, setRemoteResult] = useState<string | null>(null);
	const [hint, setHint] = useState<CheckersMove | null>(null);
	const ratingSubmittedRef = useRef<string | null>(null);
	const [ratingLine, setRatingLine] = useState<string | null>(null);
	const { difficulty, setDifficulty, vsBot, setVsBot } = useBotSettings("checkers");

	const result = useMemo(() => gameResult(state), [state]);
	const moves = useMemo(() => (result ? [] : legalMoves(state.board, state.turn)), [state, result]);
	const gameFinished = Boolean(result) || Boolean(remoteResult);

	const stateRef = useRef(state);
	useEffect(() => {
		stateRef.current = state;
	}, [state]);

	// Every new move (ours, the computer's or the opponent's) is shown sliding; a synced position just appears.
	const sfx = useGameSfx();
	const [animation, setAnimation] = useState<MoveAnimation | null>(null);
	const animationRef = useRef(animation);
	animationRef.current = animation;
	const shownBoard = useRef<CheckersBoard>(state.board);
	const animationId = useRef(0);
	useLayoutEffect(() => {
		const before = shownBoard.current;
		shownBoard.current = state.board;
		const last = lastMove?.path[lastMove.path.length - 1];
		const moved = last === undefined ? null : state.board[last];
		const started = lastMove ? before[lastMove.path[0]] : null;
		if (!lastMove || !moved || !started) {
			setAnimation(null);
			return;
		}
		setAnimation({
			id: ++animationId.current,
			move: lastMove,
			piece: started,
			crowned: !isKing(started) && isKing(moved),
			taken: lastMove.captures.flatMap((square) => {
				const piece = before[square];
				return piece ? [{ square, piece }] : [];
			}),
		});
		// the board and the move arrive together
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [lastMove]);
	const onLeg = useCallback((leg: number) => {
		const current = animationRef.current;
		if (!current) return;
		const captured = leg < current.move.captures.length;
		sfx(captured ? "checkersCapture" : "chessMove");
		buzz(captured ? "medium" : "light");
	}, [sfx]);
	const onAnimationDone = useCallback(() => {
		if (animationRef.current?.crowned) sfx("chessPromote");
		setAnimation(null);
	}, [sfx]);

	const handleEvent = useCallback((event: string, payload: any, senderRole?: OnlineRole) => {
		if (event === "system_joined" && senderRole) {
			setOpponentReady(true);
			setOpponentName(normalizeStoredPlayerName(payload?.playerName || roleLabel(senderRole)));
			// the host brings the newcomer up to date (or starts a fresh game after a finished one)
			if (roomRef.current.role === "player1") {
				const finished = Boolean(gameResult(stateRef.current));
				const next = finished ? initialState() : stateRef.current;
				if (finished) {
					setState(next);
					setLastMove(null);
					setRemoteResult(null);
					ratingSubmittedRef.current = null;
				}
				roomRef.current.send("sync", { state: next });
			}
			return;
		}
		if (event === "system_left" && senderRole && roomRef.current.role) {
			setOpponentName(normalizeStoredPlayerName(payload?.playerName || roleLabel(senderRole)));
			setRemoteResult(t("moregames.leftYouWin"));
			return;
		}
		if ((event === "sync" || event === "move") && isValidState(payload?.state)) {
			setState(payload.state);
			setLastMove(event === "move" && Array.isArray(payload.last?.path) ? payload.last : null);
			setPath([]);
			setOpponentReady(true);
			setRemoteResult(null);
		}
	}, [t]);

	const room = useMiniGameRoom("checkers", handleEvent, playerName);
	const roomRef = useRef({ role: room.role, send: room.send });
	useEffect(() => {
		roomRef.current = { role: room.role, send: room.send };
	}, [room.role, room.send]);

	const reset = () => {
		setLobbyAsked(false);
		const next = initialState();
		setState(next);
		setLastMove(null);
		setPath([]);
		setHint(null);
		setRemoteResult(null);
		ratingSubmittedRef.current = null;
		room.send("sync", { state: next });
	};
	/** Out of the room, back to an empty board: the game that was left is not played on. */
	const leaveGame = (counted: boolean) => {
		if (counted) reportLeftGame({ gameId: "checkers", role: room.role, playerName, opponentName, roomCode: room.roomCode, onRatingChange });
		room.disconnect();
		reset();
	};

	// an accepted invitation from a friend: join their room right away
	useIncomingGameInvite("checkers", (code) => { setVsBot(false); reset(); setOpponentReady(false); room.setRoomCode(code); room.connect("player2", code); });

	const online = room.isConnected && isDuelRole(room.role);
	const botActive = vsBot && !room.role;
	const mySide: Side = online ? sideOfRole(room.role) : "w";
	const askLeave = useLeaveGuard({ live: isDuelRole(room.role) && room.isConnected && opponentReady && !gameFinished, counted: bothSidesMoved(state.board), onLeave: leaveGame });
	const myTurn = online ? state.turn === mySide && opponentReady : botActive ? state.turn === "w" : true;

	const play = (move: CheckersMove) => {
		const next = applyMove(state, move);
		setState(next);
		setLastMove(move);
		setPath([]);
		setHint(null);
		room.send("move", { state: next, last: move });
	};

	// The computer answers as black after a short pause.
	useEffect(() => {
		if (!botActive || state.turn !== "b" || result) return;
		const timer = setTimeout(() => {
			const move = chooseCheckersMove(state, difficulty);
			if (move) {
				setState(applyMove(state, move));
				setLastMove(move);
			}
		}, 500);
		return () => clearTimeout(timer);
	}, [botActive, state, result, difficulty]);

	// Moves that still fit what the player has tapped so far.
	const candidates = useMemo(
		() => moves.filter((move) => path.every((square, index) => move.path[index] === square)),
		[moves, path],
	);
	const movable = useMemo(() => new Set(moves.map((move) => move.path[0])), [moves]);
	const targets = useMemo(
		() => new Set(path.length > 0 ? candidates.map((move) => move.path[path.length]).filter((square) => square !== undefined) : []),
		[candidates, path],
	);

	const tap = (square: number) => {
		if (gameFinished || !myTurn) return;
		if (room.role && !room.isConnected) return;
		const piece = state.board[square];
		// picking (or switching to) one of the pieces that can move
		if (piece && sideOf(piece) === state.turn && movable.has(square) && (path.length <= 1 || !targets.has(square))) {
			if (path[0] !== square) sfx("chessSelect");
			setPath(path[0] === square ? [] : [square]);
			return;
		}
		if (!targets.has(square)) return;
		const nextPath = [...path, square];
		const remaining = candidates.filter((move) => move.path[nextPath.length - 1] === square);
		const done = remaining.find((move) => move.path.length === nextPath.length);
		// a whole move is chosen when it ends here and no longer capture goes on from this square
		if (done && remaining.every((move) => move.path.length === nextPath.length)) play(done);
		else setPath(nextPath);
	};

	const showHint = () => {
		const move = chooseCheckersMove(state, "hard");
		if (move) setHint(move);
	};

	// Count the outcome for achievements once per finished game.
	const outcomeRecordedRef = useRef<string | null>(null);
	useEffect(() => {
		if (!online && !botActive) return;
		const iWon = Boolean(remoteResult) || result === mySide;
		const iLost = !remoteResult && Boolean(result) && result !== "draw" && result !== mySide;
		const drawn = !remoteResult && result === "draw";
		if (!iWon && !iLost && !drawn) {
			outcomeRecordedRef.current = null;
			return;
		}
		const key = `${room.roomCode}:${state.board.join("")}:${remoteResult ?? ""}`;
		if (outcomeRecordedRef.current === key) return;
		outcomeRecordedRef.current = key;
		if (iWon) recordMoreGameWin("checkers", { vsBot: botActive, difficulty });
		else recordGameOutcome("checkers", iLost ? "loss" : "draw", { vsBot: botActive });
	}, [botActive, difficulty, mySide, online, remoteResult, result, room.roomCode, state.board]);

	useEffect(() => {
		if (!online) return;
		if (!result && !remoteResult) return;
		const matchResult: "player1" | "player2" | "draw" = remoteResult
			? (room.role as "player1" | "player2")
			: result === "draw" ? "draw" : result === "w" ? "player1" : "player2";
		const resultKey = `${room.roomCode}:${matchResult}:${remoteResult || result}`;
		if (ratingSubmittedRef.current === resultKey) return;
		// Every player reports the game; the server changes ratings on the loser's report (a draw needs both).
		ratingSubmittedRef.current = resultKey;
		void submitMoreGameMatchResult({
			gameId: "checkers",
			player1Name: room.role === "player1" ? playerName : opponentName,
			player2Name: room.role === "player2" ? playerName : opponentName,
			result: matchResult,
			roomCode: room.roomCode,
			metadata: {},
		}).then((rows) => { setRatingLine(ratingLineOf(rows, playerName)); onRatingChange(); });
	}, [onRatingChange, online, opponentName, playerName, remoteResult, result, room.role, room.roomCode]);

	const outcome = remoteResult ? "win" : result === "draw" ? "draw" : result ? ((online || botActive) && result !== mySide ? "loss" : "win") : null;
	useOutcomeSound(outcome, `${room.roomCode}:${state.board.join("")}`);

	// a rating line belongs to the game it came with
	useEffect(() => { if (!outcome) setRatingLine(null); }, [outcome]);

	const mustCapture = !gameFinished && myTurn && moves.length > 0 && moves[0].captures.length > 0;
	const status = remoteResult
		|| (result === "draw" ? t("moregames.draw")
			: result ? ((online || botActive) ? t(result === mySide ? "checkers.youWin" : "checkers.youLose") : t(result === "w" ? "checkers.whiteWins" : "checkers.blackWins"))
				: room.role && !opponentReady ? t("moregames.waitingOpponent")
					: room.role && !room.isConnected ? t("moregames.noLink")
					: botActive && state.turn === "b" ? t("bot.thinking")
						: (online || botActive) ? t(myTurn ? "checkers.yourTurn" : "checkers.theirTurn")
							: t(state.turn === "w" ? "checkers.turnWhite" : "checkers.turnBlack"));

	// Two people on one device: once they have started, the lobby gives its place to the board.
	const [lobbyAsked, setLobbyAsked] = useState(false);
	const localDuo = !vsBot && !room.role && (lastMove !== null) && !lobbyAsked;

	if (room.role && !opponentReady) {
		return (
			<View style={[styles.onlineGame, { minHeight: 400, justifyContent: "center" }]}>
				<OnlineRoomControls inviteGame="checkers" inviteHostName={playerName}
					roomCode={room.roomCode}
					setRoomCode={room.setRoomCode}
					role={room.role}
					status={room.status}
					opponentReady={opponentReady}
					onHost={() => { setVsBot(false); reset(); setOpponentReady(false); room.connect("player1"); }}
					onJoin={() => { setVsBot(false); reset(); setOpponentReady(false); room.connect("player2", room.roomCode); }}
					onDisconnect={room.disconnect}
				/>
			</View>
		);
	}

	// black sees the board from its own side
	const flipped = online && mySide === "b";
	const lastSquares = new Set(lastMove?.path ?? []);
	const hintSquares = new Set(hint ? [hint.path[0], hint.path[hint.path.length - 1]] : []);

	return (
		<View style={styles.onlineGame}>
			<Text style={[styles.gameStatus, { color: gameFinished ? currentTheme.accent : currentTheme.textPrimary }]}>{status}</Text>
			{/* always takes its line, so the board does not jump when it shows */}
			<Text style={[local.mustCapture, !mustCapture && { opacity: 0 }]}>{t("checkers.mustCapture")}</Text>
			<View>
			<View style={[local.board, { width: cell * 8 + BOARD_BORDER * 2, height: cell * 8 + BOARD_BORDER * 2, borderWidth: BOARD_BORDER, borderColor: skin.dark }]}>
				{Array.from({ length: 64 }, (_, index) => {
					const square = flipped ? 63 - index : index;
					const dark = isDarkSquare(square);
					const hidden = animation !== null && square === animation.move.path[animation.move.path.length - 1];
					const piece = hidden ? null : state.board[square];
					const selected = path.includes(square);
					const target = targets.has(square);
					const canMove = !gameFinished && myTurn && path.length === 0 && movable.has(square);
					return (
						<Pressable
							key={square}
							testID={`checkers-${square}`}
							onPress={() => tap(square)}
							disabled={!dark}
							style={[
								local.square,
								{ width: cell, height: cell, backgroundColor: dark ? skin.dark : skin.light },
								skin.pixel && pixelTile(dark ? skin.dark : skin.light, cell),
								dark && lastSquares.has(square) && { backgroundColor: "#B98A3E" },
								dark && hintSquares.has(square) && { backgroundColor: "#3F8F4F" },
							]}
						>
							{piece ? (
								<PieceView piece={piece} cell={cell} skin={skin} borderColor={selected ? "#FACC15" : canMove ? "#4ADE80" : undefined} borderWidth={selected || canMove ? 3 : 2} />
							) : selected ? (
								<View style={[local.trail, { width: cell * 0.3, height: cell * 0.3, borderRadius: cell * 0.15 }]} />
							) : null}
							{target ? <View pointerEvents="none" style={[local.targetDot, { width: cell * 0.34, height: cell * 0.34, borderRadius: cell * 0.17 }]} /> : null}
						</Pressable>
					);
				})}
				{animation ? <MoveOverlay skin={skin} key={animation.id} animation={animation} cell={cell} flipped={flipped} onLeg={onLeg} onDone={onAnimationDone} /> : null}
			</View>
			{outcome && !animation ? <GameResultCard outcome={outcome} title={online || botActive ? undefined : status} detail={remoteResult ?? undefined} rating={ratingLine} againLabel={t(room.role ? "moregames.rematch" : "bot.newGame")} onAgain={remoteResult ? undefined : reset} delay={350} /> : null}
			</View>
			<View style={{ flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center", flexWrap: "wrap" }}>
				{room.role && <LeaveGameButton onPress={askLeave} />}
				{(!room.role || gameFinished) && <StylizedButton text={gameFinished ? t(room.role ? "moregames.rematch" : "bot.newGame") : t("moregames.reset")} onClick={reset} backgroundColor={gameFinished ? "#16A34A" : currentTheme.buttonPrimary} style={styles.resetButton} textStyle={styles.smallButtonText} />}
				{!room.role && botActive && <HintButton disabled={gameFinished || state.turn !== "w"} onHint={showHint} />}
				{/* the bot's pieces leave the board, so black has no move and white (the player) wins */}
				{!room.role && botActive && !gameFinished && <AdminWinButton onWin={() => setState((current) => ({ ...current, turn: "b", board: current.board.map((cell) => (cell === "b" || cell === "B" ? null : cell)) }))} />}
			</View>
			{localDuo && <LocalDuoLine onLobby={() => setLobbyAsked(true)} />}
			{!room.role && !localDuo && (
				<BotPanel compact vsBot={vsBot} onVsBotChange={(next) => { setVsBot(next); reset(); }} difficulty={difficulty} onDifficultyChange={(next) => { setDifficulty(next); reset(); }} />
			)}
			<View style={{ alignItems: "center", width: "100%" }}>
				<Collapsible visible={!room.role && !vsBot && !localDuo}>
					<OnlineRoomControls inviteGame="checkers" inviteHostName={playerName}
						roomCode={room.roomCode}
						setRoomCode={room.setRoomCode}
						role={room.role}
						status={room.status}
						opponentReady={opponentReady}
						onHost={() => { setVsBot(false); reset(); setOpponentReady(false); room.connect("player1"); }}
						onJoin={() => { setVsBot(false); reset(); setOpponentReady(false); room.connect("player2", room.roomCode); }}
						onDisconnect={room.disconnect}
					/>
				</Collapsible>
			</View>
		</View>
	);
}

const local = StyleSheet.create({
	board: { flexDirection: "row", flexWrap: "wrap", borderColor: "#5C3A1A", borderRadius: 4, overflow: "hidden" },
	square: { alignItems: "center", justifyContent: "center" },
	piece: { alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.4, shadowRadius: 2, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
	pieceInner: { borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
	trail: { backgroundColor: "rgba(250, 204, 21, 0.6)" },
	targetDot: { position: "absolute", backgroundColor: "rgba(74, 222, 128, 0.75)" },
	mustCapture: { fontFamily: "Silkscreen", fontSize: 10, color: "#F87171", marginTop: -6 },
});
