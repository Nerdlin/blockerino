import ShareRoomButton from "../ShareRoomButton";
import { markOnlineRoom } from "@/constants/OutgoingInvite";
import { useState, useRef, useEffect, useCallback, type ComponentProps } from "react";
import { loadRealtimeBackend, realtime } from "@/constants/RoomSocket";
import { useTheme } from "@/constants/Theme";
import { useLanguage } from "@/constants/Localization";
import { View, Text, Clipboard, TextInput, useWindowDimensions, Pressable } from "react-native";
import PixelLoader from "@/components/PixelLoader";
import StylizedButton, { readableTextColor } from "../StylizedButton";
import { InviteFriendsPanel } from "./InviteFriendsPanel";
import type { InviteGame } from "@/constants/GameInvite";
import type { JoinGame } from "@/constants/JoinLink";
import { cssColors } from "@/constants/Color";
import { gameAlert } from "@/constants/GameDialog";
import { recordGameOutcome } from "@/constants/GameStats";
import { submitMoreGameMatchResult } from "@/constants/Supabase";
import { useMoreGamesBack } from "./MoreGamesBack";
import { type UiGlyphName } from "@/constants/UiGlyphs";
import UiIcon from "@/components/UiIcon";
import { DuelRole, MoreGameCard, MoreGameId, OnlineRole, RatedMoreGameId, RoomStatus } from "./types";
import { styles } from "./styles";

export const DURAK_BET_PRESETS = [100, 1000, 10000, 100000, 1000000, 10000000];
export const DURAK_DECK_SIZES = [24, 36, 52] as const;
export const DURAK_EMOJIS = ["face-happy", "face-sad", "skull", "heart", "coin", "medal", "crown", "gear", "fire", "star", "bomb", "shield", "sword", "diamond", "ghost", "alien"];

// Everyone antes once. The winner receives the full pot, so their net gain is
// (players - 1) * bet: 1v1 @100 -> +100, 6 players @100 -> +500.
export function getDurakPayout(bet: number, playerCount: number): number {
	return Math.max(0, bet * playerCount);
}

export function getDurakNetPrize(bet: number, playerCount: number): number {
	return Math.max(0, getDurakPayout(bet, playerCount) - bet);
}

export function formatCoins(amount: number): string {
	if (amount >= 1000000) return `${amount % 1000000 === 0 ? amount / 1000000 : (amount / 1000000).toFixed(1)}M`;
	if (amount >= 1000) return `${amount % 1000 === 0 ? amount / 1000 : (amount / 1000).toFixed(1)}K`;
	return `${amount}`;
}

export const ONLINE_ROLES: OnlineRole[] = ["player1", "player2", "player3", "player4", "player5", "player6"];
export const EXTRA_COSMETICS_KEY = "EXTRA_GAME_COSMETICS_V1";
export const PLAYER_NAME_KEY = "PLAYER_NAME";
export const DEFAULT_MORE_GAME_PLAYER_NAME = "Player";

export const MORE_GAME_CARDS: MoreGameCard[] = [
	{
		id: "shop",
		title: "Extra Game Shop",
		color: "#FACC15",
		description: "Switch chess pieces, boards, cards, ships, sudoku and mahjong skins.",
		tags: ["skins", "boards", "style"],
	},
	{
		id: "chess",
		title: "Chess",
		color: "#E5E7EB",
		description: "Legal moves, board rotation, checkmate/draw states and skinable boards.",
		tags: ["online", "bot", "rules"],
	},
	{
		id: "durak",
		title: "Durak",
		color: "#F97316",
		description: "Realtime Durak with card faces, throw-in, transfer, cheat mode and 2-6 seats.",
		tags: ["online", "bot", "cards"],
	},
	{
		id: "battleship",
		title: "Sea Battle",
		color: "#38BDF8",
		description: "10x10 duel with movable multi-cell ships, ready checks, hits and sunk fleet wins.",
		tags: ["online", "bot", "10x10"],
	},
	{
		id: "checkers",
		title: "Checkers",
		color: "#A78BFA",
		description: "Russian draughts: compulsory captures, flying kings, a bot and online duels.",
		tags: ["online", "bot", "rules"],
	},
	{
		id: "backgammon",
		title: "Long Backgammon",
		color: "#E0A96D",
		description: "Long backgammon: all fifteen checkers on the head, no hitting, a bot and online duels.",
		tags: ["online", "bot", "rules"],
	},
	{
		id: "tictactoe",
		title: "Tic-Tac-Toe",
		color: "#F472B6",
		description: "Quick local or realtime room-code duel with win and draw sync.",
		tags: ["online", "bot", "quick"],
	},
	{
		id: "sudoku",
		title: "Sudoku",
		color: "#A3E635",
		description: "Polished logic board with highlighting, mistakes, notes and a calmer tile UI.",
		tags: ["solo", "logic", "notes"],
	},
	{
		id: "mahjong",
		title: "Mahjong Match",
		color: "#2DD4BF",
		description: "Layered tile matching with free-tile rules, hints, undo and shuffle.",
		tags: ["solo", "tiles", "layers"],
	},
];

