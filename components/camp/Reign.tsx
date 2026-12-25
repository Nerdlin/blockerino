import React, { useEffect } from "react";
import { Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { nightsHere, riftsBroken, type Front } from "@/constants/CampFront";
import { useLanguage } from "@/constants/Localization";
import { PixelButton, PixelFrame } from "./PixelHud";

/** The cave of an island is gone: what the reign has cost and brought here, a plank for each. */
export function Reign({ front, name, quiet, big, done }: { front: Front; name: string; quiet: boolean; big: boolean; done: () => void }) {
	const { t } = useLanguage();
	const { slain = 0, spent = 0, hired = 0, lost = 0 } = front.tally ?? {};
	const planks: [string, number][] = [["days", nightsHere(front) + 1], ["slain", slain], ["portals", riftsBroken(front, "west") + riftsBroken(front, "east")], ["spent", spent], ["hired", hired], ["lost", lost]];
	return <View testID="camp-reign" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: "#0E081880", zIndex: 8 }}>
		<PixelFrame px={big ? 3 : 2} style={{ paddingHorizontal: big ? 26 : 14, paddingVertical: big ? 16 : 8, minWidth: big ? 380 : 250 }}>
			<Text accessibilityRole="header" style={{ color: "#FFE08A", textAlign: "center", fontFamily: "SilkscreenBold", fontSize: big ? 22 : 14, lineHeight: big ? 28 : 18 }}>{t("camp.reign.title")}</Text>
			<Text style={{ color: "#D9CFE6", textAlign: "center", fontFamily: "Silkscreen", fontSize: big ? 12 : 9, lineHeight: big ? 18 : 13, marginBottom: big ? 8 : 3 }}>{name}</Text>
			{planks.map(([key, n], i) => <Plank key={key} i={i} quiet={quiet} big={big} name={t("camp.reign." + key)} value={n} />)}
			<PixelButton testID="reign-done" tone="gold" size={big ? 44 : 34} text={t("camp.finale.on")} label={t("camp.finale.on")} onPress={done} style={{ marginTop: big ? 12 : 6, alignSelf: "center" }} />
		</PixelFrame>
	</View>;
}

function Plank({ i, name, value, quiet, big }: { i: number; name: string; value: number; quiet: boolean; big: boolean }) {
	const shown = useSharedValue(quiet ? 1 : 0);
	useEffect(() => { if (!quiet) shown.value = withDelay(500 + i * 380, withTiming(1, { duration: 220 })); }, [shown, i, quiet]);
	const style = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateY: (1 - shown.value) * -8 }] }));
	return <Animated.View style={[{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 18, marginTop: big ? 5 : 2 }, style]}>
		<Text style={{ color: "#EADFF0", fontFamily: "Silkscreen", fontSize: big ? 13 : 9, lineHeight: big ? 20 : 14 }}>{name}</Text>
		<View style={{ minWidth: big ? 58 : 40, paddingHorizontal: 6, backgroundColor: "#4A2A1C", borderWidth: 2, borderColor: "#8A5530" }}>
			<Text style={{ color: "#FFD875", textAlign: "center", fontFamily: "SilkscreenBold", fontSize: big ? 14 : 10, lineHeight: big ? 20 : 14 }}>{value}</Text>
		</View>
	</Animated.View>;
}
