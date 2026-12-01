import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import CampScene from "./CampScene";
import { useLanguage } from "@/constants/Localization";
import { useTheme } from "@/constants/Theme";
import { CAMP_GRID_W } from "@/constants/CampArt";
import { fetchPlayerCamp, type PlayerCampLoad } from "@/constants/CampApi";

const SCENE_WIDTH = CAMP_GRID_W * 4;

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
	if (load.kind !== "ok" || (!load.camp.hasCamp && load.camp.bestNights === 0)) {
		return <Text testID="profile-camp-empty" style={[styles.note, { color: currentTheme.textSecondary }]}>{t("pp.noCamp")}</Text>;
	}
	const { camp } = load;
	return (
		<View testID="profile-camp" style={styles.wrapper}>
			<View style={styles.scene}>
				<CampScene levels={camp.levels} earned={camp.earned} skin={camp.skin} width={SCENE_WIDTH} />
			</View>
			{camp.bestNights > 0 && <Text style={[styles.best, { color: "#7C8CF8" }]}>{t("pp.campNights", { n: camp.bestNights })}</Text>}
		</View>
	);
}

const styles = StyleSheet.create({
	wrapper: { alignItems: "center", gap: 8 },
	scene: { borderRadius: 10, overflow: "hidden", borderWidth: 2, borderColor: "rgba(255,255,255,0.18)" },
	best: { fontFamily: "SilkscreenBold", fontSize: 12 },
	note: { fontFamily: "Silkscreen", fontSize: 11, textAlign: "center" },
});
