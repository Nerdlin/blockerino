import { useState } from "react";
import { Image, Platform, Pressable, Share, StyleSheet, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import * as Application from "expo-application";
import { openExternalLink } from "@/hooks/useDiscordSDK";
import { updateService } from "@/constants/UpdateService";
import { PLAY_STORE_URL } from "@/constants/PlayStore";
import AboutIcon, { type AboutIconName } from "./AboutIcon";
import BrandIcon, { type BrandName } from "./BrandIcon";
import { useLanguage } from "@/constants/Localization";
import { useTheme } from "@/constants/Theme";

const SITE_URL = "https://blockerino.aionerdlin.me";
const CONTACT_EMAIL = "nerdlinnut@gmail.com";
// Where the game lives outside the app. Each one opens through openExternalLink, so it also works in a Discord Activity.
const SOCIALS: { key: string; icon: BrandName; color: string; url: string; label: string }[] = [
	{ key: "tg", icon: "telegram", color: "#229ed9", url: "https://t.me/Blockerino", label: "Telegram" },
	{ key: "dc", icon: "discord", color: "#5865f2", url: "https://discord.gg/YxC7t46BFb", label: "Discord" },
	{ key: "yt", icon: "youtube", color: "#ff3b3b", url: "https://www.youtube.com/@nerdlinn", label: "YouTube" },
	{ key: "tt", icon: "tiktok", color: "#25f4ee", url: "https://www.tiktok.com/@blockerino_pixel_duels", label: "TikTok" },
	{ key: "gh", icon: "github", color: "#e6edf3", url: "https://github.com/Nerdlin/blockerino", label: "GitHub" },
];

/** "About the game" in one card: version and updates, contact and sharing, our pages, the legal pages. */
export default function AboutCard({ playSfx }: { playSfx: (name: "menuClick") => void }) {
	const router = useRouter();
	const { currentTheme } = useTheme();
	const { t } = useLanguage();
	const [checking, setChecking] = useState(false);
	const [shareNote, setShareNote] = useState("");

	const version = Application.nativeApplicationVersion;
	const build = Application.nativeBuildVersion;
	const versionText = version ? `${t("settings.version")} ${version}${build ? ` (${build})` : ""}` : t("about.webVersion");

	const open = (url: string) => {
		playSfx("menuClick");
		void openExternalLink(url);
	};
	const go = (path: string) => {
		playSfx("menuClick");
		router.push(path as Href);
	};
	const checkUpdates = async () => {
		playSfx("menuClick");
		setChecking(true);
		try {
			await updateService.checkForUpdates(true);
		} finally {
			setChecking(false);
		}
	};
	const share = async () => {
		playSfx("menuClick");
		const message = `${t("about.shareText")} ${SITE_URL}`;
		try {
			if (Platform.OS === "web" && typeof navigator !== "undefined") {
				if (navigator.share) {
					await navigator.share({ text: t("about.shareText"), url: SITE_URL });
					return;
				}
				await navigator.clipboard?.writeText(SITE_URL);
				setShareNote(t("about.linkCopied"));
				setTimeout(() => setShareNote(""), 2500);
				return;
			}
			await Share.share({ message });
		} catch {
			// the player closed the share sheet
		}
	};

	const rows: { key: string; icon: AboutIconName; label: string; hint?: string; onPress: () => void }[] = [
		...(Platform.OS === "android"
			? [{ key: "upd", icon: "download" as const, label: checking ? t("settings.checkingUpdates") : t("settings.checkUpdates"), onPress: () => void checkUpdates() }]
			: []),
		{ key: "play", icon: "star", label: t("about.rate"), hint: t("about.rateHint"), onPress: () => open(PLAY_STORE_URL) },
		{ key: "notes", icon: "sparkle", label: t("about.releaseNotes"), onPress: () => open("https://github.com/Nerdlin/blockerino/releases") },
		{ key: "share", icon: "share", label: t("about.share"), hint: shareNote || undefined, onPress: () => void share() },
		{ key: "contact", icon: "mail", label: t("about.contact"), hint: CONTACT_EMAIL, onPress: () => open(`mailto:${CONTACT_EMAIL}`) },
		{ key: "terms", icon: "doc", label: t("about.terms"), onPress: () => go("/terms") },
		{ key: "privacy", icon: "shield", label: t("about.privacy"), onPress: () => go("/privacy") },
		{ key: "licenses", icon: "info", label: t("settings.licenses"), onPress: () => go("/licenses") },
		{ key: "delete", icon: "trash", label: t("about.deleteAccount"), onPress: () => go("/delete-account") },
	];

	return (
		<View style={[styles.card, { borderColor: "rgba(255,255,255,0.18)" }]}>
			<View style={styles.head}>
				<Image source={require("../assets/images/icon.png")} style={styles.icon} />
				<View style={styles.headText}>
					<Text style={[styles.name, { color: currentTheme.textPrimary }]} numberOfLines={1}>Blockerino: Pixel Duels</Text>
					<Text style={[styles.version, { color: currentTheme.textSecondary }]}>{versionText}</Text>
					<Text style={[styles.by, { color: currentTheme.textSecondary }]}>{t("about.by")}</Text>
				</View>
			</View>

			{rows.map((row) => (
				<Pressable key={row.key} onPress={row.onPress} accessibilityRole="button" accessibilityLabel={row.label} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
					<View style={[styles.rowIcon, { backgroundColor: "rgba(255,255,255,0.08)" }]}>
						<AboutIcon name={row.icon} color={currentTheme.accent} />
					</View>
					<View style={styles.rowText}>
						<Text style={[styles.rowLabel, { color: currentTheme.textPrimary }]} numberOfLines={1}>{row.label}</Text>
						{row.hint ? <Text style={[styles.rowHint, { color: currentTheme.textSecondary }]} numberOfLines={1}>{row.hint}</Text> : null}
					</View>
					<Text style={[styles.chevron, { color: currentTheme.textSecondary }]}>›</Text>
				</Pressable>
			))}

			<Text style={[styles.socialTitle, { color: currentTheme.accent }]}>{t("about.community")}</Text>
			<View style={styles.socials}>
				{SOCIALS.map((s) => (
					<Pressable key={s.key} onPress={() => open(s.url)} accessibilityRole="link" accessibilityLabel={s.label} style={({ pressed }) => [styles.social, { borderColor: s.color }, pressed && { opacity: 0.6 }]}>
						<BrandIcon name={s.icon} color={s.color} />
					</Pressable>
				))}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	card: { width: "100%", borderRadius: 10, borderWidth: 1.5, paddingVertical: 12, paddingHorizontal: 12 },
	head: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10 },
	icon: { width: 64, height: 64, borderRadius: 14 },
	headText: { flex: 1, minWidth: 0 },
	name: { fontFamily: "Silkscreen", fontSize: 14 },
	version: { fontFamily: "Silkscreen", fontSize: 10, marginTop: 4 },
	by: { fontFamily: "Silkscreen", fontSize: 9, marginTop: 3 },
	row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.1)" },
	rowIcon: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center" },
	rowText: { flex: 1, minWidth: 0 },
	rowLabel: { fontFamily: "Silkscreen", fontSize: 12 },
	rowHint: { fontFamily: "Silkscreen", fontSize: 9, marginTop: 2 },
	glyph: { fontFamily: "Silkscreen", fontSize: 14 },
	socialText: { fontFamily: "Silkscreen", fontSize: 13 },
	chevron: { fontSize: 20, lineHeight: 22 },
	socialTitle: { fontFamily: "Silkscreen", fontSize: 11, marginTop: 12, marginBottom: 8 },
	socials: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
	social: { width: 48, height: 48, borderRadius: 12, borderWidth: 1.5, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.05)" },
});
