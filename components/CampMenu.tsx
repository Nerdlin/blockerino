import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import StylizedButton from "./StylizedButton";
import CampScene, { BuildingThumb } from "./CampScene";
import { useTheme } from "@/constants/Theme";
import { useLanguage } from "@/constants/Localization";
import { useSoundSettings } from "@/constants/Sound";
import { buzz } from "@/constants/Haptic";
import { track } from "@/constants/Analytics";
import { BUILDING_IDS, CAMP_MAX_LEVEL, bonusAtLevel, canUpgrade, coinBonusAtLevel, firstGameCoinsAtLevel, medalBonusAtLevel, nextCost, stonePriceAtLevel, dailyBonusAtLevel, CAMP_SKINS, SKIN_COSTS, type BuildingId, type CampSkinId } from "@/constants/Camp";
import { useCamp } from "@/constants/CampStore";
import { loadShopState, useShopState } from "@/constants/Shop";
import UiIcon from "./UiIcon";
import { CAMP_GRID_W, skinSwatch } from "@/constants/CampArt";

const COLORS: Record<BuildingId, string> = { wall: "#B8793B", tower: "#7C8CF8", fire: "#FF8A3D", flag: "#4ADE80" };

/** The camp: what the nights of Siege have built, and what the stones can still build. */
export default function CampMenu({ onPlaySiege, footer }: { onPlaySiege?: () => void; footer?: React.ReactNode } = {}) {
	const { t } = useLanguage();
	const { currentTheme } = useTheme();
	const { playSfx } = useSoundSettings();
	const { camp, meta, upgrade, buy, buyLook, wearLook } = useCamp();
	const { commit: commitShopState } = useShopState();
	const { width } = useWindowDimensions();
	const [note, setNote] = useState<string | null>(null);
	// a whole multiple of the grid, so every pixel of the scene is the same whole number of screen pixels
	const sceneWidth = Math.max(CAMP_GRID_W, Math.floor(Math.min(width - 48, 420) / CAMP_GRID_W) * CAMP_GRID_W);

	if (!camp) return <View style={styles.wrapper} testID="camp-loading" />;

	// what a building does for the whole game (economy only), at a level
	const globalEffect = (id: BuildingId, level: number) =>
		id === "wall"
			? t("camp.global.wall", { n: firstGameCoinsAtLevel(level) })
			: id === "tower"
				? t("camp.global.tower", { p: medalBonusAtLevel(level) })
				: id === "fire"
					? t("camp.global.fire", { p: coinBonusAtLevel(level) })
					: t("camp.global.flag", { n: stonePriceAtLevel(level), d: dailyBonusAtLevel(level) });

	const effect = (id: BuildingId, level: number) => (id === "flag" ? t("camp.effect.flag") : level <= 0 ? t("camp.effect.none") : t(`camp.effect.${id}`, { n: bonusAtLevel(id, level) }));

	const build = async (id: BuildingId) => {
		const result = await upgrade(id);
		if (result.ok) {
			setNote(null);
			void playSfx("achievement");
			buzz("success");
			track("camp_upgrade", { building: id, level: result.camp.levels[id] });
			// the step a new player takes first: how many reach it is the number to watch
			if (BUILDING_IDS.reduce((sum, b) => sum + result.camp.levels[b], 0) === 1) track("camp_first_upgrade", { building: id });
		} else {
			setNote(result.reason === "stones" ? t("camp.notEnough", { n: nextCost(camp, id) ?? 0 }) : result.reason === "offline" ? t("camp.offline") : null);
			void playSfx("invalidPlacement");
		}
	};

	const chooseLook = async (id: CampSkinId) => {
		if (id === camp.skin) return;
		if (id === "night" || camp.skins.includes(id)) {
			await wearLook(id);
			setNote(null);
			void playSfx("menuClick");
			return;
		}
		const result = await buyLook(id);
		if (result.ok) {
			setNote(null);
			void playSfx("achievement");
			buzz("success");
			track("camp_buy_look", { look: id });
		} else {
			setNote(result.reason === "stones" ? t("camp.notEnough", { n: SKIN_COSTS[id] }) : result.reason === "offline" ? t("camp.offline") : null);
			void playSfx("invalidPlacement");
		}
	};

	// stones for coins (an account only: the coins and the daily limit are the server's)
	const stonesLeftToday = Math.max(0, meta.buyLimit - meta.boughtToday);
	const buyStone = async () => {
		const result = await buy(1);
		if (result.ok) {
			const latest = await loadShopState();
			await commitShopState({ ...latest, balance: result.coins }, []);
			setNote(null);
			void playSfx("achievement");
			buzz("success");
			track("camp_buy_stone", { price: meta.stonePrice, bought_today: result.view.meta.boughtToday });
		} else {
			setNote(result.reason === "daily_limit" ? t("camp.dayLimit") : result.reason === "not_enough_coins" ? t("camp.notEnoughCoins", { n: meta.stonePrice }) : result.reason === "offline" ? t("camp.offline") : null);
			void playSfx("invalidPlacement");
		}
	};

	return (
		<ScrollView style={styles.wrapper} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
			<View style={styles.head}>
				<Text style={[styles.stones, { color: "#FACC15" }]} testID="camp-stones">{t("camp.stones", { n: camp.stones })}</Text>
				<Text style={[styles.hint, { color: currentTheme.textSecondary }]}>{t("camp.hint")}</Text>
			</View>
			<View style={styles.scene}>
				<CampScene levels={camp.levels} earned={camp.earned} skin={camp.skin} width={sceneWidth} />
			</View>
			{BUILDING_IDS.map((id) => {
				const level = camp.levels[id];
				const cost = nextCost(camp, id);
				const affordable = canUpgrade(camp, id);
				return (
					<View key={id} testID={`camp-building-${id}`} style={[styles.card, { borderColor: COLORS[id] }]}>
						<BuildingThumb id={id} level={Math.max(1, level)} size={64} />
						<View style={styles.cardMain}>
							<Text style={[styles.cardTitle, { color: COLORS[id] }]}>{t(`camp.building.${id}`)}</Text>
							<View style={styles.pips}>
								{Array.from({ length: CAMP_MAX_LEVEL }, (_, i) => (
									<View key={i} style={[styles.pip, { backgroundColor: i < level ? COLORS[id] : "rgba(255,255,255,0.14)" }]} />
								))}
							</View>
							<Text style={[styles.effect, { color: currentTheme.textPrimary }]} numberOfLines={2}>{effect(id, level)}</Text>
							<Text testID={`camp-global-${id}`} style={[styles.effect, { color: "#FACC15" }]} numberOfLines={2}>{globalEffect(id, level)}</Text>
							{cost !== null && id !== "flag" && (
								<Text style={[styles.next, { color: currentTheme.textSecondary }]} numberOfLines={2}>{"→ " + effect(id, level + 1)}</Text>
							)}
							{cost !== null && (
								<Text style={[styles.next, { color: currentTheme.textSecondary }]} numberOfLines={2}>{"→ " + globalEffect(id, level + 1)}</Text>
							)}
						</View>
						{cost === null ? (
							<Text style={[styles.max, { color: COLORS[id] }]}>{t("camp.max")}</Text>
						) : (
							<StylizedButton
								text={t("camp.upgrade", { n: cost })}
								onClick={() => void build(id)}
								backgroundColor={affordable ? COLORS[id] : "#3A3F4C"}
								style={styles.buy}
								textStyle={styles.buyText}
							/>
						)}
					</View>
				);
			})}
			{meta.signedIn && (
				<View testID="camp-buy-stone" style={[styles.card, { borderColor: "#FACC15" }]}>
					<UiIcon name="coin" size={28} />
					<View style={styles.cardMain}>
						<Text style={[styles.cardTitle, { color: "#FACC15" }]}>{t("camp.buyStone")}</Text>
						<Text style={[styles.effect, { color: currentTheme.textSecondary }]}>{t("camp.buyStoneInfo", { price: meta.stonePrice, left: stonesLeftToday })}</Text>
					</View>
					<StylizedButton
						text={t("camp.buyButton", { price: meta.stonePrice })}
						onClick={() => void buyStone()}
						backgroundColor={stonesLeftToday > 0 ? "#B8860B" : "#3A3F4C"}
						style={styles.buy}
						textStyle={styles.buyText}
					/>
				</View>
			)}
			<View testID="camp-looks" style={[styles.card, styles.looks, { borderColor: "#B57CFF" }]}>
				<Text style={[styles.cardTitle, { color: "#B57CFF" }]}>{t("camp.looks")}</Text>
				<Text style={[styles.next, { color: currentTheme.textSecondary }]}>{t("camp.looksBonus", { n: camp.skins.length })}</Text>
				<View style={styles.lookRow}>
					{CAMP_SKINS.map((id) => {
						const swatch = skinSwatch(id);
						const owned = id === "night" || camp.skins.includes(id);
						const worn = camp.skin === id;
						return (
							<Pressable key={id} testID={`camp-look-${id}`} accessibilityRole="button" accessibilityLabel={`${t(`camp.look.${id}`)}, ${worn ? t("camp.worn") : owned ? t("camp.wear") : t("camp.lookPrice", { n: SKIN_COSTS[id] })}`} accessibilityState={{ selected: worn }} onPress={() => void chooseLook(id)} style={[styles.look, { borderColor: worn ? "#B57CFF" : "rgba(255,255,255,0.18)" }]}>
								<View style={[styles.swatch, { backgroundColor: swatch.sky }]}>
									<View style={[styles.swatchGround, { backgroundColor: swatch.ground }]} />
									<View style={[styles.swatchTent, { backgroundColor: swatch.tent }]} />
								</View>
								<Text style={[styles.lookName, { color: currentTheme.textPrimary }]} numberOfLines={1}>{t(`camp.look.${id}`)}</Text>
								<Text style={[styles.lookState, { color: worn ? "#B57CFF" : owned ? currentTheme.textSecondary : "#FACC15" }]} numberOfLines={1}>
									{worn ? t("camp.worn") : owned ? t("camp.wear") : t("camp.lookPrice", { n: SKIN_COSTS[id] })}
								</Text>
							</Pressable>
						);
					})}
				</View>
			</View>
			{note && <Text style={[styles.note, { color: "#FF8A8A" }]}>{note}</Text>}
			{footer}
			{onPlaySiege && <StylizedButton text={t("camp.play")} onClick={onPlaySiege} backgroundColor="#7C8CF8" style={styles.play} textStyle={styles.buyText} />}
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	wrapper: { width: "100%", flexGrow: 1 },
	content: { alignItems: "center", paddingBottom: 24, gap: 10 },
	head: { alignItems: "center", gap: 4 },
	stones: { fontFamily: "SilkscreenBold", fontSize: 18 },
	hint: { fontFamily: "Silkscreen", fontSize: 10, textAlign: "center", paddingHorizontal: 12 },
	scene: { borderRadius: 10, overflow: "hidden", borderWidth: 2, borderColor: "rgba(255,255,255,0.18)" },
	card: { width: "100%", flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 2, borderRadius: 12, padding: 8, backgroundColor: "rgba(0,0,0,0.26)" },
	cardMain: { flex: 1, gap: 3 },
	cardTitle: { fontFamily: "SilkscreenBold", fontSize: 14 },
	pips: { flexDirection: "row", gap: 4 },
	pip: { width: 10, height: 6, borderRadius: 2 },
	effect: { fontFamily: "Silkscreen", fontSize: 10 },
	next: { fontFamily: "Silkscreen", fontSize: 9 },
	max: { fontFamily: "SilkscreenBold", fontSize: 12, width: 78, textAlign: "center" },
	buy: { width: 86, minWidth: 86, height: 40, minHeight: 40, margin: 0, paddingHorizontal: 4 },
	buyText: { fontSize: 11 },
	note: { fontFamily: "Silkscreen", fontSize: 11, textAlign: "center" },
	looks: { flexDirection: "column", alignItems: "stretch", gap: 4 },
	lookRow: { flexDirection: "row", gap: 6, justifyContent: "space-between" },
	look: { flex: 1, borderWidth: 2, borderRadius: 8, padding: 3, alignItems: "center", gap: 2, backgroundColor: "rgba(0,0,0,0.26)" },
	swatch: { width: "100%", height: 30, borderRadius: 4, overflow: "hidden" },
	swatchGround: { position: "absolute", left: 0, right: 0, bottom: 0, height: 9 },
	swatchTent: { position: "absolute", left: "35%", width: "30%", bottom: 6, height: 12 },
	lookName: { fontFamily: "SilkscreenBold", fontSize: 8 },
	lookState: { fontFamily: "Silkscreen", fontSize: 8 },
	play: { width: 220, height: 44, minHeight: 44, marginTop: 6 },
});
