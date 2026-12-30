import { memo } from "react";
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import { CARD_SKINS } from "./cosmetics";

// Playing cards: a drawn back for every deck of the style shop and a face with the rank and the suit in two corners.
// Everything but the rank is a picture, not an SVG: a deal moves a dozen cards at once.

type CardSkinKey = keyof typeof CARD_SKINS;

const BACKS: Record<CardSkinKey, ImageSourcePropType> = {
	classic: require("@/assets/cards/back-classic.png"),
	casino: require("@/assets/cards/back-casino.png"),
	midnight: require("@/assets/cards/back-midnight.png"),
	forest: require("@/assets/cards/back-forest.png"),
	sakura: require("@/assets/cards/back-sakura.png"),
	ocean: require("@/assets/cards/back-ocean.png"),
	noir: require("@/assets/cards/back-noir.png"),
	sunset: require("@/assets/cards/back-sunset.png"),
	royal: require("@/assets/cards/back-royal.png"),
};

const SUITS: Record<string, ImageSourcePropType> = {
	S: require("@/assets/cards/suit-S.png"),
	C: require("@/assets/cards/suit-C.png"),
	H: require("@/assets/cards/suit-H.png"),
	D: require("@/assets/cards/suit-D.png"),
};

export const CARD_RED = "#C81E3A";
export const CARD_BLACK = "#1B1B2B";
const TRUMP_EDGE = "#FACC15";
const TRUMP_PAPER = "#FFF3B8";

export function SuitPicture({ suit, size }: { suit: string; size: number }) {
	const source = SUITS[suit];
	return source ? <Image source={source} style={{ width: size, height: size }} fadeDuration={0} /> : null;
}

export const CardBack = memo(function CardBack({ skin, width, height }: { skin: CardSkinKey; width: number; height: number }) {
	return <Image source={BACKS[skin]} style={{ width, height }} resizeMode="stretch" fadeDuration={0} />;
});

/** compact: a small card shows one corner only, so that the middle suit stays big. */
export const CardFace = memo(function CardFace({ rank, suit, skin, width, height, trump = false, compact = false }: { rank: string; suit: string; skin: CardSkinKey; width: number; height: number; trump?: boolean; compact?: boolean }) {
	const { paper, edge } = CARD_SKINS[skin];
	const color = suit === "H" || suit === "D" ? CARD_RED : CARD_BLACK;
	const k = width / 54;
	const corner = (
		<>
			<Text style={{ color, fontFamily: "SilkscreenBold", fontSize: (compact ? 13 : 12) * k, lineHeight: 14 * k }}>{rank}</Text>
			<SuitPicture suit={suit} size={9 * k} />
		</>
	);
	return (
		<View style={{ width, height, borderRadius: 5 * k, borderWidth: Math.max(1, 2 * k), borderColor: trump ? TRUMP_EDGE : edge, backgroundColor: trump ? TRUMP_PAPER : paper }}>
			<View style={[styles.line, { borderRadius: 3 * k, borderColor: trump ? "#CA8A04" : edge }]} />
			<View style={[styles.corner, { left: 4 * k, top: 2 * k }]}>{corner}</View>
			{compact ? null : <View style={[styles.corner, styles.turned, { right: 4 * k, bottom: 2 * k }]}>{corner}</View>}
			<View style={[styles.middle, compact && { paddingTop: 16 * k, paddingLeft: 6 * k }]}><SuitPicture suit={suit} size={(compact ? 28 : 21) * k} /></View>
		</View>
	);
});

const styles = StyleSheet.create({
	line: { position: "absolute", left: 1, top: 1, right: 1, bottom: 1, borderWidth: 1, opacity: 0.35 },
	corner: { position: "absolute", alignItems: "center" },
	turned: { transform: [{ rotate: "180deg" }] },
	middle: { flex: 1, alignItems: "center", justifyContent: "center" },
});
