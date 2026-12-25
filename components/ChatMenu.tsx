import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useAtom, useAtomValue } from "jotai";
import { chatRoomsAtom, openChatRoomAtom, unreadCounts, unreadLabel } from "@/constants/ChatInbox";
import PixelLoader from "@/components/PixelLoader";
import { EmojiText } from "@/components/PixelEmoji";
import UiIcon from "@/components/UiIcon";
import { ChatButton, EmptyCard } from "@/components/ChatParts";
import { CHAT_LOOK as L } from "@/constants/ChatLook";
import ChatRoom from "@/components/ChatRoom";
import ChatTermsCard from "@/components/ChatTermsCard";
import GuildPanel from "@/components/GuildPanel";
import { LeaderboardAvatar } from "@/components/LeaderboardPodium";
import { getPopupScale } from "@/components/SimplePopupView";
import { useLanguage } from "@/constants/Localization";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useKeyboardOverlap } from "@/hooks/useKeyboardOverlap";
import { MenuStateType, useSetAppState } from "@/hooks/useAppState";
import { useAccountIdentity } from "@/hooks/useAccountIdentity";
import { setProfileAuthIntent } from "@/constants/ProfileIntent";
import { gameAlert } from "@/constants/GameDialog";
import { askBlock } from "@/constants/ChatSafety";
import { track } from "@/constants/Analytics";
import {
	GROUP_MAX_MEMBERS,
	POLL_MS,
	addToChatGroup,
	chatOpenRequestAtom,
	createChatGroup,
	fetchBlockedPlayers,
	fetchChatFriends,
	fetchChatRooms,
	fetchChatTerms,
	fetchRoomMembers,
	globalRoomFor,
	leaveChatRoom,
	openChatWithFriend,
	previewText,
	unblockPlayer,
	type ChatFriend,
	type ChatRoomInfo,
	type PersonRow,
} from "@/constants/Chat";

type Tab = "global" | "guild" | "chats";
type Picker = "dm" | "group" | "add" | "blocked" | null;
const PICKER_TITLES = { dm: "chat.pickFriend", group: "chat.newGroup", add: "chat.addMember", blocked: "chat.blockedList" } as const;

