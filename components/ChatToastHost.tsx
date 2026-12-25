import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dailyRewardOpenAtom } from "@/constants/DailyReward";
import { AppState, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { LeaderboardAvatar } from "@/components/LeaderboardPodium";
import { EmojiText } from "@/components/PixelEmoji";
import { useStillMotion } from "@/components/PixelLoop";
import UiIcon from "@/components/UiIcon";
import { chatOpenRequestAtom, fetchChatHistory, fetchChatRooms, previewText, watchRooms, type ChatMessage } from "@/constants/Chat";
import { addArrivals, bannerShownAtom, boardDraggingAtom, chatRoomsAtom, dropRoom, newArrivals, newMessagesKey, noticeTarget, openChatRoomAtom, titleWithCount, unreadCounts, watchedRoomIds, type PendingNotice, type SeenRooms } from "@/constants/ChatInbox";
import { CHAT_LOOK as L } from "@/constants/ChatLook";
import { useLanguage } from "@/constants/Localization";
import { subscribeToChatPushTaps } from "@/constants/Notifications";
import { useSoundSettings } from "@/constants/Sound";
import { useAccountIdentity } from "@/hooks/useAccountIdentity";
import { MenuStateType, useAppState } from "@/hooks/useAppState";

/** Without the live channel (a chat opened by someone new) a message is found this soon. */
const POLL_MS = 45000;
const VISIBLE_MS = 4500;
const SOUND_GAP_MS = 4000;

/** Keeps the unread counts fresh for the whole app and shows the notice about a new message at the top. */
export default function ChatToastHost() {
	const { signedIn } = useAccountIdentity();
	const [rooms, setRooms] = useAtom(chatRoomsAtom);
	const openRoom = useAtomValue(openChatRoomAtom);
	const dragging = useAtomValue(boardDraggingAtom);
	const banner = useAtomValue(bannerShownAtom);
	const rewardOpen = useAtomValue(dailyRewardOpenAtom);
	const [away, setAway] = useState(false);
	// a block under the finger, the reward window, an achievement banner or a page nobody looks at: the notice waits its turn
	const waiting = dragging || banner || rewardOpen || away;
	const setRequest = useSetAtom(chatOpenRequestAtom);
	const [appState, , appendAppState] = useAppState();
	const { t } = useLanguage();
	const { playSfx } = useSoundSettings();
	const insets = useSafeAreaInsets();
	const still = useStillMotion();
	const seen = useRef<SeenRooms | null>(null);
	const lastSound = useRef(0);
	const [notice, setNotice] = useState<PendingNotice | null>(null);
	const [last, setLast] = useState<{ room: string; message: ChatMessage } | null>(null);

	const refresh = useCallback(async () => {
		const list = await fetchChatRooms();
		if (list) setRooms(list);
	}, [setRooms]);

	useEffect(() => {
		if (!signedIn) {
			// signed out: nothing is asked for and nothing of the last player stays
			seen.current = null;
			setRooms(null);
			setNotice(null);
			return;
		}
		const check = () => { if (AppState.currentState !== "background") void refresh(); };
		check();
		const timer = setInterval(check, POLL_MS);
		const back = AppState.addEventListener("change", (state) => { setAway(state === "background"); if (state === "active") void refresh(); });
		return () => { clearInterval(timer); back.remove(); };
	}, [signedIn, refresh, setRooms]);

	const watched = watchedRoomIds(rooms, openRoom).join(",");
	useEffect(() => {
		if (!signedIn || !watched) return;
		let timer: ReturnType<typeof setTimeout> | undefined;
		// several messages in a row are one look at the list
		const stop = watchRooms(watched.split(","), () => {
			if (timer) return;
			timer = setTimeout(() => { timer = undefined; void refresh(); }, 600);
		});
		return () => { if (timer) clearTimeout(timer); stop(); };
	}, [signedIn, watched, refresh]);

	useEffect(() => {
		if (!signedIn || !rooms) return;
		const result = newArrivals(seen.current, rooms, openRoom);
		seen.current = result.seen;
		if (result.arrivals.length === 0) return;
		setNotice((current) => addArrivals(current, result.arrivals));
		const now = Date.now();
		if (!away && now - lastSound.current > SOUND_GAP_MS) {
			lastSound.current = now;
			void playSfx("chatPing");
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps -- only a new list can bring news
	}, [rooms]);

	// in a browser the tab itself says how many wait, seen from another tab too
	const unread = unreadCounts(rooms, openRoom).total;
	useEffect(() => {
		if (Platform.OS === "web" && typeof document !== "undefined") document.title = titleWithCount(document.title, unread);
	}, [unread]);

	// the conversation that is opened needs no notice
	useEffect(() => { setNotice((current) => dropRoom(current, openRoom)); }, [openRoom]);

	const newest = notice?.rooms[notice.rooms.length - 1];
	const total = notice?.rooms.reduce((sum, entry) => sum + entry.count, 0) ?? 0;

	// who wrote: the list only has the text
	const newestId = newest?.room.id;
	const newestAt = newest?.room.lastAt;
	useEffect(() => {
		if (!newestId) return;
		let active = true;
		void fetchChatHistory(newestId, { limit: 1 }).then((list) => {
			const message = list?.[list.length - 1];
			if (active && message && !message.mine) setLast({ room: newestId, message });
		});
		return () => { active = false; };
	}, [newestId, newestAt]);

	// the time on screen stands still while the notice waits
	useEffect(() => {
		if (!notice || waiting) return;
		const timer = setTimeout(() => setNotice(null), VISIBLE_MS);
		return () => clearTimeout(timer);
	}, [notice, waiting]);

	const open = useCallback((target: { room?: string; tab?: "guild" | "chats" }) => {
		setNotice(null);
		setRequest(target);
		if (appState.current !== MenuStateType.CHAT) appendAppState(MenuStateType.CHAT);
	}, [appState, appendAppState, setRequest]);

	// a tap on the phone's own notification about a message
	const openRef = useRef(open);
	openRef.current = open;
	useEffect(() => subscribeToChatPushTaps((data) => openRef.current(data.guild ? { tab: "guild" } : data.room ? { room: data.room } : { tab: "chats" })), []);

	const inGame = !!appState.containsGameMode() || !!appState.containsState(MenuStateType.MULTIPLAYER_GAME) || !!appState.containsState(MenuStateType.MORE_GAMES);
	const card = useMemo(() => {
		if (!notice || !newest) return null;
		const message = last?.room === newest.room.id ? last.message : null;
		const single = notice.rooms.length === 1;
		const roomName = newest.room.name ?? "?";
		const who = message?.name ?? roomName;
		const inRoom = newest.room.kind === "dm" || who === roomName ? "" : ` · ${roomName}`;
		const title = single ? `${who}${inRoom}` : t("chat.inChats");
		const body = total > 1
			? t(newMessagesKey(total), { n: total })
			: previewText(message?.body ?? newest.room.lastBody, 60) || `📷 ${t("chat.picture")}`;
		return { title, body, face: single ? { name: who, url: message?.avatar ?? newest.room.avatar } : null };
	}, [notice, newest, last, total, t]);

	if (!card || !notice || waiting) return null;

	return (
		<View pointerEvents="box-none" style={[styles.layer, { paddingTop: insets.top + (inGame ? 2 : 10) }]}>
			<Animated.View pointerEvents="box-none" entering={still ? undefined : FadeInUp.duration(220)} exiting={still ? undefined : FadeOutUp.duration(180)}>
				<Pressable onPress={() => open(noticeTarget(notice))} accessibilityRole="button" accessibilityLabel={`${card.title}. ${card.body}`} testID="chat-toast" style={[styles.card, inGame && styles.cardSmall]}>
					{card.face ? <LeaderboardAvatar name={card.face.name} url={card.face.url} size={inGame ? 20 : 34} /> : <UiIcon name="chat" size={inGame ? 16 : 26} />}
					<View style={styles.lines}>
						<Text style={[styles.title, inGame && styles.titleSmall]} numberOfLines={1}>{card.title}</Text>
						<EmojiText style={[styles.body, inGame && styles.bodySmall]} numberOfLines={1} text={card.body} />
					</View>
				</Pressable>
			</Animated.View>
		</View>
	);
}

const styles = StyleSheet.create({
	layer: { position: "absolute", top: 0, left: 0, right: 0, alignItems: "center", zIndex: 900 },
	card: { flexDirection: "row", alignItems: "center", gap: 10, width: 320, maxWidth: "94%", minHeight: 54, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 2, borderColor: L.accentBorder, backgroundColor: L.back },
	// during a game: narrow, so the buttons in the corners stay free, and low enough to stay above the board
	cardSmall: { width: 210, minHeight: 36, gap: 6, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, borderWidth: 1 },
	lines: { flex: 1, minWidth: 0 },
	title: { fontFamily: "SilkscreenBold", fontSize: 11, color: L.sky },
	titleSmall: { fontSize: 9 },
	body: { fontFamily: "Silkscreen", fontSize: 11, color: L.text, marginTop: 2 },
	bodySmall: { fontSize: 9, marginTop: 0 },
});
