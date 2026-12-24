import React, { useEffect, useState } from "react";
import { useSetAtom } from "jotai";
import { Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import CampScene from "./CampScene";
import { phoneCampBusy, phoneCampIdle } from "@/siege-engine/phone/PhoneCamp";
import { useLanguage } from "@/constants/Localization";
import type { BuildingId, CampStyles } from "@/constants/Camp";
import { defaultHero, type HeroWear } from "@/constants/CampHero";
import { COVER_MS, screenCoveredAtom } from "@/constants/ScreenCover";
import { stagePlan } from "@/constants/StagePlan";

type Props = { shop?: React.ComponentProps<typeof CampScene>["shop"]; onVisibility?: (open: boolean) => void; levels: Record<BuildingId, number>; earned: number; styles?: CampStyles; hero?: HeroWear };

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

/** Fingers on glass: big buttons under both thumbs. */
const touch = () => Platform.OS !== "web" || (typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches);
/** A phone's browser gives its bars away for the scene; where it may not, nothing happens. */
function browserFullscreen(on: boolean) {
	if (Platform.OS !== "web" || typeof document === "undefined" || !touch()) return;
	try {
		if (on) void document.documentElement.requestFullscreen?.({ navigationUI: "hide" })?.catch(() => undefined);
		else if (document.fullscreenElement) void document.exitFullscreen?.()?.catch(() => undefined);
	} catch {}
}

/**
 * A small button for the corner of a camp scene: it opens the camp full screen, to look at the village in peace. Put it
 * inside a positioned parent; it sits in the top left. The same piece serves your own camp and another player's.
 */
export default function CampFullscreen({ levels, earned, styles: looks, hero, shop, onVisibility }: Props) {
	const { t } = useLanguage();
	const [open, show] = useState(false);
	const [upright, setUpright] = useState(false);
	const cover = useSetAtom(screenCoveredAtom);
	useEffect(() => {
		if (!open) return;
		const timer = setTimeout(() => cover(true), COVER_MS);
		return () => { clearTimeout(timer); cover(false); };
	}, [open, cover]);
	const insets = React.useContext(SafeAreaInsetsContext) ?? NO_INSETS;
	const apply = (value: boolean) => { show(value); browserFullscreen(value); onVisibility?.(value); };
	// on a phone a purchase may still be on its way to the scene: closing waits for it, so nothing paid is lost
	const setOpen = (value: boolean) => { if (!value && phoneCampBusy()) void phoneCampIdle().then(() => apply(false)); else apply(value); };
	const screen = useWindowDimensions();
	// the window the system really gives: with or without its bars
	const [box, setBox] = useState<{ width: number; height: number } | null>(null);
	const measure = (e: LayoutChangeEvent) => { const { width, height } = e.nativeEvent.layout; setBox(old => old?.width === width && old.height === height ? old : { width, height }); };
	const { width, height } = box ?? screen;
	const plan = stagePlan(width, height, upright);
	const pad = touch() && plan.w > plan.h;
	// lying on its side, the phone's camera looks out of the left edge
	const edge = plan.turned ? { top: 12, left: 14 + insets.top } : { top: 12 + insets.top, left: 14 + insets.left };
	return (
		<>
			<Pressable testID="camp-fullscreen-open" accessibilityRole="button" accessibilityLabel={t("camp.fullscreen")} onPress={() => setOpen(true)} hitSlop={8} style={styles.open}>
				<Text style={styles.glyph}>⛶</Text>
			</Pressable>
			<Modal visible={open} transparent={false} animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent navigationBarTranslucent>
				{open && Platform.OS !== "web" && <StatusBar hidden />}
				<View style={styles.stage} testID="camp-fullscreen" onLayout={measure}>
					<View style={[styles.middle, plan.turned ? { position: "absolute", width: plan.w, height: plan.h, left: (width - plan.w) / 2, top: (height - plan.h) / 2, transform: [{ rotate: "90deg" }] } : StyleSheet.absoluteFill]}>
						<CampScene levels={levels} earned={earned} styles={looks} width={plan.width} worldScale={plan.scale} rows={plan.h / plan.scale} hero={hero ?? defaultHero()} wide shop={shop} pad={pad} />
						<Pressable testID="camp-fullscreen-close" accessibilityRole="button" accessibilityLabel={t("camp.fullscreenClose")} onPress={() => setOpen(false)} hitSlop={8} style={[styles.close, edge]}>
							<Text style={styles.closeText}>✕</Text>
						</Pressable>
						{plan.tall && <Pressable testID="camp-fullscreen-turn" accessibilityRole="button" accessibilityLabel={t("camp.turn")} onPress={() => setUpright(value => !value)} hitSlop={6} style={[styles.close, edge, { left: edge.left + 50 }]}>
							<Text style={styles.closeText}>⟳</Text>
						</Pressable>}
					</View>
				</View>
			</Modal>
		</>
	);
}

const styles = StyleSheet.create({
	open: { position: "absolute", top: 6, left: 6, width: 28, height: 28, borderRadius: 8, backgroundColor: "rgba(0,0,0,0.5)", borderWidth: 1, borderColor: "rgba(255,255,255,0.3)", alignItems: "center", justifyContent: "center", zIndex: 5 },
	glyph: { color: "#FFFFFF", fontSize: 16, lineHeight: 18 },
	stage: { flex: 1, backgroundColor: "#000000" },
	middle: { alignItems: "center", justifyContent: "center" },
	close: { position: "absolute", width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(0,0,0,0.6)", borderWidth: 1, borderColor: "rgba(255,255,255,0.35)", alignItems: "center", justifyContent: "center" },
	closeText: { color: "#FFFFFF", fontSize: 20 },
});
