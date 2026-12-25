import { ShopCategory, useShopState, ShopItem, getVisibleShopItemsByCategory } from "@/constants/Shop";
import { useTheme } from "@/constants/Theme";
import { useLanguage } from "@/constants/Localization";
import { useState } from "react";
import { ScrollView, View, Text, Pressable } from "react-native";
import PixelAnim from "../PixelAnim";
import SegmentedControl from "../SegmentedControl";
import CosmeticPreview from "../CosmeticPreview";
import StylizedButton from "../StylizedButton";
import ShopPreviewModal from "../ShopPreviewModal";
import { styles } from "./styles";
import { shopItemText } from "@/constants/i18n/shopItems";
import { itemRarity } from "@/constants/Chests";
import { RARITY_COLORS } from "@/constants/DailyReward";

export const EXTRA_CATEGORIES: { id: ShopCategory; labelKey: string }[] = [
	// first row: the board games, second row: the rest
	{ id: "chess_piece", labelKey: "moregames.shop.chessPieces" },
	{ id: "chess_board", labelKey: "moregames.shop.chessBoard" },
	{ id: "checkers_skin", labelKey: "moregames.shop.checkersSkins" },
	{ id: "backgammon_skin", labelKey: "moregames.shop.backgammonSkins" },
	{ id: "sea_skin", labelKey: "moregames.shop.seaSkins" },
	{ id: "card_skin", labelKey: "moregames.shop.cardSkins" },
	{ id: "sudoku_theme", labelKey: "moregames.shop.sudokuThemes" },
	{ id: "mahjong_theme", labelKey: "moregames.shop.mahjongThemes" },
];
const FIRST_ROW = 4;

export function ExtraGameShop() {
	const { currentTheme } = useTheme();
	const { t, language } = useLanguage();
	const { state, equip, purchaseAndEquip } = useShopState();
	const [message, setMessage] = useState(t("moregames.shopHint"));

	const [activeCategory, setActiveCategory] = useState<ShopCategory>("chess_piece");
	const [previewItem, setPreviewItem] = useState<ShopItem | null>(null);

	const handleItemPress = async (item: ShopItem) => {
		const isOwned = state.ownedItemIds.includes(item.id);
		const result = isOwned ? await equip(item.id) : await purchaseAndEquip(item.id);
		if (result.ok) {
			setMessage(isOwned ? t("shop.equippedMsg", { name: shopItemText(item, language).title }) : t("shop.boughtMsg", { name: shopItemText(item, language).title }));
		} else {
			setMessage(result.error ?? t("shop.couldNotBuy"));
		}
	};

	const items = getVisibleShopItemsByCategory(activeCategory, state.ownedItemIds);

	return (
		<ScrollView style={styles.moreList} contentContainerStyle={styles.shopContent}>
				<View style={{ width: '100%', alignItems: 'center', marginBottom: 12, gap: 6 }}>
					<View style={[styles.refreshIconButton, { width: undefined, minWidth: 74, paddingHorizontal: 10, flexDirection: "row", gap: 6, borderColor: currentTheme.accent }]}>
						<PixelAnim name="coin" size={16} />
						<Text style={[styles.shopHint, { color: currentTheme.accent, fontSize: 14 }]}>{state.balance}</Text>
					</View>
					<Text style={[styles.shopHint, { color: currentTheme.textSecondary, alignSelf: "stretch", textAlign: "center", paddingHorizontal: 8 }]}>{message}</Text>
				</View>

				<SegmentedControl
					small
					items={EXTRA_CATEGORIES.slice(0, FIRST_ROW).map((cat) => ({ key: cat.id, label: t(cat.labelKey) }))}
					value={activeCategory}
					onChange={setActiveCategory}
				/>
				<View style={{ height: 6 }} />
				<SegmentedControl
					small
					items={EXTRA_CATEGORIES.slice(FIRST_ROW).map((cat) => ({ key: cat.id, label: t(cat.labelKey) }))}
					value={activeCategory}
					onChange={setActiveCategory}
				/>
				<View style={{ height: 14 }} />

			<View style={{ width: "100%", marginBottom: 24, alignItems: "center" }}>
				<View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 10 }}>
					{items.map((item) => {
						const isOwned = state.ownedItemIds.includes(item.id);
						const isEquipped = state.equipped[item.category] === item.id;
						const canAfford = state.balance >= item.price;
						const buttonText = isEquipped ? t("shop.equipped") : isOwned || item.price === 0 ? t("shop.equip") : t("shop.buy", { price: item.price });
						const disabled = isEquipped || (!isOwned && !canAfford);
						const rarity = itemRarity(item.price);
						const rarityColor = RARITY_COLORS[rarity];

						return (
							<View key={item.id} style={[{ width: "48%", minWidth: 120, minHeight: 180, borderWidth: 1.5, borderRadius: 10, padding: 8, alignItems: "center", justifyContent: "space-between", borderColor: isEquipped ? item.accent : rarity === "common" ? "rgba(255,255,255,0.12)" : `${rarityColor}88`, backgroundColor: "rgba(0, 0, 0, 0.38)" }]}>
								<View style={{ alignSelf: "flex-start", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, borderWidth: 1, marginBottom: 6, borderColor: rarityColor, backgroundColor: `${rarityColor}22` }}>
									<Text style={{ fontFamily: "Silkscreen", fontSize: 9, color: rarityColor }}>{t(`chest.kind.${rarity}`)}</Text>
								</View>
								<Pressable onPress={() => setPreviewItem(item)} accessibilityLabel={shopItemText(item, language).title} style={{ width: "100%" }}>
										<CosmeticPreview item={item} />
									</Pressable>
									<Text style={{ fontFamily: "Silkscreen", fontSize: 11, textAlign: "center", marginTop: 8, color: currentTheme.textPrimary }} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>{shopItemText(item, language).title}</Text>
								<Text style={{ fontFamily: "Silkscreen", fontSize: 8, lineHeight: 11, textAlign: "center", minHeight: 34, color: currentTheme.textSecondary }} numberOfLines={3}>{shopItemText(item, language).description}</Text>
								<Text style={{ fontFamily: "Silkscreen", fontSize: 9, textAlign: "center", color: isOwned ? item.accent : currentTheme.textSecondary, marginBottom: 4 }}>
									{isOwned ? t("shop.owned") : null}
								</Text>
								<StylizedButton text={buttonText} onClick={() => handleItemPress(item)} backgroundColor={isOwned ? item.accent : currentTheme.buttonPrimary} disabled={disabled} style={{ minWidth: 100, minHeight: 28, paddingHorizontal: 4, margin: 0 }} textStyle={{ fontSize: 10 }} />
							</View>
						);
					})}
				</View>
			</View>
			<ShopPreviewModal
				item={previewItem}
				owned={previewItem ? state.ownedItemIds.includes(previewItem.id) : false}
				equipped={previewItem ? state.equipped[previewItem.category] === previewItem.id : false}
				canAfford={previewItem ? state.balance >= previewItem.price : false}
				onConfirm={async (item) => { await handleItemPress(item); setPreviewItem(null); }}
				onClose={() => setPreviewItem(null)}
			/>
		</ScrollView>
	);
}