export const RATED_MORE_GAME_IDS: RatedMoreGameId[] = ["chess", "checkers", "backgammon", "durak", "battleship", "tictactoe", "sudoku", "mahjong"];
export const RATED_MORE_GAME_CARDS = MORE_GAME_CARDS.filter((card): card is MoreGameCard & { id: RatedMoreGameId } => card.id !== "shop");
export function normalizeStoredPlayerName(value: string | null | undefined) {
	const name = (value || "").trim().slice(0, 24);
	return name || DEFAULT_MORE_GAME_PLAYER_NAME;
}

export function createRoomCode() {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
	let code = "";
	for (let i = 0; i < 5; i += 1) {
		code += alphabet[Math.floor(Math.random() * alphabet.length)];
	}
	return code;
}

export function getReadableButtonTextColor(backgroundColor: string) {
	// the same WCAG contrast choice as StylizedButton
	return readableTextColor(backgroundColor) ?? "white";
}

export function roleLabel(role: OnlineRole | null) {
	if (!role) return "No seat";
	return `P${ONLINE_ROLES.indexOf(role) + 1}`;
}

export function isDuelRole(role: OnlineRole | null | undefined): role is DuelRole {
	return role === "player1" || role === "player2";
}

export function getDuelOpponent(role: DuelRole): DuelRole {
	return role === "player1" ? "player2" : "player1";
}

export function getActiveDurakRoles(playerCount: number) {
	return ONLINE_ROLES.slice(0, playerCount);
}

export function getNextDurakRole(role: OnlineRole, playerCount: number, hands?: Record<OnlineRole, string[]>, allowEmpty: boolean = false): OnlineRole {
	const roles = getActiveDurakRoles(playerCount);
	const start = roles.indexOf(role);
	for (let offset = 1; offset <= roles.length; offset += 1) {
		const candidate = roles[(start + offset) % roles.length];
		if (allowEmpty || !hands || hands[candidate].length > 0) return candidate;
	}
	return roles[(start + 1) % roles.length];
}

export const SHOT_RESEND_MS = 3000;
export const SHOT_RESEND_LIMIT = 4;
export const PRESENCE_LEAVE_GRACE_MS = 10000;
export const ROOM_JOIN_TIMEOUT_MS = 12000;

