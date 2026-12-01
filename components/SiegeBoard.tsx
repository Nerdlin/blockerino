import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLanguage } from "@/constants/Localization";
import { useTheme } from "@/constants/Theme";
import type { SiegeBoardRow } from "@/constants/Supabase";
import { loadSiegeBoard, syncSiegeNights } from "@/constants/SiegeSync";

const SIEGE_COLOR = "#7C8CF8";

/** The best runs of everybody: sends this device's best first, then lists the top. */
export default function SiegeBoard({ limit = 10 }: { limit?: number }) {
	const { t } = useLanguage();
	const { currentTheme } = useTheme();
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

	if (rows === null) return <View testID="siege-board-loading" />;

	return (
		<View style={styles.wrapper} testID="siege-board">
			<Text style={[styles.title, { color: SIEGE_COLOR }]}>{t("siege.board")}</Text>
			{rows.length === 0 ? (
				<Text style={[styles.empty, { color: currentTheme.textSecondary }]}>{t("siege.boardEmpty")}</Text>
			) : (
				rows.map((row, index) => (
					<View key={`${row.player_name}-${index}`} testID={`siege-board-row-${index}`} style={[styles.row, row.is_me && { borderColor: SIEGE_COLOR, backgroundColor: "rgba(124,140,248,0.12)" }]}>
						<Text style={[styles.rank, { color: index < 3 ? "#FACC15" : currentTheme.textSecondary }]}>{index + 1}</Text>
						<Text style={[styles.name, { color: currentTheme.textPrimary }]} numberOfLines={1}>{row.player_name}</Text>
						<Text style={[styles.nights, { color: SIEGE_COLOR }]}>{t("siege.boardNights", { n: row.nights })}</Text>
					</View>
				))
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	wrapper: { width: "100%", gap: 6, marginTop: 6 },
	title: { fontFamily: "SilkscreenBold", fontSize: 14, textAlign: "center", marginBottom: 2 },
	empty: { fontFamily: "Silkscreen", fontSize: 11, textAlign: "center" },
	row: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 2, borderColor: "rgba(255,255,255,0.12)", borderRadius: 10, paddingVertical: 6, paddingHorizontal: 10 },
	rank: { fontFamily: "SilkscreenBold", fontSize: 13, width: 22 },
	name: { flex: 1, fontFamily: "Silkscreen", fontSize: 12 },
	nights: { fontFamily: "SilkscreenBold", fontSize: 12 },
});
