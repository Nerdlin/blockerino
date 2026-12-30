import React, { useCallback, useEffect, useState } from "react";
import { Modal, Pressable, Platform, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import SimplePopupView from "./SimplePopupView";
import { ShopButton, ShopPlate } from "./camp/ShopPlate";
import { AT_ONCE, PixelFrame, PixelIcon } from "./camp/PixelHud";
import CampMenu from "./CampMenu";
import { settleCamp } from "@/siege-engine/phone/PhoneCamp";
import SiegeBoard from "./SiegeBoard";
import { GameModeType, useAppState } from "@/hooks/useAppState";
import { useLanguage } from "@/constants/Localization";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { loadBestNights } from "@/constants/SiegeRecord";
import { siegeEventAt } from "@/constants/SiegeEvent";
import { useRunReport } from "@/constants/CampStore";
import { track } from "@/constants/Analytics";
import { giftWords } from "@/constants/SortieGift";
import { soundManager, useSoundSettings } from "@/constants/Sound";

const SIEGE_COLOR = "#FFCF77";

// a stand for the ears, every theme and sound by itself: only for development, a finished build does not carry it
const SoundStand = __DEV__ ? (require("@/siege-engine/audio/SoundStand") as typeof import("@/siege-engine/audio/SoundStand")).default : null;
const giveMusic = async (on: boolean) => soundManager.yieldMusic(on);

/** The Siege screen: the camp with its buildings, the best run so far and the way into a new run. */
export default function SiegeHub() {
	const { t } = useLanguage();
	const [, setAppState, , popAppState] = useAppState();
	const { width } = useWindowDimensions();
	// on a phone the scene is the screen: everything above it is kept to a few short lines
	const phone = width < 600;
	const [bestNights, setBestNights] = useState(0);

	useEffect(() => {
		let alive = true;
		void loadBestNights().then((nights) => alive && setBestNights(nights));
		return () => {
			alive = false;
		};
	}, []);

	const [listening, setListening] = useState(false);
	const sound = useSoundSettings();
	const report = useRunReport();
	// the camp of this window goes with it: first it tells where everything stands
	const back = useCallback(() => void settleCamp().then(popAppState), [popAppState]);
	useEscapeKey(back);
	const event = siegeEventAt();
	useEffect(() => {
		track("siege_hub_open", { event: event.id });
	}, [event.id]);
	const play = () => {
		track("siege_play_tap", { event: event.id });
		void settleCamp().then(() => setAppState(GameModeType.Siege));
	};

	// The camp is the game; the board is a way out of it for gold, with its own rule of the week and its own risk.
	const [help, setHelp] = useState(false);
	const rule = event.id === "longDays" ? t("siege.event.longDays.name") : "×" + event.stoneMultiplier;
	const sortie = (
		<ShopPlate testID="siege-sortie" style={styles.rules}>
			<View style={styles.eventRow}>
				<Pressable accessibilityRole="button" testID="siege-play" {...AT_ONCE} onPress={play} style={styles.play}>
					{({ pressed }) => <PixelFrame tone="pay" pressed={pressed} style={styles.playFace}>
						<PixelIcon name="swords" size={18} /><Text style={styles.rulesTitle}>{t("camp.play")}</Text>
					</PixelFrame>}
				</Pressable>
				<Pressable testID="siege-help" accessibilityRole="button" accessibilityLabel={t("siege.event.title")}
					accessibilityState={{ expanded: help }} {...AT_ONCE} onPress={() => setHelp(!help)}>
					{({ pressed }) => <PixelFrame tone={help ? "gold" : "slate"} pressed={pressed} w={44} h={44} style={styles.help}>
						<Text style={styles.rulesTitle}>?</Text>
					</PixelFrame>}
				</Pressable>
			</View>
			<View style={[styles.eventRow, styles.chips]} testID="siege-earn">
				<View style={styles.chip}><PixelIcon name="coin" size={18} /><Text style={styles.earn}>{report?.coins ?? "–"}</Text></View>
				<View style={styles.chip}><PixelIcon name="gem" size={18} /><Text style={styles.earn}>{report?.gift?.won?.length ?? (report ? 0 : "–")}</Text></View>
				<View style={styles.chip} testID="siege-event"><Text style={styles.earn}>{rule} · {t("camp.daysLeft", { n: event.daysLeft })}</Text></View>
			</View>
			{help && <>
				<Text style={styles.risk} testID="siege-risk">{t("siege.risk")}</Text>
				<Text style={styles.rule}>{t(`siege.event.${event.id}.name`)} · {t(`siege.event.${event.id}.desc`)}</Text>
				<Text style={styles.rule}>{report ? [t("siege.report", { n: report.coins }), ...giftWords(report.gift ?? { haste: 0 }, t)].join(" · ") : t("siege.earn")}</Text>
				<Text style={styles.rule} testID="siege-feats">{t("siege.feats")} {t("siege.runes")}</Text>
			</>}
		</ShopPlate>
	);

	return (
		<SimplePopupView style={[
			{ justifyContent: "flex-start", backgroundColor: "#141727" },
			phone && { width: "97%", height: "93%" },
		]} contentStyle={phone ? styles.phone : undefined}>
			<Animated.View entering={FadeIn} style={styles.content} testID="siege-hub">
				<View style={styles.topRow}>
					<ShopButton tone="slate" text={t("ch.back")} onPress={back} />
					<View style={styles.banner}>
						<PixelIcon name="swords" size={18} />
						<Text style={styles.header} numberOfLines={1} adjustsFontSizeToFit>{t("ch.title.siege")}</Text>
					</View>
					<PixelFrame tone={bestNights > 0 ? "gold" : "slate"} style={styles.bestPlate}>
						<Text style={[styles.best, { color: bestNights > 0 ? SIEGE_COLOR : "#C4C9CC" }]} numberOfLines={3} testID="siege-hub-best">
							{bestNights > 0 ? t("siege.bestNights", { n: bestNights }) : t("siege.noNights")}
						</Text>
					</PixelFrame>
				</View>
				{SoundStand && <ShopButton tone="slate" testID="siege-sound-open" text="♪ Проверка звука (dev)" onPress={() => setListening(true)} style={styles.stand} />}
				{/* the camp of a phone has a synthesizer of its own: two pages must not sound at once */}
				{!(listening && Platform.OS !== "web") && <CampMenu sortie={sortie} board={<SiegeBoard best={bestNights} />} />}
			</Animated.View>
			{SoundStand && listening && <Modal transparent={false} onRequestClose={() => setListening(false)}>
				<View style={{ flex: 1, backgroundColor: "#141727", paddingTop: Platform.OS === "web" ? 0 : 36 }}>
					<SoundStand sfx={sound.sfxEnabled ? sound.sfxVolume : 0} music={sound.musicEnabled ? sound.musicVolume : 0} close={async () => setListening(false)}
						claim={Platform.OS === "web" ? undefined : giveMusic} dom={{ mediaPlaybackRequiresUserAction: false, allowsInlineMediaPlayback: true, style: { flex: 1, backgroundColor: "#141727" } }} />
				</View>
			</Modal>}
		</SimplePopupView>
	);
}

const styles = StyleSheet.create({
	content: { width: "100%", alignItems: "center", flex: 1, gap: 6 },
	phone: { padding: 8 },
	topRow: { width: "100%", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
	banner: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
	header: { flexShrink: 1, textAlign: "center", fontFamily: "SilkscreenBold", fontSize: 20, color: "#FFE08A" },
	bestPlate: { width: 86, minHeight: 40, justifyContent: "center", paddingHorizontal: 7, paddingVertical: 6 },
	best: { textAlign: "center", fontFamily: "Silkscreen", fontSize: 9, lineHeight: 12 },
	eventRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
	chips: { flexWrap: "wrap" },
	play: { flex: 1 },
	playFace: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 10, minHeight: 44, paddingHorizontal: 10 },
	help: { alignItems: "center", justifyContent: "center" },
	chip: { flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 2, borderColor: "#715638", backgroundColor: "#0D0B14", paddingHorizontal: 8, minHeight: 28 },
	risk: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 15, color: "#FFBD84", textAlign: "center" },
	earn: { fontFamily: "SilkscreenBold", fontSize: 11, color: "#FFE08A" },
	rules: { padding: 9, gap: 8 },
	rulesTitle: { fontFamily: "SilkscreenBold", fontSize: 14, color: "#FFE08A" },
	rule: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 15, color: "#E4DAF0" },
	stand: { alignSelf: "center", marginBottom: 8 },
});
