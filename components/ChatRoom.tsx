import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import PixelLoader from "@/components/PixelLoader";
import { ChatButton, DayPlate, EmptyCard } from "@/components/ChatParts";
import { CHAT_LOOK as L } from "@/constants/ChatLook";
import { LeaderboardAvatar } from "@/components/LeaderboardPodium";
import { useLanguage } from "@/constants/Localization";
import { useIsAdmin } from "@/constants/Admin";
import { useSetAtom } from "jotai";
import { readRoomAtom, openChatRoomAtom } from "@/constants/ChatInbox";
import { useOpenPlayerProfile } from "@/constants/PlayerProfile";
import { askBlock, askReport } from "@/constants/ChatSafety";
import { EmojiText, PixelEmoji } from "@/components/PixelEmoji";
import { isBigEmoji } from "@/constants/PixelEmoji";
import { dayLabel, dayNumber, dayStarts } from "@/constants/ChatDays";
import ChatPictureView from "@/components/ChatPictureView";
import { pickChatPicture, removeChatPicture, uploadChatPicture, type ChatPicture } from "@/constants/ChatImage";
import {
	CHAT_EMOJI,
	MESSAGE_MAX,
	POLL_MS,
	deleteChatMessage,
	fetchChatHistory,
	caretAfterEdit,
	insertAt,
	markChatRead,
	mergeMessages,
	refreshMessages,
	reportChatMessage,
	sendChatMessage,
	watchRoom,
	type ChatMessage,
	type SendStatus,
} from "@/constants/Chat";