export function useMiniGameRoom(gameId: MoreGameId, onEvent: (event: string, payload: any, senderRole?: OnlineRole) => void, playerName: string = DEFAULT_MORE_GAME_PLAYER_NAME, avatarUrl?: string) {
	// Durak and Sea Battle hand out seats: the host seats each guest and ignores everyone else.
	const usesSeats = gameId === 'durak' || gameId === 'battleship';
	// the room server flag may have changed since launch
	useEffect(() => {
		void loadRealtimeBackend();
	}, []);
	const [roomCode, setRoomCode] = useState("");
	const [role, setRole] = useState<OnlineRole | null>(null);
	const [status, setStatus] = useState<RoomStatus>("offline");
	// in an online room the player answers new invites "busy" (see useInviteListener)
	useEffect(() => {
		if (status !== "connected") return;
		markOnlineRoom(1);
		return () => markOnlineRoom(-1);
	}, [status]);
	const channelRef = useRef<any>(null);
	const roleRef = useRef<OnlineRole | null>(null);
	const onEventRef = useRef(onEvent);
	const playerNameRef = useRef(playerName);
	const avatarUrlRef = useRef(avatarUrl);
	const clientIdRef = useRef(createRoomCode());
	const seatsRef = useRef<Record<string, OnlineRole>>({});
	const capacityRef = useRef(2);
	const seatTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const seatConfirmedRef = useRef(false);
	const tableStartedRef = useRef(false);
	const leftKeysRef = useRef<Set<string>>(new Set());
	const presenceTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

	useEffect(() => {
		onEventRef.current = onEvent;
	}, [onEvent]);

	useEffect(() => {
		playerNameRef.current = playerName;
	}, [playerName]);

	useEffect(() => {
		avatarUrlRef.current = avatarUrl;
	}, [avatarUrl]);

	const disconnect = useCallback(() => {
		if (seatTimerRef.current) clearTimeout(seatTimerRef.current);
		presenceTimersRef.current.forEach((timer) => clearTimeout(timer));
		presenceTimersRef.current.clear();
		const channel = channelRef.current;
		const currentRole = roleRef.current;
		const hadSeat = seatConfirmedRef.current;
		seatConfirmedRef.current = false;
		channelRef.current = null;
		setStatus("offline");
		setRole(null);
		roleRef.current = null;

		if (!channel) return;

		const removeChannel = () => {
			realtime.removeChannel(channel);
		};

		if (currentRole && hadSeat) {
			void channel.send({
				type: "broadcast",
				event: "mini_game",
					payload: {
						event: "system_left",
						payload: { role: currentRole, playerName: playerNameRef.current },
						role: currentRole,
						senderId: clientIdRef.current,
					},
			}).then(removeChannel, removeChannel);
			return;
		}

		removeChannel();
	}, []);

	const connect = useCallback((nextRole: OnlineRole, requestedCode?: string, capacity = 2) => {
		const cleanedCode = requestedCode?.trim().toUpperCase() || "";
		if (nextRole !== "player1" && !cleanedCode) {
			setStatus("error");
			return;
		}

		const nextCode = cleanedCode || createRoomCode();
		disconnect();
		setRoomCode(nextCode);
		setRole(nextRole);
		roleRef.current = nextRole;
		setStatus("connecting");
		capacityRef.current = Math.max(2, Math.min(6, capacity));
		seatsRef.current = nextRole === 'player1' ? { [clientIdRef.current]: 'player1' } : {};
		seatConfirmedRef.current = !usesSeats || nextRole === 'player1';
		tableStartedRef.current = false;
		leftKeysRef.current = new Set();

		const channel = realtime.channel(`more-games:${gameId}:${nextCode}`, {
			config: { broadcast: { self: false, ack: true }, presence: { key: clientIdRef.current } },
		});
		const trackPresence = (seat: OnlineRole) => {
			void Promise.resolve(channel.track?.({ role: seat })).catch(() => undefined);
		};
		const presenceKeys = () => Object.keys(typeof channel.presenceState === 'function' ? channel.presenceState() : {});

		channel.on("broadcast", { event: "mini_game" }, ({ payload }: { payload: any }) => {
			if (channelRef.current !== channel || !payload || payload.senderId === clientIdRef.current) return;
			if (usesSeats && payload.event === 'seat_request' && roleRef.current === 'player1') {
				const assigned = seatsRef.current[payload.senderId] || (!tableStartedRef.current ? ONLINE_ROLES.slice(1, capacityRef.current).find(seat => !Object.values(seatsRef.current).includes(seat)) : undefined);
				if (assigned) seatsRef.current[payload.senderId] = assigned;
				void channel.send({ type: 'broadcast', event: 'mini_game', payload: { event: 'seat_assigned', payload: { to: payload.senderId, seat: assigned || null }, role: 'player1', senderId: clientIdRef.current } });
				return;
			}
			if (usesSeats && payload.event === 'seat_assigned' && payload.payload?.to === clientIdRef.current) {
				if (seatTimerRef.current) clearTimeout(seatTimerRef.current);
				const assigned = payload.payload.seat;
				if (!ONLINE_ROLES.includes(assigned) || assigned === 'player1') { setStatus('error'); return; }
				roleRef.current = assigned;
				seatConfirmedRef.current = true;
				setRole(assigned);
				setStatus('connected');
				trackPresence(assigned);
				void channel.send({ type: 'broadcast', event: 'mini_game', payload: { event: 'system_joined', payload: { playerName: playerNameRef.current, avatar: avatarUrlRef.current }, role: assigned, senderId: clientIdRef.current } });
				return;
			}
			if (usesSeats && roleRef.current === 'player1' && seatsRef.current[payload.senderId] !== payload.role) return;
			if (payload.event === 'system_left') leftKeysRef.current.add(payload.senderId);
			if (usesSeats && payload.event === 'system_left') delete seatsRef.current[payload.senderId];
			if (typeof payload.event !== "string" || !payload.payload || typeof payload.payload !== "object" || !ONLINE_ROLES.includes(payload.role)) return;
			onEventRef.current(payload.event, payload.payload, payload.role);
		});

		// A peer that closes the tab or loses the network never sends system_left; presence reports it
		// instead. The grace period keeps a brief socket reconnect from counting as a forfeit.
		channel.on?.("presence", { event: "leave" }, ({ key, leftPresences }: { key?: string; leftPresences?: Array<{ role?: OnlineRole }> }) => {
			if (channelRef.current !== channel || !key || key === clientIdRef.current) return;
			const leftRole = leftPresences?.[0]?.role;
			if (!leftRole || !ONLINE_ROLES.includes(leftRole)) return;
			const timer = setTimeout(() => {
				presenceTimersRef.current.delete(timer);
				if (channelRef.current !== channel || leftKeysRef.current.has(key) || presenceKeys().includes(key)) return;
				leftKeysRef.current.add(key);
				if (usesSeats) delete seatsRef.current[key];
				onEventRef.current("system_left", {}, leftRole);
			}, PRESENCE_LEAVE_GRACE_MS);
			presenceTimersRef.current.add(timer);
		});

		channelRef.current = channel;
		channel.subscribe((nextStatus: string) => {
			if (channelRef.current !== channel) return;
			if (nextStatus === "SUBSCRIBED") {
				if (usesSeats && nextRole !== 'player1') {
					seatTimerRef.current = setTimeout(() => { if (channelRef.current === channel) setStatus('error'); }, 15000);
					void channel.send({ type: 'broadcast', event: 'mini_game', payload: { event: 'seat_request', payload: {}, role: nextRole, senderId: clientIdRef.current } }).catch(() => { if (channelRef.current === channel) setStatus('error'); });
					return;
				}
				setStatus("connected");
				trackPresence(nextRole);
				if (nextRole !== 'player1' && typeof channel.presenceState === 'function') {
					// Nobody else in the channel means the code is wrong or the host is gone.
					seatTimerRef.current = setTimeout(() => {
						if (channelRef.current === channel && presenceKeys().every((key) => key === clientIdRef.current)) setStatus('error');
					}, ROOM_JOIN_TIMEOUT_MS);
				}
				void channel.send({
					type: "broadcast",
					event: "mini_game",
					payload: {
						event: "system_joined",
						payload: { role: nextRole, playerName: playerNameRef.current, avatar: avatarUrlRef.current },
						role: nextRole,
						senderId: clientIdRef.current,
					},
				}).then((result: string) => {
					if (channelRef.current === channel && result !== "ok") setStatus("error");
				}, () => {
					if (channelRef.current === channel) setStatus("error");
				});
			} else if (nextStatus === "CHANNEL_ERROR" || nextStatus === "TIMED_OUT" || nextStatus === "CLOSED") {
				setStatus("error");
			}
		});

		channelRef.current = channel;
	}, [disconnect, gameId]);

	const send = useCallback((event: string, payload: any) => {
		const channel = channelRef.current;
		const currentRole = roleRef.current;
		if (!channel || !currentRole) return;
		if (usesSeats && !seatConfirmedRef.current) return;
		if (gameId === 'durak' && currentRole === 'player1' && event === 'sync') tableStartedRef.current = true;

		void channel.send({
			type: "broadcast",
			event: "mini_game",
			payload: {
				event,
				payload,
				role: currentRole,
				senderId: clientIdRef.current,
			},
		}).then((result: string) => {
			if (channelRef.current === channel && result !== "ok") setStatus("error");
		}, () => {
			if (channelRef.current === channel) setStatus("error");
		});
	}, [gameId]);

	useEffect(() => disconnect, [disconnect]);

	return {
		roomCode,
		setRoomCode,
		role,
		status,
		isConnected: status === "connected",
		connect,
		disconnect,
		send,
	};
}

