import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import StylizedButton from "./StylizedButton";
import UiIcon from "./UiIcon";
import PixelAnim from "./PixelAnim";
import { useLanguage } from "@/constants/Localization";
import { useSoundSettings } from "@/constants/Sound";
import { buzz } from "@/constants/Haptic";
import { celebrate } from "@/constants/Celebration";
import { loadShopState, useShopState, getShopItem } from "@/constants/Shop";
import { shopItemText } from "@/constants/i18n/shopItems";
import { useAccountIdentity } from "@/hooks/useAccountIdentity";
import { claimWinterStep, isWinterEventActive, useWinterEvent, winterDaysLeft, WINTER_GAMES_PER_DAY, WINTER_STEPS, type WinterStep } from "@/constants/WinterEvent";

const ICE = "#7DD3FC";

/** A thin banner in the main menu during the event; a tap opens the steps. */
export default function WinterEventCard() {
	const { t, language } = useLanguage();
	const { playSfx } = useSoundSettings();
	const { commit } = useShopState();
	const { signedIn } = useAccountIdentity();
	const { state, set } = useWinterEvent();
	const [open, setOpen] = useState(false);
	const [claiming, setClaiming] = useState(false);
	const [note, setNote] = useState<string | null>(null);

	if (!isWinterEventActive()) return null;
	const days = winterDaysLeft();
	const stars = state?.stars ?? 0;
	const steps: WinterStep[] = state?.steps ?? WINTER_STEPS.map((s, i) => ({ ...s, index: i + 1, claimed: false, ready: false }));
	const ready = steps.some((s) => s.ready && !s.claimed);
	const goal = WINTER_STEPS[WINTER_STEPS.length - 1].stars;

	const claim = async (step: WinterStep) => {
		if (claiming) return;
		setClaiming(true);
		setNote(null);
		const result = await claimWinterStep(step.index);
		setClaiming(false);
		if (result.state) set(result.state);
		if (result.status === "ok") {
			const latest = await loadShopState();
			await commit({
				...latest,
				balance: result.wallet ?? latest.balance,
				ownedItemIds: Array.from(new Set([...latest.ownedItemIds, ...result.items])),
			}, []);
			void playSfx("achievement");
			buzz("success");
			const prizes = result.items.flatMap((id) => { const found = getShopItem(id); return found ? [shopItemText(found, language).title] : []; });
			celebrate({
				id: `winter:${step.index}`,
				icon: step.index === WINTER_STEPS.length ? "crown" : "gift",
				accent: ICE,
				title: t("winter.celebrate"),
				subtitle: t("winter.celebrateSub", { stars: step.stars }),
				coins: result.coins,
				lines: [t("pass.reward.keys", { count: result.keys }), ...prizes],
			});
		} else if (result.status !== "already") {
			setNote(t("winter.failed"));
		}
	};

	return (
		<>
			<Pressable onPress={() => { void playSfx("menuClick"); setOpen(true); }} style={[styles.banner, ready && styles.bannerReady]} accessibilityRole="button">
				<PixelAnim name="snowflake" size={16} />
				<Text style={[styles.bannerText, { marginLeft: 6, flexShrink: 1 }]} numberOfLines={1}>{t("winter.banner", { days, stars })}</Text>
				{ready && <View style={styles.dot} />}
			</Pressable>
			<Modal visible={open} transparent statusBarTranslucent animationType="fade" onRequestClose={() => setOpen(false)}>
				<View style={styles.backdrop}>
					<View style={styles.sheet}>
						<Text style={styles.title}>❄ {t("winter.title")}</Text>
						<Text style={styles.sub}>{t("winter.sub", { days })}</Text>
						<ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: 6 }}>
							<Text style={styles.body}>{t("winter.goal")}</Text>
							{!signedIn ? (
								<Text style={styles.warn}>{t("winter.signIn")}</Text>
							) : (
								<>
									<Text style={styles.stars}>{t("winter.stars", { stars, goal })}</Text>
									<View style={styles.track}>
										<View style={[styles.fill, { width: `${Math.min(100, (stars / goal) * 100)}%` }]} />
									</View>
									{steps.map((step) => {
										const prizes = step.items.flatMap((id) => { const found = getShopItem(id); return found ? [shopItemText(found, language).title] : []; });
										return (
											<View key={step.index} style={[styles.step, step.ready && !step.claimed && styles.stepReady]}>
												<View style={{ flex: 1 }}>
													<Text style={styles.stepTitle}>{t("winter.step", { stars: step.stars })}</Text>
													<Text style={styles.stepReward}>
														{t("winter.reward", { coins: step.coins, keys: step.keys })}
														{prizes.map((title) => t("winter.rewardSkin", { skin: title })).join("")}
													</Text>
												</View>
												{step.claimed ? (
													<Text style={styles.claimed}>{t("winter.claimed")}</Text>
												) : step.ready ? (
													<StylizedButton text={t("winter.claim")} onClick={() => void claim(step)} backgroundColor="#0EA5E9" style={styles.claimButton} textStyle={{ fontSize: 12 }} />
												) : (
													<Text style={styles.locked}>{t("winter.locked", { left: Math.max(0, step.stars - stars) })}</Text>
												)}
											</View>
										);
									})}
									<Text style={styles.fine}>{t("winter.limit", { n: WINTER_GAMES_PER_DAY })}</Text>
									{note && <Text style={styles.warn}>{note}</Text>}
								</>
							)}
						</ScrollView>
						<StylizedButton text={t("winter.close")} onClick={() => setOpen(false)} backgroundColor="#334155" style={styles.close} textStyle={{ fontSize: 13 }} />
					</View>
				</View>
			</Modal>
		</>
	);
}

