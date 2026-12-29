import React from "react";
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import { CAMPAIGN } from "@/constants/CampaignArt";
import type { Front } from "@/constants/CampFront";
import { CARD_ART } from "@/constants/CardArt";
import { backfill, CHRONICLE, CHRONICLE_ALL, knows, openCount, type ChronicleId } from "@/constants/Chronicle";
import { CHRONICLE_CUTS, CHRONICLE_SHEET } from "@/constants/ChronicleArt";
import { useLanguage } from "@/constants/Localization";
import type { Rune } from "@/constants/Runes";
import { CoastArt } from "./Coast";

/** What is cut out of a sheet: the painted part of its first frame, in its own pixels, and the whole pixels it is drawn at. */
type Cut = { src: ImageSourcePropType; sheet: readonly [number, number]; box: readonly [number, number, number, number]; k: number };
type Art = { w: number; h: number; cuts: readonly Cut[] } | { w: number; h: number; lighthouse: true };

const one = (cut: Cut): Art => ({ w: cut.box[2] * cut.k, h: cut.box[3] * cut.k, cuts: [cut] });
/** The sheet is four times as large as the pictures of the game, so that a phone draws them sharp (scripts/chronicle_art.py). */
const cut = (name: keyof typeof CHRONICLE_CUTS, k = 1): Cut => ({ src: CHRONICLE_SHEET.src, sheet: [CHRONICLE_SHEET.w, CHRONICLE_SHEET.h], box: CHRONICLE_CUTS[name], k });
const art = (name: keyof typeof CHRONICLE_CUTS, k?: number) => one(cut(name, k));
/** the cards are painted four times as large as they are drawn */
const card = (src: ImageSourcePropType) => one({ src, sheet: [48, 48], box: [0, 0, 48, 48], k: 1 });
const shard = (rune: Rune) => cut(rune, 2);
const pair = (a: Rune, b: Rune): Art => ({ w: 68, h: 44, cuts: [shard(a), shard(b)] });
const isle = (i: number) => { const { src, w, h, frames } = CAMPAIGN.islands; return one({ src, sheet: [w * frames, h], box: [i * w, 0, w, h], k: 1 }); };

const ART: Readonly<Record<ChronicleId, Art>> = {
	"foe:raider": art("raider", 2), "foe:mask": art("mask", 2), "foe:flyer": art("flyer"), "foe:brute": art("brute"), "foe:hunter": art("hunter"), "foe:colossus": art("colossus"),
	"rune:fire": one(shard("fire")), "rune:ice": one(shard("ice")), "rune:bolt": one(shard("bolt")), "rune:gold": one(shard("gold")),
	"resonance:shock": pair("fire", "ice"), "resonance:conductor": pair("ice", "bolt"), "resonance:spark": pair("fire", "bolt"), "resonance:alchemy": pair("gold", "fire"),
	"way:flash": card(CARD_ART.flash), "way:thorns": card(CARD_ART.thorns), "way:rhythm": card(CARD_ART.rhythm), "way:runes": card(CARD_ART.runes),
	"way:watch": card(CARD_ART.walls), "way:thrift": card(CARD_ART.gold),
	"hermit:watch": art("watch", 2), "hermit:guard": art("guard", 2), "hermit:baker": art("baker", 2), "hermit:groom": art("groom", 2),
	"place:altar": art("altar"), "place:crypt": art("crypt"), "place:monolith": art("monolith"), "place:healer": art("healer"), "place:dock": art("dock"), "place:beacon": { w: 37, h: 81, lighthouse: true },
	"isle:1": isle(0), "isle:2": isle(1), "isle:3": isle(2), "isle:4": isle(3), "isle:5": isle(4),
};
/** wider than this, a picture stands over its words and not beside them */
const BESIDE = 100, COLUMN = 68, SHADE = "#05040A";
const PIXELATED = { imageRendering: "pixelated" } as object;

function Picture({ id, shut }: { id: ChronicleId; shut?: boolean }) {
	const art = ART[id];
	if ("lighthouse" in art) return <View style={[{ width: art.w, height: art.h }, shut && { filter: [{ brightness: 0 }] }]}>
		<CoastArt id={4} h={art.h} x={art.w / 2} y={art.h} />
	</View>;
	return <View style={styles.cuts}>
		{art.cuts.map(({ src, sheet: [sw, sh], box: [x, y, w, h], k }, i) => <View key={i} style={{ width: w * k, height: h * k, overflow: "hidden" }}>
			<Image source={src} resizeMode="stretch" style={[{ position: "absolute", left: -x * k, top: -y * k, width: sw * k, height: sh * k }, shut && { tintColor: SHADE }, PIXELATED]} />
		</View>)}
	</View>;
}