/** The messenger: the global chat, the player's guild, and private and group chats with friends. */
export default function ChatMenu() {
	const { t, language } = useLanguage();
	const [, appendAppState, popAppState] = useSetAppState();
	const { checked, signedIn } = useAccountIdentity();
	const { width, height } = useWindowDimensions();
	const scale = getPopupScale(width, height);
	const keyboard = useKeyboardOverlap(scale > 1 ? scale : 1);
	const [request, setRequest] = useAtom(chatOpenRequestAtom);
	const [tab, setTab] = useState<Tab>("global");
	// the menu button, the notices and this screen read the same list, so a count never differs between them
	const [rooms, setRooms] = useAtom(chatRoomsAtom);
	const reading = useAtomValue(openChatRoomAtom);
	const [failed, setFailed] = useState(false);
	const [openRoom, setOpenRoom] = useState<ChatRoomInfo | null>(null);
	const [picker, setPicker] = useState<Picker>(null);
	const [terms, setTerms] = useState<"loading" | "needed" | "ok" | "failed">("loading");
	const ready = signedIn && terms === "ok";

	const checkTerms = useCallback(async () => {
		setTerms("loading");
		const accepted = await fetchChatTerms();
		setTerms(accepted === null ? "failed" : accepted ? "ok" : "needed");
	}, []);
	useEffect(() => { if (signedIn) void checkTerms(); }, [signedIn, checkTerms]);

	const [enter] = useState(() => new Animated.Value(0));
	useEffect(() => {
		Animated.timing(enter, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
	}, [enter]);

	const loadRooms = useCallback(async () => {
		const list = await fetchChatRooms();
		if (list === null) { setFailed(true); return null; }
		setFailed(false);
		setRooms(list);
		return list;
	}, [setRooms]);

	const back = useCallback(() => {
		if (picker) { setPicker(null); return; }
		// the list again, with what was just read no longer counted
		if (openRoom) { setOpenRoom(null); void loadRooms(); return; }
		popAppState();
	}, [picker, openRoom, popAppState, loadRooms]);
	useEscapeKey(back);

	useEffect(() => {
		if (!ready) return;
		void loadRooms();
		const timer = setInterval(() => { void loadRooms(); }, POLL_MS * 3);
		return () => clearInterval(timer);
	}, [ready, loadRooms]);

	// Another screen (a friend's profile, the friends list) asked to open a conversation.
	useEffect(() => {
		if (!request || !ready) return;
		if (request.tab) { setTab(request.tab); setOpenRoom(null); setPicker(null); }
		if (request.room) {
			setPicker(null);
			setTab("chats");
			void loadRooms().then((list) => {
				const found = list?.find((room) => room.id === request.room);
				if (found) setOpenRoom(found);
			});
		}
		setRequest(null);
	}, [request, ready, loadRooms, setRequest]);

	const globalRoom = useMemo(() => (rooms ? globalRoomFor(rooms, language) : undefined), [rooms, language]);
	const privateRooms = useMemo(() => (rooms ?? []).filter((room) => room.kind === "dm" || room.kind === "group"), [rooms]);
	const unread = unreadCounts(rooms, reading);

	const openGuestProfile = () => { setProfileAuthIntent("login"); appendAppState(MenuStateType.PROFILE); };

	const startChat = async (friend: ChatFriend) => {
		const result = await openChatWithFriend(friend.user);
		if (result.status !== "ok" || !result.room) {
			gameAlert(t("chat.title"), result.status === "not_friends" ? t("chat.notFriends") : t("chat.sendFailed"));
			return;
		}
		const list = await loadRooms();
		const found = list?.find((room) => room.id === result.room);
		setPicker(null);
		if (found) { track("chat_dm_open"); setOpenRoom(found); }
	};

	const makeGroup = async (name: string, friends: ChatFriend[]) => {
		const result = await createChatGroup(name, friends.map((friend) => friend.user));
		if (result.status !== "ok" || !result.room) {
			const key = `chat.groupFail.${result.status}`;
			const text = t(key);
			gameAlert(t("chat.title"), text === key ? t("chat.sendFailed") : text);
			return;
		}
		const list = await loadRooms();
		const found = list?.find((room) => room.id === result.room);
		setPicker(null);
		if (found) { track("chat_group_create", { size: friends.length + 1 }); setOpenRoom(found); }
	};

	const addMember = async (friend: ChatFriend) => {
		if (!openRoom) return;
		const status = await addToChatGroup(openRoom.id, friend.user);
		setPicker(null);
		if (status !== "ok") {
			const key = `chat.groupFail.${status}`;
			const text = t(key);
			gameAlert(t("chat.title"), text === key ? t("chat.sendFailed") : text);
		} else {
			void loadRooms();
		}
	};

	const leaveOpenRoom = () => {
		if (!openRoom) return;
		const room = openRoom;
		gameAlert(t("chat.leaveTitle"), room.kind === "group" ? t("chat.leaveGroupAsk", { name: room.name ?? "" }) : t("chat.leaveDmAsk", { name: room.name ?? "" }), [
			{ text: t("chat.leave"), style: "destructive", onPress: () => void leaveChatRoom(room.id).then(() => { setOpenRoom(null); void loadRooms(); }) },
			{ text: t("common.cancel"), style: "cancel" },
		]);
	};

	const blockOther = () => {
		if (!openRoom?.other) return;
		askBlock(t, { user: openRoom.other, name: openRoom.name ?? "?" }, (ok) => {
			if (!ok) { gameAlert(t("chat.title"), t("chat.sendFailed")); return; }
			setOpenRoom(null);
			void loadRooms();
		});
	};

	const tabs: { id: Tab; label: string; count: number }[] = [
		{ id: "global", label: t("chat.tabGlobal"), count: 0 },
		{ id: "guild", label: t("chat.tabGuild"), count: unread.guild },
		{ id: "chats", label: t("chat.tabChats"), count: unread.chats },
	];

	const title = picker ? t(PICKER_TITLES[picker]) : openRoom ? roomTitle(openRoom, t) : t("chat.title");

	return (
		<Animated.View style={[styles.frame, { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }, ...(scale > 1 ? [{ scale }] : [])] }]}>
			<View style={styles.topBar}>
				{/* two equal sides keep the title in the middle of the window whatever stands beside it */}
				<View style={styles.side}><ChatButton text={t("common.back")} onClick={back} tone="plain" style={styles.backButton} textStyle={styles.backText} /></View>
				<Text style={[styles.header, { color: L.text }]} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
				<View style={[styles.side, styles.headActions]}>
					{openRoom && !picker && <>
						{openRoom.kind === "group" && <Text style={styles.headLink} onPress={() => setPicker("add")} accessibilityRole="button">{t("chat.add")}</Text>}
						{openRoom.kind === "dm" && openRoom.other && <Text style={styles.headLink} onPress={blockOther} accessibilityRole="button" accessibilityLabel={t("chat.blockTitle")}>{t("chat.blockShort")}</Text>}
						{(openRoom.kind === "group" || openRoom.kind === "dm") && <Text style={[styles.headLink, { color: L.danger }]} onPress={leaveOpenRoom} accessibilityRole="button">{t("chat.leave")}</Text>}
					</>}
				</View>
			</View>

			{checked && !signedIn && (
				<Pressable onPress={openGuestProfile} accessibilityRole="button" style={styles.guestCard}>
					<View style={{ flex: 1 }}>
						<Text style={styles.guestTitle}>{t("chat.guestTitle")}</Text>
						<Text style={styles.guestText}>{t("chat.guestText")}</Text>
					</View>
					<Text style={styles.guestButton}>{t("pass.guestButton")}</Text>
				</Pressable>
			)}

			{signedIn && terms !== "ok" && (
				<View style={styles.body}>
					{terms === "needed" ? <ChatTermsCard onAccepted={() => { track("chat_terms_accept"); setTerms("ok"); }} />
						: terms === "failed" ? <Failed onRetry={() => void checkTerms()} />
						: <Centered><PixelLoader size="large" color={L.text} /></Centered>}
				</View>
			)}

			{ready && !picker && !openRoom && (
				<View style={styles.tabs} accessibilityRole="tablist">
					{tabs.map((item) => (
						<Pressable key={item.id} onPress={() => setTab(item.id)} accessibilityRole="tab" accessibilityState={{ selected: tab === item.id }} style={[styles.tab, tab === item.id && styles.tabOn]}>
							<Text style={[styles.tabText, tab === item.id && { color: L.accentText }]}>{item.label}</Text>
							{item.count > 0 && <Text testID={`chat-count-${item.id}`} style={styles.tabCount}>{unreadLabel(item.count)}</Text>}
						</Pressable>
					))}
				</View>
			)}

			{ready && (
				<View ref={keyboard.ref} onLayout={keyboard.onLayout} collapsable={false} style={[styles.body, { paddingBottom: keyboard.overlap }]}>
					{picker === "blocked" ? (
						<BlockedList onChange={() => void loadRooms()} />
					) : picker ? (
						<FriendPicker mode={picker} excludeRoom={picker === "add" ? openRoom?.id ?? null : null} onPickFriend={picker === "add" ? addMember : startChat} onCreateGroup={makeGroup} />
					) : openRoom ? (
						<ChatRoom roomId={openRoom.id} pictures />
					) : tab === "global" ? (
						globalRoom ? <ChatRoom roomId={globalRoom.id} readMarks={false} /> : failed ? <Failed onRetry={() => void loadRooms()} /> : <Centered><PixelLoader size="large" color={L.text} /></Centered>
					) : tab === "guild" ? (
						<GuildPanel />
					) : (
						<RoomList rooms={privateRooms} loading={rooms === null && !failed} failed={failed} onRetry={() => void loadRooms()} onOpen={setOpenRoom} onNewChat={() => setPicker("dm")} onNewGroup={() => setPicker("group")} onBlocked={() => setPicker("blocked")} />
					)}
				</View>
			)}
		</Animated.View>
	);
}

