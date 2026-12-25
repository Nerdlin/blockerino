import type { VillageActivity } from "./VillageOrdersScene";
import React, { useEffect, useState } from "react";
import Svg, { Path, Rect } from "react-native-svg";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import type { Strike } from "../camp/BoardBattle";
import { SIEGE_STRIP_FROM } from "@/constants/Board";
import SiegePurse from "../SiegePurse";
import { caveOpen } from "@/constants/Camp";
import CampScene from "../CampScene";
import { CAMP_GRID_W } from "@/constants/CampArt";
import { emptyCamp, type CampState } from "@/constants/Camp";
import { loadCamp } from "@/constants/CampStore";
import { threatOf } from "@/constants/CampLife";
import { movesBetweenNights } from "@/constants/Siege";
import { useLanguage } from "@/constants/Localization";
import { useReducedFx } from "../SkinFx";

const STRIP_ROWS = 28;

/** A fleeing raider carries the actual loss across the bank, then stops at the edge. */
function Raider({ crown, width, reduced }: { crown: boolean; width: number; reduced: boolean }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = reduced ? 1 : withTiming(1, { duration: crown ? 1750 : 840, easing: Easing.linear });
	}, [t, crown, reduced]);
	const walk = useAnimatedStyle(() => ({ transform: [{ translateX: (width / 2 - 10) * (1 - t.value) + 5 * t.value }] }));
	const frames = useAnimatedStyle(() => ({ transform: [{ translateX: -(Math.floor(t.value * 24) % 8) * 20 }] }));
	const loot = useAnimatedStyle(() => ({ transform: [{ translateY: 5 - Math.abs(Math.sin(t.value * Math.PI * 6)) }] }));
	return (
		<Animated.View testID={crown ? "siege-crown-lost" : "siege-coin-stolen"} style={[{ position: "absolute", bottom: crown ? "29%" : "14%", width: 20 }, walk]}>
			<Animated.View style={loot}>
				<Svg width={20} height={14} viewBox="0 0 20 14">
					{crown ? <>
						<Path fill="#381928" d="M0 1H4V3H6V5H7V3H8V0H12V3H13V5H14V3H16V1H20V6H19V10H18V14H2V10H1V6H0Z" />
						<Path fill="#C57221" d="M1 2H3V4H5V6H8V4H9V1H11V4H12V6H15V4H17V2H19V5H18V9H17V13H3V9H2V5H1Z" />
						<Path fill="#FFCD39" d="M2 3H3V5H5V7H9V3H11V7H15V5H17V3H18V5H17V9H3V5H2ZM4 10H16V12H4Z" />
						<Path fill="#FFF9AD" d="M1 2H3V4H1ZM9 1H11V3H9ZM17 2H19V4H17ZM4 10H8V11H4Z" />
						<Rect x={8} y={6} width={4} height={5} fill="#922143" />
					</> : <Rect x={5} y={3} width={10} height={10} rx={4} fill="#FFCE3A" stroke="#FFF4BC" />}
					<Rect x={9} y={7} width={2} height={3} fill={crown ? "#CB3452" : "#FFF3B2"} />
				</Svg>
			</Animated.View>
			<View style={{ width: 20, height: 20, overflow: "hidden", transform: [{ scaleX: -1 }] }}>
				<Animated.Image source={require("../../assets/kingdom/greed-walk.png")} resizeMode="stretch" style={[{ width: 160, height: 20 }, frames]} />
			</View>
		</Animated.View>
	);
}

/**
 * Your camp above the board in Siege: it darkens and monsters gather at the wall as the night nears, and when a night falls
 * they storm the wall while the screen flashes. Hidden on short screens, where the board needs the room.
 */
