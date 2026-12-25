import { AdminWinButton } from "./AdminWinButton";
import PixelAnim from "@/components/PixelAnim";
import Svg, { Path } from "react-native-svg";
import { useTheme } from "@/constants/Theme";
import { useWindowDimensions, View, Animated, LayoutAnimation, Text, ScrollView, Image, Pressable, PanResponder, Platform } from "react-native";
import { useLanguage } from "@/constants/Localization";
import { useShopState, loadShopState } from "@/constants/Shop";
import { useAccountIdentity } from "@/hooks/useAccountIdentity";
import { useRef, useState, useCallback, useEffect, useLayoutEffect, useMemo, forwardRef } from "react";
import { durakReport, durakPayAnte, getPlayerProfileData, submitMoreGameMatchResult } from "@/constants/Supabase";
import UiIcon from "@/components/UiIcon";
import PixelIcon from "@/components/PixelIcon";
import StylizedButton from "../StylizedButton";
import Collapsible from "../Collapsible";
import { cssColors } from "@/constants/Color";
import { useUiScale } from "../SimplePopupView";
import Slider from "@react-native-community/slider";
import { recordMoreGameWin } from "@/constants/Achievements";
import { recordGameOutcome } from "@/constants/GameStats";
import { DurakBotView, chooseDurakAction, DURAK_CATCH_CHANCE } from "@/constants/bots/DurakBot";
import { BotPanel, useBotSettings } from "./BotPanel";
import { DurakBout, DurakState, DurakVariant, OnlineRole } from "./types";
import { DURAK_DECK_SIZES, DURAK_EMOJIS, DurakModeToggleColumn, OnlineRoomControls, SegmentButton, createRoomCode, formatCoins, getActiveDurakRoles, getDurakNetPrize, getNextDurakRole, normalizeStoredPlayerName, roleLabel, useLeaveGuard, useMiniGameRoom } from "./shared";
import { CARD_SKINS, ExtraGameCosmetics, tone } from "./cosmetics";
import { styles } from "./styles";
import { measureScreenRect } from "./BattleshipGame";
import { GameResultCard } from "./GameResultCard";
import { useIncomingGameInvite } from "@/constants/GameInvite";
import { DURAK_FLIGHT_MS, DurakFlight, DurakFlightLayer, DurakFlightLayerHandle } from "./DurakFlights";
import { useGameSfx, useOutcomeSound } from "./feedback";
import type { SoundType } from "@/constants/Sound";

/** What one change of the table shows: the cards in the air, when each lands, and the sounds to go with it. */
interface DurakFlightPlan {
	id: number;
	flights: Omit<DurakFlight, "id">[];
	/** The player's own new cards and when (ms from now) each lands in the hand. */
	myArrivals: Record<string, number>;
	/** For every seat, when (ms from now) each card bound for it lands. */
	roleArrivals: Partial<Record<OnlineRole, number[]>>;
	sounds: { sound: SoundType; delay: number }[];
}

const EMPTY_FLIGHT_PLAN: DurakFlightPlan = { id: 0, flights: [], myArrivals: {}, roleArrivals: {}, sounds: [] };

/**
 * Plans the card flights for a change of state: the deal from the deck, the sweep to the discard pile and the pick-up
 * by the defender. It is derived from how the state changed, so it plays the same for the bot, the host and the guest.
 */
export function planDurakFlights(prev: DurakState | null, state: DurakState | null, seat: OnlineRole | null, size: { width: number; height: number }, id: number): DurakFlightPlan {
	const plan: DurakFlightPlan = { id, flights: [], myArrivals: {}, roleArrivals: {}, sounds: [] };
	if (!state || state.cancelled) return plan;
	const { width, height } = size;
	const roles = getActiveDurakRoles(state.playerCount);
	const deckAt = { x: 44, y: 226 };
	const centerAt = { x: width / 2, y: height * 0.45 };
	const anchor = (role: OnlineRole) => {
		if (role === seat) return { x: width / 2, y: height - 34 - 56 };
		const i = Math.max(0, roles.indexOf(role));
		return { x: width / 2 + (i - (roles.length - 1) / 2) * Math.min(110, width / roles.length), y: height * 0.19 };
	};
	const land = (role: OnlineRole, delay: number, card?: string) => {
		(plan.roleArrivals[role] ??= []).push(delay + DURAK_FLIGHT_MS);
		if (card && role === seat) plan.myArrivals[card] = delay + DURAK_FLIGHT_MS;
	};
	const add = (card: string, from: { x: number; y: number }, to: { x: number; y: number }, delay: number, fade = false, spin = 0) => {
		if (plan.flights.length < 24) plan.flights.push({ card, from, to, delay, fade, spin });
	};
	const fresh = !prev || prev.tableId !== state.tableId || (!!prev.winner && !state.winner);
	if (fresh) {
		// the opening deal, round by round
		let n = 0;
		for (let round = 0; round < 6; round++) {
			for (const role of roles) {
				const card = state.hands[role][round];
				if (!card) continue;
				const delay = n++ * 70;
				add("back", deckAt, anchor(role), delay);
				land(role, delay, card);
				plan.sounds.push({ sound: "cardDeal", delay });
			}
		}
		return plan;
	}
	const prevTable = getTableCards(prev.table);
	const nowTable = getTableCards(state.table);
	const tableCleared = prev.table.length > 0 && state.table.length === 0;
	const tookCards = tableCleared && state.discardCount === prev.discardCount;
	if (nowTable.length > prevTable.length) plan.sounds.push({ sound: "cardPlay", delay: 0 });
	if (tableCleared && !tookCards) {
		prevTable.forEach((card, i) => add(card, centerAt, { x: width + 50, y: centerAt.y - 40 }, i * 60, true, 25 + i * 8));
		plan.sounds.push({ sound: "cardSweep", delay: 0 });
	} else if (tookCards) {
		const to = anchor(prev.defender);
		prevTable.forEach((card, i) => {
			add(prev.defender === seat ? card : "back", centerAt, to, i * 60, true, -10 + i * 6);
			land(prev.defender, i * 60, card);
		});
		plan.sounds.push({ sound: "cardTake", delay: 0 });
	}
	let n = tableCleared ? prevTable.length : 0;
	for (const role of roles) {
		const taken = tookCards && role === prev.defender ? prevTable : [];
		const drawn = state.hands[role].filter((card) => !prev.hands[role].includes(card) && !taken.includes(card));
		if (drawn.length > 0 && state.deck.length < prev.deck.length) {
			for (const card of drawn) {
				const delay = 250 + n++ * 80;
				add("back", deckAt, anchor(role), delay);
				land(role, delay, card);
				plan.sounds.push({ sound: "cardDeal", delay });
			}
		}
	}
	return plan;
}