function roomTitle(room: ChatRoomInfo, t: (key: string, vars?: Record<string, string | number>) => string): string {
	if (room.kind === "group") return room.name ?? t("chat.group");
	return room.name ?? "?";
}

function Centered({ children }: { children: React.ReactNode }) {
	return <View style={styles.centered}>{children}</View>;
}

function Failed({ onRetry }: { onRetry: () => void }) {
	const { t } = useLanguage();
	return (
		<Centered>
			<Text style={styles.failText}>{t("chat.loadFailed")}</Text>
			<ChatButton text={t("chat.retry")} onClick={onRetry} tone="indigo" style={styles.smallButton} textStyle={styles.smallText} />
		</Centered>
	);
}

function RoomList({ rooms, loading, failed, onRetry, onOpen, onNewChat, onNewGroup, onBlocked }: {
	rooms: ChatRoomInfo[];
	loading: boolean;
	failed: boolean;
	onRetry: () => void;
	onOpen: (room: ChatRoomInfo) => void;
	onNewChat: () => void;
	onNewGroup: () => void;
	onBlocked: () => void;
}) {
	const { t } = useLanguage();
	return (
		<ScrollView style={styles.fill} contentContainerStyle={styles.listBody} keyboardShouldPersistTaps="handled">
			<View style={styles.newRow}>
				<ChatButton text={t("chat.newChat")} onClick={onNewChat} tone="green" style={styles.newButton} textStyle={styles.smallText} />
				<ChatButton text={t("chat.newGroup")} onClick={onNewGroup} tone="gold" style={styles.newButton} textStyle={styles.smallText} />
			</View>
			{loading && <PixelLoader size="small" color={L.text} />}
			{failed && rooms.length === 0 && <Failed onRetry={onRetry} />}
			{!loading && !failed && rooms.length === 0 && <EmptyCard emoji="🤝" title={t("chat.noChatsTitle")} text={t("chat.noChats")} />}
			{rooms.map((room) => (
				<Pressable key={room.id} onPress={() => onOpen(room)} accessibilityRole="button" style={styles.roomCard}>
					{room.kind === "dm" ? <LeaderboardAvatar name={room.name ?? "?"} url={room.avatar} size={36} /> : <View style={styles.groupIcon}><UiIcon name="people" size={18} /></View>}
					<View style={{ flex: 1 }}>
						<Text style={[styles.roomName, { color: L.text }]} numberOfLines={1}>{roomTitle(room, t)}{room.kind === "group" && room.members ? ` · ${room.members}` : ""}</Text>
						<EmojiText style={[styles.roomLast, { color: L.muted }]} numberOfLines={1} text={room.lastImage ? `📷 ${previewText(room.lastBody) || t("chat.picture")}` : previewText(room.lastBody) || t("chat.emptyShort")} />
					</View>
					{room.unread > 0 && <Text style={styles.badge}>{unreadLabel(room.unread)}</Text>}
				</Pressable>
			))}
			<Text style={styles.quietLink} onPress={onBlocked} accessibilityRole="button">{t("chat.blockedList")}</Text>
		</ScrollView>
	);
}

