import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { ChatButton } from "@/components/ChatParts";
import { PixelEmoji } from "@/components/PixelEmoji";
import { CHAT_LOOK as L } from "@/constants/ChatLook";
import { useLanguage } from "@/constants/Localization";
import { acceptChatTerms } from "@/constants/Chat";

const RULES = ["chat.rule1", "chat.rule2", "chat.rule3", "chat.rule4"] as const;

/** The chat rules, shown once before the messenger opens. Until they are accepted the server refuses every message. */
export default function ChatTermsCard({ onAccepted }: { onAccepted: () => void }) {
	const { t } = useLanguage();
	const router = useRouter();
	const [busy, setBusy] = useState(false);
	const [failed, setFailed] = useState(false);

	const accept = async () => {
		if (busy) return;
		setBusy(true);
		setFailed(false);
		const ok = await acceptChatTerms();
		setBusy(false);
		if (ok) onAccepted();
		else setFailed(true);
	};

	return (
		<ScrollView style={styles.fill} contentContainerStyle={styles.content}>
			<View style={styles.icon}><PixelEmoji emoji="🤝" size={36} /></View>
			<Text style={styles.title}>{t("chat.rulesTitle")}</Text>
			<View style={styles.card}>
				{RULES.map((key) => (
					<View key={key} style={styles.rule}>
						<View style={styles.mark} />
						<Text style={styles.ruleText}>{t(key)}</Text>
					</View>
				))}
			</View>
			<Text style={styles.note}>{t("chat.rulesAgree")}</Text>
			<View style={styles.links}>
				<Text style={styles.link} accessibilityRole="link" onPress={() => router.push("/terms" as Href)}>{t("about.terms")}</Text>
				<Text style={styles.link} accessibilityRole="link" onPress={() => router.push("/privacy" as Href)}>{t("about.privacy")}</Text>
			</View>
			{failed && <Text style={styles.failed}>{t("chat.sendFailed")}</Text>}
			<ChatButton text={t("chat.rulesAccept")} onClick={() => void accept()} tone="green" disabled={busy} style={styles.button} textStyle={styles.buttonText} />
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	fill: { flex: 1, width: "100%" },
	content: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 16 },
	icon: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center", backgroundColor: L.raised },
	title: { fontFamily: "SilkscreenBold", fontSize: 15, color: L.text, textAlign: "center" },
	card: { alignSelf: "stretch", gap: 10, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: L.border, backgroundColor: L.card },
	rule: { flexDirection: "row", gap: 10 },
	mark: { width: 8, height: 8, marginTop: 5, backgroundColor: L.gold },
	ruleText: { flex: 1, fontFamily: "Silkscreen", fontSize: 12, lineHeight: 18, color: L.text },
	note: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 17, color: L.muted, textAlign: "center" },
	links: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 18 },
	link: { fontFamily: "SilkscreenBold", fontSize: 11, color: L.sky, textDecorationLine: "underline", paddingVertical: 4 },
	failed: { fontFamily: "Silkscreen", fontSize: 11, color: L.danger, textAlign: "center" },
	button: { alignSelf: "stretch", height: 46, margin: 0, borderRadius: 8 },
	buttonText: { fontSize: 14 },
});