export function OnlineRoomControls({
	roomCode,
	setRoomCode,
	role,
	status,
	opponentReady,
	playerCount,
	connectedPlayersCount,
	onHost,
	onJoin,
	onDisconnect,
	joinText,
	disabled,
	inviteGame,
	inviteHostName,
	shareGame,
}: {
	roomCode: string;
	setRoomCode: (value: string) => void;
	role: OnlineRole | null;
	status: RoomStatus;
	opponentReady?: boolean;
	playerCount?: number;
	connectedPlayersCount?: number;
	onHost: () => void;
	onJoin: () => void;
	onDisconnect: () => void;
	joinText?: string;
	disabled?: boolean;
	/** With these two a waiting host can invite a friend into the room. */
	inviteGame?: InviteGame;
	inviteHostName?: string;
	/** Only the "share a link" button, for a game whose friend invites work differently (chess). */
	shareGame?: JoinGame;
}) {
	const { currentTheme } = useTheme();
	const { t } = useLanguage();

	const { isMobile } = useIsMobile();

	if (role) {
		const isReady = opponentReady || (playerCount && connectedPlayersCount && connectedPlayersCount >= playerCount);
		if (!isReady) {
			if (role === "player1") {
				return (
					<View style={styles.waitingContainer}>
						<Text style={[styles.waitingTitle, { color: currentTheme.textPrimary }]}>{t("mp.roomCreated")}</Text>
						<Text style={[styles.waitingSub, { color: currentTheme.textSecondary }]}>{t("mp.shareCode")}</Text>
	
						<View style={[styles.codeDisplayContainer, isMobile && { width: '95%' }]}>
							<Text style={[styles.codeText, { color: currentTheme.accent }, isMobile && { fontSize: 24 }]} adjustsFontSizeToFit numberOfLines={1}>{roomCode}</Text>
							<StylizedButton text={t("mp.copy")} onClick={() => Clipboard.setString(roomCode)} backgroundColor={currentTheme.buttonPrimary} style={{ width: 100 }} />
						</View>
						{(shareGame ?? inviteGame) && roomCode ? <ShareRoomButton game={(shareGame ?? inviteGame)!} code={roomCode} /> : null}
	
						<Text style={[styles.waitingStatus, { color: currentTheme.textSecondary }]}>
							{playerCount && connectedPlayersCount ? t("mp.waitingPlayers", { n: connectedPlayersCount, max: playerCount }) : t("mp.waitingFriend")}
						</Text>
						<PixelLoader size="large" color={currentTheme.accent} style={{ marginVertical: 20 }} />
						{inviteGame && roomCode ? <InviteFriendsPanel game={inviteGame} roomCode={roomCode} hostName={inviteHostName || "Player"} /> : null}
	
						<StylizedButton text={t("mp.cancel")} onClick={onDisconnect} backgroundColor={cssColors.spaceGray} />
					</View>
				);
			} else {
				return (
					<View style={styles.waitingContainer}>
						<Text style={[styles.waitingTitle, { color: currentTheme.textPrimary }]}>{status === "error" ? t("mp.connectionError") : t("mp.connecting")}</Text>
						{status !== "error" && <PixelLoader size="large" color={currentTheme.accent} style={{ marginVertical: 30 }} />}
						<StylizedButton text={t("mp.cancel")} onClick={onDisconnect} backgroundColor={cssColors.spaceGray} />
					</View>
				);
			}
		}
	}

	// In a room with everyone there: one line, so the board keeps the screen.
	if (role) {
		return (
			<View style={styles.roomLine} testID="room-line">
				<Text style={[styles.roomMeta, { color: status === "error" ? "#F87171" : currentTheme.textSecondary }]} numberOfLines={1}>
					{status === "connected" ? t("moregames.inRoom") : t("moregames.noLink")}
				</Text>
				<Pressable onPress={() => Clipboard.setString(roomCode)} accessibilityRole="button" accessibilityLabel={t("mp.copy")} style={styles.roomCodeChip} hitSlop={6}>
					<Text style={[styles.roomCodeText, { color: currentTheme.accent }]}>{roomCode} ⧉</Text>
				</Pressable>
				<StylizedButton text={t("common.leave")} onClick={onDisconnect} backgroundColor={cssColors.spaceGray} style={styles.leaveRoomButton} textStyle={styles.tinyButtonText} />
			</View>
		);
	}

	return (
		<View style={styles.roomPanel}>
			<View style={styles.roomRow}>
				<StylizedButton text={t("common.host")} onClick={onHost} backgroundColor={disabled ? '#555' : currentTheme.buttonPrimary} style={styles.roomButton} textStyle={styles.smallButtonText} disabled={disabled} />
				<TextInput
					value={roomCode}
					onChangeText={(value) => setRoomCode(value.toUpperCase())}
					placeholder={t("moregames.codePlaceholder")}
					placeholderTextColor={currentTheme.textSecondary}
					autoCapitalize="characters"
					maxLength={5}
					style={[styles.roomInput, { color: currentTheme.textPrimary, borderColor: currentTheme.gridBorder }, disabled && { opacity: 0.5 }]}
					editable={!disabled}
				/>
				<StylizedButton text={joinText ?? t("common.join")} onClick={onJoin} backgroundColor={disabled ? '#555' : currentTheme.buttonSecondary} style={styles.roomButton} textStyle={styles.smallButtonText} disabled={disabled} />
			</View>
			<View style={styles.roomMetaRow}>
				<Text style={[styles.roomMeta, { color: currentTheme.textSecondary }]}>
					{t("moregames.createOrJoin")}
				</Text>
			</View>
		</View>
	);
}

