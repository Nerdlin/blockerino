import React, { useEffect } from "react";
import { Image, ScrollView, Text, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import { campaignStats, MOUNTS_ALL, RIFTS_ALL, type Front } from "@/constants/CampFront";
import { CAMPAIGN } from "@/constants/CampaignArt";
import { roman } from "@/constants/DawnCounter";
import { useLanguage } from "@/constants/Localization";
import { PIXELATED } from "./camp/parts";
import { PixelButton, PixelFrame } from "./camp/PixelHud";
import { Sprite } from "./camp/Sprite";

/** The end of a campaign: the last cave is gone (1), or all five are (2). What was done on the way is counted out line by line. */
export default function CampFinale({ front, kind, width, height, quiet, done, reward, round }: { front: Front; kind: 1 | 2; width: number; height: number; quiet: boolean; done: () => void; /** the Endless Siege goes on: the number of the round that begins now */ round?: number; /** what the account gets for it */ reward?: string }) {
	const { t } = useLanguage();
	// a phone on its side is wide but low: the big print would push the button off the screen
	const big = width >= 640 && height >= 480;
	const stats = campaignStats(front), onward = round ? t("endless.next", { n: roman(round) }) : t(kind === 2 ? "camp.finale.reign" : "camp.finale.on");
	const lines: [string, string][] = [
		[t("camp.finale.days"), roman(Math.min(3999, stats.days))], [t("camp.finale.caves"), stats.caves + "/5"], [t("camp.finale.portals"), stats.portals + "/" + RIFTS_ALL],
		[t("camp.finale.beacons"), stats.beacons + "/5"], [t("camp.finale.guides"), stats.guides + "/4"], [t("camp.finale.shrines"), stats.shrines + "/4"], [t("camp.finale.mounts"), stats.mounts + "/" + MOUNTS_ALL],
		...(front.colossus === 0 ? [[t("camp.finale.colossus"), t("camp.finale.slain")] as [string, string]] : []),
	];
	const k = big ? Math.max(1, Math.min(2, Math.floor(height / 260))) : .7;
	return <View testID="camp-finale" style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, zIndex: 10, backgroundColor: "#160C22", overflow: "hidden" }}>
		<Image source={CAMPAIGN.finale.src} resizeMode="cover" style={[{ position: "absolute", left: 0, top: 0, width, height }, PIXELATED]} />
		<View style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, backgroundColor: "#120A1E40" }} />
		{!quiet && Array.from({ length: 22 }, (_, i) => <Spark key={i} i={i} width={width} height={height} />)}
		<ScrollView contentContainerStyle={{ minHeight: height, alignItems: "center", justifyContent: "center", padding: big ? 16 : 6 }}>
			<PixelFrame px={big ? 3 : 2} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: big ? 28 : 8, paddingHorizontal: big ? 30 : 12, paddingVertical: big ? 20 : 7 }}>
				<Trophy k={k} quiet={quiet} />
				<View style={{ width: big ? 420 : Math.min(360, width - 130) }}>
					<Text accessibilityRole="header" style={{ color: "#FFE08A", fontFamily: "SilkscreenBold", fontSize: big ? 28 : 14, lineHeight: big ? 34 : 17 }}>{t(kind === 2 ? "camp.finale.all" : "camp.finale.last")}</Text>
					<Text style={{ color: "#F3E6F7", fontFamily: "Silkscreen", fontSize: big ? 12 : 8, lineHeight: big ? 17 : 11, marginTop: big ? 4 : 2, marginBottom: big ? 6 : 2 }}>{round ? t("endless.nextText") : t(kind === 2 ? "camp.finale.allText" : stats.caves < 5 ? "camp.finale.lastText" : "camp.finale.allText", { n: 5 - stats.caves })}</Text>
					{lines.map(([name, value], i) => <Line key={name} i={i} quiet={quiet} big={big} name={name} value={value} />)}
				</View>
			</PixelFrame>
			{!!reward && <PixelFrame tone="gold" style={{ marginTop: 6, maxWidth: 620, paddingHorizontal: 12, paddingVertical: 6 }}>
				<Text style={{ color: "#FFD875", fontFamily: "Silkscreen", fontSize: big ? 11 : 8, textAlign: "center" }}>{reward}</Text>
			</PixelFrame>}
			<PixelButton testID="finale-done" tone="gold" size={big ? 48 : 36} text={onward} label={onward} onPress={done} style={{ marginTop: big ? 14 : 5 }} />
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
		<Text style={{ color: "#D9CFE6", fontFamily: "Silkscreen", fontSize: big ? 12 : 9, lineHeight: big ? 18 : 13 }}>{name}</Text>
		<Text style={{ color: "#FFE08A", fontFamily: "SilkscreenBold", fontSize: big ? 15 : 10, lineHeight: big ? 18 : 13 }}>{value}</Text>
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