type T = ReturnType<typeof useLanguage>["t"];
const key = (id: ChronicleId) => "chronicle." + id.replace(":", ".");
/** One line for the shut shelf. */
export const chronicleNote = (front: Front, t: T) => t("chronicle.count", { n: openCount(backfill(front)), all: CHRONICLE_ALL });

/** The chronicle of the king: what he has met is told, what he has not is a shadow. */
export default function CampChronicle({ front }: { front: Front }) {
	const { t } = useLanguage();
	// an old save shows what it has met before anybody has written it down
	const told = backfill(front);
	return <View testID="camp-chronicle" style={styles.plate}>
		<Text testID="chronicle-count" style={styles.count}>{chronicleNote(front, t)}</Text>
		<View style={{ height: 6, backgroundColor: "#354354" }}>
			<View style={{ height: 6, width: `${100 * openCount(told) / CHRONICLE_ALL}%`, backgroundColor: "#F9BE58" }} />
		</View>
		{CHRONICLE.map(({ id: section, entries }) => {
			const open = entries.filter((id) => knows(told, id)), shut = entries.filter((id) => !knows(told, id));
			return <View key={section} testID={`chronicle-section-${section}`} style={styles.section}>
				<View style={styles.line}>
					<Text style={styles.title}>{t(`chronicle.section.${section}`)}</Text>
					<Text testID={`chronicle-count-${section}`} style={styles.part}>{`${open.length} / ${entries.length}`}</Text>
				</View>
				{open.map((id) => {
					const wide = ART[id].w > BESIDE;
					return <View key={id} testID={`chronicle-${id}`} style={wide ? styles.stack : styles.row}>
						<View style={[styles.well, !wide && { minWidth: COLUMN }]}><Picture id={id} /></View>
						<View style={wide ? styles.under : styles.words}>
							<Text style={styles.name}>{t(key(id))}</Text>
							<Text style={styles.text}>{t(key(id) + ".about")}</Text>
						</View>
					</View>;
				})}
				{!!shut.length && <>
					<Text style={styles.hint}>{t(`chronicle.hint.${section}`)}</Text>
					<View style={styles.shadows}>
						{shut.map((id) => <View key={id} testID={`chronicle-${id}`} accessible accessibilityLabel="???" style={styles.shadow}>
							<Picture id={id} shut />
							<Text style={styles.unknown}>???</Text>
						</View>)}
					</View>
				</>}
			</View>;
		})}
	</View>;
}

const styles = StyleSheet.create({
	plate: { width: "100%", padding: 10, gap: 10 },
	count: { fontFamily: "SilkscreenBold", fontSize: 13, color: "#FFD469" },
	section: { gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.12)" },
	line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
	title: { flexShrink: 1, fontFamily: "SilkscreenBold", fontSize: 13, color: "#E4DAF0" },
	part: { fontFamily: "SilkscreenBold", fontSize: 11, color: "#B9AFC6" },
	row: { flexDirection: "row", alignItems: "center", gap: 10 },
	stack: { alignItems: "center", gap: 6 },
	well: { alignItems: "center", justifyContent: "center", padding: 2, backgroundColor: "rgba(255,255,255,0.05)" },
	words: { flex: 1, gap: 2 },
	under: { alignSelf: "stretch", gap: 2 },
	name: { fontFamily: "SilkscreenBold", fontSize: 12, lineHeight: 15, color: "#FFFFFF" },
	text: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 14, color: "#D9CFE6" },
	cuts: { flexDirection: "row", gap: 4 },
	hint: { fontFamily: "Silkscreen", fontSize: 10, lineHeight: 13, color: "#B9AFC6" },
	shadows: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", gap: 6 },
	shadow: { minWidth: 56, alignItems: "center", gap: 3, padding: 4, backgroundColor: "rgba(255,255,255,0.09)" },
	unknown: { fontFamily: "SilkscreenBold", fontSize: 11, color: "#9C93AB" },
});