/** In place of the lobby while two people play on one device: says so and offers the way back to the rooms. */
export function LocalDuoLine({ onLobby }: { onLobby: () => void }) {
	const { currentTheme } = useTheme();
	const { t } = useLanguage();
	return (
		<View style={styles.roomLine}>
			<Text style={[styles.roomMeta, { color: currentTheme.textSecondary }]} numberOfLines={1}>{t("moregames.localDuo")}</Text>
			<StylizedButton text={t("moregames.toRooms")} onClick={onLobby} backgroundColor={cssColors.spaceGray} style={styles.leaveRoomButton} textStyle={styles.tinyButtonText} />
		</View>
	);
}

/**
 * Leaving a game with somebody online. While it is on (`live`), every way out asks first: the button of the board, the
 * header's Back, the Android back key and Escape. `onLeave` hears whether the exit counts as a loss: only an exit the
 * player confirmed, from a game both sides had begun (`counted`). A lost connection or a closed app never counts.
 * Returns the question, for the button. `claimBack` keeps the header's Back here when no game is on, too.
 */
export function useLeaveGuard({ live, counted, onLeave, body, claimBack = live }: { live: boolean; counted: boolean; onLeave: (counted: boolean) => void; body?: string; claimBack?: boolean }): () => void {
	const { t } = useLanguage();
	const latest = useRef({ live, counted, onLeave });
	latest.current = { live, counted, onLeave };
	const ask = () => {
		if (!live) return onLeave(false);
		gameAlert(t("moregames.leaveTitle"), body ?? t(counted ? "moregames.leaveBody" : "moregames.leaveEarly"), [
			{ text: t("moregames.stay"), style: "cancel" },
			// the game may have ended while the window was open: then there is nothing left to lose
			{ text: t("common.leave"), style: "destructive", onPress: () => latest.current.onLeave(counted && latest.current.live) },
		]);
	};
	useMoreGamesBack(ask, claimBack);
	return ask;
}

