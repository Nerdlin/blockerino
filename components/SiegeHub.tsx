import React, { useCallback, useEffect, useState } from "react";
import { Modal, Platform, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import SimplePopupView from "./SimplePopupView";
import { ShopButton, ShopPlate } from "./camp/ShopPlate";
import CampMenu from "./CampMenu";
import { settleCamp } from "@/siege-engine/phone/PhoneCamp";
import SiegeBoard from "./SiegeBoard";
import { GameModeType, useAppState } from "@/hooks/useAppState";
import { useTheme } from "@/constants/Theme";
import { useLanguage } from "@/constants/Localization";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { loadBestNights } from "@/constants/SiegeRecord";
import { siegeEventAt } from "@/constants/SiegeEvent";
import { useRunReport } from "@/constants/CampStore";
import { track } from "@/constants/Analytics";
import { giftWords } from "@/constants/SortieGift";
import { soundManager, useSoundSettings } from "@/constants/Sound";

const SIEGE_COLOR = "#7C8CF8";

// a stand for the ears, every theme and sound by itself: only for development, a finished build does not carry it
const SoundStand = __DEV__ ? (require("@/siege-engine/audio/SoundStand") as typeof import("@/siege-engine/audio/SoundStand")).default : null;
const giveMusic = async (on: boolean) => soundManager.yieldMusic(on);

/** The Siege screen: the camp with its buildings, the best run so far and the way into a new run. */
export default function SiegeHub() {
	const { currentTheme } = useTheme();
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
	const sortie = (
		<ShopPlate testID="siege-sortie" style={styles.rules}>
			<ShopButton testID="siege-play" text={t("camp.play")} onPress={play} />
			<Text style={styles.earn} testID="siege-earn">{report ? [...(report.coins ? [t("siege.report", { n: report.coins })] : []), ...(report.gift ? giftWords(report.gift, t) : [])].join(". ") : t("siege.earn")}</Text>
			{!report && <Text style={styles.feats} testID="siege-feats">{t("siege.feats")} {t("siege.runes")}</Text>}
			<View testID="siege-event">
				<View style={styles.eventRow}>
					<Text style={[styles.rulesTitle, { color: "#FACC15", flex: 1 }]} numberOfLines={1} adjustsFontSizeToFit>{t(`siege.event.${event.id}.name`)} · {t("siege.event.title")}</Text>
					<Text style={[styles.rule, { color: currentTheme.textSecondary }]}>{t("siege.event.left", { n: event.daysLeft })}</Text>
				</View>
				<Text style={[styles.rule, { color: currentTheme.textPrimary }]}>{t(`siege.event.${event.id}.desc`)}</Text>
			</View>
			{/* a newcomer has nothing to lose yet: he reads what a sortie gives first */}
			{bestNights > 0 && <Text style={styles.risk} testID="siege-risk">{t("siege.risk")}</Text>}
		</ShopPlate>
	);

	return (
		<SimplePopupView style={[
			{ justifyContent: "flex-start", backgroundColor: currentTheme.menuBackground },
			phone && { width: "97%", height: "93%" },
		]} contentStyle={phone ? styles.phone : undefined}>
			<Animated.View entering={FadeIn} style={styles.content} testID="siege-hub">
				<View style={styles.topRow}>
					<ShopButton tone="slate" text={t("ch.back")} onPress={back} />
					<Text style={[styles.header, { color: currentTheme.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>{t("ch.title.siege")}</Text>
					<Text style={[styles.best, { color: bestNights > 0 ? SIEGE_COLOR : currentTheme.textSecondary }]} numberOfLines={3} testID="siege-hub-best">
						{bestNights > 0 ? t("siege.bestNights", { n: bestNights }) : t("siege.noNights")}
					</Text>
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
	header: { flex: 1, textAlign: "center", fontFamily: "SilkscreenBold", fontSize: 20 },
	best: { width: 78, textAlign: "right", fontFamily: "Silkscreen", fontSize: 10, lineHeight: 13 },
	eventRow: { flexDirection: "row", alignItems: "center", gap: 8 },
	risk: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 14, color: "#FFBD84", textAlign: "center" },
	earn: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 14, color: "#FACC15", textAlign: "center" },
	feats: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 14, color: "#FFB46B", textAlign: "center" },
	rules: { paddingVertical: 9, gap: 6 },
	rulesTitle: { fontFamily: "SilkscreenBold", fontSize: 11 },
	rule: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 14 },
	stand: { alignSelf: "center", marginBottom: 8 },
});
