import { useCallback, useEffect, useState } from "react";
import { Keyboard, StyleSheet, Text, TextInput, View } from "react-native";
import StylizedButton from "./StylizedButton";
import { useLanguage } from "@/constants/Localization";
import { useSoundSettings } from "@/constants/Sound";
import { track } from "@/constants/Analytics";
import { fetchChestState } from "@/constants/Chests";
import {
	fetchMyReferral,
	normalizeReferralCode,
	redeemReferral,
	shareReferral,
	clearPendingReferral,
	type MyReferral,
} from "@/constants/Referral";

/** Profile → Friends: the player's own code with a share button, and a field for a friend's code (once per account). */
export default function ReferralCard() {
	const { t } = useLanguage();
	const { playSfx } = useSoundSettings();
	const [info, setInfo] = useState<MyReferral | null>(null);
	const [copied, setCopied] = useState(false);
	const [input, setInput] = useState("");
	const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		let active = true;
		void fetchMyReferral().then((value) => { if (active) setInfo(value); });
		return () => { active = false; };
	}, []);

	const share = useCallback(async () => {
		if (!info) return;
		playSfx("menuClick");
		const result = await shareReferral(info.code, t("ref.shareText", { code: info.code }));
		track("referral_share", { result });
		setCopied(result === "copied");
	}, [info, playSfx, t]);

	const apply = useCallback(async () => {
		Keyboard.dismiss(); // the answer is written under the field
		const code = normalizeReferralCode(input);
		if (!code || busy) { setMessage({ text: t("ref.bad_code"), ok: false }); return; }
		setBusy(true);
		const status = await redeemReferral(code);
		setBusy(false);
		track("referral_redeem", { status });
		if (status === "ok") {
			await clearPendingReferral();
			void fetchChestState();
			setMessage({ text: t("ref.ok"), ok: true });
			setInfo((prev) => (prev ? { ...prev, redeemed: true } : prev));
		} else {
			setMessage({ text: t(`ref.${status}`), ok: false });
		}
	}, [input, busy, t]);

	if (!info) return null;

	return (
		<View style={styles.card}>
			<Text style={styles.title}>{t("ref.title")}</Text>
			<Text style={styles.body}>{t("ref.body")}</Text>
			<Text style={styles.label}>{t("ref.yourCode")}</Text>
			<Text style={styles.code} selectable>{info.code}</Text>
			<Text style={styles.body}>{t("ref.progress", { joined: String(info.joined), rewarded: String(info.rewarded), cap: String(info.cap) })}</Text>
			<StylizedButton text={t("ref.share")} onClick={() => void share()} backgroundColor="#16A34A" style={styles.button} textStyle={styles.buttonText} />
			{copied && <Text style={styles.ok}>{t("ref.copied")}</Text>}
			{!info.redeemed && (
				<View style={styles.redeem}>
					<Text style={styles.label}>{t("ref.haveCode")}</Text>
					<View style={styles.row}>
						<TextInput
							value={input}
							onChangeText={(v) => setInput(v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
							placeholder={t("ref.placeholder")}
							placeholderTextColor="rgba(255,255,255,0.35)"
							autoCapitalize="characters"
							autoCorrect={false}
							maxLength={6}
							style={styles.input}
						/>
						<StylizedButton text={t("ref.apply")} onClick={() => void apply()} backgroundColor="#2563EB" style={styles.apply} textStyle={styles.buttonText} />
					</View>
					{message && <Text style={message.ok ? styles.ok : styles.error}>{message.text}</Text>}
				</View>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	card: {
		width: "100%",
		borderRadius: 8,
		borderWidth: 1.5,
		borderColor: "#FFD700",
		backgroundColor: "rgba(255, 215, 0, 0.06)",
		padding: 12,
		marginBottom: 12,
		alignItems: "center",
	},
	title: { fontFamily: "Silkscreen", fontSize: 14, color: "#FFD700", marginBottom: 4 },
	body: { fontFamily: "Silkscreen", fontSize: 10, color: "rgba(255,255,255,0.75)", textAlign: "center", marginVertical: 2 },
	label: { fontFamily: "Silkscreen", fontSize: 10, color: "rgba(255,255,255,0.55)", marginTop: 6 },
	code: { fontFamily: "Silkscreen", fontSize: 26, letterSpacing: 4, color: "#FFFFFF", marginVertical: 4 },
	button: { minWidth: 200, marginTop: 8 },
	buttonText: { fontSize: 13 },
	redeem: { width: "100%", alignItems: "center", marginTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.15)", paddingTop: 8 },
	row: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
	input: {
		width: 130,
		height: 40,
		borderWidth: 1.5,
		borderColor: "rgba(255,255,255,0.4)",
		borderRadius: 6,
		color: "#FFFFFF",
		fontFamily: "Silkscreen",
		fontSize: 16,
		letterSpacing: 3,
		textAlign: "center",
	},
	apply: { minWidth: 110 },
	ok: { fontFamily: "Silkscreen", fontSize: 10, color: "#4ADE80", textAlign: "center", marginTop: 6 },
	error: { fontFamily: "Silkscreen", fontSize: 10, color: "#F87171", textAlign: "center", marginTop: 6 },
});