function SiegeCampStrip({ activity, strike, nightShift = 0, nights, movesToNight, surge, width, farms = 0, builders = 0, summary = false, fallen = false, stolen = 0, coins = 0 }: { activity?: VillageActivity; /** the last move that cleared lines */ strike?: Strike; /** moves the week and the castle add to a day */ nightShift?: number; coins?: number; stolen?: number; fallen?: boolean; summary?: boolean; nights: number; movesToNight: number; surge: number; width: number; farms?: number; builders?: number }) {
	const { t } = useLanguage();
	const { height } = useWindowDimensions();
	const reduced = useReducedFx();
	const [camp, setCamp] = useState<CampState>(emptyCamp());
	useEffect(() => {
		if (fallen) { setCamp(emptyCamp()); return; }
		let alive = true;
		void loadCamp().then((loaded) => alive && setCamp(loaded));
		return () => {
			alive = false;
		};
	}, [fallen]);

	const threat = threatOf(movesToNight, Math.max(movesBetweenNights(nights, nightShift), movesToNight));
	const flash = useSharedValue(0);
	const shake = useSharedValue(0);
	const banner = useSharedValue(0);
	useEffect(() => {
		if (surge <= 0) return;
		// reduced motion: the banner still names the night, but nothing flashes or shakes
		if (reduced) {
			banner.value = withSequence(withTiming(1, { duration: 150 }), withTiming(1, { duration: 900 }), withTiming(0, { duration: 250 }));
			return;
		}
		flash.value = withSequence(withTiming(0.55, { duration: 120 }), withTiming(0, { duration: 700, easing: Easing.out(Easing.quad) }));
		shake.value = withSequence(withTiming(6, { duration: 50 }), withTiming(-6, { duration: 70 }), withTiming(4, { duration: 70 }), withTiming(-3, { duration: 70 }), withTiming(0, { duration: 80 }));
		banner.value = withSequence(withTiming(1, { duration: 220 }), withTiming(1, { duration: 900 }), withTiming(0, { duration: 380 }));
	}, [surge, reduced, flash, shake, banner]);
	const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));
	const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
	const bannerStyle = useAnimatedStyle(() => ({ opacity: banner.value, transform: [{ scale: 0.8 + banner.value * 0.25 }] }));

	if (height < SIEGE_STRIP_FROM && !summary) return null;
	const sceneWidth = Math.min(width, summary ? 256 : 420);
	return (
		<Animated.View testID={summary ? "siege-camp-summary" : "siege-camp-strip"} style={[styles.wrapper, { width: sceneWidth }, shakeStyle]} pointerEvents="none">
			<CampScene activity={summary ? undefined : activity} volley={summary ? undefined : strike} districts={camp.districts} cavern={caveOpen(camp) && !camp.caveUntil} lively={fallen ? false : undefined} levels={camp.levels} earned={camp.earned} styles={camp.styles} width={sceneWidth} worldScale={Math.min(4, sceneWidth / CAMP_GRID_W)} hero={camp.hero} threat={threat} surge={surge} rows={summary ? 34 : STRIP_ROWS} crew={{ farmers: farms, builders }} wide raids={false} />
			{fallen && <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(17,9,34,0.45)" }]} />}
			{/* the sky darkens as the night nears */}
			<View style={[StyleSheet.absoluteFill, { backgroundColor: "#02030F", opacity: threat * 0.14 }]} />
			<Animated.View style={[StyleSheet.absoluteFill, styles.flash, flashStyle]} />
			{!summary && <View style={{ position: "absolute", top: 3, right: 4 }}><SiegePurse coins={coins} size={30} /></View>}
			{/* each cleared line loads the catapult, and the machine itself only shows it when it is full */}
			{!summary && activity?.charge !== undefined && <View testID="siege-charge" style={styles.charge}>
				{[1, 2].map((n) => <View key={n} testID={activity.charge! >= n ? "siege-charge-full" : "siege-charge-empty"} style={[styles.pip, activity.charge! >= n && styles.pipFull]} />)}
			</View>}
			{(fallen || stolen > 0) && <Raider key={surge} crown={fallen} width={sceneWidth} reduced={reduced} />}
			<Animated.Text style={[styles.banner, bannerStyle]}>{surge > 0 ? t("siege.nightFalls", { n: nights }) : null}</Animated.Text>
		</Animated.View>
	);
}

type Props = React.ComponentProps<typeof SiegeCampStrip>;
const ORDERS = ["charge", "route", "deposit", "shot", "proceeds", "incendiary"] as const;
/** The game renders for many reasons (a score popup, a moment offer): the scene is drawn again only for what it shows. */
function unchanged(a: Props, b: Props) {
	const keys = Object.keys({ ...a, ...b }) as (keyof Props)[];
	return keys.every((key) => key === "activity"
		? !a.activity === !b.activity && ORDERS.every((order) => a.activity?.[order] === b.activity?.[order])
		: a[key] === b[key]);
}

export default React.memo(SiegeCampStrip, unchanged);

const styles = StyleSheet.create({
	charge: { position: "absolute", left: 5, bottom: 4, flexDirection: "row", gap: 3 },
	pip: { width: 8, height: 8, borderRadius: 2, borderWidth: 1, borderColor: "#1C1230", backgroundColor: "rgba(255,255,255,0.3)" },
	pipFull: { backgroundColor: "#FFC554" },
	wrapper: { alignSelf: "center", borderRadius: 8, overflow: "hidden", marginBottom: 4, borderWidth: 2, borderColor: "rgba(124,140,248,0.35)" },
	flash: { backgroundColor: "#FF2D2D" },
	banner: { position: "absolute", left: 0, right: 0, top: "5%", textAlign: "center", fontFamily: "SilkscreenBold", fontSize: 15, color: "#FFFFFF", textShadowColor: "#000", textShadowRadius: 6 },
});
