import React, { useEffect } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import { campaignStats, type Front } from "@/constants/CampFront";
import { CAMPAIGN } from "@/constants/CampaignArt";
import { roman } from "@/constants/DawnCounter";
import { useLanguage } from "@/constants/Localization";
import { PIXELATED } from "./camp/parts";
import { Sprite } from "./camp/Sprite";

/** The end of a campaign: the last cave is gone (1), or all five are (2). What was done on the way is counted out line by line. */
export default function CampFinale({ front, kind, width, height, quiet, done, reward }: { front: Front; kind: 1 | 2; width: number; height: number; quiet: boolean; done: () => void; /** what the account gets for it */ reward?: string }) {
	const { t } = useLanguage();
	const big = width >= 640;
	const stats = campaignStats(front);
	const lines: [string, string][] = [
		[t("camp.finale.days"), roman(Math.min(3999, stats.days))], [t("camp.finale.caves"), stats.caves + "/5"], [t("camp.finale.portals"), stats.portals + "/10"],
		[t("camp.finale.beacons"), stats.beacons + "/5"], [t("camp.finale.guides"), stats.guides + "/4"], [t("camp.finale.shrines"), stats.shrines + "/4"], [t("camp.finale.mounts"), stats.mounts + "/5"],
	];
	const k = big ? Math.max(1, Math.min(2, Math.floor(height / 260))) : .7;
	return <View testID="camp-finale" style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, zIndex: 10, backgroundColor: "#160C22", overflow: "hidden" }}>
		<Image source={CAMPAIGN.finale.src} resizeMode="cover" style={[{ position: "absolute", left: 0, top: 0, width, height }, PIXELATED]} />
		<View style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, backgroundColor: "#120A1E40" }} />
		{!quiet && Array.from({ length: 22 }, (_, i) => <Spark key={i} i={i} width={width} height={height} />)}
		<ScrollView contentContainerStyle={{ minHeight: height, alignItems: "center", justifyContent: "center", padding: big ? 16 : 6 }}>
			<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: big ? 28 : 8, borderRadius: 10, borderWidth: 2, borderColor: "#7A5B3A", backgroundColor: "#170E22E0", paddingHorizontal: big ? 28 : 8, paddingVertical: big ? 18 : 6 }}>
				<Trophy k={k} quiet={quiet} />
				<View style={{ width: big ? 420 : Math.min(250, width - 72) }}>
					<Text accessibilityRole="header" style={{ color: "#FFE08A", fontFamily: "SilkscreenBold", fontSize: big ? 28 : 14 }}>{t(kind === 2 ? "camp.finale.all" : "camp.finale.last")}</Text>
					<Text style={{ color: "#F3E6F7", fontSize: big ? 14 : 10, lineHeight: big ? 20 : 13, marginTop: 4, marginBottom: 6 }}>{t(kind === 2 ? "camp.finale.allText" : stats.caves < 5 ? "camp.finale.lastText" : "camp.finale.allText", { n: 5 - stats.caves })}</Text>
					{lines.map(([name, value], i) => <Line key={name} i={i} quiet={quiet} big={big} name={name} value={value} />)}
				</View>
			</View>
			{!!reward && <Text style={{ backgroundColor: "#170E22E0", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, color: "#FFD875", fontSize: big ? 13 : 9, textAlign: "center", maxWidth: 620, marginTop: 6 }}>{reward}</Text>}
			<Pressable testID="finale-done" accessibilityRole="button" onPress={done}
				style={({ pressed }) => ({ marginTop: big ? 14 : 5, minHeight: big ? 48 : 34, justifyContent: "center", paddingHorizontal: 22, borderRadius: 8, borderWidth: 1.5, borderColor: "#FFD469", backgroundColor: pressed ? "#67401F" : "#3A2418" })}>
				<Text style={{ color: "#FFE08A", fontFamily: "SilkscreenBold", fontSize: big ? 17 : 12 }}>{t(kind === 2 ? "camp.finale.reign" : "camp.finale.on")}</Text>
			</Pressable>
		</ScrollView>
	</View>;
}

function Trophy({ k, quiet }: { k: number; quiet: boolean }) {
	const rise = useSharedValue(quiet ? 1 : 0);
	useEffect(() => { rise.value = withTiming(1, { duration: quiet ? 0 : 900, easing: Easing.out(Easing.back(1.6)) }); }, [rise, quiet]);
	const style = useAnimatedStyle(() => ({ opacity: Math.min(1, rise.value * 2), transform: [{ translateY: (1 - rise.value) * 40 }, { scale: .6 + .4 * rise.value }] }));
	return <Animated.View style={style}><Sprite name="trophy" k={k} /></Animated.View>;
}
function Line({ i, name, value, quiet, big }: { i: number; name: string; value: string; quiet: boolean; big: boolean }) {
	const shown = useSharedValue(quiet ? 1 : 0);
	useEffect(() => { if (!quiet) shown.value = withDelay(700 + i * 260, withTiming(1, { duration: 320 })); }, [shown, i, quiet]);
	const style = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateX: (1 - shown.value) * 18 }] }));
	return <Animated.View style={[{ flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 1, borderColor: "#FFFFFF22", paddingVertical: big ? 3 : 0 }, style]}>
		<Text style={{ color: "#D9CFE6", fontSize: big ? 14 : 10 }}>{name}</Text>
		<Text style={{ color: "#FFE08A", fontFamily: "SilkscreenBold", fontSize: big ? 15 : 10 }}>{value}</Text>
	</Animated.View>;
}
/** Embers of the last cave rising into the evening. */
function Spark({ i, width, height }: { i: number; width: number; height: number }) {
	const u = useSharedValue(0);
	useEffect(() => {
		u.value = withDelay(i * 210, withRepeat(withTiming(1, { duration: 4200 + i % 5 * 700, easing: Easing.linear }), -1, false));
		return () => cancelAnimation(u);
	}, [u, i]);
	const x = (i * 137 % 100) / 100 * width, size = 2 + i % 3;
	const style = useAnimatedStyle(() => ({ opacity: Math.sin(u.value * Math.PI) * .9, transform: [{ translateX: x + Math.sin(u.value * 7 + i) * 14 }, { translateY: height * (1 - u.value) }] }));
	return <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: size, height: size, backgroundColor: i % 3 ? "#FFC65C" : "#FF8BD2" }, style]} />;
}