/** The leaver's own report of the game they walked out of: the server moves the ratings on the loser's word. */
export function reportLeftGame({ gameId, role, playerName, opponentName, roomCode, onRatingChange }: { gameId: "checkers" | "tictactoe" | "backgammon" | "battleship"; role: OnlineRole | null; playerName: string; opponentName: string; roomCode: string; onRatingChange: () => void }): void {
	if (!isDuelRole(role)) return;
	recordGameOutcome(gameId, "loss", { vsBot: false });
	void submitMoreGameMatchResult({
		gameId,
		player1Name: role === "player1" ? playerName : opponentName,
		player2Name: role === "player2" ? playerName : opponentName,
		result: getDuelOpponent(role),
		roomCode,
		metadata: { source: "forfeit" },
	}).then(() => onRatingChange());
}

/**
 * The way out of a game with somebody online, among the buttons of the board: with both players there the room needs no
 * panel under the board. It stands where a solo game has "Reset", which online would wipe the other player's game too.
 */
export function LeaveGameButton({ onPress, style }: { onPress: () => void; style?: ComponentProps<typeof StylizedButton>["style"] }) {
	const { t } = useLanguage();
	return <StylizedButton text={t("common.leave")} onClick={onPress} backgroundColor={cssColors.spaceGray} style={style ?? styles.resetButton} textStyle={styles.smallButtonText} />;
}

