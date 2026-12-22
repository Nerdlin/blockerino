import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import CampScene from "./CampScene";
import { useLanguage } from "@/constants/Localization";
import { CAMP_GRID_H } from "@/constants/CampArt";
import type { BuildingId, CampStyles } from "@/constants/Camp";
import { defaultHero, type HeroWear } from "@/constants/CampHero";

type Props = { shop?: React.ComponentProps<typeof CampScene>["shop"]; onVisibility?: (open: boolean) => void; levels: Record<BuildingId, number>; earned: number; styles?: CampStyles; hero?: HeroWear };

/**
 * A small button for the corner of a camp scene: it opens the camp full screen, to look at the village in peace. Put it
 * inside a positioned parent; it sits in the top left. The same piece serves your own camp and another player's.
 */
export default function CampFullscreen({ levels, earned, styles: looks, hero, shop, onVisibility }: Props) {
	const { t } = useLanguage();
	const [open, show] = useState(false);
	const setOpen = (value: boolean) => { show(value); onVisibility?.(value); };
	const { width, height } = useWindowDimensions();
	// Keep enough ground visible for steering even in portrait.
	const rows = width > height ? 55 : Math.max(CAMP_GRID_H, 50);
	const scale = Math.min(height / rows, width / 37);
	const sceneWidth = Math.min(width, scale * 152);
	return (
		<>
			<Pressable testID="camp-fullscreen-open" accessibilityRole="button" accessibilityLabel={t("camp.fullscreen")} onPress={() => setOpen(true)} hitSlop={8} style={styles.open}>
				<Text style={styles.glyph}>⛶</Text>
			</Pressable>
			<Modal visible={open} transparent={false} animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
				<View style={styles.stage} testID="camp-fullscreen">
					<CampScene levels={levels} earned={earned} styles={looks} width={sceneWidth} worldScale={scale} rows={rows} hero={hero ?? defaultHero()} wide shop={shop} />
					<Pressable testID="camp-fullscreen-close" accessibilityRole="button" accessibilityLabel={t("camp.fullscreenClose")} onPress={() => setOpen(false)} hitSlop={12} style={styles.close}>
						<Text style={styles.closeText}>✕</Text>
					</Pressable>
				</View>
			</Modal>
		</>
	);
}

const styles = StyleSheet.create({
	open: { position: "absolute", top: 6, left: 6, width: 28, height: 28, borderRadius: 8, backgroundColor: "rgba(0,0,0,0.5)", borderWidth: 1, borderColor: "rgba(255,255,255,0.3)", alignItems: "center", justifyContent: "center", zIndex: 5 },
	glyph: { color: "#FFFFFF", fontSize: 16, lineHeight: 18 },
	stage: { flex: 1, backgroundColor: "#000000", alignItems: "center", justifyContent: "center" },
	close: { position: "absolute", top: 28, left: 20, width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(0,0,0,0.6)", borderWidth: 1, borderColor: "rgba(255,255,255,0.35)", alignItems: "center", justifyContent: "center" },
	closeText: { color: "#FFFFFF", fontSize: 20 },
});
