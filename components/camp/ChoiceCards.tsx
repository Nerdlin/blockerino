import React, { useEffect } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import { holdCamp } from "@/constants/CampTime";
import { CARD_ART } from "@/constants/CardArt";
import type { Card } from "@/constants/SortieGift";
import { AT_ONCE, HUD_TONES, PixelFrame, type HudTone } from "./PixelHud";

// One choice, one tap: two or three cards beside each other, a picture, a name and a line of what it does. Used for the ways of
// the realm, the idols of the altar and what a sortie has brought.

export type Choice = { id: string; art: ImageSourcePropType; name: string; about: string; /** what it costs, in the colour of money */ note?: string; /** cannot be paid now */ shut?: boolean; tone?: HudTone };
type T = (key: string, values?: Record<string, string | number>) => string;
/** The cards of a sortie (constants/SortieGift.ts) as they are laid out. */
export const giftChoices = (cards: readonly Card[], t: T): Choice[] => cards.map((card, i) => card.t === "shard"
	? { id: String(i), art: CARD_ART[card.rune], name: t("camp.rune." + card.rune), about: t("camp.card.shard") }
	: { id: String(i), art: CARD_ART[card.supply], name: t("camp.supply." + card.supply), about: t(`camp.supply.${card.supply}.about`) });

/** The row alone. `small`: over a narrow window. */
export function CardRow({ cards, onPick, small = false }: { cards: readonly Choice[]; onPick: (id: string) => void; small?: boolean }) {
	const art = small ? 48 : 96;
	return <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "stretch", gap: small ? 6 : 12 }}>
		{cards.map(({ id, art: src, name, about, note, shut, tone = "gold" }) => (
			<Pressable key={id} testID={"choice-" + id} accessibilityRole="button" accessibilityLabel={[name, about, note].filter(Boolean).join(". ")} accessibilityState={{ disabled: !!shut }} disabled={shut} {...AT_ONCE} onPress={() => onPick(id)} style={{ flex: small ? 1 : undefined, width: small ? undefined : 216, opacity: shut ? .5 : 1 }}>
				{({ pressed }) => <PixelFrame tone={shut ? "slate" : tone} pressed={pressed} style={{ flexGrow: 1, alignItems: "center", paddingHorizontal: small ? 5 : 12, paddingTop: small ? 8 : 12, paddingBottom: small ? 12 : 16, gap: small ? 4 : 6, transform: [{ translateY: pressed ? 2 : 0 }] }}>
					<Image source={src} style={[{ width: art, height: art }, { imageRendering: "pixelated" } as object]} />
					<Text style={{ color: HUD_TONES[tone].bright, fontFamily: "SilkscreenBold", fontSize: small ? 10 : 15, lineHeight: small ? 13 : 19, textAlign: "center" }}>{name}</Text>
					<Text style={{ color: "#E4DAF0", fontFamily: "Silkscreen", fontSize: small ? 9 : 12, lineHeight: small ? 12 : 16, textAlign: "center" }}>{about}</Text>
					{!!note && <Text testID={"choice-note-" + id} style={{ marginTop: "auto", color: "#FFD469", fontFamily: "SilkscreenBold", fontSize: small ? 9 : 12, lineHeight: small ? 12 : 16, textAlign: "center" }}>{note}</Text>}
				</PixelFrame>}
			</Pressable>
		))}
	</View>;
}

/** The same over the whole scene: the hour of the island stands still for as long as he thinks. */
export function ChoiceCards({ title, cards, onPick, leave, onLeave, testID }: { title: string; cards: readonly Choice[]; onPick: (id: string) => void; /** the word on the way out, when there is one */ leave?: string; onLeave?: () => void; testID?: string }) {
	useEffect(() => {
		holdCamp("choice", true);
		return () => holdCamp("choice", false);
	}, []);
	const act = React.useRef({ cards, onPick, onLeave });
	act.current = { cards, onPick, onLeave };
	// 1, 2 and 3 on a keyboard; the keys of the horse mean nothing now
	useEffect(() => {
		if (Platform.OS !== "web" || typeof window === "undefined") return;
		const key = (e: KeyboardEvent) => {
			if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
			const now = act.current, card = now.cards[Number(/^(?:Digit|Numpad)([1-3])$/.exec(e.code)?.[1]) - 1];
			if (card && !card.shut) now.onPick(card.id);
			else if (e.code === "Escape" && now.onLeave) now.onLeave();
			else if (!/^(Key[ADSQERF]|Arrow(Left|Right)|Space)$/.test(e.code)) return;
			e.preventDefault();
			e.stopPropagation();
		};
		window.addEventListener("keydown", key, true);
		return () => window.removeEventListener("keydown", key, true);
	}, []);
	return <View testID={testID} style={[StyleSheet.absoluteFill, { zIndex: 11, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: "#07060C99" }]} onStartShouldSetResponder={() => true}>
		<Text style={{ color: "#FFE6A8", fontFamily: "SilkscreenBold", fontSize: 18, lineHeight: 24, textAlign: "center", textShadowColor: "#0B0912", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 }}>{title}</Text>
		<CardRow cards={cards} onPick={onPick} />
		{!!leave && onLeave && <Pressable testID="choice-leave" accessibilityRole="button" accessibilityLabel={leave} {...AT_ONCE} onPress={onLeave} hitSlop={6}>
			{({ pressed }) => <PixelFrame pressed={pressed} style={{ minHeight: 40, minWidth: 120, alignItems: "center", justifyContent: "center", paddingHorizontal: 14 }}><Text style={{ color: HUD_TONES.slate.text, fontFamily: "SilkscreenBold", fontSize: 13 }}>{leave}</Text></PixelFrame>}
		</Pressable>}
	</View>;
}