export function useIsMobile() {
	const { width } = useWindowDimensions();
	return { isMobile: width <= 768 };
}

export function SegmentButton<T extends string>({
	value,
	selected,
	label,
	onPress,
	accent,
}: {
	value: T;
	selected: T;
	label: string;
	onPress: (value: T) => void;
	accent: string;
}) {
	const { currentTheme } = useTheme();
	const active = value === selected;
	return (
		<Pressable
			onPress={() => onPress(value)}
			style={[
				styles.segmentButton,
				{
					borderColor: active ? accent : currentTheme.gridBorder,
					backgroundColor: active ? accent : "rgba(255,255,255,0.06)",
				},
			]}
		>
			<Text style={[styles.segmentText, { color: active ? getReadableButtonTextColor(accent) : currentTheme.textPrimary }]}>{label}</Text>
		</Pressable>
	);
}

export function RuleToggle({ label, active, onPress, accent }: { label: string; active: boolean; onPress: () => void; accent: string }) {
	const { currentTheme } = useTheme();
	return (
		<Pressable
			onPress={onPress}
			style={[
				styles.segmentButton,
				{
					borderColor: active ? accent : currentTheme.gridBorder,
					backgroundColor: active ? accent : "rgba(255,255,255,0.06)",
				},
			]}
		>
			<Text style={[styles.segmentText, { color: active ? getReadableButtonTextColor(accent) : currentTheme.textPrimary }]}>{label}</Text>
		</Pressable>
	);
}
export function DurakModeToggleColumn({
	topLabel, topIcon, topActive, onTopPress,
	bottomLabel, bottomIcon, bottomActive, onBottomPress
}: {
	topLabel: string; topIcon: UiGlyphName; topActive: boolean; onTopPress: () => void;
	bottomLabel: string; bottomIcon: UiGlyphName; bottomActive: boolean; onBottomPress: () => void;
}) {
	return (
		<View style={styles.durakModeColumn}>
			<Pressable style={[styles.durakModeCell, topActive && styles.durakModeCellActive, { borderBottomWidth: 1, borderColor: "rgba(255,255,255,0.2)" }]} onPress={onTopPress}>
				<View style={styles.durakModeIcon}><UiIcon name={topIcon} size={36} /></View>
				<Text style={[styles.durakModeLabel, topActive && styles.durakModeLabelActive]}>{topLabel}</Text>
				{topActive && <View style={styles.durakModeCheck}><Text style={styles.durakModeCheckText}>✓</Text></View>}
			</Pressable>
			<Pressable style={[styles.durakModeCell, bottomActive && styles.durakModeCellActive]} onPress={onBottomPress}>
				<View style={styles.durakModeIcon}><UiIcon name={bottomIcon} size={36} /></View>
				<Text style={[styles.durakModeLabel, bottomActive && styles.durakModeLabelActive]}>{bottomLabel}</Text>
				{bottomActive && <View style={styles.durakModeCheck}><Text style={styles.durakModeCheckText}>✓</Text></View>}
			</Pressable>
		</View>
	);
}