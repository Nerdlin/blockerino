import {folkHeight, GRID_PPC} from "@/constants/SceneScale";
import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { FOLK, FOLK_LOOKS, FOLK_UNLOCK, FOLK_ROLES, type FolkLook, type FolkRole } from "@/constants/CampFolk";
import { folkLookFor, folkUnlocked, useFolkLook } from "@/constants/CampFolkStore";
import { useLanguage } from "@/constants/Localization";
import { useTheme } from "@/constants/Theme";
import { ShopPlate } from "./camp/ShopPlate";

const GOLD = "#E3B341";
/** The window of one figure, and how much of a sheet's row stands over its feet at most (the farmer with his hat). */
export const FOLK_WINDOW = { width: 40, height: 60 };
export const FOLK_TALL = 27;

/** Whole pixels, where the sheet has them. */
export const folkScale = (sheet: { ppc: number; h: number; src: unknown }) => sheet.ppc === GRID_PPC ? 2 : FOLK_WINDOW.width * .85 / (folkHeight(sheet as Parameters<typeof folkHeight>[0]) ?? sheet.h);

/** The first frame of a folk sheet, standing in a small window. */
function Figure({ look, role }: { look: FolkLook; role: FolkRole }) {
	const sheet = FOLK[look][role];
	const k = folkScale(sheet);
	return (
		<View testID="folk-window" style={{ width: FOLK_WINDOW.width, height: FOLK_WINDOW.height, overflow: "hidden" }}>
			<Image source={sheet.src} resizeMode="stretch" style={[{ position:"absolute",bottom:0,left:(FOLK_WINDOW.width-sheet.w*k)/2,width: sheet.w * sheet.frames * k, height: sheet.h*k }, PIXELATED]} />
		</View>
	);
}
const PIXELATED = { imageRendering: "pixelated" } as object;

/** The looks of the folk of the village: the poor, the villagers, the farmers, the builders and the archers dress alike. */
export default function CampFolkLooks({ earned }: { earned: number }) {
	const { t } = useLanguage();
	const { currentTheme } = useTheme();
	const [chosen, choose] = useFolkLook();
	const worn = folkLookFor(chosen, earned);
	return (
		<ShopPlate testID="camp-folk" style={styles.wrap}>
			<Text style={[styles.title, { color: GOLD }]}>{t("camp.folk.title")}</Text>
			<Text style={[styles.hint, { color: currentTheme.textSecondary }]}>{t("camp.folk.hint")}</Text>
			{FOLK_LOOKS.map((look) => {
				const open = folkUnlocked(look, earned);
				const on = worn === look;
				const state = on ? t("camp.worn") : open ? t("camp.wear") : t("camp.folk.locked", { n: FOLK_UNLOCK[look] });
				return (
					<Pressable
						key={look}
						testID={`camp-folk-${look}`}
						disabled={!open}
						accessibilityRole="button"
						accessibilityLabel={`${t(`camp.folk.${look}`)}, ${state}`}
						accessibilityState={{ selected: on, disabled: !open }}
						onPress={() => choose(look)}
						style={[styles.row, { borderColor: on ? "#FFD469" : "#5A4636", opacity: open ? 1 : 0.55 }]}
					>
						<View style={styles.figures}>
							{FOLK_ROLES.map((role) => (
								<Figure key={role} look={look} role={role} />
							))}
						</View>
						<View style={styles.info}>
							<Text style={[styles.name, { color: currentTheme.textPrimary }]} numberOfLines={2}>{t(`camp.folk.${look}`)}</Text>
							<Text style={[styles.state, { color: on ? GOLD : currentTheme.textSecondary }]} numberOfLines={2}>{state}</Text>
						</View>
					</Pressable>
				);
			})}
		</ShopPlate>
	);
}



const styles = StyleSheet.create({
	wrap: { gap: 8 },
	title: { fontFamily: "SilkscreenBold", fontSize: 14 },
	hint: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 15 },
	row: { alignItems: "center", gap: 8, borderWidth: 2, padding: 6, backgroundColor: "#14121F" },
	figures: { flexDirection: "row", gap: 0 },
	info: { alignItems: "center", gap: 4 },
	name: { fontFamily: "SilkscreenBold", fontSize: 12 },
	state: { fontFamily: "Silkscreen", fontSize: 11 },
});
