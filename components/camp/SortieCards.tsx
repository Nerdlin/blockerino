import React, { useState } from "react";
import { Text, View } from "react-native";
import { useAtom } from "jotai";
import { frontAtom } from "@/constants/CampFront";
import { useLanguage } from "@/constants/Localization";
import { pickCard } from "@/constants/SortieGift";
import { useSoundSettings } from "@/constants/Sound";
import { CardRow, giftChoices } from "./ChoiceCards";

/** At the end of a strong sortie: one of three cards for the camp, one tap. Whoever leaves without a choice finds them in the camp. */
export default function SortieCards() {
	const [front, setFront] = useAtom(frontAtom), { t } = useLanguage(), { playSfx } = useSoundSettings();
	const [taken, setTaken] = useState("");
	if (!front.cards && !taken) return null;
	const cards = front.cards ? giftChoices(front.cards, t) : [];
	return <View testID="sortie-cards" style={{ width: "100%", gap: 6, marginVertical: 4 }}>
		<Text style={{ color: "#FFE08A", fontFamily: "SilkscreenBold", fontSize: 12, textAlign: "center" }}>{taken ? `${taken}. ${t("siege.picked")}` : t("siege.pick")}</Text>
		{!taken && <CardRow small cards={cards} onPick={(id) => { setTaken(cards[Number(id)].name); setFront((prev) => pickCard(prev, Number(id))); void playSfx("menuClick"); }} />}
	</View>;
}
