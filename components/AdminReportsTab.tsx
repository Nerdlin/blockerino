import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import PixelLoader from "./PixelLoader";
import StylizedButton from "./StylizedButton";
import ChatPictureView from "./ChatPictureView";
import { useTheme } from "@/constants/Theme";
import { gameAlert } from "@/constants/GameDialog";
import { removeChatPicture } from "@/constants/ChatImage";
import { useOpenPlayerProfile } from "@/constants/PlayerProfile";
import { adminApi, type AdminChatReport, type AdminChatReports } from "@/constants/Admin";

// Complaints from the chat: what was written, by whom, and what to do about it. Russian only, like the rest of the panel.

const REASONS: Record<string, string> = { spam: "спам", abuse: "оскорбления", sexual: "непристойное", other: "другое" };
const ROOMS: Record<string, string> = { global: "общий чат", guild: "чат гильдии", dm: "личный чат", group: "группа" };
const MUTES: { label: string; hours: number }[] = [
	{ label: "На сутки", hours: 24 },
	{ label: "На неделю", hours: 168 },
	{ label: "На месяц", hours: 720 },
	{ label: "Навсегда", hours: 87600 },
];

function when(value: string): string {
	const date = new Date(value);
	return `${date.toLocaleDateString()} ${date.toLocaleTimeString().slice(0, 5)}`;
}

/** Ten years on the server means "for good". */
export function muteEnd(until: string, now: number = Date.now()): string {
	return Date.parse(until) - now > 5 * 365 * 86400000 ? "навсегда" : `до ${when(until)}`;
}

export default function AdminReportsTab() {
	const { currentTheme } = useTheme();
	const openProfile = useOpenPlayerProfile();
	const [data, setData] = useState<AdminChatReports | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const load = useCallback(async () => {
		setError(null);
		try { setData(await adminApi.chatReports()); } catch (e) { setError((e as Error).message); }
	}, []);
	useEffect(() => { void load(); }, [load]);

	const run = async (task: () => Promise<unknown>) => {
		if (busy) return;
		setBusy(true);
		try { await task(); await load(); } catch (e) { setError((e as Error).message); }
		setBusy(false);
	};

	const resolve = (report: AdminChatReport, remove: boolean, hours: number) => run(async () => {
		const result = await adminApi.resolveChatReport(report.id, remove, hours);
		if (result.image) await removeChatPicture(result.image);
	});

	const askMute = (report: AdminChatReport, remove: boolean) => gameAlert(
		remove ? "Удалить и запретить писать" : "Запретить писать",
		`${report.name ?? "Игрок"}: на какой срок?`,
		[...MUTES.map(({ label, hours }) => ({ text: label, onPress: () => void resolve(report, remove, hours) })), { text: "Отмена", style: "cancel" as const }],
	);

	const muted = { color: currentTheme.textSecondary };
	const button = (text: string, onClick: () => void, color: string) => (
		<StylizedButton key={text} text={text} onClick={onClick} disabled={busy} backgroundColor={color} style={styles.button} textStyle={styles.buttonText} />
	);

	return (
		<View style={styles.column}>
			<Text style={[styles.note, muted]}>Разбирайте жалобы хотя бы раз в день: в правилах чата обещан ответ обычно за сутки. Жалобы на аватарки пока в базе, см. docs/moderation.md.</Text>
			{!data && !error && <PixelLoader size="small" color={currentTheme.textPrimary} />}
			{error && <Text style={styles.error}>{error}</Text>}
			{data?.reports.length === 0 && <Text style={[styles.label, { color: currentTheme.textPrimary }]}>Новых жалоб нет.</Text>}
			{data?.reports.map((report) => (
				<View key={report.id} testID="admin-report" style={[styles.card, { borderColor: currentTheme.textSecondary }]}>
					<Text style={[styles.label, { color: currentTheme.textPrimary }]} onPress={report.name ? () => openProfile(report.name) : undefined}>
						{report.kind === "message" ? "Сообщение" : report.kind === "user" ? "Игрок" : "Гильдия"}{report.name ? ` · ${report.name}` : ""}
					</Text>
					<Text style={[styles.note, muted]}>
						Жалоб: {report.reporters} ({report.reasons.map((reason) => REASONS[reason] ?? reason).join(", ")}) · {when(report.first_at)}
						{report.room ? ` · ${ROOMS[report.room]}` : ""}
						{report.past > 0 ? ` · раньше наказан: ${report.past}` : ""}
					</Text>
					{!!report.body && <Text style={[styles.body, { color: currentTheme.textPrimary }]}>{report.body}</Text>}
					{report.image && <ChatPictureView path={report.image} />}
					{report.recent && report.recent.length > 0 && <Text style={[styles.note, muted]}>Последнее в общем чате: {report.recent.map((text) => `«${text}»`).join(", ")}</Text>}
					{report.gone && <Text style={[styles.note, muted]}>Сообщение уже удалено.</Text>}
					{report.muted_until && <Text style={[styles.note, muted]}>Сейчас не может писать: {muteEnd(report.muted_until)}</Text>}
					<View style={styles.buttons}>
						{report.kind === "message" && !report.gone && button("Удалить", () => void resolve(report, true, 0), "#B45309")}
						{report.kind === "message" && !report.gone && button("Удалить + запрет", () => askMute(report, true), "#B91C1C")}
						{report.kind === "guild" && button("Сбросить название", () => void resolve(report, true, 0), "#B45309")}
						{(report.kind === "user" || (report.kind === "message" && report.gone)) && button("Запретить писать", () => askMute(report, false), "#B91C1C")}
						{button("Отклонить", () => void resolve(report, false, 0), "#475569")}
					</View>
				</View>
			))}
			{data && data.muted.length > 0 && <Text style={[styles.label, { color: currentTheme.textPrimary }]}>Не могут писать</Text>}
			{data?.muted.map((person) => (
				<View key={person.user} style={[styles.card, styles.row, { borderColor: currentTheme.textSecondary }]}>
					<View style={{ flex: 1 }}>
						<Text style={[styles.label, { color: currentTheme.textPrimary }]} numberOfLines={1}>{person.name}</Text>
						<Text style={[styles.note, muted]}>{muteEnd(person.until)}</Text>
					</View>
					{button("Снять", () => void run(() => adminApi.unmuteChat(person.user)), "#475569")}
				</View>
			))}
		</View>
	);
}

const styles = StyleSheet.create({
	column: { gap: 10 },
	card: { borderWidth: 1, borderRadius: 8, padding: 10, gap: 6 },
	row: { flexDirection: "row", alignItems: "center" },
	label: { fontFamily: "Silkscreen", fontSize: 13 },
	note: { fontSize: 12, lineHeight: 17 },
	body: { fontSize: 14, lineHeight: 20 },
	error: { color: "#F87171", fontSize: 12 },
	buttons: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 2 },
	button: { minWidth: 0, height: 36, margin: 0, paddingHorizontal: 12 },
	buttonText: { fontSize: 11 },
});
