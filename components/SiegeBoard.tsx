import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLanguage } from "@/constants/Localization";
import type { SiegeBoardRow } from "@/constants/Supabase";
import { loadSiegeBoard, syncSiegeNights } from "@/constants/SiegeSync";
import { useAccountIdentity } from "@/hooks/useAccountIdentity";
import UiIcon from "./UiIcon";
import { VowBadges } from "./CampEndless";
import { roman } from "@/constants/DawnCounter";
import { useEndlessRecord } from "@/constants/EndlessRecord";
import { nameFontFamily } from "@/constants/NameFont";
import { PixelFrame } from "./camp/PixelHud";
import { SectionHead, ShopPlate } from "./camp/ShopPlate";

const SIEGE_COLOR = "#FFD074";
const PLACES = ["#FACC15", "#D5DCE6", "#E0995E"];

/**
 * The nights of all the players: a rating kept by the server, best first. It has a room of its own in the hub and says what it
 * counts. This device sends its best first and then asks for the list.
 */
export default function SiegeBoard({ limit = 10, best = 0 }: { limit?: number; /** the best run on this device */ best?: number }) {
	const { t } = useLanguage();
	const { signedIn } = useAccountIdentity();
	const reign = useEndlessRecord();
	const [rows, setRows] = useState<SiegeBoardRow[] | null>(null);

	useEffect(() => {
		let alive = true;
		void syncSiegeNights()
			.then(() => loadSiegeBoard(limit))
			.then((board) => alive && setRows(board));
		return () => {
			alive = false;
		};
	}, [limit]);

	const mine = rows?.findIndex(row => row.is_me) ?? -1;
	return (
		<View testID="siege-board" style={styles.plate}>
			<SectionHead title={t("siege.board")} />
			<Text style={styles.about}>{t("siege.boardAbout")}</Text>
			{rows && rows.length > 0 && <View style={styles.podium}>
				{[1, 0, 2].map(index => {
					const row = rows[index], color = PLACES[index];
					return <View key={index} style={styles.column} testID={row ? `siege-board-row-${index}` : undefined}>
						{row && <>
							<UiIcon name={index === 0 ? "crown" : index === 1 ? "medalSilver" : "medalBronze"} size={index === 0 ? 36 : 27} />
							<Text style={[styles.player, { fontFamily: nameFontFamily(row.player_name, "SilkscreenBold") }, row.is_me && { color }]}>{row.player_name}</Text>
							<Text style={[styles.nights, { color }]}>{row.nights}</Text>
						</>}
						<PixelFrame tone={index === 0 ? "gold" : "slate"} style={[styles.step, { height: [60, 44, 34][index] }]}>
							<Text style={[styles.place, { color }]}>{index + 1}</Text>
						</PixelFrame>
					</View>;
				})}
			</View>}
			<PixelFrame tone="gold" style={styles.own} testID="siege-board-own">
				{mine >= 0 && <Text style={styles.nights}>#{mine + 1}</Text>}
				<Text style={[styles.ownLabel, mine >= 0 && rows ? { fontFamily: nameFontFamily(rows[mine].player_name) } : null]}>{mine >= 0 && rows ? rows[mine].player_name : t("siege.boardOwn")}</Text>
				<Text style={styles.nights}>{t("siege.boardNights", { n: mine >= 0 && rows ? rows[mine].nights : best })}</Text>
			</PixelFrame>
			{mine >= 0 && rows && best !== rows[mine].nights && <Text style={styles.about}>{t("siege.boardOwn")} · {t("siege.boardNights", { n: best })}</Text>}
			{reign && <ShopPlate style={styles.own} testID="siege-board-endless">
				<View style={styles.reign}>
					<Text style={[styles.ownLabel, { flex: 0 }]}>{t("endless.boardOwn", { round: roman(reign.round + 1) })}</Text>
					<Text style={styles.nights}>{t("endless.boardScore", { n: reign.nights, score: reign.score })}</Text>
				</View>
				<VowBadges vows={reign.vows} />
			</ShopPlate>}
			{!signedIn && mine < 0 && <Text style={styles.guest} testID="siege-board-guest">{t("siege.boardGuest")}</Text>}
			{rows === null ? <Text style={styles.empty} testID="siege-board-loading">{t("siege.boardLoading")}</Text> : rows.length === 0 ? (
				<Text style={styles.empty} testID="siege-board-empty">{t("siege.boardEmpty")}</Text>
			) : (
				rows.map((row, index) => index < 3 ? null : (
					<PixelFrame key={`${row.player_name}-${index}`} testID={`siege-board-row-${index}`} tone={row.is_me ? "gold" : "slate"} style={styles.row}>
						<Text style={[styles.rank, { color: "#C7CCD4" }]}>{index + 1}</Text>
						<Text style={[styles.name, { fontFamily: nameFontFamily(row.player_name) }]}>{row.player_name}</Text>
						<Text style={styles.nights}>{t("siege.boardNights", { n: row.nights })}</Text>
					</PixelFrame>
				))
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	plate: { width: "100%", gap: 8, paddingVertical: 10 },
	podium: { flexDirection: "row", gap: 4, alignItems: "flex-end", marginTop: 10 },
	column: { flex: 1, alignItems: "center", gap: 5 },
	player: { color: "#F7ECD6", fontSize: 11, textAlign: "center", maxWidth: "100%" },
	step: { width: "100%", alignItems: "center", justifyContent: "center" },
	place: { fontFamily: "SilkscreenBold", fontSize: 18 },
	about: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 15, textAlign: "center", color: "#E4DAF0" },
	own: { width: "100%", minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingVertical: 10, paddingHorizontal: 12 },
	reign: { flex: 1, gap: 2 },
	ownLabel: { flex: 1, fontFamily: "Silkscreen", fontSize: 12, color: "#FFE3A3" },
	guest: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 14, textAlign: "center", color: "#FFB45E" },
	empty: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 15, textAlign: "center", color: "#B9AFC6", paddingVertical: 10 },
	row: { width: "100%", flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12 },
	rank: { fontFamily: "SilkscreenBold", fontSize: 13, width: 22 },
	name: { flex: 1, fontFamily: "Silkscreen", fontSize: 12, color: "#FFFFFF" },
	nights: { fontFamily: "SilkscreenBold", fontSize: 12, color: SIEGE_COLOR },
});