const styles = StyleSheet.create({
	banner: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		width: "80%",
		maxWidth: 420,
		marginTop: 10,
		borderRadius: 8,
		borderWidth: 1.5,
		borderColor: ICE,
		backgroundColor: "rgba(125, 211, 252, 0.12)",
		paddingHorizontal: 10,
		paddingVertical: 8,
	},
	bannerReady: { borderColor: "#FDE047", backgroundColor: "rgba(253, 224, 71, 0.14)" },
	bannerText: { fontFamily: "Silkscreen", fontSize: 12, color: "#E0F2FE" },
	dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#FDE047", marginLeft: 8 },
	backdrop: { flex: 1, backgroundColor: "rgba(2, 6, 23, 0.82)", alignItems: "center", justifyContent: "center", padding: 16 },
	sheet: { width: "100%", maxWidth: 440, maxHeight: "88%", borderRadius: 12, borderWidth: 2, borderColor: ICE, backgroundColor: "#0B1730", padding: 16 },
	title: { fontFamily: "Silkscreen", fontSize: 20, color: "#E0F2FE", textAlign: "center" },
	sub: { fontFamily: "Silkscreen", fontSize: 11, color: ICE, textAlign: "center", marginTop: 2, marginBottom: 8 },
	scroll: { flexGrow: 0 },
	body: { fontFamily: "Silkscreen", fontSize: 11, color: "rgba(255,255,255,0.8)", textAlign: "center", marginBottom: 10 },
	stars: { fontFamily: "Silkscreen", fontSize: 12, color: "#FFFFFF", textAlign: "center" },
	track: { height: 12, borderRadius: 6, backgroundColor: "rgba(255,255,255,0.12)", overflow: "hidden", marginVertical: 8 },
	fill: { height: "100%", backgroundColor: ICE },
	step: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 8, borderWidth: 1.5, borderColor: "rgba(125,211,252,0.35)", padding: 10, marginTop: 8 },
	stepReady: { borderColor: "#FDE047", backgroundColor: "rgba(253,224,71,0.08)" },
	stepTitle: { fontFamily: "Silkscreen", fontSize: 13, color: "#FFFFFF" },
	stepReward: { fontFamily: "Silkscreen", fontSize: 10, color: "rgba(255,255,255,0.7)", marginTop: 2 },
	claimButton: { minWidth: 90 },
	claimed: { fontFamily: "Silkscreen", fontSize: 11, color: "#4ADE80" },
	locked: { fontFamily: "Silkscreen", fontSize: 10, color: "rgba(255,255,255,0.5)" },
	fine: { fontFamily: "Silkscreen", fontSize: 9, color: "rgba(255,255,255,0.45)", textAlign: "center", marginTop: 10 },
	warn: { fontFamily: "Silkscreen", fontSize: 11, color: "#FCA5A5", textAlign: "center", marginTop: 8 },
	close: { marginTop: 12, alignSelf: "center", minWidth: 140 },
});
