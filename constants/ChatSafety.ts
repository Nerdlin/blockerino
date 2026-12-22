import { gameAlert } from "./GameDialog";
import { blockPlayer, type ReportReason } from "./Chat";
import { track } from "./Analytics";

// The two questions every chat screen asks the same way: what is wrong (a complaint) and whether to block a player.

type Translate = (key: string, vars?: Record<string, string | number>) => string;

const REASONS: { reason: ReportReason; key: string }[] = [
	{ reason: "spam", key: "chat.reportSpam" },
	{ reason: "abuse", key: "chat.reportAbuse" },
	{ reason: "sexual", key: "chat.reportSexual" },
	{ reason: "other", key: "chat.reportOther" },
];

/** Asks for the reason, sends the complaint and tells the caller whether it went through. */
export function askReport(t: Translate, question: string, send: (reason: ReportReason) => Promise<boolean>, done: (ok: boolean) => void): void {
	gameAlert(t("chat.reportTitle"), question, [
		...REASONS.map(({ reason, key }) => ({ text: t(key), onPress: () => void send(reason).then((ok) => { if (ok) track("chat_report", { reason }); done(ok); }) })),
		{ text: t("common.cancel"), style: "cancel" as const },
	]);
}

/** Explains what a block does and blocks on "yes". */
export function askBlock(t: Translate, player: { user: string; name: string }, done: (ok: boolean) => void): void {
	gameAlert(t("chat.blockTitle"), t("chat.blockAsk", { name: player.name }), [
		{ text: t("chat.blockShort"), style: "destructive", onPress: () => void blockPlayer(player.user).then((ok) => { if (ok) track("chat_block"); done(ok); }) },
		{ text: t("common.cancel"), style: "cancel" },
	]);
}
