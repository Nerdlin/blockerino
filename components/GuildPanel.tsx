import React, { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import PixelLoader from "@/components/PixelLoader";
import { PixelEmoji } from "@/components/PixelEmoji";
import { ChatButton, EmptyCard } from "@/components/ChatParts";
import { useAtomValue } from "jotai";
import { CHAT_LOOK as L } from "@/constants/ChatLook";
import { chatRoomsAtom, unreadCounts, unreadLabel } from "@/constants/ChatInbox";
import ChatRoom from "@/components/ChatRoom";
import { LeaderboardAvatar } from "@/components/LeaderboardPodium";
import { useLanguage } from "@/constants/Localization";
import { useOpenPlayerProfile } from "@/constants/PlayerProfile";
import { gameAlert } from "@/constants/GameDialog";
import { askReport } from "@/constants/ChatSafety";
import { loadShopState, useShopState } from "@/constants/Shop";
import { track } from "@/constants/Analytics";
import {
	GUILD_EMBLEMS,
	GUILD_PRICE,
	POLL_MS,
	canModerate,
	cancelGuildRequest,
	createGuild,
	emblemEmoji,
	fetchGuild,
	joinGuild,
	kickFromGuild,
	leaveGuild,
	reportGuild,
	resolveGuildRequest,
	searchGuilds,
	setGuildRole,
	updateGuild,
	type GuildDetails,
	type GuildInfo,
	type GuildRole,
	type JoinMode,
	type PersonRow,
} from "@/constants/Chat";

const MODES: JoinMode[] = ["open", "request", "closed"];

/** A complaint about a guild's name or description. */
function ReportGuildLink({ guild }: { guild: GuildInfo }) {
	const { t } = useLanguage();
	const ask = () => askReport(t, t("guild.reportAsk", { name: guild.name }), (reason) => reportGuild(guild.id, reason), (ok) => gameAlert(t("guild.title"), t(ok ? "chat.reported" : "chat.sendFailed")));
	return <Text style={styles.reportLink} onPress={ask} accessibilityRole="button">{t("chat.report")}</Text>;
}

/** The Guild tab: a guild's chat and members, or - without one - a search and the form to found one. */
export default function GuildPanel() {
	const { t } = useLanguage();
	const [details, setDetails] = useState<GuildDetails | null>(null);
	const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

	const reload = useCallback(async () => {
		setState((current) => (current === "ready" ? current : "loading"));
		try {
			setDetails(await fetchGuild());
			setState("ready");
		} catch {
			setState((current) => (current === "ready" ? current : "failed"));
		}
	}, []);

	// Requests, members and an accepted request show up while the tab is open.
	useEffect(() => {
		void reload();
		const timer = setInterval(() => void reload(), POLL_MS);
		return () => clearInterval(timer);
	}, [reload]);

	if (state === "loading") return <View style={styles.center}><PixelLoader size="large" color={L.text} /></View>;
	if (state === "failed") {
		return (
			<View style={styles.center}>
				<Text style={styles.failText}>{t("chat.loadFailed")}</Text>
				<ChatButton text={t("chat.retry")} onClick={() => void reload()} tone="indigo" style={styles.smallButton} textStyle={styles.smallText} />
			</View>
		);
	}
	return details ? <MyGuild details={details} onChange={reload} /> : <NoGuild onJoined={reload} />;
}

// ---------------------------------------------------------------------------------------------------------------------

function NoGuild({ onJoined }: { onJoined: () => void }) {
	const { t } = useLanguage();
	const [query, setQuery] = useState("");
	const [results, setResults] = useState<GuildInfo[] | null>(null);
	const [creating, setCreating] = useState(false);
	const [requested, setRequested] = useState<Set<string>>(new Set());
	const [busy, setBusy] = useState<string | null>(null);

	useEffect(() => {
		let active = true;
		const timer = setTimeout(() => { void searchGuilds(query).then((rows) => {
			if (!active) return;
			setResults(rows ?? []);
			setRequested(new Set((rows ?? []).filter((row) => row.pending).map((row) => row.id)));
		}); }, query ? 350 : 0);
		return () => { active = false; clearTimeout(timer); };
	}, [query]);

	const join = async (guild: GuildInfo) => {
		if (busy) return;
		setBusy(guild.id);
		const status = await joinGuild(guild.id);
		setBusy(null);
		if (status === "ok") { track("guild_join", { mode: guild.joinMode }); onJoined(); return; }
		if (status === "requested") { setRequested((current) => new Set(current).add(guild.id)); return; }
		gameAlert(t("guild.title"), t(`guild.joinFail.${status}`) === `guild.joinFail.${status}` ? t("guild.joinFail.failed") : t(`guild.joinFail.${status}`));
	};

	const cancel = async (guild: GuildInfo) => {
		await cancelGuildRequest(guild.id);
		setRequested((current) => { const next = new Set(current); next.delete(guild.id); return next; });
	};

	if (creating) return <CreateGuild onDone={onJoined} onCancel={() => setCreating(false)} />;

	return (
		<ScrollView style={styles.fill} contentContainerStyle={styles.scrollBody} keyboardShouldPersistTaps="handled">
			<Text style={[styles.note, { color: L.muted }]}>{t("guild.intro")}</Text>
			<ChatButton text={t("guild.create", { price: GUILD_PRICE })} onClick={() => setCreating(true)} tone="gold" style={styles.bigButton} textStyle={styles.bigText} />
			<TextInput
				style={[styles.field, { color: L.text }]}
				value={query}
				onChangeText={setQuery}
				placeholder={t("guild.search")}
				placeholderTextColor={L.placeholder}
				maxLength={20}
				accessibilityLabel={t("guild.search")}
			/>
			{results === null && <PixelLoader size="small" color={L.text} />}
			{results !== null && results.length === 0 && <EmptyCard emoji={emblemEmoji("shield")} title={t("guild.none")} text={t("guild.noneHint")} />}
			{results?.map((guild) => {
				const full = guild.members >= guild.max;
				const asked = requested.has(guild.id);
				return (
					<View key={guild.id} style={styles.card}>
						<PixelEmoji emoji={emblemEmoji(guild.emblem)} size={24} />
						<View style={{ flex: 1 }}>
							<Text style={[styles.cardTitle, { color: L.text }]} numberOfLines={1}>{guild.name} <Text style={{ color: L.sky }}>[{guild.tag}]</Text></Text>
							{!!guild.description && <Text style={[styles.cardSub, { color: L.muted }]} numberOfLines={2}>{guild.description}</Text>}
							<Text style={[styles.cardSub, { color: L.muted }]}>{t("guild.membersCount", { n: guild.members, max: guild.max })} · {t(`guild.mode.${guild.joinMode}`)}</Text>
							<ReportGuildLink guild={guild} />
						</View>
						{asked ? (
							<Text style={styles.link} onPress={() => void cancel(guild)} accessibilityRole="button">{t("guild.cancelRequest")}</Text>
						) : (
							<ChatButton
								text={guild.joinMode === "request" ? t("guild.request") : t("guild.join")}
								onClick={() => void join(guild)}
								tone="green"
								disabled={full || guild.joinMode === "closed" || busy !== null}
								style={styles.joinButton}
								textStyle={styles.smallText}
							/>
						)}
					</View>
				);
			})}
		</ScrollView>
	);
}

// ---------------------------------------------------------------------------------------------------------------------

function CreateGuild({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
	const { t } = useLanguage();
	const shop = useShopState();
	const [name, setName] = useState("");
	const [tag, setTag] = useState("");
	const [emblem, setEmblem] = useState<string>("shield");
	const [description, setDescription] = useState("");
	const [mode, setMode] = useState<JoinMode>("open");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const poor = shop.state.balance < GUILD_PRICE;
	const ready = name.trim().length >= 3 && tag.trim().length >= 2 && !busy;

	const submit = async () => {
		if (!ready) return;
		setBusy(true);
		setError(null);
		const result = await createGuild({ name, tag, emblem, description, joinMode: mode });
		setBusy(false);
		if (result.coins !== null) {
			const latest = await loadShopState();
			await shop.commit({ ...latest, balance: result.coins }, []);
		}
		if (result.status === "ok") {
			track("guild_create", { mode });
			onDone();
			return;
		}
		const key = `guild.createFail.${result.status}`;
		const text = t(key);
		setError(text === key ? t("guild.createFail.failed") : text);
	};

	return (
		<ScrollView style={styles.fill} contentContainerStyle={styles.scrollBody} keyboardShouldPersistTaps="handled">
			<Text style={[styles.sectionTitle, { color: L.text }]}>{t("guild.createTitle")}</Text>
			<TextInput style={[styles.field, { color: L.text }]} value={name} onChangeText={setName} placeholder={t("guild.namePlaceholder")} placeholderTextColor={L.placeholder} maxLength={20} accessibilityLabel={t("guild.namePlaceholder")} />
			<TextInput style={[styles.field, { color: L.text }]} value={tag} onChangeText={(value) => setTag(value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder={t("guild.tagPlaceholder")} placeholderTextColor={L.placeholder} maxLength={4} autoCapitalize="characters" accessibilityLabel={t("guild.tagPlaceholder")} />
			<View style={styles.emblemRow}>
				{GUILD_EMBLEMS.map((item) => (
					<Pressable key={item.id} onPress={() => setEmblem(item.id)} accessibilityRole="button" accessibilityLabel={t(`guild.emblem.${item.id}`)} style={[styles.emblemButton, emblem === item.id && styles.emblemOn]}>
						<PixelEmoji emoji={item.emoji} size={24} />
					</Pressable>
				))}
			</View>
			<TextInput style={[styles.field, styles.fieldTall, { color: L.text }]} value={description} onChangeText={setDescription} placeholder={t("guild.descPlaceholder")} placeholderTextColor={L.placeholder} maxLength={120} multiline accessibilityLabel={t("guild.descPlaceholder")} />
			<ModePicker value={mode} onChange={setMode} />
			<Text style={[styles.note, { color: poor ? L.danger : L.muted }]}>{poor ? t("guild.poor", { price: GUILD_PRICE }) : t("guild.priceNote", { price: GUILD_PRICE })}</Text>
			{error && <Text style={styles.failText}>{error}</Text>}
			<ChatButton text={busy ? t("guild.creating") : t("guild.createButton", { price: GUILD_PRICE })} onClick={() => void submit()} tone="gold" disabled={!ready || poor} style={styles.bigButton} textStyle={styles.bigText} />
			<ChatButton text={t("common.cancel")} onClick={onCancel} tone="plain" style={styles.smallButton} textStyle={styles.smallText} />
		</ScrollView>
	);
}

function ModePicker({ value, onChange }: { value: JoinMode; onChange: (mode: JoinMode) => void }) {
	const { t } = useLanguage();
	return (
		<View style={styles.modeRow}>
			{MODES.map((mode) => (
				<Pressable key={mode} onPress={() => onChange(mode)} accessibilityRole="button" accessibilityState={{ selected: value === mode }} style={[styles.modeButton, value === mode && styles.modeOn]}>
					<Text style={[styles.modeText, value === mode && { color: L.accentText }]}>{t(`guild.mode.${mode}`)}</Text>
				</Pressable>
			))}
		</View>
	);
}

// ---------------------------------------------------------------------------------------------------------------------

function MyGuild({ details, onChange }: { details: GuildDetails; onChange: () => void }) {
	const { t } = useLanguage();
	const { guild, myRole } = details;
	const [view, setView] = useState<"chat" | "members">("chat");
	const moderator = canModerate(myRole);
	const unread = unreadCounts(useAtomValue(chatRoomsAtom), null).guild;

	const leave = () => {
		gameAlert(t("guild.leaveTitle"), myRole === "leader" ? t("guild.leaveLeader") : t("guild.leaveAsk", { name: guild.name }), [
			{ text: t("guild.leave"), style: "destructive", onPress: () => void leaveGuild().then(onChange) },
			{ text: t("common.cancel"), style: "cancel" },
		]);
	};

	return (
		<View style={styles.fill}>
			<View style={styles.guildHead}>
				<PixelEmoji emoji={emblemEmoji(guild.emblem)} size={36} />
				<View style={{ flex: 1 }}>
					<Text style={[styles.cardTitle, { color: L.text }]} numberOfLines={1}>{guild.name} <Text style={{ color: L.sky }}>[{guild.tag}]</Text></Text>
					<Text style={[styles.cardSub, { color: L.muted }]}>{t("guild.membersCount", { n: guild.members, max: guild.max })} · {t(`guild.mode.${guild.joinMode}`)}</Text>
				</View>
				{moderator && details.requests.length > 0 && <Text style={styles.badge}>{details.requests.length}</Text>}
			</View>
			<View style={styles.subTabs}>
				{(["chat", "members"] as const).map((id) => (
					<Pressable key={id} onPress={() => setView(id)} accessibilityRole="tab" accessibilityState={{ selected: view === id }} style={[styles.subTab, view === id && styles.subTabOn]}>
						<Text style={[styles.subTabText, view === id && { color: L.accentText }]}>{id === "chat" ? t("guild.tabChat") : t("guild.tabMembers")}{id === "chat" && view !== "chat" && unread > 0 ? ` · ${unreadLabel(unread)}` : ""}</Text>
					</Pressable>
				))}
			</View>
			{view === "chat" && guild.room && <ChatRoom roomId={guild.room} canModerate={moderator} pictures />}
			{view === "members" && <Members details={details} onChange={onChange} onLeave={leave} />}
		</View>
	);
}

function Members({ details, onChange, onLeave }: { details: GuildDetails; onChange: () => void; onLeave: () => void }) {
	const { t } = useLanguage();
	const openProfile = useOpenPlayerProfile();
	const { guild, myRole } = details;
	const [busy, setBusy] = useState(false);
	const [description, setDescription] = useState(guild.description);
	const [mode, setMode] = useState<JoinMode>(guild.joinMode);
	const [editing, setEditing] = useState(false);

	const run = async (task: () => Promise<unknown>) => {
		if (busy) return;
		setBusy(true);
		await task();
		setBusy(false);
		onChange();
	};

	const roleLabel = (role: PersonRow["role"]) => (role === "leader" ? t("guild.role.leader") : role === "elder" ? t("guild.role.elder") : t("guild.role.member"));

	const manage = (person: PersonRow) => {
		if (!myRole || person.role === "leader") return;
		const buttons = [];
		if (myRole === "leader") {
			buttons.push(person.role === "elder"
				? { text: t("guild.demote"), onPress: () => void run(() => setGuildRole(person.user, "member")) }
				: { text: t("guild.promote"), onPress: () => void run(() => setGuildRole(person.user, "elder")) });
			buttons.push({ text: t("guild.makeLeader"), onPress: () => void run(() => setGuildRole(person.user, "leader" as GuildRole)) });
		}
		if (myRole === "leader" || (myRole === "elder" && person.role === "member")) {
			buttons.push({ text: t("guild.kick"), style: "destructive" as const, onPress: () => void run(() => kickFromGuild(person.user)) });
		}
		if (buttons.length === 0) return;
		buttons.push({ text: t("common.cancel"), style: "cancel" as const });
		gameAlert(person.name, undefined, buttons);
	};

	return (
		<ScrollView style={styles.fill} contentContainerStyle={styles.scrollBody} keyboardShouldPersistTaps="handled">
			{!!guild.description && <Text style={[styles.note, { color: L.muted }]}>{guild.description}</Text>}

			{canModerate(myRole) && details.requests.length > 0 && (
				<>
					<Text style={[styles.sectionTitle, { color: L.text }]}>{t("guild.requests", { n: details.requests.length })}</Text>
					{details.requests.map((person) => (
						<View key={person.user} style={styles.card}>
							<LeaderboardAvatar name={person.name} url={person.avatar} size={30} />
							<Text style={[styles.cardTitle, { color: L.text, flex: 1 }]} numberOfLines={1} onPress={() => openProfile(person.name)}>{person.name}</Text>
							<ChatButton text={t("guild.accept")} onClick={() => void run(() => resolveGuildRequest(person.user, true))} tone="green" disabled={busy} style={styles.joinButton} textStyle={styles.smallText} />
							<ChatButton text={t("guild.decline")} onClick={() => void run(() => resolveGuildRequest(person.user, false))} tone="red" disabled={busy} style={styles.joinButton} textStyle={styles.smallText} />
						</View>
					))}
				</>
			)}

			<Text style={[styles.sectionTitle, { color: L.text }]}>{t("guild.members")}</Text>
			{details.members.map((person) => (
				<Pressable key={person.user} onPress={() => openProfile(person.name)} onLongPress={() => manage(person)} style={styles.card} accessibilityRole="button" accessibilityLabel={t("friends.viewProfile", { name: person.name })}>
					<LeaderboardAvatar name={person.name} url={person.avatar} size={30} />
					<View style={{ flex: 1 }}>
						<Text style={[styles.cardTitle, { color: L.text }]} numberOfLines={1}>{person.name}</Text>
						<Text style={[styles.cardSub, { color: person.role === "leader" ? L.gold : person.role === "elder" ? L.sky : L.muted }]}>{roleLabel(person.role)}</Text>
					</View>
					{myRole && person.role !== "leader" && (myRole === "leader" || (myRole === "elder" && person.role === "member")) && (
						<Text style={styles.link} onPress={() => manage(person)} accessibilityRole="button">{t("guild.manage")}</Text>
					)}
				</Pressable>
			))}
			{canModerate(myRole) && <Text style={[styles.note, { color: L.muted }]}>{t("guild.manageHint")}</Text>}

			{myRole === "leader" && (
				<>
					<ChatButton text={editing ? t("common.cancel") : t("guild.edit")} onClick={() => setEditing((value) => !value)} tone="plain" style={styles.smallButton} textStyle={styles.smallText} />
					{editing && (
						<>
							<TextInput style={[styles.field, styles.fieldTall, { color: L.text }]} value={description} onChangeText={setDescription} placeholder={t("guild.descPlaceholder")} placeholderTextColor={L.placeholder} maxLength={120} multiline accessibilityLabel={t("guild.descPlaceholder")} />
							<ModePicker value={mode} onChange={setMode} />
							<ChatButton text={t("guild.save")} onClick={() => void run(async () => { await updateGuild(description, mode, guild.emblem); setEditing(false); })} tone="gold" disabled={busy} style={styles.smallButton} textStyle={styles.smallText} />
						</>
					)}
				</>
			)}
			{myRole !== "leader" && <ReportGuildLink guild={guild} />}
			<ChatButton text={t("guild.leave")} onClick={onLeave} tone="red" style={styles.smallButton} textStyle={styles.smallText} />
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	fill: { flex: 1, width: "100%" },
	center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
	scrollBody: { alignItems: "center", gap: 8, padding: 10, paddingBottom: 20 },
	note: { fontFamily: "Silkscreen", fontSize: 10, lineHeight: 15, textAlign: "center" },
	failText: { fontFamily: "Silkscreen", fontSize: 11, color: L.danger, textAlign: "center" },
	sectionTitle: { fontFamily: "SilkscreenBold", fontSize: 12, alignSelf: "flex-start", marginTop: 6 },
	smallButton: { minWidth: 0, height: 36, margin: 0, paddingHorizontal: 16, borderRadius: 8 },
	smallText: { fontSize: 12 },
	bigButton: { alignSelf: "stretch", marginHorizontal: "3%", height: 46, borderRadius: 8 },
	bigText: { fontSize: 14 },
	joinButton: { minWidth: 0, height: 34, margin: 0, paddingHorizontal: 10, borderRadius: 8 },
	field: { alignSelf: "stretch", minHeight: 40, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: L.border, backgroundColor: L.card, fontFamily: "Silkscreen", fontSize: 12 },
	fieldTall: { minHeight: 64, textAlignVertical: "top", paddingTop: 8 },
	card: { alignSelf: "stretch", flexDirection: "row", alignItems: "center", gap: 8, padding: 8, borderRadius: 10, borderWidth: 1, borderColor: L.border, backgroundColor: L.card },
	cardTitle: { fontFamily: "SilkscreenBold", fontSize: 12 },
	cardSub: { fontFamily: "Silkscreen", fontSize: 9, lineHeight: 13, marginTop: 2 },
	link: { fontFamily: "SilkscreenBold", fontSize: 10, color: L.gold },
	reportLink: { fontFamily: "Silkscreen", fontSize: 9, color: L.muted, textDecorationLine: "underline", alignSelf: "flex-start", paddingTop: 5, paddingRight: 8 },
	emblemRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 },
	emblemButton: { width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: L.border, alignItems: "center", justifyContent: "center" },
	emblemOn: { borderColor: L.accentBorder, backgroundColor: L.accent },
	modeRow: { flexDirection: "row", gap: 6, alignSelf: "stretch" },
	modeButton: { flex: 1, paddingVertical: 9, borderRadius: 8, borderWidth: 1, borderColor: L.border, alignItems: "center" },
	modeOn: { backgroundColor: L.accent, borderColor: L.accentBorder },
	modeText: { fontFamily: "SilkscreenBold", fontSize: 10, color: L.muted },
	guildHead: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10 },
	badge: { fontFamily: "SilkscreenBold", fontSize: 12, color: "#FFFFFF", backgroundColor: L.badge, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: "hidden" },
	subTabs: { flexDirection: "row", gap: 6, paddingHorizontal: 10, paddingBottom: 6 },
	subTab: { flex: 1, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: L.border, alignItems: "center" },
	subTabOn: { backgroundColor: L.accent, borderColor: L.accentBorder },
	subTabText: { fontFamily: "SilkscreenBold", fontSize: 11, color: L.muted },
});