/** Players this one has blocked, each with a way back. */
function BlockedList({ onChange }: { onChange: () => void }) {
	const { t } = useLanguage();
	const [people, setPeople] = useState<PersonRow[] | null>(null);
	const [failed, setFailed] = useState(false);
	const [busy, setBusy] = useState(false);

	const load = useCallback(async () => {
		setFailed(false);
		const list = await fetchBlockedPlayers();
		if (list) setPeople(list);
		else setFailed(true);
	}, []);
	useEffect(() => { void load(); }, [load]);

	const unblock = async (person: PersonRow) => {
		if (busy) return;
		setBusy(true);
		await unblockPlayer(person.user);
		await load();
		setBusy(false);
		onChange();
	};

	if (failed) return <Failed onRetry={() => void load()} />;
	return (
		<ScrollView style={styles.fill} contentContainerStyle={styles.listBody}>
			{people === null && <PixelLoader size="small" color={L.text} />}
			{people?.length === 0 && <EmptyCard emoji="🛡️" title={t("chat.noBlocked")} text={t("chat.noBlockedHint")} />}
			{people?.map((person) => (
				<View key={person.user} style={styles.roomCard}>
					<LeaderboardAvatar name={person.name} url={person.avatar} size={32} />
					<Text style={[styles.roomName, { color: L.text, flex: 1 }]} numberOfLines={1}>{person.name}</Text>
					<ChatButton text={t("chat.unblock")} onClick={() => void unblock(person)} tone="plain" disabled={busy} style={styles.smallButton} textStyle={styles.smallText} />
				</View>
			))}
		</ScrollView>
	);
}

