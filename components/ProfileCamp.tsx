import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import CampSummary from "./CampSummary";
import { useLanguage } from "@/constants/Localization";
import { useTheme } from "@/constants/Theme";
import { fetchPlayerCamp, type PlayerCampLoad } from "@/constants/CampApi";

/** A player's Siege camp on their profile: the scene as built, and their best run. The server applies the profile's privacy. */
export default function ProfileCamp({ name }: { name: string }) {
	const { t } = useLanguage();
	const { currentTheme } = useTheme();
	const [load, setLoad] = useState<PlayerCampLoad | null>(null);

	useEffect(() => {
		let alive = true;
		void fetchPlayerCamp(name).then((result) => alive && setLoad(result));
		return () => {
			alive = false;
		};
	}, [name]);

	if (!load) return <View testID="profile-camp-loading" />;
	if (load.kind === "error") {
		return <Text testID="profile-camp-error" style={[styles.note, { color: currentTheme.textSecondary }]}>{t("pp.campError")}</Text>;
	}
	if (load.kind !== "ok" || (!load.camp.hasCamp && load.camp.bestNights === 0)) {
		return <Text testID="profile-camp-empty" style={[styles.note, { color: currentTheme.textSecondary }]}>{t("pp.noCamp")}</Text>;
	}
	const { camp } = load;
	return (
		<View testID="profile-camp" style={styles.wrapper}>
			<CampSummary levels={camp.levels} earned={camp.earned} looks={camp.styles} hero={camp.hero} bestNights={camp.bestNights} />
		</View>
	);
}

const styles = StyleSheet.create({
	wrapper: { alignItems: "center", gap: 8 },
	note: { fontFamily: "Silkscreen", fontSize: 11, textAlign: "center" },
});