/** A seat's card count that goes up as the dealt cards land, without re-rendering the table for every card. */
function DealtCount({ count, landings, planId, style }: { count: number; landings?: number[]; planId: number; style: object }) {
	const [pending, setPending] = useState(0);
	useLayoutEffect(() => {
		const times = landings ?? [];
		setPending(times.length);
		const timers = times.map((ms) => setTimeout(() => setPending((current) => Math.max(0, current - 1)), ms));
		return () => timers.forEach(clearTimeout);
		// one countdown per plan
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [planId]);
	return <Text style={style}>{Math.max(0, count - pending)}</Text>;
}

// Full rank ordering so cardRankValue stays correct for every deck size.
export const DURAK_RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
export const DURAK_SUITS = ["C", "D", "H", "S"];

// Each deck keeps the highest ranks: 24 -> 9..A, 36 -> 6..A, 52 -> 2..A.
export function getDurakRanksForDeck(deckSize: number): string[] {
	const ranksPerSuit = deckSize / DURAK_SUITS.length;
	return DURAK_RANKS.slice(DURAK_RANKS.length - ranksPerSuit);
}
// Suits are drawn as 7x7 pixel art so they match the game's look instead of the platform's emoji glyphs.
export const SUIT_PIXELS: Record<string, string[]> = {
	S: ["...#...", "..###..", ".#####.", "#######", "#######", "...#...", "..###.."],
	C: ["..###..", "..###..", "#######", "#######", "##.#.##", "...#...", "..###.."],
	H: [".##.##.", "#######", "#######", "#######", ".#####.", "..###..", "...#..."],
	D: ["...#...", "..###..", ".#####.", "#######", ".#####.", "..###..", "...#..."],
};

export function DurakSuitIcon({ suit, size, color }: { suit: string; size: number; color: string }) {
	const rows = SUIT_PIXELS[suit];
	if (!rows) return null;
	let d = "";
	rows.forEach((row, y) => {
		for (let x = 0; x < row.length; x += 1) if (row[x] === "#") d += `M${x} ${y}h1v1h-1z`;
	});
	return (
		<Svg width={size} height={size} viewBox="0 0 7 7">
			<Path d={d} fill={color} />
		</Svg>
	);
}

export function createDurakDeck(deckSize: number = 36) {
	const ranks = getDurakRanksForDeck(deckSize);
	return DURAK_SUITS.flatMap((suit) => ranks.map((rank) => `${rank}${suit}`)).sort(() => Math.random() - 0.5);
}

export function createEmptyHands(): Record<OnlineRole, string[]> {
	return {
		player1: [],
		player2: [],
		player3: [],
		player4: [],
		player5: [],
		player6: [],
	};
}

export function createDurakState(playerCount: number, variants: DurakVariant[], deckSize: number = 36, bet: number = 0): DurakState {
	const deck = createDurakDeck(deckSize);
	const hands = createEmptyHands();
	const roles = getActiveDurakRoles(playerCount);
	for (let cardIndex = 0; cardIndex < 6; cardIndex += 1) {
		roles.forEach((role) => {
			const card = deck.shift();
			if (card) hands[role].push(card);
		});
	}
	const trump = deck[deck.length - 1]?.slice(-1) || "S";
	return {
		deck,
		trump,
		hands,
		table: [],
		attacker: "player1",
		defender: "player2",
		playerCount,
		variants,
		phase: "attack",
		discardCount: 0,
		winner: null,
		message: "Attack with any card.",
		bet,
		deckSize,
		tableId: createRoomCode(),
		bustedCheaters: [],
	};
}

export function cardRank(card: string) {
	return card.slice(0, -1);
}

export function cardRankValue(card: string) {
	return DURAK_RANKS.indexOf(cardRank(card));
}

export function cardSuit(card: string) {
	return card.slice(-1);
}

export function canBeatDurakCard(defense: string, attack: string, trump: string, variants: DurakVariant[] = ["throw_in"], canCheat: boolean = false) {
	if (canCheat) return true;
	if (cardSuit(defense) === cardSuit(attack)) return cardRankValue(defense) > cardRankValue(attack);
	return cardSuit(defense) === trump && cardSuit(attack) !== trump;
}

export function removeCard(cards: string[], card: string) {
	const index = cards.indexOf(card);
	if (index < 0) return cards;
	return [...cards.slice(0, index), ...cards.slice(index + 1)];
}

export function getTableCards(table: DurakBout[]) {
	return table.flatMap((bout) => [bout.attack, bout.defense].filter(Boolean) as string[]);
}

export function canThrowDurakCard(state: DurakState, card: string, role: OnlineRole) {
	const canCheat = state.variants.includes("cheat") && !state.bustedCheaters?.includes(role);
	if (canCheat) return true;
	if (state.table.length === 0) return true;
	const ranks = new Set(getTableCards(state.table).map(cardRank));
	return ranks.has(cardRank(card));
}

/**
 * Who may put attack cards down now. The attacker leads; once a card is on the table "all" lets every other seat that
 * still has cards throw in, "neighbors" the attacker and the defender's other neighbour. The attacker comes first.
 */
export function getDurakThrowers(state: DurakState): OnlineRole[] {
	const seats = getActiveDurakRoles(state.playerCount).filter((role) => role !== state.defender && state.hands[role].length > 0);
	const attackerFirst = [...seats.filter((role) => role === state.attacker), ...seats.filter((role) => role !== state.attacker)];
	if (state.table.length === 0) return attackerFirst.filter((role) => role === state.attacker);
	if (state.variants.includes("all")) return attackerFirst;
	if (!state.variants.includes("neighbors")) return attackerFirst.filter((role) => role === state.attacker);
	const otherNeighbour = getNextDurakRole(state.defender, state.playerCount, state.hands);
	return attackerFirst.filter((role) => role === state.attacker || role === otherNeighbour);
}

/** Win, loss or draw for one seat of a finished table; null for a seat that went out but did not win (3+ players). */
export function getDurakOutcome(state: DurakState, seat: OnlineRole): "win" | "loss" | "draw" | null {
	if (!state.winner || state.cancelled) return null;
	if (state.draw) return "draw";
	if (state.winner === seat) return "win";
	if (state.durak === seat || (state.hands[seat]?.length ?? 0) > 0) return "loss";
	return null;
}

export function getDurakVariantLabel(variant: DurakVariant) {
	if (variant === "throw_in") return "durak.modeThrowIn";
	if (variant === "transfer") return "durak.modeTransfer";
	if (variant === "neighbors") return "durak.modeNeighbors";
	if (variant === "all") return "durak.modeAll";
	if (variant === "cheat") return "durak.modeCheat";
	if (variant === "fair") return "durak.modeFair";
	if (variant === "classic") return "durak.modeClassic";
	return "durak.modeDraw";
}

export function resolveDurakCardTarget(
	table: DurakBout[],
	card: string,
	trump: string,
	variants: DurakVariant[] = ["throw_in"],
	preferredIndex?: number | null,
	canCheat: boolean = false,
) {
	const openIndexes = table
		.map((bout, index) => (!bout.defense ? index : -1))
		.filter((index) => index >= 0);
	if (openIndexes.length === 0) return null;

	const orderedIndexes = preferredIndex !== undefined && preferredIndex !== null
		? [preferredIndex, ...openIndexes.filter((index) => index !== preferredIndex)]
		: openIndexes;
	const transferAllowed = variants.includes("transfer") || variants.includes("cheat");
	const preferredBout = preferredIndex !== undefined && preferredIndex !== null ? table[preferredIndex] : null;

	if (preferredBout && !preferredBout.defense) {
		if (canBeatDurakCard(card, preferredBout.attack, trump, variants, canCheat)) {
			return { index: preferredIndex as number, action: "defend" as const };
		}
		if (transferAllowed && table.every((bout) => !bout.defense) && cardRank(card) === cardRank(preferredBout.attack)) {
			return { index: preferredIndex as number, action: "transfer" as const };
		}
	}

	for (const index of orderedIndexes) {
		const bout = table[index];
		if (!bout || bout.defense) continue;
		if (canBeatDurakCard(card, bout.attack, trump, variants, canCheat)) {
			return { index, action: "defend" as const };
		}
	}

	if (transferAllowed && table.every((bout) => !bout.defense)) {
		for (const index of orderedIndexes) {
			const bout = table[index];
			if (!bout || bout.defense) continue;
			if (cardRank(card) === cardRank(bout.attack)) {
				return { index, action: "transfer" as const };
			}
		}
	}

	return null;
}

export function drawDurakCards(state: DurakState, startRole: OnlineRole) {
	const next: DurakState = {
		...state,
		deck: [...state.deck],
		hands: { ...state.hands },
	};
	const roles = getActiveDurakRoles(next.playerCount);
	const startIndex = roles.indexOf(startRole);
	const drawOrder = [...roles.slice(startIndex), ...roles.slice(0, startIndex)];
	drawOrder.forEach((role) => {
		next.hands[role] = [...next.hands[role]];
		while (next.hands[role].length < 6 && next.deck.length > 0) {
			next.hands[role].push(next.deck.shift()!);
		}
	});
	if (next.deck.length === 0) {
		const finished = roles.filter((role) => next.hands[role].length === 0);
		next.finished = [...(state.finished || []), ...finished.filter(role => !state.finished?.includes(role))];
		if (finished.length >= roles.length - 1) {
			next.winner = next.finished[0];
			// Every seat ran out of cards on the same deal. With "draw" nobody is the durak; in "classic" the last
			// defender is (the attacker's last card went down before the answer), so the attacker wins.
			if (next.finished.length >= roles.length) {
				const lastDefender = state.attacker;
				if (state.variants.includes("classic") && next.finished.includes(lastDefender)) {
					next.durak = lastDefender;
					next.finished = [...next.finished.filter((role) => role !== lastDefender), lastDefender];
					next.winner = next.finished[0];
				} else {
					next.draw = true;
					next.message = "Draw.";
				}
			}
		} else {
			if (!next.hands[next.attacker].length) next.attacker = getNextDurakRole(next.attacker, next.playerCount, next.hands);
			next.defender = getNextDurakRole(next.attacker, next.playerCount, next.hands);
		}
	}
	return next;
}

// The table message travels in the shared game state in English, so every client translates it on display.
const DURAK_MESSAGES: [RegExp, string][] = [
	[/^Attack with any card\.$/, "durak.msg.attackAny"],
	[/^Draw\.$/, "durak.msg.draw"],
	[/^(.+) left\. Game cancelled; bets refunded\.$/, "durak.msg.left"],
	[/^(.+) busted!$/, "durak.msg.busted"],
	[/^(.+) transferred to (.+)\.$/, "durak.msg.transferred"],
	[/^Defended\. Attacker may throw more or pass\.$/, "durak.msg.defended"],
	[/^Defend the next card\.$/, "durak.msg.defendNext"],
	[/^(.+) defends\.$/, "durak.msg.defends"],
	[/^(.+) attacks\.$/, "durak.msg.attacks"],
	[/^(.+) took (\d+) card\(s\)\.$/, "durak.msg.took"],
];

export function localizeDurakMessage(message: string, t: (key: string, vars?: Record<string, string | number>) => string): string {
	for (const [pattern, key] of DURAK_MESSAGES) {
		const match = message.match(pattern);
		if (!match) continue;
		if (key === "durak.msg.took") return t(key, { name: match[1], count: match[2] });
		return t(key, { name: match[1] ?? "", other: match[2] ?? "" });
	}
	return message;
}

export function DurakOnlineGame({ cosmetics, playerName, onRatingChange }: { cosmetics: ExtraGameCosmetics; playerName: string; onRatingChange: () => void }) {
	const { currentTheme } = useTheme();
	const windowSize = useWindowDimensions();
	// on a phone the game is full screen: the table takes what is left under the header and the rules
	const tableHeight = windowSize.width < 600 ? Math.max(440, Math.min(900, windowSize.height - 150)) : Math.max(440, Math.min(600, windowSize.height - 220));
const { t } = useLanguage();
	const { state: shopState, commit } = useShopState();
	const { signedIn: durakSignedIn } = useAccountIdentity();
	const signedInRef = useRef(durakSignedIn);
	signedInRef.current = durakSignedIn;
	const [state, setState] = useState<DurakState | null>(null);
	const [playerCount, setPlayerCount] = useState<"2" | "3" | "4" | "5" | "6">("2");
	const [deckSize, setDeckSize] = useState<number>(36);
	const [bet, setBet] = useState<number>(100);
	const [activeVariants, setActiveVariants] = useState<DurakVariant[]>(["throw_in", "neighbors", "cheat", "classic"]);
	const [opponentReady, setOpponentReady] = useState(false);
	const [playerNames, setPlayerNames] = useState<Partial<Record<OnlineRole, string>>>({});
	const [playerAvatars, setPlayerAvatars] = useState<Partial<Record<OnlineRole, string>>>({});
	const [emotes, setEmotes] = useState<Partial<Record<OnlineRole, { emoji: string; id: number }>>>({});
	const [showEmojis, setShowEmojis] = useState(false);
	const [hoveredCard, setHoveredCard] = useState<number | null>(null);
	const [localHandOrder, setLocalHandOrder] = useState<string[]>([]);
	const [coinResult, setCoinResult] = useState<number | null>(null);
	const [betError, setBetError] = useState<string | null>(null);
	const [showModes, setShowModes] = useState(false);
	// Settings of the table a guest is joining, announced by the host before the deal.
	const [tableInfo, setTableInfo] = useState<{ bet: number; playerCount: number } | null>(null);
	const [restartStatus, setRestartStatus] = useState<'idle' | 'waiting' | 'requested'>('idle');
	const [restartAccepts, setRestartAccepts] = useState<string[]>([]);
	const ratingSubmittedRef = useRef<string | null>(null);
	const pendingStateRef = useRef<DurakState | null>(null);
	const antePaidRef = useRef<Set<string>>(new Set());
	const settledRef = useRef<Set<string>>(new Set());
	const [hoveredDurakTargetIndex, setHoveredDurakTargetIndex] = useState<number | null>(null);
	const boutRefs = useRef<(View | null)[]>([]);
	const boutRects = useRef<Array<{ x: number, y: number, w: number, h: number }>>([]);
	
	const shakeAnim = useRef(new Animated.Value(0)).current;

	const triggerShake = useCallback(() => {
		Animated.sequence([
			Animated.timing(shakeAnim, { toValue: 8, duration: 40, useNativeDriver: true }),
			Animated.timing(shakeAnim, { toValue: -8, duration: 40, useNativeDriver: true }),
			Animated.timing(shakeAnim, { toValue: 8, duration: 40, useNativeDriver: true }),
			Animated.timing(shakeAnim, { toValue: -8, duration: 40, useNativeDriver: true }),
			Animated.timing(shakeAnim, { toValue: 0, duration: 40, useNativeDriver: true })
		]).start();
	}, [shakeAnim]);
	const balanceRef = useRef(shopState.balance);

	useEffect(() => { balanceRef.current = shopState.balance; }, [shopState.balance]);

	// Coins at a betting table are held by the server: show the balance it answers with. While a table waits for
	// the other players' reports the balance is fetched again later (the server settles within about 90 s).
	const applyServerCoins = useCallback((coins: number | null) => {
		if (coins === null) return;
		balanceRef.current = coins;
		void loadShopState().then((latest) => commit({ ...latest, balance: coins }, []));
	}, [commit]);

	const refreshServerCoins = useCallback(() => {
		for (const delay of [8000, 40000, 100000]) {
			setTimeout(() => { void loadShopState().then((latest) => commit(latest, [])); }, delay);
		}
	}, [commit]);

	const reportDurakResult = useCallback(async (tableId: string, result: "win" | "loss" | "draw" | "cancelled") => {
		for (let attempt = 0; attempt < 3; attempt += 1) {
			const outcome = await durakReport(tableId, result);
			if (outcome) {
				applyServerCoins(outcome.coins);
				if (outcome.status === "pending") refreshServerCoins();
				return;
			}
			await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
		}
	}, [applyServerCoins, refreshServerCoins]);

	const showEmote = useCallback((role: OnlineRole, emoji?: string) => {
		if (!emoji) return;
		const id = Date.now() + Math.floor(Math.random() * 1000);
		setEmotes((current) => ({ ...current, [role]: { emoji, id } }));
		setTimeout(() => {
			setEmotes((current) => (current[role]?.id === id ? { ...current, [role]: undefined } : current));
		}, 2600);
	}, []);

	const syncState = (nextState: DurakState) => {
		LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
		setState(nextState);
		roomRef.current?.send("sync", { state: nextState });
	};

	const handleEvent = useCallback((event: string, payload: any, senderRole?: OnlineRole) => {
		if (event === "emoji" && senderRole) {
			showEmote(senderRole, payload?.emoji);
			return;
		}
		if (event === "system_joined" && senderRole) {
			setPlayerNames((current) => ({ ...current, [senderRole]: normalizeStoredPlayerName(payload?.playerName || roleLabel(senderRole)) }));
			if (payload?.avatar) setPlayerAvatars((current) => ({ ...current, [senderRole]: payload.avatar }));
			if (roomRef.current.role && senderRole !== roomRef.current.role) {
				const pending = pendingStateRef.current;
				const table = roomRef.current.role === "player1" && pending ? { bet: pending.bet, playerCount: pending.playerCount } : undefined;
				roomRef.current.send("system_welcome", { playerName, avatar: "", table });
			}
			return;
		}
		if (event === "system_welcome" && senderRole) {
			setPlayerNames((current) => ({ ...current, [senderRole]: normalizeStoredPlayerName(payload?.playerName || roleLabel(senderRole)) }));
			if (payload?.avatar) setPlayerAvatars((current) => ({ ...current, [senderRole]: payload.avatar }));
			const table = payload?.table;
			if (senderRole === "player1" && roomRef.current.role && roomRef.current.role !== "player1" && table && typeof table.bet === "number") {
				setTableInfo({ bet: table.bet, playerCount: Number(table.playerCount) || 0 });
				if (table.bet > 0 && !signedInRef.current) {
					setBetError(t("durak.signInToBet"));
					roomRef.current.disconnect();
				} else if (table.bet > 0 && balanceRef.current < table.bet) {
					// The ante must be paid in full: leave before the deal instead of playing for free.
					setBetError(t("durak.notEnoughTable", { bet: table.bet }));
					roomRef.current.disconnect();
				}
			}
			return;
		}
		if (event === "system_left" && senderRole) {
			const currentRole = roomRef.current.role;
			if (currentRole && senderRole !== currentRole) {
				setPlayerNames((current) => { const next = { ...current }; delete next[senderRole]; return next; });
				if (state && !state.winner && !state.cancelled) setState({ ...state, winner: null, cancelled: true, message: `${roleLabel(senderRole)} left. Game cancelled; bets refunded.` });
				if (!state && senderRole === 'player1') roomRef.current.disconnect();
			}
			return;
		}
		if (event === "sync" && payload.state) {
			if (state?.cancelled && payload.state.tableId === state.tableId) return;
			LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
			setState(payload.state);
			setOpponentReady(true);
			setRestartStatus('idle');
			setRestartAccepts([]);
		}
		if (event === "restart_request" && senderRole) {
			setRestartStatus("requested");
			setRestartAccepts([senderRole]);
		}
		if (event === "restart_accept" && senderRole) {
			setRestartAccepts((prev) => {
				const next = prev.includes(senderRole) ? prev : [...prev, senderRole];
				if (next.length === state?.playerCount && roomRef.current.role === "player1") {
					// All players accepted, player1 starts a new game
					const nextState = createDurakState(state.playerCount, state.variants, state.deckSize, state.bet);
					setState(nextState);
					roomRef.current.send("sync", { state: nextState });
				}
				return next;
			});
		}
		if (event === "restart_decline") {
			roomRef.current.disconnect();
			setState(null);
			setRestartStatus("idle");
			setRestartAccepts([]);
		}
	}, [showEmote, state, t]);

	const room = useMiniGameRoom("durak", handleEvent, playerName);
	// Against the computer there is no room: the player sits at player1 and the other seats are played by the bot.
	const { difficulty: botDifficulty, setDifficulty: setBotDifficulty, vsBot, setVsBot } = useBotSettings("durak");
	const [botMode, setBotMode] = useState(false);
	const seat: OnlineRole | null = botMode ? "player1" : room.role;
	const online = botMode || room.isConnected;
	useEffect(() => {
		if (room.role && room.isConnected) setPlayerNames(current => ({ ...current, [room.role!]: playerName }));
	}, [room.role, room.isConnected, playerName]);
	const roomRef = useRef({ role: room.role, send: room.send, disconnect: room.disconnect });
	useEffect(() => {
		roomRef.current = { role: room.role, send: room.send, disconnect: room.disconnect };
	}, [room.role, room.send, room.disconnect]);

	useEffect(() => {
		if (room.role === "player1" && pendingStateRef.current && !opponentReady) {
			const count = Object.keys(playerNames).length;
			if (count >= Number(playerCount)) {
				const nextState = pendingStateRef.current;
				setState(nextState);
				setOpponentReady(true);
				roomRef.current.send("sync", { state: nextState });
			}
		}
	}, [playerNames, room.role, opponentReady, playerCount]);

	// Ante: each participant pays their bet once per table (host on deal, joiners on sync). The server takes it.
	const antePendingRef = useRef<Set<string>>(new Set());
	useEffect(() => {
		if (!state || !room.role || state.bet <= 0) return;
		const tableId = state.tableId;
		const tableBet = state.bet;
		if (antePaidRef.current.has(tableId) || antePendingRef.current.has(tableId)) return;
		antePendingRef.current.add(tableId);
		void durakPayAnte(tableId, tableBet, state.playerCount).then((result) => {
			antePendingRef.current.delete(tableId);
			if (result && (result.status === "paid" || result.status === "already")) {
				antePaidRef.current.add(tableId);
				applyServerCoins(result.coins);
				return;
			}
			// Not paid: leave before playing for free (not enough coins, signed out, server unreachable, table closed).
			setBetError(
				result?.status === "not_enough_coins" ? t("durak.notEnoughTable", { bet: tableBet })
					: result?.status === "unauthenticated" ? t("durak.signInToBet")
						: t("durak.betUnavailable")
			);
			setState(null);
			roomRef.current.disconnect();
		});
	}, [applyServerCoins, room.role, state, t]);

	useEffect(() => {
		const fetchAvatars = async () => {
			const fetchList = Object.entries(playerNames).filter(([role, name]) => name && playerAvatars[role as OnlineRole] === undefined);
			if (fetchList.length === 0) return;
			const nextAvatars = { ...playerAvatars };
			for (const [role, name] of fetchList) {
				try {
					const data = await getPlayerProfileData(name as string);
					nextAvatars[role as OnlineRole] = data?.avatar_url || "";
				} catch (e) {
					nextAvatars[role as OnlineRole] = "";
				}
			}
			setPlayerAvatars(nextAvatars);
		};
		void fetchAvatars();
	}, [playerNames]);

	const sendEmoji = (emoji: string) => {
		setShowEmojis(false);
		if (!seat) return;
		showEmote(seat, emoji);
		room.send("emoji", { emoji });
	};

	const myHand = seat && state ? state.hands[seat] : [];

	// Sync localHandOrder whenever the actual hand changes (cards drawn/removed)
	useEffect(() => {
		setLocalHandOrder((prev) => {
			if (myHand.length === 0) return [];
			// Keep existing order for cards still in hand, append new cards at end
			const existing = prev.filter(c => myHand.includes(c));
			const newCards = myHand.filter(c => !prev.includes(c));
			return [...existing, ...newCards];
		});
	}, [myHand.join(',')]);

	const orderedHand = localHandOrder.filter(c => myHand.includes(c));
	const handToRender = orderedHand.length === myHand.length ? orderedHand : myHand;

	useEffect(() => {
		setHoveredDurakTargetIndex(null);
	}, [state?.table.length, state?.phase, state?.attacker, state?.defender, state?.winner]);

	const reorderCard = (fromIndex: number, toIndex: number) => {
		if (fromIndex === toIndex) return;
		setLocalHandOrder(prev => {
			const arr = [...prev];
			const [moved] = arr.splice(fromIndex, 1);
			arr.splice(toIndex, 0, moved);
			return arr;
		});
	};

	const allDefended = Boolean(state?.table.length) && state!.table.every((bout) => Boolean(bout.defense));
	const activeRoles = state ? getActiveDurakRoles(state.playerCount) : getActiveDurakRoles(Number(playerCount));
	const toggleVariant = (v: DurakVariant) => {
		if (v === "all" && Number(playerCount) < 4) {
			triggerShake();
			return;
		}
		setActiveVariants((prev) => {
			let next = [...prev];
			if (v === "throw_in") next = next.filter(x => x !== "transfer");
			if (v === "transfer") next = next.filter(x => x !== "throw_in");
			if (v === "neighbors") next = next.filter(x => x !== "all");
			if (v === "all") next = next.filter(x => x !== "neighbors");
			if (v === "cheat") next = next.filter(x => x !== "fair");
			if (v === "fair") next = next.filter(x => x !== "cheat");
			if (v === "classic") next = next.filter(x => x !== "draw");
			if (v === "draw") next = next.filter(x => x !== "classic");
			
			return next.includes(v) ? next : [...next, v];
		});
	};

	const callOutCheat = (boutIndex: number, isDefense: boolean, accuser: OnlineRole | null = seat) => {
		if (!state || !accuser || state.winner || state.cancelled || !state.variants.includes("cheat")) return;
		const bout = state.table[boutIndex];
		if (!bout) return;

		if (isDefense && bout.defense) {
			if (state.defender === accuser) return; // Cannot accuse yourself
			const isLegal = canBeatDurakCard(bout.defense, bout.attack, state.trump, ["throw_in"]);
			if (!isLegal) {
				const next: DurakState = {
					...state,
					hands: { ...state.hands, [state.defender]: [...state.hands[state.defender], bout.defense] },
					table: state.table.map((b, i) => i === boutIndex ? { ...b, defense: null } : b),
					phase: "defend",
					bustedCheaters: [...(state.bustedCheaters || []), state.defender],
					message: `${roleLabel(state.defender)} busted!`,
				};
				syncState(next);
			}
		} else if (!isDefense) {
			if (boutIndex === 0 && state.table.length === 1) return;
			const thrower = bout.by ?? state.attacker;
			if (thrower === accuser) return; // Cannot accuse yourself
			const previousCards = state.table.slice(0, boutIndex).flatMap(b => [b.attack, b.defense]).filter(Boolean) as string[];
			if (previousCards.length === 0) return;
			const validRanks = new Set(previousCards.map(cardRank));
			const isLegal = validRanks.has(cardRank(bout.attack));
			if (!isLegal) {
				const next: DurakState = {
					...state,
					hands: { ...state.hands, [thrower]: [...state.hands[thrower], bout.attack] },
					table: state.table.filter((_, i) => i !== boutIndex),
					bustedCheaters: [...(state.bustedCheaters || []), thrower],
					message: `${roleLabel(thrower)} busted!`,
				};
				syncState(next);
			}
		}
	};

	/** Puts a card on the table; false when it may not go there now (the card then goes back to the hand). */
	const playCard = (card: string, targetIndexOverride?: number, actor: OnlineRole | null = seat): boolean => {
		if (!state || !actor || state.winner || state.cancelled) return false;
		if (!online || !state.hands[actor].includes(card)) return false;
		const mayThrow = actor === state.attacker || (state.table.length > 0 && getDurakThrowers(state).includes(actor));
		if (actor !== state.defender && mayThrow && (state.phase === "attack" || state.phase === "throw" || state.phase === "defend")) {
			if (!canThrowDurakCard(state, card, actor) || state.table.length >= Math.min(6, state.hands[state.defender].length + state.table.filter((bout) => bout.defense).length)) return false;
			const next: DurakState = {
				...state,
				hands: { ...state.hands, [actor]: removeCard(state.hands[actor], card) },
				table: [...state.table, actor === state.attacker ? { attack: card, defense: null } : { attack: card, defense: null, by: actor }],
				phase: "defend",
				message: `${roleLabel(state.defender)} defends.`,
			};
			syncState(next);
			return true;
		}

		if (actor === state.defender && state.phase === "defend") {
			const canCheat = state.variants.includes("cheat") && !state.bustedCheaters?.includes(actor);
			const target = resolveDurakCardTarget(state.table, card, state.trump, state.variants, targetIndexOverride, canCheat);
			if (!target) return false;

			if (target.action === "transfer") {
				const nextDefender = getNextDurakRole(state.defender, state.playerCount, state.hands, true);
				if (state.table.length + 1 > Math.min(6, state.hands[nextDefender].length)) return false;
				const next: DurakState = {
					...state,
					hands: { ...state.hands, [actor]: removeCard(state.hands[actor], card) },
					table: [...state.table, { attack: card, defense: null }],
					attacker: state.defender,
					defender: nextDefender,
					message: `${roleLabel(state.defender)} transferred to ${roleLabel(nextDefender)}.`,
				};
				syncState(next);
				return true;
			}

			const nextTable = state.table.map((bout, index) => index === target.index ? { ...bout, defense: card } : bout);
			const defended = nextTable.every((bout) => bout.defense);
			const next: DurakState = {
				...state,
				hands: { ...state.hands, [actor]: removeCard(state.hands[actor], card) },
				table: nextTable,
				phase: defended ? "throw" : "defend",
				message: defended ? "Defended. Attacker may throw more or pass." : "Defend the next card.",
			};
			syncState(next);
			return true;
		}
		return false;
	};

	const passRound = (actor: OnlineRole | null = seat) => {
		if (!state || state.cancelled || state.winner || !online || !actor || actor !== state.attacker || !allDefended) return;
		const nextAttacker = state.defender;
		const nextDefender = getNextDurakRole(nextAttacker, state.playerCount, state.hands);
		syncState(drawDurakCards({
			...state,
			table: [],
			discardCount: state.discardCount + getTableCards(state.table).length,
			attacker: nextAttacker,
			defender: nextDefender,
			phase: "attack",
			message: `${roleLabel(nextAttacker)} attacks.`,
		}, state.attacker));
	};

	const takeRound = (actor: OnlineRole | null = seat) => {
		if (!state || state.cancelled || state.winner || !online || !actor || actor !== state.defender || state.table.length === 0) return;
		const tableCards = getTableCards(state.table);
		const nextAttacker = getNextDurakRole(state.defender, state.playerCount, state.hands);
		const nextDefender = getNextDurakRole(nextAttacker, state.playerCount, state.hands);
		syncState(drawDurakCards({
			...state,
			hands: { ...state.hands, [state.defender]: [...state.hands[state.defender], ...tableCards] },
			table: [],
			attacker: nextAttacker,
			defender: nextDefender,
			phase: "attack",
			message: `${roleLabel(state.defender)} took ${tableCards.length} card(s).`,
		}, state.attacker));
	};

	const host = () => {
		if (bet > 0 && !durakSignedIn) { setBetError(t("durak.signInToBet")); return; }
		if (bet > 0 && shopState.balance < bet) { setBetError(t("durak.notEnough")); return; }
		setBetError(null);
		setCoinResult(null);
		const nextState = createDurakState(Number(playerCount), activeVariants, deckSize, bet);
		pendingStateRef.current = nextState;
		setState(null);
		setOpponentReady(false);
		setPlayerNames({ player1: playerName });
		ratingSubmittedRef.current = null;
		room.connect("player1", undefined, Number(playerCount));
	};

	const startBotGame = () => {
		// No bet, no rating. The bots play every rule of the table, cheating included.
		const variants = activeVariants;
		const count = Number(playerCount);
		const roles = getActiveDurakRoles(count);
		setBetError(null);
		setCoinResult(null);
		setBotMode(true);
		setPlayerNames(Object.fromEntries(roles.map((role, index) => [role, index === 0 ? playerName : count > 2 ? t("bot.nameN", { n: index }) : t("bot.name")])));
		setPlayerAvatars(Object.fromEntries(roles.map((role) => [role, ""])));
		setOpponentReady(true);
		setState(createDurakState(count, variants, deckSize, 0));
	};

	const leaveBotGame = () => {
		setBotMode(false);
		setState(null);
		setOpponentReady(false);
		setPlayerNames({});
	};

	// Each card the player put down breaking the rules gets one look from the bots (cheating table).
	const botLookedAt = useRef(new Set<string>());
	useEffect(() => {
		if (!botMode || !state || state.winner || state.cancelled) return;
		const human: OnlineRole = "player1";
		const catchChance = DURAK_CATCH_CHANCE[botDifficulty];
		if (state.variants.includes("cheat")) {
			// a card the player covered without beating it, or threw in with a rank that is not on the table
			let caught: { index: number; isDefense: boolean; accuser: OnlineRole } | null = null;
			state.table.forEach((bout, index) => {
				if (caught) return;
				const otherBot = getActiveDurakRoles(state.playerCount).find((role) => role !== human && role !== state.defender) ?? state.attacker;
				if (bout.defense && state.defender === human && !canBeatDurakCard(bout.defense, bout.attack, state.trump)) {
					const key = `${state.tableId}:d:${bout.attack}:${bout.defense}`;
					if (botLookedAt.current.has(key)) return;
					botLookedAt.current.add(key);
					if (Math.random() < catchChance && otherBot !== human) caught = { index, isDefense: true, accuser: otherBot };
				}
				const thrower = bout.by ?? state.attacker;
				if (thrower === human && index > 0) {
					const ranks = new Set(state.table.slice(0, index).flatMap((b) => [b.attack, b.defense]).filter(Boolean).map((card) => cardRank(card as string)));
					if (ranks.has(cardRank(bout.attack))) return;
					const key = `${state.tableId}:a:${bout.attack}`;
					if (botLookedAt.current.has(key)) return;
					botLookedAt.current.add(key);
					if (Math.random() < catchChance) caught = { index, isDefense: false, accuser: state.defender };
				}
			});
			if (caught) {
				const { index, isDefense, accuser } = caught;
				const timer = setTimeout(() => callOutCheat(index, isDefense, accuser), 700);
				return () => clearTimeout(timer);
			}
		}
		const viewFor = (actor: OnlineRole): DurakBotView => {
			const transferTarget = getNextDurakRole(state.defender, state.playerCount, state.hands, true);
			return {
				hand: state.hands[actor],
				table: state.table,
				trump: state.trump,
				deckCount: state.deck.length,
				isAttacker: actor !== state.defender,
				isDefender: actor === state.defender,
				defenderHandSize: state.hands[state.defender].length,
				canTransfer: state.variants.includes("transfer"),
				transferTargetHandSize: state.hands[transferTarget].length,
				canCheat: state.variants.includes("cheat") && !state.bustedCheaters?.includes(actor),
			};
		};
		const open = state.table.some((bout) => !bout.defense);
		const timer = setTimeout(() => {
			if (open) {
				// whoever has to answer an open attack acts
				if (state.defender === human) return;
				const action = chooseDurakAction(viewFor(state.defender), botDifficulty);
				if (action.type === "defend" || action.type === "transfer") playCard(action.card, action.index, state.defender);
				else if (action.type === "take") takeRound(state.defender);
				return;
			}
			// the attacker leads; on a covered table every bot that may throw in gets a turn, then the attacker passes
			const throwers = state.table.length === 0 ? [state.attacker] : getDurakThrowers(state);
			for (const thrower of throwers) {
				if (thrower === human) continue;
				const action = chooseDurakAction(viewFor(thrower), botDifficulty);
				if (action.type === "attack" && playCard(action.card, undefined, thrower)) return;
			}
			if (state.attacker !== human && state.table.length > 0) passRound(state.attacker);
		}, 900);
		return () => clearTimeout(timer);
	}, [botMode, state, botDifficulty]);

	// Count the win for achievements once per finished table.
	const winRecordedRef = useRef<string | null>(null);
	useEffect(() => {
		if (!state?.winner || state.cancelled || !seat) return;
		if (!botMode && !room.isConnected) return;
		if (winRecordedRef.current === state.tableId) return;
		// The durak is whoever is left holding cards; the first one out wins, the others in between are not counted.
		const outcome = getDurakOutcome(state, seat);
		winRecordedRef.current = state.tableId;
		if (!outcome) return;
		if (outcome === "win") recordMoreGameWin("durak", { vsBot: botMode, difficulty: botDifficulty });
		else recordGameOutcome("durak", outcome, { vsBot: botMode });
	}, [botDifficulty, botMode, room.isConnected, seat, state]);

	const join = () => joinRoom(room.roomCode);
	const joinRoom = (code: string) => {
		// The table bet is set by the host; it is checked when the host announces it.
		setBotMode(false);
		setBetError(null);
		setCoinResult(null);
		setTableInfo(null);
		setState(null);
		setOpponentReady(false);
		setPlayerNames({});
		ratingSubmittedRef.current = null;
		room.setRoomCode(code);
		room.connect('player2', code);
	};
	// an accepted invitation from a friend: join their table right away
	useIncomingGameInvite("durak", joinRoom);

	useEffect(() => {
		if (state?.cancelled && room.role) {
			const refundKey = `${state.tableId}:refund`;
			if (antePaidRef.current.has(state.tableId) && !settledRef.current.has(refundKey)) {
				settledRef.current.add(refundKey);
				setCoinResult(0);
				void reportDurakResult(state.tableId, "cancelled");
			}
			return;
		}
		if (!state?.winner || !room.isConnected || !room.role) return;

		// Settle the pot once per finished table: winner takes the prize, others keep their loss.
		const settleKey = `${state.tableId}:${state.winner}`;
		if (state.bet > 0 && antePaidRef.current.has(state.tableId) && !settledRef.current.has(settleKey)) {
			settledRef.current.add(settleKey);
			// Everybody reports their own result; the server pays the pot to the one player who claims the win and
			// refunds the antes when nobody (or more than one player) does. The net gain shown is (players - 1) * bet.
			if (state.draw) {
				setCoinResult(0);
				void reportDurakResult(state.tableId, "draw");
			} else if (room.role === state.winner) {
				setCoinResult(getDurakNetPrize(state.bet, state.playerCount));
				void reportDurakResult(state.tableId, "win");
			} else {
				setCoinResult(-state.bet);
				void reportDurakResult(state.tableId, "loss");
			}
		}

		// One rating per table: later edits of a finished state must not pay out again.
		const resultKey = state.tableId;
		if (ratingSubmittedRef.current === resultKey) return;

		const forfeit = state.message.toLowerCase().includes("left");
		// Every player reports the game; the server changes ratings on the loser's report (a draw needs both).
		// Each seat reports only its own pairings: the winner against every loser, a loser against the winner.
		ratingSubmittedRef.current = resultKey;
		const roles = getActiveDurakRoles(state.playerCount);
		// A seat whose name never arrived would be rated under its "P3" label, so it is skipped.
		const nameOf = (role: OnlineRole) => (role === room.role ? playerName : playerNames[role]);
		const winnerName = nameOf(state.winner);
		if (!winnerName) return;
		const losers = roles.filter((role) => role !== state.winner && nameOf(role) && (room.role === state.winner || role === room.role));
		void Promise.all(losers.map((loserRole) => {
			const loserName = nameOf(loserRole)!;
			return submitMoreGameMatchResult({
				gameId: "durak",
				player1Name: winnerName,
				player2Name: loserName,
				result: state.draw ? "draw" : "player1",
				roomCode: room.roomCode,
				metadata: { playerCount: state.playerCount, variants: state.variants, source: forfeit ? "forfeit" : "normal", matchId: state.tableId },
			});
		})).then(() => onRatingChange());
	}, [onRatingChange, playerName, playerNames, reportDurakResult, room.isConnected, room.role, room.roomCode, state]);

	// The header's Back at a running table: asks, since the game ends for everyone. The antes go back at once.
	useLeaveGuard({
		live: Boolean(room.role && room.isConnected && state && !state.winner && !state.cancelled),
		counted: false,
		body: t(state && state.bet > 0 ? "durak.leaveBet" : "durak.leaveBody"),
		onLeave: () => {
			const refundKey = `${state?.tableId}:refund`;
			if (state && antePaidRef.current.has(state.tableId) && !settledRef.current.has(refundKey)) {
				settledRef.current.add(refundKey);
				void reportDurakResult(state.tableId, "cancelled");
			}
			room.disconnect();
			setState(null);
			setOpponentReady(false);
		},
	});

	// Card flights and the sounds of the table (see planDurakFlights). The plan is made while rendering so the hand and
	// the card counts can hold back the cards still in the air; the effect launches it.
	const flightLayer = useRef<DurakFlightLayerHandle>(null);
	const [tableWidth, setTableWidth] = useState(0);
	const flightId = useRef(0);
	const planId = useRef(0);
	const prevFlightState = useRef<DurakState | null>(null);
	const flightPlan = useMemo(() => {
		if (prevFlightState.current === state) return EMPTY_FLIGHT_PLAN;
		// before the table is measured, the window gives its width closely enough
		const width = tableWidth || Math.min(560, windowSize.width - 48);
		return planDurakFlights(prevFlightState.current, state, seat, { width, height: tableHeight }, ++planId.current);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [state]);
	const sfx = useGameSfx();
	const soundTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
	useEffect(() => () => soundTimers.current.forEach(clearTimeout), []);
	useEffect(() => {
		prevFlightState.current = state;
		if (flightPlan.flights.length > 0) flightLayer.current?.launch(flightPlan.flights.map((flight) => ({ ...flight, id: ++flightId.current })));
		soundTimers.current = soundTimers.current.slice(-24);
		for (const { sound, delay } of flightPlan.sounds) {
			if (delay === 0) sfx(sound);
			else soundTimers.current.push(setTimeout(() => sfx(sound), delay));
		}
	}, [flightPlan, sfx, state]);
	const ending = !state || !seat ? null : getDurakOutcome(state, seat);
	useOutcomeSound(
		ending,
		state?.tableId ?? "",
	);

	const pot = bet * Number(playerCount);
	const prize = getDurakNetPrize(bet, Number(playerCount));

	const displayMessage = useMemo(() => {
		if (!state?.message) return "";
		let msg = state.message;
		const roles = ["player1", "player2", "player3", "player4", "player5", "player6"];
		for (const role of roles) {
			const label = roleLabel(role as OnlineRole);
			if (msg.includes(label)) {
				const name = role === seat ? `${playerName} ${t("durak.you")}` : (playerNames[role as OnlineRole] || label);
				msg = msg.replace(new RegExp(`\\b${label}\\b`, 'g'), name);
			}
		}
		return localizeDurakMessage(msg, t);
	}, [state?.message, playerNames, playerName, seat, t]);

	if (room.role && !opponentReady) {
		return (
			<View style={[styles.onlineGame, { minHeight: 400, justifyContent: 'center' }]}>
				{tableInfo && (
					<Text style={[styles.durakSectionLabel, { color: currentTheme.textPrimary, textAlign: 'center' }]}>
						{t("durak.tableInfo", { bet: tableInfo.bet, players: tableInfo.playerCount })}
					</Text>
				)}
				<OnlineRoomControls inviteGame="durak" inviteHostName={playerName}
					roomCode={room.roomCode}
					setRoomCode={room.setRoomCode}
					role={room.role}
					status={room.status}
					opponentReady={opponentReady}
					playerCount={Number(playerCount)}
					connectedPlayersCount={Object.keys(playerNames).length}
					onHost={host}
					onJoin={join}
					onDisconnect={room.disconnect}
				/>
			</View>
		);
	}

	return (
		<View style={styles.onlineGame}>
			{!state ? (
				<View style={{ flex: 1, width: "100%" }}>
					<ScrollView style={styles.moreList} contentContainerStyle={styles.durakPrep}>
					<View style={[styles.durakBalanceRow, { borderColor: currentTheme.accent }]}>
						<View style={styles.durakCoinRow}>
							<Text style={[styles.durakBalanceText, { color: currentTheme.textPrimary }]}>{t("durak.balance")}: {shopState.balance}</Text>
							<PixelAnim name="coin" size={18} />
						</View>
					</View>

						<BotPanel compact vsBot={vsBot} onVsBotChange={setVsBot} difficulty={botDifficulty} onDifficultyChange={setBotDifficulty} friendLabel={t("bot.online")} />

					<Collapsible visible={!vsBot}>
<Text style={[styles.durakSectionLabel, { color: currentTheme.textSecondary }]}>{t("durak.yourBet")}</Text>
						<BetSlider value={bet} onChange={(v) => { setBet(v); setBetError(null); }} maxBalance={shopState.balance} />
					</Collapsible>

					<Animated.Text style={[styles.durakSectionLabel, { color: currentTheme.textSecondary, transform: [{ translateX: shakeAnim }] }]}>{t("durak.players")}</Animated.Text>
					<Animated.View style={[styles.segmentRow, { transform: [{ translateX: shakeAnim }] }]}>
						{(["2", "3", "4", "5", "6"] as const).map((count) => (
							<SegmentButton key={count} value={count} selected={playerCount} label={`${count}P`} onPress={(val) => {
								setPlayerCount(val);
								if (Number(val) < 4 && activeVariants.includes("all")) {
									setActiveVariants(prev => prev.filter(x => x !== "all"));
								}
							}} accent="#FACC15" />
						))}
					</Animated.View>

					<Text style={[styles.durakSectionLabel, { color: currentTheme.textSecondary }]}>{t("durak.deck")}</Text>
					<View style={styles.segmentRow}>
						{DURAK_DECK_SIZES.map((size) => (
							<SegmentButton key={size} value={String(size)} selected={String(deckSize)} label={String(size)} onPress={(value) => setDeckSize(Number(value))} accent="#38BDF8" />
						))}
					</View>

					<Pressable onPress={() => setShowModes((open) => !open)} style={styles.durakModesHeader} accessibilityRole="button">
						<Text style={[styles.durakSectionLabel, { color: currentTheme.textSecondary }]}>{t("durak.modes")} {showModes ? "▲" : "▼"}</Text>
						<Text style={[styles.durakModesSummary, { color: currentTheme.textPrimary }]} numberOfLines={2}>{activeVariants.map((variant) => t(getDurakVariantLabel(variant))).join(" · ")}</Text>
					</Pressable>
					<Collapsible visible={showModes}>
<Animated.View style={[styles.segmentRow, { alignItems: "flex-start", gap: 8, transform: [{ translateX: shakeAnim }] }]}>
						<DurakModeToggleColumn
							topLabel={t("durak.modeThrowIn")} topIcon="arrow" topActive={activeVariants.includes("throw_in")} onTopPress={() => toggleVariant("throw_in")}
							bottomLabel={t("durak.modeTransfer")} bottomIcon="swap" bottomActive={activeVariants.includes("transfer")} onBottomPress={() => toggleVariant("transfer")}
						/>
						<DurakModeToggleColumn
							topLabel={t("durak.modeNeighbors")} topIcon="people" topActive={activeVariants.includes("neighbors")} onTopPress={() => toggleVariant("neighbors")}
							bottomLabel={t("durak.modeAll")} bottomIcon="globe" bottomActive={activeVariants.includes("all")} onBottomPress={() => toggleVariant("all")}
						/>
						<DurakModeToggleColumn
							topLabel={t("durak.modeCheat")} topIcon="spy" topActive={activeVariants.includes("cheat")} onTopPress={() => toggleVariant("cheat")}
							bottomLabel={t("durak.modeFair")} bottomIcon="shield" bottomActive={activeVariants.includes("fair")} onBottomPress={() => toggleVariant("fair")}
						/>
						<DurakModeToggleColumn
							topLabel={t("durak.modeClassic")} topIcon="card" topActive={activeVariants.includes("classic")} onTopPress={() => toggleVariant("classic")}
							bottomLabel={t("durak.modeDraw")} bottomIcon="scales" bottomActive={activeVariants.includes("draw")} onBottomPress={() => toggleVariant("draw")}
						/>
					</Animated.View>
					</Collapsible>

					</ScrollView>
					<View style={{ width: "100%", paddingBottom: 6 }}>
					<View style={{ marginTop: 8, alignItems: "center", width: "100%" }}>
						<Collapsible visible={vsBot}>
<StylizedButton text={t("bot.play")} onClick={startBotGame} backgroundColor={currentTheme.buttonPrimary} />
						</Collapsible>
						<Collapsible visible={!vsBot}>
<OnlineRoomControls inviteGame="durak" inviteHostName={playerName}
							roomCode={room.roomCode}
							setRoomCode={room.setRoomCode}
							role={room.role}
							status={room.status}
							onHost={host}
							onJoin={join}
							onDisconnect={room.disconnect}
						/>
						</Collapsible>
					</View>

					{betError && <Text style={styles.durakBetError}>{betError}</Text>}
				
					</View>
				</View>
			) : (
				<>
					{!ending && (state.winner || state.cancelled) ? (
						<Text style={[styles.gameStatus, { color: currentTheme.accent }]}>
							{state.cancelled || state.draw ? state.message : t("durak.wins", { seat: roleLabel(state.winner) })}
						</Text>
					) : null}
					{!ending && coinResult !== null && (
						<Text style={[styles.durakCoinResult, { color: coinResult >= 0 ? "#22C55E" : "#F87171" }]}>
							{coinResult >= 0 ? t("durak.youWon", { amount: coinResult }) : t("durak.youLost", { amount: Math.abs(coinResult) })}
						</Text>
					)}
					<View style={[styles.durakTable, { height: tableHeight }]} onLayout={(event) => setTableWidth(event.nativeEvent.layout.width)}>
							<DurakFlightLayer ref={flightLayer} trump={state.trump} cosmetics={cosmetics} />
							{ending && (
								<GameResultCard
									key={state.tableId}
									outcome={ending}
									detail={coinResult === null ? (ending === "loss" && state.winner && state.playerCount > 2 ? t("durak.wins", { seat: roleLabel(state.winner) }) : undefined) : coinResult >= 0 ? t("durak.youWon", { amount: coinResult }) : t("durak.youLost", { amount: Math.abs(coinResult) })}
								/>
							)}
						<View style={[styles.durakStatusBar, { borderColor: currentTheme.accent, backgroundColor: "rgba(0,0,0,0.4)" }]}>
							<Text style={[styles.durakStatusText, { color: currentTheme.textPrimary }]}>
								{t("durak.players")}: {state.playerCount} · {t("durak.deck")}: {state.deckSize} · {t("durak.yourBet")}: {state.bet} {t("durak.coinsUnit")}
							</Text>
							<Text style={[styles.durakStatusText, { color: currentTheme.textSecondary }]}>
								{state.variants.map((variant) => t(getDurakVariantLabel(variant))).join(" · ")}
							</Text>
						</View>
						{/* Deck & Discard info */}
						<View style={styles.durakDeckArea}>
							{state.deck.length > 0 && (
								<View style={[styles.durakTrumpUnder, { transform: [{ rotate: '90deg' }, { translateX: 0 }, { translateY: 20 }, { scale: 1.2 }] }]}>
									<DurakCardView card={state.deck.length > 1 ? `${state.trump}0` : state.deck[0]} trump={state.trump} cosmetics={cosmetics} />
								</View>
							)}
							{state.deck.length > 1 && (
								<View style={[styles.durakDeckStack, { transform: [{ scale: 1.2 }] }]}>
									<DurakCardView card="back" trump={state.trump} cosmetics={cosmetics} />
									<View style={styles.durakDeckCountBadge}>
										<Text style={styles.durakDeckCountText}>{state.deck.length}</Text>
									</View>
								</View>
							)}
						</View>

						{/* Opponents */}
						<View style={styles.durakTopOpponents}>
							{activeRoles.map((role) => {
								const isMe = role === seat;
								const avatar = playerAvatars[role];
								const isAttacker = role === state.attacker;
								const isDefender = role === state.defender;
								const name = isMe ? playerName : (playerNames[role] || roleLabel(role));
								const handSize = state.hands[role].length;
								const emote = emotes[role];
								const isBusted = state.bustedCheaters?.includes(role);
								return (
									<View key={role} style={[styles.durakAvatarContainer, { flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 64, justifyContent: 'center' }]}>
										{/* Emoji bubble appears to the LEFT of the avatar */}
										{emote ? (
											<View style={{ position: 'absolute', left: -14, top: -8, zIndex: 20, width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(0,0,0,0.7)', borderWidth: 1, borderColor: '#FACC15', alignItems: 'center', justifyContent: 'center' }}>
												<PixelIcon name={emote.emoji as any} size={18} />
											</View>
										) : (
											null
										)}
										<View style={{ alignItems: 'center', gap: 4 }}>
											<View style={[styles.durakAvatarBorder, isAttacker && { borderColor: "#F97316" }, isDefender && { borderColor: "#38BDF8" }, isMe && { borderColor: '#22C55E', borderWidth: 2 }]}>
												{avatar && avatar.startsWith("http") ? (
													<Image source={{ uri: avatar }} style={styles.durakAvatarImage} />
												) : (
													<View style={[styles.durakAvatarImage, { justifyContent: 'center', alignItems: 'center' }]}>
														<Text style={{ fontFamily: "Silkscreen", fontSize: 16, color: '#FFF' }}>{name.charAt(0).toUpperCase()}</Text>
													</View>
												)}
												<View style={styles.durakAvatarBadge}>
													<DealtCount count={handSize} landings={flightPlan.roleArrivals[role]} planId={flightPlan.id} style={styles.durakAvatarBadgeText} />
												</View>
												{isBusted && (
													<View style={{ position: 'absolute', top: -8, right: -8, zIndex: 10, backgroundColor: '#111827', borderRadius: 12, padding: 2 }}>
														<Text style={{ fontSize: 16 }}>👮‍♂️</Text>
													</View>
												)}
											</View>
											<Text style={[styles.durakAvatarName, isMe && { color: '#86EFAC' }]} numberOfLines={1}>{name}{isMe ? ` ${t("durak.you")}` : ''}</Text>
										</View>
									</View>
								);
							})}
						</View>

						<Text style={[styles.gridLabel, { color: 'rgba(255,255,255,0.7)', marginTop: 10 }]}>{displayMessage}</Text>
						
						{/* Center Bouts */}
						<View style={styles.durakCenter}>
							{state.table.length === 0 ? null : (
								state.table.map((bout, index) => {
									const rotations = ['-4deg', '3deg', '-2deg', '5deg', '-6deg', '2deg'];
									const baseRotation = rotations[index % rotations.length];
									return (
										<DurakBoutAnimated
											key={`bout-${index}`}
											ref={(el: View | null) => { boutRefs.current[index] = el; }}
											rotate={baseRotation}
											attack={bout.attack}
											defense={bout.defense}
											trump={state.trump}
											cosmetics={cosmetics}
											isHoverTarget={hoveredDurakTargetIndex === index}
											onAttackPress={() => callOutCheat(index, false)}
											onDefensePress={() => callOutCheat(index, true)}
										/>
									);
								})
							)}
						</View>

						{/* Fanned Player Hand */}
						<View style={[styles.fannedHandContainer, { overflow: 'visible' }]}>
							{handToRender.map((card, index) => {
								const total = handToRender.length;
								const mid = (total - 1) / 2;
								const offset = index - mid;
								const baseY = Math.abs(offset) * Math.abs(offset) * 1.5;
								return (
									<DraggableHandCard
										key={`${state.tableId}:${card}`}
										card={card}
										arriveDelay={flightPlan.myArrivals[card]}
										index={index}
										total={total}
										baseY={baseY}
										offset={offset}
										trump={state.trump}
										cosmetics={cosmetics}
										onPlay={(targetIndexOverride) => playCard(card, targetIndexOverride)}
										onReorder={reorderCard}
										cardWidth={50}
										onDragStart={() => {
											boutRefs.current.forEach((ref, i) => {
												if (ref) {
													measureScreenRect(ref, (px, py, w, h) => {
														boutRects.current[i] = { x: px, y: py, w, h };
													});
												}
											});
										}}
										onDragMove={(x, y) => {
											if (seat !== state.defender) return;
											const hoveredIndex = boutRects.current.findIndex((rect, i) => {
												if (!rect || state.table[i]?.defense) return false;
												return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
											});
											if (hoveredIndex !== -1 && hoveredDurakTargetIndex !== hoveredIndex) {
												setHoveredDurakTargetIndex(hoveredIndex);
											} else if (hoveredIndex === -1 && hoveredDurakTargetIndex !== null) {
												setHoveredDurakTargetIndex(null);
											}
										}}
										onDragEnd={(x, y, movedUp) => {
											const finalHoverIndex = hoveredDurakTargetIndex;
											setHoveredDurakTargetIndex(null);
											return finalHoverIndex !== null ? finalHoverIndex : null;
										}}
									/>
								);
							})}
						</View>

						{botMode && !state.winner && !state.cancelled && (
							<View style={{ position: "absolute", top: 8, right: 8, zIndex: 120 }}>
								<AdminWinButton onWin={() => setState((current) => (current ? { ...current, winner: "player1" } : current))} />
							</View>
						)}
						{state.cancelled ? (
							<StylizedButton text={t("moregames.leave")} onClick={() => { room.disconnect(); setState(null); setOpponentReady(false); }} backgroundColor={cssColors.spaceGray} />
							) : state.winner && botMode ? (
							<View style={[styles.controlRow, { position: 'absolute', bottom: 120, zIndex: 100 }]}>
								<StylizedButton text={t("bot.newGame")} onClick={startBotGame} backgroundColor={currentTheme.buttonPrimary} style={{ height: 40 }} textStyle={{ fontSize: 12 }} />
								<StylizedButton text={t("moregames.leave")} onClick={leaveBotGame} backgroundColor={cssColors.spaceGray} style={{ height: 40 }} textStyle={{ fontSize: 12 }} />
							</View>
						) : state.winner ? (
							<View style={[styles.controlRow, { position: 'absolute', bottom: 120, zIndex: 100 }]}>
								{restartStatus === 'idle' && (
									<>
										<StylizedButton text={t("moregames.rematch")} onClick={() => {
											setRestartStatus('waiting');
											setRestartAccepts(room.role ? [room.role] : []);
											roomRef.current.send('restart_request', { role: room.role });
										}} backgroundColor={currentTheme.buttonPrimary} style={{ height: 40 }} textStyle={{ fontSize: 12 }} />
										<StylizedButton text={t("moregames.leave")} onClick={() => {
											roomRef.current.send('restart_decline', { role: room.role });
											roomRef.current.disconnect();
											setState(null);
											setRestartStatus('idle');
											setRestartAccepts([]);
										}} backgroundColor={cssColors.spaceGray} style={{ height: 40 }} textStyle={{ fontSize: 12 }} />
									</>
								)}
								{restartStatus === 'waiting' && (
									<Text style={{ color: currentTheme.textSecondary, fontFamily: 'Silkscreen' }}>{t("moregames.waitingForPlayers")}</Text>
								)}
								{restartStatus === 'requested' && (
									<>
										<Text style={{ color: currentTheme.textPrimary, fontFamily: 'Silkscreen', fontSize: 10, marginRight: 10 }}>{t("moregames.restartAsk")}</Text>
										<StylizedButton text={t("moregames.accept")} onClick={() => {
											setRestartStatus('waiting');
											roomRef.current.send('restart_accept', { role: room.role });
											setRestartAccepts(prev => {
												const next = prev.includes(room.role!) ? prev : [...prev, room.role!];
												if (next.length === state?.playerCount && roomRef.current.role === "player1") {
													const nextState = createDurakState(state.playerCount, state.variants, state.deckSize, state.bet);
													setState(nextState);
													roomRef.current.send("sync", { state: nextState });
												}
												return next;
											});
										}} backgroundColor={currentTheme.buttonPrimary} style={{ height: 40 }} textStyle={{ fontSize: 12 }} />
										<StylizedButton text={t("moregames.decline")} onClick={() => {
											roomRef.current.send('restart_decline', { role: room.role });
											roomRef.current.disconnect();
											setState(null);
											setRestartStatus('idle');
											setRestartAccepts([]);
										}} backgroundColor="#EF4444" style={{ height: 40 }} textStyle={{ fontSize: 12 }} />
									</>
								)}
							</View>
						) : (
							<View style={[styles.controlRow, { position: 'absolute', bottom: 120, zIndex: 100 }]}>
								<StylizedButton text={t("durak.pass")} onClick={() => passRound()} backgroundColor="#B45309" borderColor="#FDE68A" style={[styles.miniActionButton, styles.durakPassButton, { width: 100 }]} textStyle={{ fontSize: 10 }} disabled={seat !== state.attacker || !allDefended} />
								<StylizedButton text={t("durak.take")} onClick={() => takeRound()} backgroundColor="#166534" borderColor="#86EFAC" style={[styles.miniActionButton, styles.durakTakeButton, { width: 100 }]} textStyle={{ fontSize: 10 }} disabled={seat !== state.defender || state.table.every(b => !b.attack)} />
								<Pressable onPress={() => setShowEmojis(!showEmojis)} style={[styles.durakEmojiButton, { backgroundColor: 'rgba(0,0,0,0.5)', borderColor: currentTheme.accent }]}>
									<PixelIcon name="face-happy" size={20} color="#FACC15" />
								</Pressable>
							</View>
						)}
						{showEmojis && (
							<View style={styles.durakEmojiPicker}>
								{DURAK_EMOJIS.map((emoji) => (
									<Pressable key={emoji} onPress={() => sendEmoji(emoji)} style={styles.durakEmojiOption}>
										<PixelIcon name={emoji as any} size={20} />
									</Pressable>
								))}
							</View>
						)}
					</View>
				</>
			)}
		</View>
	);
}

/** Draggable card in player's hand:
 *  - Drag UP (dy < -90) → plays the card on the table
 *  - Drag LEFT/RIGHT (|dx| > 30, |dy| < 60) → reorder in hand
 *  - Release in place → snap back (no action)
 */
export function DraggableHandCard({
	card, index, total, baseY, offset, trump, cosmetics, onPlay, onReorder, cardWidth, onDragStart, onDragMove, onDragEnd, arriveDelay
}: {
	card: string; index: number; total: number; baseY: number; offset: number;
	trump: string; cosmetics: ExtraGameCosmetics;
	/** Returns whether the card went to the table; a refused card springs back into the hand. */
	onPlay: (targetIndexOverride?: number) => boolean; onReorder: (from: number, to: number) => void; cardWidth: number;
	/** A dealt card shows up when its flight from the deck lands, this many ms after it was dealt. */
	arriveDelay?: number;
	onDragStart?: () => void;
	onDragMove?: (x: number, y: number) => void;
	onDragEnd?: (x: number, y: number, movedUp: boolean) => number | null; // Returns target index if valid drop
}) {
	const { t } = useLanguage();
	const dragX = useRef(new Animated.Value(0)).current;
	const dragY = useRef(new Animated.Value(0)).current;
	const [dragging, setDragging] = useState(false);
	const [willPlay, setWillPlay] = useState(false);
	const [isHovered, setIsHovered] = useState(false);

	const arrival = useRef(new Animated.Value(arriveDelay === undefined ? 1 : 0)).current;
	useEffect(() => {
		if (arriveDelay === undefined) return;
		const animation = Animated.sequence([
			Animated.delay(Math.max(0, arriveDelay - 60)),
			Animated.spring(arrival, { toValue: 1, friction: 6, tension: 140, useNativeDriver: true }),
		]);
		animation.start();
		return () => {
			animation.stop();
			arrival.setValue(1);
		};
		// only when the card is dealt
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const animOffset = useRef(new Animated.Value(offset)).current;
	const animBaseY = useRef(new Animated.Value(baseY)).current;
	const hoverAnim = useRef(new Animated.Value(0)).current;

	useEffect(() => {
		Animated.spring(animOffset, { toValue: offset, useNativeDriver: true }).start();
		Animated.spring(animBaseY, { toValue: baseY, useNativeDriver: true }).start();
	}, [offset, baseY]);

	useEffect(() => {
		Animated.spring(hoverAnim, { toValue: isHovered && !dragging ? -15 : 0, useNativeDriver: true }).start();
	}, [isHovered, dragging]);

	const rotate = animOffset.interpolate({ inputRange: [-10, 10], outputRange: ['-40deg', '40deg'] });

	const uiScaleRef = useRef(1);
	uiScaleRef.current = useUiScale();
	const callbacksRef = useRef({ onPlay, onReorder, onDragStart, onDragMove, onDragEnd });
	useEffect(() => {
		callbacksRef.current = { onPlay, onReorder, onDragStart, onDragMove, onDragEnd };
	});

	// During drag: card follows finger; lifted = baseY - 28 (slightly up)
	// When willPlay, tint the card green (we do this via border highlight)

	const panResponder = useMemo(() => PanResponder.create({
		onStartShouldSetPanResponder: () => true,
		onMoveShouldSetPanResponder: (_, gs) => Math.abs(gs.dx) > 6 || Math.abs(gs.dy) > 6,
		onPanResponderGrant: () => {
			setDragging(true);
			setWillPlay(false);
			dragX.setValue(0);
			dragY.setValue(0);
			if (callbacksRef.current.onDragStart) callbacksRef.current.onDragStart();
		},
		onPanResponderMove: (_, gs) => {
			dragX.setValue(gs.dx / uiScaleRef.current);
			dragY.setValue(gs.dy / uiScaleRef.current);
			setWillPlay(gs.dy < -80);
			if (callbacksRef.current.onDragMove) callbacksRef.current.onDragMove(gs.moveX, gs.moveY);
		},
		onPanResponderRelease: (_, gs) => {
			setDragging(false);
			setWillPlay(false);

			const movedUp = gs.dy < -80;
			const movedHorizontal = Math.abs(gs.dx) > 30 && Math.abs(gs.dy) < 60;
			const targetIndex = callbacksRef.current.onDragEnd ? callbacksRef.current.onDragEnd(gs.moveX, gs.moveY, movedUp) : null;

			// A played card leaves the hand at once and lands on the table with its own animation. It used to fly off
			// first and be put back with setValue afterwards, which did not always reach the native view: a refused card
			// then hung in the air above the hand.
			if ((movedUp || targetIndex !== null) && callbacksRef.current.onPlay(targetIndex !== null ? targetIndex : undefined)) {
				return;
			}
			if (movedHorizontal) {
				// Reorder
				const step = Math.max(cardWidth - 25, 15);
				const targetIndex = Math.max(0, Math.min(total - 1, Math.round(index + gs.dx / uiScaleRef.current / step)));
				Animated.parallel([
					Animated.spring(dragX, { toValue: 0, useNativeDriver: true }),
					Animated.spring(dragY, { toValue: 0, useNativeDriver: true }),
				]).start();
				callbacksRef.current.onReorder(index, targetIndex);
			} else {
				// Snap back
				Animated.parallel([
					Animated.spring(dragX, { toValue: 0, useNativeDriver: true }),
					Animated.spring(dragY, { toValue: 0, useNativeDriver: true }),
				]).start();
			}
		},
		onPanResponderTerminate: () => {
			setDragging(false);
			setWillPlay(false);
			Animated.parallel([
				Animated.spring(dragX, { toValue: 0, useNativeDriver: true }),
				Animated.spring(dragY, { toValue: 0, useNativeDriver: true }),
			]).start();
		},
	}), [index, total, cardWidth]);

	const baseTranslateY = Animated.add(animBaseY, hoverAnim);
	const finalTranslateY = dragging ? Animated.add(dragY, baseY - 20) : Animated.add(dragY, baseTranslateY);

	return (
		<Animated.View
			{...panResponder.panHandlers}
			//@ts-ignore - Web-only props
			onMouseEnter={() => setIsHovered(true)}
			onMouseLeave={() => setIsHovered(false)}
			style={{
				...(Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' } as any) : null),
				opacity: arrival,
				transform: [
					{ translateX: dragX },
					{ translateY: finalTranslateY },
					{ rotate },
					{ scale: arrival.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
				],
				zIndex: dragging ? 999 : index,
				elevation: dragging ? 999 : index,
				marginLeft: index === 0 ? 0 : -25,
			}}
		>
			{/* Green glow ring when dragged to table zone */}
			<View style={{
				borderRadius: 8,
				borderWidth: willPlay ? 3 : 0,
				borderColor: '#22C55E',
				shadowColor: willPlay ? '#22C55E' : 'transparent',
				shadowRadius: willPlay ? 12 : 0,
				shadowOpacity: willPlay ? 1 : 0,
			}}>
				<DurakCardView card={card} trump={trump} cosmetics={cosmetics} />
			</View>
			{/* Hint arrow: shows when slightly dragging up */}
			{dragging && !willPlay && (
				<View style={{ position: 'absolute', top: -20, left: 0, right: 0, alignItems: 'center' }}>
					<Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>↑</Text>
				</View>
			)}
			{willPlay && (
				<View style={{ position: 'absolute', top: -24, left: 0, right: 0, alignItems: 'center' }}>
					<Text style={{ color: '#22C55E', fontSize: 11, fontFamily: 'Silkscreen' }}>{t("durak.play")}</Text>
				</View>
			)}
		</Animated.View>
	);
}


export type DurakBoutProps = { rotate: string; attack: string; defense: string | null; trump: string; cosmetics: ExtraGameCosmetics; selected?: boolean; isHoverTarget?: boolean; onAttackPress?: () => void; onDefensePress?: () => void };
export const DurakBoutAnimated = forwardRef<View, DurakBoutProps>(
	({ rotate, attack, defense, trump, cosmetics, selected = false, isHoverTarget = false, onAttackPress, onDefensePress }: DurakBoutProps, ref) => {
	const { t } = useLanguage();
	const attackAnim = useRef(new Animated.Value(80)).current;
	const attackOpacity = useRef(new Animated.Value(0)).current;
	const defenseAnim = useRef(new Animated.Value(40)).current;
	const defenseOpacity = useRef(new Animated.Value(0)).current;

	useEffect(() => {
		Animated.parallel([
			Animated.spring(attackAnim, { toValue: 0, useNativeDriver: true, damping: 14, stiffness: 160 }),
			Animated.timing(attackOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
		]).start();
	}, []);

	useEffect(() => {
		if (!defense) return;
		Animated.parallel([
			Animated.spring(defenseAnim, { toValue: 0, useNativeDriver: true, damping: 14, stiffness: 160 }),
			Animated.timing(defenseOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
		]).start();
	}, [defense]);

	return (
		<View ref={ref} style={[styles.durakBout, { transform: [{ rotate }] }]}>
			{isHoverTarget && (
				<View style={{ position: 'absolute', top: -5, left: -5, right: -5, bottom: -5, borderRadius: 8, borderWidth: 3, borderColor: '#4ADE80', backgroundColor: 'rgba(74, 222, 128, 0.2)', zIndex: 10, pointerEvents: 'none' }}>
					<Text style={{ position: 'absolute', top: -15, alignSelf: 'center', color: '#4ADE80', fontSize: 10, fontFamily: 'SilkscreenBold', backgroundColor: '#111827', paddingHorizontal: 4, borderRadius: 4 }}>{t("durak.target")}</Text>
				</View>
			)}
			<Animated.View style={{ position: 'absolute', top: 0, left: 0, opacity: attackOpacity, transform: [{ translateY: attackAnim }] }}>
				<Pressable onPress={onAttackPress}>
					<DurakCardView card={attack} trump={trump} cosmetics={cosmetics} small />
				</Pressable>
			</Animated.View>
			{defense && (
				<Animated.View style={{ position: 'absolute', top: 10, left: 8, transform: [{ rotate: '8deg' }, { translateY: defenseAnim }], opacity: defenseOpacity }}>
					<Pressable onPress={onDefensePress}>
						<DurakCardView card={defense} trump={trump} cosmetics={cosmetics} small />
					</Pressable>
				</Animated.View>
			)}
		</View>
	);
});

export function DurakCardView({ card, trump, cosmetics, small = false }: { card: string; trump: string; cosmetics: ExtraGameCosmetics; small?: boolean }) {
	const skin: { faceBg: string | null; faceBorder: string | null; backBg: string; backBorder: string; backGlyph: string } = CARD_SKINS[cosmetics.cardSkin];
	const faceSkin = skin.faceBg ? { backgroundColor: skin.faceBg, borderColor: skin.faceBorder ?? skin.faceBg } : null;
	if (card === "back") {
		const isRed = trump === "D" || trump === "H";
		return (
			<View style={[styles.playingCard, small && styles.smallPlayingCard, { backgroundColor: skin.backBg, borderColor: skin.backBorder, alignItems: 'center', justifyContent: 'center' }, { borderBottomColor: tone(skin.backBg, -0.35), borderRightColor: tone(skin.backBg, -0.2) }]}>
								<DurakSuitIcon suit={trump} size={small ? 14 : 28} color={isRed ? '#DC2626' : '#111827'} />
			</View>
		);
	}
	const suit = cardSuit(card);
	const red = suit === "D" || suit === "H";
	return (
		<View style={[styles.playingCard, small && styles.smallPlayingCard, faceSkin, cardSuit(card) === trump && styles.trumpCard]}>
			<Text style={[styles.cardCorner, small && styles.smallCardCorner, { color: red ? "#DC2626" : "#111827" }]}>{cardRank(card)}</Text>
			<DurakSuitIcon suit={suit} size={small ? 21 : 28} color={red ? "#DC2626" : "#111827"} />
		</View>
	);
}

export const BET_MIN = 100;

export function snapBet(raw: number): number {
	if (raw >= 1000) return Number(raw.toPrecision(2));
	return Math.round(raw / 10) * 10;
}

// Maps slider position (0..1) to a bet between the minimum bet and the player's balance.
// The track always spans exactly that range, so the far end of the slider is "all in".
export function betFromPosition(position: number, balance: number): number {
	const min = Math.min(BET_MIN, balance);
	if (balance <= min) return balance;
	const clamped = Math.min(1, Math.max(0, position));
	if (clamped >= 0.995) return balance;
	if (clamped <= 0.005) return min;
	const raw = balance / min > 12
		? Math.exp(Math.log(min) + clamped * (Math.log(balance) - Math.log(min)))
		: min + clamped * (balance - min);
	return Math.min(balance, Math.max(min, snapBet(raw)));
}

export function positionFromBet(bet: number, balance: number): number {
	const min = Math.min(BET_MIN, balance);
	if (balance <= min) return 0;
	const clamped = Math.min(balance, Math.max(min, bet));
	return balance / min > 12
		? (Math.log(clamped) - Math.log(min)) / (Math.log(balance) - Math.log(min))
		: (clamped - min) / (balance - min);
}

export function BetSlider({ value, onChange, maxBalance }: { value: number; onChange: (value: number) => void; maxBalance: number }) {
	const { currentTheme } = useTheme();
	const { t } = useLanguage();
	const minBet = Math.min(BET_MIN, maxBalance);
	const canBet = maxBalance >= BET_MIN;

	// Keep the bet inside what the player can actually afford (e.g. after the balance changes). Below the minimum bet the
	// player can still host or join, just without a wager, instead of being blocked by a bet they cannot pay.
	useEffect(() => {
		if (canBet && value > maxBalance) onChange(maxBalance);
		if (!canBet && value !== 0) onChange(0);
	}, [canBet, maxBalance, onChange, value]);

	const quickBets = [
		{ label: t("durak.betMin"), amount: minBet },
		{ label: t("durak.betHalf"), amount: betFromPosition(0.5, maxBalance) },
		{ label: t("durak.betMax"), amount: maxBalance },
	];

	return (
		<View style={styles.sliderContainer}>
			<View style={styles.betValueRow}>
				<Text style={[styles.sliderLabelText, { color: currentTheme.textPrimary, fontSize: 16 }]}>{formatCoins(value)}</Text>
				<UiIcon name="coin" size={18} />
			</View>
			<Slider
				style={{ width: "100%", height: 40 }}
				minimumValue={0}
				maximumValue={1}
				step={0.005}
				disabled={!canBet}
				value={positionFromBet(value, maxBalance)}
				onValueChange={(position) => {
					const next = betFromPosition(position, maxBalance);
					if (next !== value) onChange(next);
				}}
				minimumTrackTintColor="#38BDF8"
				maximumTrackTintColor="rgba(255,255,255,0.2)"
				thumbTintColor="#FFFFFF"
			/>
			<View style={styles.betRangeRow}>
				<Text style={[styles.sliderLabelText, { color: currentTheme.textSecondary }]}>{formatCoins(minBet)}</Text>
				<Text style={[styles.sliderLabelText, { color: currentTheme.textSecondary }]}>{formatCoins(maxBalance)}</Text>
			</View>
			<View style={styles.betQuickRow}>
				{quickBets.map((quick) => {
					const active = value === quick.amount;
					return (
						<Pressable
							key={quick.label}
							disabled={!canBet}
							onPress={() => onChange(quick.amount)}
							style={[styles.betQuickButton, { borderColor: active ? "#38BDF8" : "rgba(255,255,255,0.35)", backgroundColor: active ? "rgba(56,189,248,0.2)" : "transparent" }]}
						>
							<Text style={[styles.sliderLabelText, { color: currentTheme.textPrimary }]}>{quick.label}</Text>
						</Pressable>
					);
				})}
			</View>
		</View>
	);
}