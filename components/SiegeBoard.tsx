import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLanguage } from "@/constants/Localization";
import type { SiegeBoardRow } from "@/constants/Supabase";
import { loadSiegeBoard, syncSiegeNights } from "@/constants/SiegeSync";
import { useAccountIdentity } from "@/hooks/useAccountIdentity";
import { ShopPlate } from "./camp/ShopPlate";
import { VowBadges } from "./CampEndless";
import { roman } from "@/constants/DawnCounter";
import { useEndlessRecord } from "@/constants/EndlessRecord";

const SIEGE_COLOR = "#A9B4FF";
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

	return (
		<ShopPlate testID="siege-board" style={styles.plate}>
			<Text style={styles.title}>{t("siege.board")}</Text>
			<Text style={styles.about}>{t("siege.boardAbout")}</Text>
			<View style={styles.own} testID="siege-board-own">
				<Text style={styles.ownLabel}>{t("siege.boardOwn")}</Text>
				<Text style={styles.nights}>{best > 0 ? t("siege.boardNights", { n: best }) : "0"}</Text>
			</View>
			{reign && <View style={styles.own} testID="siege-board-endless">
				<View style={styles.reign}>
					<Text style={[styles.ownLabel, { flex: 0 }]}>{t("endless.boardOwn", { round: roman(reign.round + 1) })}</Text>
					<Text style={styles.nights}>{t("endless.boardScore", { n: reign.nights, score: reign.score })}</Text>
				</View>
				<VowBadges vows={reign.vows} />
			</View>}
			{!signedIn && <Text style={styles.guest} testID="siege-board-guest">{t("siege.boardGuest")}</Text>}
			{rows === null ? <Text style={styles.empty} testID="siege-board-loading">{t("siege.boardLoading")}</Text> : rows.length === 0 ? (
				<Text style={styles.empty} testID="siege-board-empty">{t("siege.boardEmpty")}</Text>
			) : (
				rows.map((row, index) => (
					<View key={`${row.player_name}-${index}`} testID={`siege-board-row-${index}`} style={[styles.row, row.is_me && styles.me]}>
						<Text style={[styles.rank, { color: PLACES[index] ?? "#B9AFC6" }]}>{index + 1}</Text>
						<Text style={styles.name} numberOfLines={1}>{row.player_name}</Text>
						<Text style={styles.nights}>{t("siege.boardNights", { n: row.nights })}</Text>
					</View>
				))
			)}
		</ShopPlate>
	);
}

const styles = StyleSheet.create({
	plate: { gap: 8 },
	title: { fontFamily: "SilkscreenBold", fontSize: 15, textAlign: "center", color: SIEGE_COLOR },
	about: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 15, textAlign: "center", color: "#E4DAF0" },
	own: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, borderWidth: 2, borderColor: "#8A6A3A", paddingVertical: 8, paddingHorizontal: 10 },
	reign: { flex: 1, gap: 2 },
	ownLabel: { flex: 1, fontFamily: "Silkscreen", fontSize: 12, color: "#FFE3A3" },
	guest: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 14, textAlign: "center", color: "#FFB45E" },
	empty: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 15, textAlign: "center", color: "#B9AFC6", paddingVertical: 10 },
	row: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 2, borderColor: "#4A4058", paddingVertical: 8, paddingHorizontal: 10 },
	me: { borderColor: SIEGE_COLOR, backgroundColor: "rgba(124,140,248,0.16)" },
	rank: { fontFamily: "SilkscreenBold", fontSize: 13, width: 22 },
	name: { flex: 1, fontFamily: "Silkscreen", fontSize: 12, color: "#FFFFFF" },
	nights: { fontFamily: "SilkscreenBold", fontSize: 12, color: SIEGE_COLOR },
});