function FriendPicker({ mode, excludeRoom, onPickFriend, onCreateGroup }: {
	mode: Exclude<Picker, "blocked" | null>;
	excludeRoom: string | null;
	onPickFriend: (friend: ChatFriend) => void;
	onCreateGroup: (name: string, friends: ChatFriend[]) => void;
}) {
	const { t } = useLanguage();
	const [friends, setFriends] = useState<ChatFriend[] | null>(null);
	const [chosen, setChosen] = useState<Set<string>>(new Set());
	const [name, setName] = useState("");
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		let active = true;
		void (async () => {
			const [all, present] = await Promise.all([fetchChatFriends(), excludeRoom ? fetchRoomMembers(excludeRoom) : Promise.resolve([])]);
			if (!active) return;
			const skip = new Set(present.map((person) => person.user));
			setFriends(all.filter((friend) => !skip.has(friend.user)));
		})();
		return () => { active = false; };
	}, [excludeRoom]);

	const toggle = (id: string) => setChosen((current) => {
		const next = new Set(current);
		if (next.has(id)) next.delete(id);
		else if (next.size < GROUP_MAX_MEMBERS - 1) next.add(id);
		return next;
	});

	const create = async () => {
		if (busy || !friends) return;
		setBusy(true);
		await onCreateGroup(name, friends.filter((friend) => chosen.has(friend.user)));
		setBusy(false);
	};

	const ready = name.trim().length > 0 && chosen.size > 0 && !busy;

	return (
		<ScrollView style={styles.fill} contentContainerStyle={styles.listBody} keyboardShouldPersistTaps="handled">
			{mode === "group" && (
				<>
					<TextInput style={[styles.field, { color: L.text }]} value={name} onChangeText={setName} placeholder={t("chat.groupName")} placeholderTextColor={L.placeholder} maxLength={30} accessibilityLabel={t("chat.groupName")} />
					<Text style={[styles.note, { color: L.muted }]}>{t("chat.groupPick", { n: chosen.size, max: GROUP_MAX_MEMBERS - 1 })}</Text>
				</>
			)}
			{friends === null && <PixelLoader size="small" color={L.text} />}
			{friends !== null && friends.length === 0 && <EmptyCard emoji="👋" title={t("chat.noFriendsTitle")} text={t("chat.noFriends")} />}
			{friends?.map((friend) => {
				const on = chosen.has(friend.user);
				return (
					<Pressable key={friend.user} onPress={() => (mode === "group" ? toggle(friend.user) : onPickFriend(friend))} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.roomCard, on && { borderColor: L.gold }]}>
						<LeaderboardAvatar name={friend.name} url={friend.avatar} size={32} />
						<Text style={[styles.roomName, { color: L.text, flex: 1 }]} numberOfLines={1}>{friend.name}</Text>
						{mode === "group" && <Text style={[styles.check, on && { color: L.gold }]}>{on ? "✓" : "○"}</Text>}
					</Pressable>
				);
			})}
			{mode === "group" && <ChatButton text={t("chat.createGroup")} onClick={() => void create()} tone="gold" disabled={!ready} style={styles.bigButton} textStyle={styles.bigText} />}
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	frame: { width: "90%", height: "80%", maxWidth: 480, maxHeight: 760, borderRadius: 20, borderWidth: 2, borderColor: L.border, backgroundColor: L.back, position: "absolute", zIndex: 100, overflow: "hidden" },
	topBar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 4 },
	backButton: { alignSelf: "flex-start", width: 80, minWidth: 80, height: 38, minHeight: 38, margin: 0, paddingHorizontal: 8 },
	backText: { fontSize: 12 },
	side: { flexGrow: 1, flexBasis: 80, minWidth: 80, alignItems: "flex-start" },
	header: { flexShrink: 1, fontFamily: "Silkscreen", fontSize: 18, textAlign: "center" },
	headActions: { alignItems: "flex-end", gap: 6 },
	headLink: { fontFamily: "SilkscreenBold", fontSize: 10, color: L.sky },
	quietLink: { fontFamily: "Silkscreen", fontSize: 10, color: L.muted, textDecorationLine: "underline", paddingVertical: 8 },
	guestCard: { margin: 12, flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 10, borderWidth: 2, borderColor: L.accentBorder, backgroundColor: L.accent },
	guestTitle: { fontFamily: "Silkscreen", fontSize: 14, color: L.gold },
	guestText: { fontFamily: "Silkscreen", fontSize: 10, lineHeight: 15, color: L.muted, marginTop: 4 },
	guestButton: { fontFamily: "Silkscreen", fontSize: 13, color: "#FFF0CF", backgroundColor: "#735829", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 6, overflow: "hidden" },
	tabs: { flexDirection: "row", gap: 6, paddingHorizontal: 12, paddingVertical: 8 },
	tab: { flex: 1, paddingVertical: 9, borderRadius: 8, borderWidth: 1, borderColor: L.border, alignItems: "center" },
	tabOn: { backgroundColor: L.accent, borderColor: L.accentBorder },
	tabText: { fontFamily: "SilkscreenBold", fontSize: 11, color: L.muted },
	tabCount: { position: "absolute", top: -5, right: -3, minWidth: 18, textAlign: "center", fontFamily: "SilkscreenBold", fontSize: 9, color: "#FFFFFF", backgroundColor: L.badge, paddingHorizontal: 4, paddingVertical: 1, borderRadius: 9, overflow: "hidden" },
	body: { flex: 1 },
	fill: { flex: 1, width: "100%" },
	centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
	failText: { fontFamily: "Silkscreen", fontSize: 11, color: L.danger, textAlign: "center" },
	note: { fontFamily: "Silkscreen", fontSize: 10, lineHeight: 15, textAlign: "center" },
	smallButton: { minWidth: 0, height: 36, margin: 0, paddingHorizontal: 16, borderRadius: 8 },
	smallText: { fontSize: 12 },
	bigButton: { alignSelf: "stretch", marginHorizontal: "3%", height: 46, borderRadius: 8 },
	bigText: { fontSize: 14 },
	listBody: { alignItems: "center", gap: 8, padding: 10, paddingBottom: 20 },
	newRow: { flexDirection: "row", gap: 8, alignSelf: "stretch" },
	newButton: { flex: 1, minWidth: 0, height: 40, margin: 0, paddingHorizontal: 8, borderRadius: 8 },
	roomCard: { alignSelf: "stretch", flexDirection: "row", alignItems: "center", gap: 10, padding: 9, borderRadius: 10, borderWidth: 1, borderColor: L.border, backgroundColor: L.card },
	groupIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: L.raised, alignItems: "center", justifyContent: "center" },
	roomName: { fontFamily: "SilkscreenBold", fontSize: 12 },
	roomLast: { fontFamily: "Silkscreen", fontSize: 10, marginTop: 2 },
	badge: { fontFamily: "SilkscreenBold", fontSize: 11, color: "#FFFFFF", backgroundColor: L.badge, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10, overflow: "hidden" },
	check: { fontFamily: "SilkscreenBold", fontSize: 18, color: L.muted },
	field: { alignSelf: "stretch", minHeight: 40, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: L.border, backgroundColor: L.card, fontFamily: "Silkscreen", fontSize: 12 },
});