function clock(at: string): string {
	const date = new Date(at);
	if (Number.isNaN(date.getTime())) return "";
	return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/** One conversation: the messages of a room, live, with the box to write in pinned at the bottom. */
export default function ChatRoom({ roomId, canModerate = false, readMarks = true, pictures = false }: {
	roomId: string;
	canModerate?: boolean;
	readMarks?: boolean;
	/** Whether pictures may be sent here: everywhere but the global chat. */
	pictures?: boolean;
}) {
	const { t, language } = useLanguage();
	const openProfile = useOpenPlayerProfile();
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [loaded, setLoaded] = useState(false);
	const [failed, setFailed] = useState(false);
	const [hasOlder, setHasOlder] = useState(false);
	const [draft, setDraft] = useState("");
	const [sending, setSending] = useState(false);
	const [notice, setNotice] = useState<string | null>(null);
	const [selected, setSelected] = useState<number | null>(null);
	const [picture, setPicture] = useState<ChatPicture | null>(null);
	const [emojiOpen, setEmojiOpen] = useState(false);
	// an open chat outlives midnight: what was "Today" becomes "Yesterday" by itself
	const [today, setToday] = useState(() => dayNumber(Date.now())!);
	const cursor = useRef(0);
	const box = useRef<TextInput>(null);
	const lastId = useRef(0);
	const firstId = useRef(0);
	const lastRoom = useRef(roomId);
	const isAdmin = useIsAdmin();

	useEffect(() => {
		const list = messages;
		lastId.current = list.length ? list[list.length - 1].id : 0;
		firstId.current = list.length ? list[0].id : 0;
	}, [messages]);

	const showNotice = useCallback((text: string) => {
		setNotice(text);
		setTimeout(() => setNotice((current) => (current === text ? null : current)), 3500);
	}, []);

	// The open conversation counts as read at once and is never announced.
	const setOpenChat = useSetAtom(openChatRoomAtom);
	const noteRead = useSetAtom(readRoomAtom);
	useEffect(() => {
		setOpenChat(roomId);
		return () => setOpenChat((current) => (current === roomId ? null : current));
	}, [roomId, setOpenChat]);
	const newestAt = messages.length ? messages[messages.length - 1].at : undefined;
	useEffect(() => { if (readMarks) noteRead({ room: roomId, at: newestAt }); }, [roomId, newestAt, readMarks, noteRead]);

	const loadNew = useCallback(async () => {
		const rows = lastId.current > 0 ? await fetchChatHistory(roomId, { after: lastId.current, limit: 50 }) : await fetchChatHistory(roomId, { limit: 40 });
		if (rows === null) return;
		setFailed(false);
		if (rows.length > 0) {
			setMessages((current) => mergeMessages(current, rows));
			if (readMarks) void markChatRead(roomId);
		}
		setLoaded(true);
		if (lastId.current === 0) setHasOlder(rows.length >= 40);
	}, [roomId, readMarks]);

	const refresh = useCallback(async () => {
		const room = lastRoom.current, before = lastId.current, rows = await fetchChatHistory(room, { limit: 40 });
		if (rows === null || room !== lastRoom.current) return;
		setMessages((current) => refreshMessages(current, rows, 40, before));
		if (readMarks && rows.length > 0 && rows[rows.length - 1].id > before) void markChatRead(room);
	}, [readMarks]);

	useEffect(() => {
		let active = true;
		lastRoom.current = roomId;
		setMessages([]);
		setLoaded(false);
		setFailed(false);
		setSelected(null);
		setPicture(null);
		lastId.current = 0;
		void (async () => {
			const rows = await fetchChatHistory(roomId, { limit: 40 });
			if (!active) return;
			if (rows === null) { setFailed(true); setLoaded(true); return; }
			setMessages(rows);
			setHasOlder(rows.length >= 40);
			setLoaded(true);
			if (readMarks) void markChatRead(roomId);
		})();
		const stop = watchRoom(roomId, () => { if (active) void loadNew(); });
		// realtime tells of what is new, not of what has been taken down: every third time the newest ones are read again
		let turn = 0;
		const timer = setInterval(() => { if (!active) return; setToday(dayNumber(Date.now())!); void (++turn % 3 ? loadNew() : refresh()); }, POLL_MS);
		return () => { active = false; stop(); clearInterval(timer); };
	}, [roomId, loadNew, refresh, readMarks]);

	const loadOlder = useCallback(async () => {
		if (!hasOlder || firstId.current === 0) return;
		const rows = await fetchChatHistory(roomId, { before: firstId.current, limit: 40 });
		if (!rows) return;
		setHasOlder(rows.length >= 40);
		setMessages((current) => mergeMessages(current, rows));
	}, [hasOlder, roomId]);

	const statusText = (status: SendStatus): string | null => {
		switch (status) {
			case "ok": return null;
			case "empty": return null;
			case "slow": return t("chat.slow");
			case "terms": return t("chat.termsNeeded");
			case "muted": return t("chat.muted");
			case "links": return t("chat.links");
			case "not_friends": return t("chat.notFriends");
			case "no_images": return t("chat.noImages");
			case "no_room": return t("chat.noRoom");
			default: return t("chat.sendFailed");
		}
	};

	const send = useCallback(async () => {
		const text = draft.trim();
		if ((!text && !picture) || sending) return;
		// a browser moves the focus to the button, which would hide the phone's keyboard after every message
		if (Platform.OS === "web") box.current?.focus();
		setSending(true);
		const path = picture ? await uploadChatPicture(roomId, picture) : null;
		if (picture && !path) {
			setSending(false);
			showNotice(t("chat.pictureUpload"));
			return;
		}
		const status = await sendChatMessage(roomId, text, path);
		setSending(false);
		if (status === "ok") {
			setDraft("");
			setPicture(null);
			setEmojiOpen(false);
			cursor.current = 0;
			await loadNew();
		} else {
			if (path) void removeChatPicture(path);
			const message = statusText(status);
			if (message) showNotice(message);
		}
	}, [draft, picture, sending, roomId, loadNew, showNotice]);

	const attach = async () => {
		try {
			const picked = await pickChatPicture();
			if (picked) setPicture(picked);
		} catch {
			showNotice(t("chat.pictureUpload"));
		}
	};

	// On a computer a screenshot is usually in the clipboard: Ctrl+V attaches it.
	useEffect(() => {
		if (Platform.OS !== "web" || !pictures || typeof document === "undefined") return;
		const onPaste = (event: ClipboardEvent) => {
			const file = Array.from(event.clipboardData?.files ?? []).find((entry) => entry.type.startsWith("image/"));
			if (!file) return;
			event.preventDefault();
			setPicture({ uri: URL.createObjectURL(file), width: 0, height: 0 });
		};
		document.addEventListener("paste", onPaste);
		return () => document.removeEventListener("paste", onPaste);
	}, [pictures]);

	const edit = (next: string) => {
		// A browser reports the cursor only after key presses: not after a paste from the menu, dictation or a suggested word.
		if (Platform.OS === "web") cursor.current = caretAfterEdit(draft, next);
		setDraft(next);
	};

	const addEmoji = (emoji: string) => {
		const next = insertAt(draft, emoji, cursor.current);
		if (next !== draft) cursor.current += emoji.length;
		setDraft(next);
	};

	const remove = async (message: ChatMessage) => {
		setSelected(null);
		if (await deleteChatMessage(message.id)) {
			setMessages((current) => current.filter((row) => row.id !== message.id));
			if ((message.mine || isAdmin) && message.image) void removeChatPicture(message.image);
		} else showNotice(t("chat.sendFailed"));
	};

	const report = (message: ChatMessage) => {
		setSelected(null);
		askReport(t, t("chat.reportAsk", { name: message.name }), (reason) => reportChatMessage(message.id, reason), (ok) => {
			// what a player complained about leaves their screen at once
			if (ok) setMessages((current) => current.filter((row) => row.id !== message.id));
			showNotice(t(ok ? "chat.reported" : "chat.sendFailed"));
		});
	};

	const block = (message: ChatMessage) => {
		const user = message.sender;
		setSelected(null);
		if (!user) return;
		askBlock(t, { user, name: message.name }, (ok) => {
			if (ok) setMessages((current) => current.filter((row) => row.sender !== user));
			showNotice(ok ? t("chat.blocked", { name: message.name }) : t("chat.sendFailed"));
		});
	};

	const data = useMemo(() => [...messages].reverse(), [messages]);
	const days = useMemo(() => dayStarts(messages), [messages]);

	return (
		<View style={styles.room}>
			{!loaded && <View style={styles.center}><PixelLoader size="large" color={L.text} /></View>}
			{loaded && failed && (
				<View style={styles.center}>
					<Text style={styles.failText}>{t("chat.loadFailed")}</Text>
					<ChatButton text={t("chat.retry")} onClick={() => void loadNew()} tone="indigo" style={styles.smallButton} textStyle={styles.smallText} />
				</View>
			)}
			{loaded && !failed && messages.length === 0 && <View style={[styles.center, { padding: 12 }]}><EmptyCard emoji="👋" title={t("chat.empty")} /></View>}
			{loaded && !failed && messages.length > 0 && (
				<FlatList
					style={styles.list}
					contentContainerStyle={styles.listContent}
					data={data}
					inverted
					keyExtractor={(item) => String(item.id)}
					onEndReached={() => void loadOlder()}
					onEndReachedThreshold={0.3}
					keyboardShouldPersistTaps="handled"
					renderItem={({ item }) => {
						const day = days.get(item.id);
						return (
							<View>
								{day !== undefined && <DayPlate text={dayLabel(day, today, language)} />}
								<MessageRow
									message={item}
									open={selected === item.id}
									canDelete={item.mine || canModerate || isAdmin}
									onToggle={() => setSelected((current) => (current === item.id ? null : item.id))}
									onProfile={() => openProfile(item.name)}
									onDelete={() => void remove(item)}
									onReport={() => report(item)}
									onBlock={() => block(item)}
								/>
							</View>
						);
					}}
				/>
			)}
			{notice && <Text style={styles.notice}>{notice}</Text>}
			{picture && (
				<View style={styles.attached}>
					<Image source={{ uri: picture.uri }} style={styles.thumb} resizeMode="cover" />
					<Text style={[styles.attachedText, { color: L.muted }]}>{t("chat.picture")}</Text>
					<Pressable onPress={() => setPicture(null)} disabled={sending} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("chat.detach")}>
						<Text style={styles.detach}>×</Text>
					</Pressable>
				</View>
			)}
			{emojiOpen && (
				<View style={styles.emojiPanel}>
					{CHAT_EMOJI.map((emoji) => (
						<Pressable key={emoji} onPress={() => addEmoji(emoji)} accessibilityRole="button" accessibilityLabel={emoji} style={styles.emojiCell}>
							<PixelEmoji emoji={emoji} size={24} />
						</Pressable>
					))}
				</View>
			)}
			<View style={styles.inputRow}>
				<Pressable onPress={() => setEmojiOpen((open) => !open)} accessibilityRole="button" accessibilityLabel={t("chat.emoji")} accessibilityState={{ expanded: emojiOpen }} style={[styles.tool, emojiOpen && styles.toolOn]}>
					<PixelEmoji emoji="😀" size={24} />
				</Pressable>
				{pictures && (
					<Pressable onPress={() => void attach()} disabled={sending} accessibilityRole="button" accessibilityLabel={t("chat.attach")} style={[styles.tool, picture && styles.toolOn]}>
						<PixelEmoji emoji="📷" size={24} />
					</Pressable>
				)}
				<TextInput
					ref={box}
					style={[styles.input, { color: L.text }]}
					value={draft}
					onChangeText={edit}
					placeholder={t("chat.placeholder")}
					placeholderTextColor={L.placeholder}
					maxLength={MESSAGE_MAX}
					onSelectionChange={(event) => { cursor.current = event.nativeEvent.selection.end; }}
					returnKeyType="send"
					blurOnSubmit={false}
					onSubmitEditing={() => void send()}
					accessibilityLabel={t("chat.placeholder")}
				/>
				<ChatButton text={t("chat.send")} onClick={() => void send()} tone="gold" disabled={sending || (draft.trim().length === 0 && !picture)} style={styles.sendButton} textStyle={styles.smallText} />
			</View>
		</View>
	);
}

