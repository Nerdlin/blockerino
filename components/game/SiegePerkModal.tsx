import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import SimplePopupView from "../SimplePopupView";
import { opaqueColor, useTheme } from "@/constants/Theme";
import { useLanguage } from "@/constants/Localization";
import { ARCHER_ROWS } from "@/constants/Camp";
import SortieAidLine, { type Aid } from "./SortieAidLine";
import { SIEGE_SHOP, SIEGE_SHOP_PERKS, orderPlaced, type VillageOrders, type SiegePerk } from "@/constants/Siege";

const PERK_COLORS: Record<SiegePerk, string> = {
	sweep: "#FF8A3D",
	slow: "#5AC8FA",
	calm: "#4ADE80",
	wide: "#B57CFF",
	wall: "#C9A227",
	archers: "#E5484D",
	farm: "#7BD36B",
	builders: "#D9A441",
	bank: "#FFD369",
	merchant: "#61D8C0",
	catapult: "#F59772",
};

/** After a night: pick one of three perks for the rest of the run. */
export default function SiegePerkModal({ aid, prices = (perk) => SIEGE_SHOP[perk] ?? 0, rows = ARCHER_ROWS, sturdy = false, orders = {}, proceeds = 0, shot = 0, night, perks, onPick, coins = 0, onBuy, stolen = 0 }: { /** what the camp gives this sortie */ aid?: Aid; prices?: (perk: SiegePerk) => number; /** rows the archers clear */ rows?: number; /** a shield stays until it is broken */ sturdy?: boolean; orders?: VillageOrders; proceeds?: number; shot?: number; stolen?: number; night: number; perks: SiegePerk[]; onPick: (perk: SiegePerk) => void; coins?: number; onBuy?: (perk: SiegePerk) => void }) {
	const { currentTheme } = useTheme();
	const { t } = useLanguage();
	return (
		<SimplePopupView style={[styles.popup, { backgroundColor: opaqueColor(currentTheme.menuBackground) }]}>
			<Text style={[styles.title, { color: "#7C8CF8" }]}>{night === 0 ? t("siege.startTitle") : t("siege.chooseTitle", { n: night })}</Text>
			{shot > 0 && <Text style={[styles.hint, { color: PERK_COLORS.catapult }]}>{t("siege.shot", { n: shot })}</Text>}
			{proceeds > 0 && <Text style={[styles.hint, { color: PERK_COLORS.bank }]}>{t("siege.proceeds", { n: proceeds })}</Text>}
			{stolen > 0 && <Text testID="siege-stolen" style={[styles.hint, { color: "#FFB85E" }]}>{t("siege.stolen")}</Text>}
			{night === 0 && <SortieAidLine aid={aid} lines={5} />}
			<Text style={[styles.hint, { color: currentTheme.textSecondary }]}>{t("siege.chooseHint")}</Text>
			<View style={styles.cards}>
				{perks.map((perk) => (
					<Pressable key={perk} testID={`siege-perk-${perk}`} accessibilityRole="button" accessibilityLabel={`${t(`siege.perk.${perk}`)}. ${t(`siege.perk.${perk}.desc`)}`} onPress={() => onPick(perk)} style={({ pressed }) => [styles.card, { borderColor: PERK_COLORS[perk], opacity: pressed ? 0.8 : 1 }]}>
						<Text style={[styles.cardTitle, { color: PERK_COLORS[perk] }]}>{t(`siege.perk.${perk}`)}</Text>
						<Text style={[styles.cardText, { color: currentTheme.textPrimary }]}>{t(`siege.perk.${perk}.desc`)}</Text>
					</Pressable>
				))}
			</View>
			{onBuy && night > 0 && (
				<View style={styles.cards}>
					<Text style={[styles.hint, { color: "#FFD54A" }]}>{t("siege.village", { n: coins })}</Text>
					{SIEGE_SHOP_PERKS.map((perk) => {
						const price = prices(perk);
						const told = perk === "archers" && rows > ARCHER_ROWS ? t("siege.perk.archers.more", { r: rows }) : perk === "wall" && sturdy ? t("siege.perk.wall.sturdy") : t(`siege.perk.${perk}.desc`);
						const placed = orderPlaced(orders, perk);
						const can = !placed && coins >= price;
						return (
							<Pressable key={perk} testID={`siege-buy-${perk}`} disabled={!can} accessibilityRole="button" accessibilityLabel={`${t(`siege.perk.${perk}`)}. ${told}. ${price}`} onPress={() => onBuy(perk)} style={({ pressed }) => [styles.card, { borderColor: PERK_COLORS[perk], opacity: placed ? 0.85 : !can ? 0.4 : pressed ? 0.8 : 1 }]}>
								<Text style={[styles.cardTitle, { color: PERK_COLORS[perk] }]}>{t(`siege.perk.${perk}`)} · {placed ? t("siege.ordered") : price}</Text>
								<Text style={[styles.cardText, { color: currentTheme.textPrimary }]}>{told}</Text>
							</Pressable>
						);
					})}
				</View>
			)}
		</SimplePopupView>
	);
}

const styles = StyleSheet.create({
	popup: { alignItems: "center", paddingHorizontal: 16, paddingVertical: 18, gap: 8 },
	title: { fontFamily: "SilkscreenBold", fontSize: 18, textAlign: "center" },
	hint: { fontFamily: "Silkscreen", fontSize: 11, textAlign: "center", marginBottom: 6 },
	cards: { width: "100%", gap: 10 },
	card: { width: "100%", borderWidth: 2, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: "rgba(0,0,0,0.28)", gap: 4 },
	cardTitle: { fontFamily: "SilkscreenBold", fontSize: 14 },
	cardText: { fontFamily: "Silkscreen", fontSize: 11 },
});
