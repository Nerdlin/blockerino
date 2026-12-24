import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { chart, type ChartIsland, type Front } from "@/constants/CampFront";
import { CAMPAIGN } from "@/constants/CampaignArt";
import { useLanguage } from "@/constants/Localization";
import { Sprite } from "./camp/Sprite";

// The chart of the five islands. It lies over the scene once the bell has called the crew aboard: what is known of every
// island, and which of them the ship can make for.

/** Where the middle of each island lies on the parchment, in its own pixels. */
const PLACE: readonly (readonly [number, number])[] = [[62, 142], [104, 66], [180, 128], [214, 58], [304, 86]];
const { w: W, h: H } = CAMPAIGN.map;
/** Frames of CAMPAIGN.marks. */
const MARK = { cave: 0, blown: 1, noLight: 2, light: 3, ship: 4, crown: 5, fog: 6, ruin: 7 };
const CROSS_MS = 1300;

export default function CampMap({ front, width, height, quiet, sail, close }: { front: Front; width: number; height: number; quiet: boolean; sail: (island: number) => void; close: () => void }) {
	const { t } = useLanguage();
	const islands = chart(front);
	const here = islands.find((c) => c.here)!;
	const fresh = islands.find((c) => c.open && !c.visited);
	const [chosen, choose] = useState((fresh ?? islands.find((c) => c.open) ?? here).id);
	const [going, setGoing] = useState(false);
	const big = width >= 640;
	const foot = big ? 74 : 60;
	const k = Math.min(width / W, (height - foot) / H);
	const goal = islands[chosen - 1];
	const [x0, y0] = PLACE[here.id - 1], [x1, y1] = PLACE[chosen - 1];
	const way = useSharedValue(0), shown = useSharedValue(quiet ? 1 : 0);
	useEffect(() => { shown.value = withTiming(1, { duration: quiet ? 0 : 420, easing: Easing.out(Easing.cubic) }); }, [shown, quiet]);
	const paper = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ scaleX: .7 + .3 * shown.value }] }));
	const ship = useAnimatedStyle(() => ({ transform: [{ translateX: (x0 + (x1 - x0) * way.value + 16) * k }, { translateY: (y0 + (y1 - y0) * way.value - 4 - 5 * Math.sin(way.value * Math.PI)) * k }] }));
	const go = () => {
		if (going || !goal.open) return;
		setGoing(true);
		if (quiet) sail(chosen);
		else way.value = withTiming(1, { duration: CROSS_MS, easing: Easing.inOut(Easing.quad) }, (done) => { if (done) runOnJS(sail)(chosen); });
	};
	const steps = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 7));
	return <View testID="camp-map" style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, zIndex: 8, backgroundColor: "#100C18F2", alignItems: "center", justifyContent: "center" }}>
		<Animated.View style={[{ width: W * k, height: H * k }, paper]}>
			<Sprite name="map" k={k} />
			<Text accessibilityRole="header" style={{ position: "absolute", left: 26 * k, top: 21 * k, color: "#5A3420", fontFamily: "SilkscreenBold", fontSize: Math.max(10, 11 * k) }}>{t("camp.map.title")}</Text>
			{chosen !== here.id && Array.from({ length: steps - 1 }, (_, i) => {
				const u = (i + 1) / steps;
				return <View key={i} style={{ position: "absolute", left: (x0 + (x1 - x0) * u - 1) * k, top: (y0 + (y1 - y0) * u + 13) * k, width: 2 * k, height: 2 * k, backgroundColor: "#9B3B2E" }} />;
			})}
			{islands.map((c) => <Isle key={c.id} c={c} k={k} chosen={c.id === chosen} press={() => { if (!going) choose(c.id); }} name={t("camp.island." + c.id)} />)}
			<Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0 }, ship]}><Sprite name="marks" frame={MARK.ship} k={k} flip={x1 > x0} /></Animated.View>
		</Animated.View>
		<View style={{ height: foot, width: "100%", maxWidth: 760, paddingHorizontal: 8, flexDirection: "row", alignItems: "center", gap: 8 }}>
			<View style={{ flex: 1 }}>
				<Text numberOfLines={1} style={{ color: "#FFE08A", fontFamily: "SilkscreenBold", fontSize: big ? 16 : 11 }}>{goal.id}. {goal.visited || goal.open ? t("camp.island." + goal.id) : t("camp.map.unknown")}</Text>
				<Text numberOfLines={big ? 2 : 3} style={{ color: "#D9CFE6", fontSize: big ? 13 : 10, lineHeight: big ? 17 : 12 }}>{describe(goal, t)}</Text>
			</View>
			{goal.open && <Pressable testID="map-sail" accessibilityRole="button" disabled={going} onPress={go}
				style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: big ? 18 : 10, borderRadius: 8, borderWidth: 1.5, borderColor: "#FFD469", backgroundColor: pressed || going ? "#67401F" : "#3A2418" })}>
				<Text style={{ color: "#FFE08A", fontFamily: "SilkscreenBold", fontSize: big ? 16 : 11 }}>{t("camp.map.sail")}</Text>
			</Pressable>}
			<Pressable testID="map-close" accessibilityRole="button" accessibilityLabel={t("camp.map.close")} disabled={going} onPress={close}
				style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 8, borderWidth: 1, borderColor: "#7E7391", backgroundColor: "#221928" }}>
				<Text style={{ color: "#D9CFE6", fontFamily: "SilkscreenBold", fontSize: 16 }}>X</Text>
			</Pressable>
		</View>
	</View>;
}

