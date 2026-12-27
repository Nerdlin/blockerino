import React, { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import type { Front } from "@/constants/CampFront";
import { CARD_ART } from "@/constants/CardArt";
import { roman } from "@/constants/DawnCounter";
import { endlessOpen, scoreOf, scoreTimes, VOWS, type Vow } from "@/constants/Endless";
import type { EndlessRecord } from "@/constants/EndlessRecord";
import { useLanguage } from "@/constants/Localization";
import { AT_ONCE, HUD_TONES, PixelFrame } from "./camp/PixelHud";
import { ShopButton, ShopPlate } from "./camp/ShopPlate";

type T = ReturnType<typeof useLanguage>["t"];
/** The badge of each vow: the picture of a card that is in the game already. */
export const VOW_ART = { swift: CARD_ART.dark, winter: CARD_ART.ice, purse: CARD_ART.gold } as const;
/** The badges of a reign, beside its record. */
export function VowBadges({ vows, size = 24 }: { vows: readonly Vow[]; size?: number }) {
	const { t } = useLanguage();
	return <View testID="vow-badges" style={styles.badges}>
		{vows.map((vow) => <Image key={vow} testID={"vow-badge-" + vow} accessibilityLabel={t("endless.vow." + vow)} source={VOW_ART[vow]} style={[{ width: size, height: size }, PIXELATED]} />)}
	</View>;
}
const times = (vows: readonly Vow[]) => String(scoreTimes(vows));
/** One line for the shut shelf. */
export const endlessNote = (front: Front, t: T) => front.endless ? t("endless.running", { round: roman(front.endless.round + 1), n: front.days ?? 0, score: scoreOf(front.days ?? 0, front.endless.vows) }) : t(endlessOpen(front) ? "endless.open" : "endless.locked");

/** The Endless Siege: what it is, the vows to choose from, the best reign, and the way in. Two taps, for the campaign that is on ends with it. */
export default function CampEndless({ front, best, begin }: { front: Front; best: EndlessRecord | null; begin: (vows: Vow[]) => Promise<void> }) {
	const { t } = useLanguage();
	const open = endlessOpen(front), running = front.endless;
	const [vows, setVows] = useState<Vow[]>(["swift"]), [sure, setSure] = useState(false), [busy, setBusy] = useState(false);
	useEffect(() => {
		if (!sure) return;
		const cooled = setTimeout(() => setSure(false), 6000);
		return () => clearTimeout(cooled);
	}, [sure]);
	const toggle = (vow: Vow) => { setSure(false); setVows((now) => VOWS.filter((it) => (it === vow ? !now.includes(it) : now.includes(it)))); };
	const go = async () => {
		if (!sure) { setSure(true); return; }
		setSure(false);
		setBusy(true);
		try { await begin(vows); } finally { setBusy(false); }
	};
	return <ShopPlate testID="camp-endless" style={styles.plate}>
		<Text style={styles.about}>{t(open ? "endless.about" : "endless.locked")}</Text>
		{running && <View style={styles.line} testID="endless-running"><Text style={styles.now}>{endlessNote(front, t)}</Text><VowBadges vows={running.vows} /></View>}
		{best && <View style={styles.line} testID="endless-best"><Text style={styles.best}>{t("endless.best", { n: best.nights, score: best.score })}</Text><VowBadges vows={best.vows} /></View>}
		{open && <>
			<Text style={styles.title}>{t("endless.vows")}</Text>
			{VOWS.map((vow) => {
				const on = vows.includes(vow);
				return <Pressable key={vow} testID={"vow-" + vow} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={`${t("endless.vow." + vow)}. ${t(`endless.vow.${vow}.about`)}`} {...AT_ONCE} onPress={() => toggle(vow)}>
					{({ pressed }) => <PixelFrame tone={on ? "gold" : "slate"} pressed={pressed} style={styles.vow}>
						<Image source={VOW_ART[vow]} style={[{ width: 48, height: 48, opacity: on ? 1 : .45 }, PIXELATED]} />
						<View style={styles.words}>
							<Text style={[styles.name, { color: on ? HUD_TONES.gold.text : "#E4DAF0" }]}>{t("endless.vow." + vow)}</Text>
							<Text style={styles.text}>{t(`endless.vow.${vow}.about`)}</Text>
						</View>
					</PixelFrame>}
				</Pressable>;
			})}
			<Text testID="endless-times" style={styles.times}>{vows.length ? t("endless.times", { n: times(vows) }) : t("endless.none")}</Text>
			<ShopButton big testID="endless-start" tone={sure ? "danger" : "gold"} disabled={busy} onPress={() => void go()} text={t(sure ? "endless.sure" : running ? "endless.again" : "endless.start")} detail={sure ? t("endless.sureAbout") : undefined} />
		</>}
	</ShopPlate>;
}

const PIXELATED = { imageRendering: "pixelated" } as object;
const styles = StyleSheet.create({
	plate: { gap: 9 },
	about: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 15, color: "#E4DAF0" },
	line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
	now: { flex: 1, fontFamily: "SilkscreenBold", fontSize: 12, lineHeight: 15, color: "#FFFFFF" },
	best: { flex: 1, fontFamily: "SilkscreenBold", fontSize: 12, lineHeight: 15, color: "#FFD469" },
	title: { fontFamily: "SilkscreenBold", fontSize: 13, color: "#FF9A8A" },
	vow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 8 },
	words: { flex: 1, gap: 2 },
	name: { fontFamily: "SilkscreenBold", fontSize: 13, lineHeight: 16 },
	text: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 14, color: "#D9CFE6" },
	times: { fontFamily: "SilkscreenBold", fontSize: 13, textAlign: "center", color: "#FFD469" },
	badges: { flexDirection: "row", gap: 4 },
});