function MessageRow({ message, open, canDelete, onToggle, onProfile, onDelete, onReport, onBlock }: {
	message: ChatMessage;
	open: boolean;
	canDelete: boolean;
	onToggle: () => void;
	onProfile: () => void;
	onDelete: () => void;
	onReport: () => void;
	onBlock: () => void;
}) {
	const { t } = useLanguage();
	const mine = message.mine;
	return (
		<View style={[styles.row, mine && styles.rowMine]}>
			{!mine && (
				<Pressable onPress={onProfile} accessibilityRole="button" accessibilityLabel={t("friends.viewProfile", { name: message.name })}>
					<LeaderboardAvatar name={message.name} url={message.avatar} size={30} />
				</Pressable>
			)}
			<View style={styles.bubbleColumn}>
				<Pressable onPress={onToggle} accessibilityRole="button" style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
					{!mine && (
						<Text style={styles.sender} numberOfLines={1} onPress={onProfile}>{message.name}</Text>
					)}
					{message.image && <ChatPictureView path={message.image} onLongPress={onToggle} />}
					{message.body !== "" && <EmojiText text={message.body} style={styles.body} big={isBigEmoji(message.body)} />}
					<Text style={styles.time}>{clock(message.at)}</Text>
				</Pressable>
				{open && (
					<View style={styles.actions}>
						{!mine && <Text style={styles.action} onPress={onReport} accessibilityRole="button">{t("chat.report")}</Text>}
						{!mine && <Text style={styles.action} onPress={onBlock} accessibilityRole="button">{t("chat.block")}</Text>}
						{canDelete && <Text style={[styles.action, { color: L.danger }]} onPress={onDelete} accessibilityRole="button">{t("chat.delete")}</Text>}
					</View>
				)}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	room: { flex: 1, width: "100%" },
	center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
	failText: { fontFamily: "Silkscreen", fontSize: 11, color: L.danger, textAlign: "center" },
	smallButton: { minWidth: 0, height: 36, margin: 0, paddingHorizontal: 16, borderRadius: 8 },
	smallText: { fontSize: 12 },
	list: { flex: 1 },
	listContent: { paddingHorizontal: 8, paddingVertical: 6, gap: 6 },
	row: { flexDirection: "row", alignItems: "flex-end", gap: 6, maxWidth: "100%" },
	rowMine: { justifyContent: "flex-end" },
	bubbleColumn: { maxWidth: "80%" },
	bubble: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1 },
	bubbleMine: { backgroundColor: L.accent, borderColor: L.accentBorder },
	bubbleOther: { backgroundColor: L.card, borderColor: L.border },
	sender: { fontFamily: "SilkscreenBold", fontSize: 10, color: L.sky, marginBottom: 2 },
	body: { fontFamily: "Silkscreen", fontSize: 12, lineHeight: 17, color: L.text },
	time: { fontFamily: "Silkscreen", fontSize: 9, color: L.muted, alignSelf: "flex-end", marginTop: 2 },
	actions: { flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 6, paddingHorizontal: 6, paddingTop: 4 },
	action: { fontFamily: "SilkscreenBold", fontSize: 10, color: L.gold },
	notice: { fontFamily: "Silkscreen", fontSize: 10, color: L.gold, textAlign: "center", paddingVertical: 3 },
	attached: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: L.border },
	thumb: { width: 48, height: 48, borderRadius: 6, borderWidth: 1, borderColor: L.border },
	attachedText: { flex: 1, fontFamily: "Silkscreen", fontSize: 11 },
	detach: { fontFamily: "SilkscreenBold", fontSize: 22, color: L.danger, paddingHorizontal: 8 },
	emojiPanel: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", paddingHorizontal: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: L.border },
	emojiCell: { width: "11%", minWidth: 32, height: 36, alignItems: "center", justifyContent: "center" },
	tool: { width: 36, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 8, borderWidth: 1, borderColor: L.border },
	toolOn: { borderColor: L.accentBorder, backgroundColor: L.accent },
	inputRow: { flexDirection: "row", alignItems: "center", gap: 6, padding: 8, borderTopWidth: 1, borderTopColor: L.border },
	input: { flex: 1, minWidth: 0, minHeight: 40, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: L.border, backgroundColor: L.card, fontFamily: "Silkscreen", fontSize: 12 },
	sendButton: { minWidth: 0, width: 76, height: 40, margin: 0, paddingHorizontal: 6, borderRadius: 8 },
});