/** What the rider knows of an island, or what waits for him there. */
export function describe(c: ChartIsland, t: (key: string, params?: Record<string, string | number>) => string) {
	if (!c.visited) return c.open ? t("camp.island." + c.id + ".about") : t("camp.map.fog");
	const parts = [
		c.cave ? t("camp.map.caveDown") : c.portals ? t("camp.map.portals", { n: c.portals }) : t("camp.map.caveOpen"),
		c.beacon ? t("camp.map.beacon", { n: c.beacon }) : t("camp.map.noBeacon"),
	];
	if (!c.here) parts.push(c.decay ? t("camp.map.decay", { n: c.decay }) : t("camp.map.kept"));
	return parts.join(" · ");
}

function Isle({ c, k, chosen, press, name }: { c: ChartIsland; k: number; chosen: boolean; press: () => void; name: string }) {
	const [x, y] = PLACE[c.id - 1];
	const known = c.visited || c.open;
	const marks = c.visited ? [c.cave ? MARK.blown : MARK.cave, c.beacon ? MARK.light : MARK.noLight, ...(c.decay ? [MARK.ruin] : [])] : [];
	return <Pressable testID={"map-island-" + c.id} accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ selected: chosen }} onPress={press}
		style={{ position: "absolute", left: (x - 36) * k, top: (y - 30) * k, width: 72 * k, height: 60 * k }}>
		{chosen && <View style={{ position: "absolute", left: 4 * k, top: 0, right: 4 * k, bottom: 4 * k, borderWidth: Math.max(1, k), borderColor: "#9B3B2E", borderRadius: 6 * k, borderStyle: "dashed" }} />}
		<View style={{ opacity: known ? 1 : .32 }}><Sprite name="islands" frame={c.id - 1} k={k} /></View>
		{c.here && <View style={{ position: "absolute", left: 26 * k, top: -6 * k }}><Sprite name="marks" frame={MARK.crown} k={k} /></View>}
		{!known && <View style={{ position: "absolute", left: 26 * k, top: 18 * k }}><Sprite name="marks" frame={MARK.fog} k={k} /></View>}
		<View style={{ position: "absolute", left: (36 - marks.length * 8) * k, top: 40 * k, flexDirection: "row" }}>
			{marks.map((frame) => <View key={frame} style={{ width: 16 * k, height: 16 * k }}><Sprite name="marks" frame={frame} k={.8 * k} /></View>)}
		</View>
	</Pressable>;
}
