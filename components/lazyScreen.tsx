import React, { Suspense, lazy } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAppState } from "@/hooks/useAppState";
import { useLanguage } from "@/constants/Localization";
import StylizedButton from "./StylizedButton";

/** Shown in place of a screen whose code could not be fetched (a first visit to it without a network, on the web). */
function ScreenUnavailable() {
	const { t } = useLanguage();
	const [, , , popAppState] = useAppState();
	return (
		<View testID="screen-unavailable" style={styles.fill}>
			<Text style={styles.title}>{t("offline.title")}</Text>
			<Text style={styles.body}>{t("offline.screen")}</Text>
			<StylizedButton text={t("common.back")} onClick={popAppState} backgroundColor="#1E88E5" />
		</View>
	);
}

/**
 * A screen loaded on demand, with a loading boundary of its own. One boundary shared by all screens would hide the ones
 * already open while the next one loads; on the web Reanimated takes that for closing and moves their content away, and
 * then React fails to remove it ("removeChild ... not a child of this node") and the whole app goes blank.
 * When the code cannot be loaded the player gets a message and a way back, and the next opening tries again.
 */
export function lazyScreen<P extends object>(load: () => Promise<{ default: React.ComponentType<P> }>, Unavailable: React.ComponentType = ScreenUnavailable): React.ComponentType<P> {
	const make = () => lazy(() => load().catch(() => {
		Screen = make();
		return { default: Unavailable as unknown as React.ComponentType<P> };
	})) as unknown as React.ComponentType<P>;
	let Screen = make();
	return function LazyScreen(props: P) {
		// the same component for as long as this screen is open
		const [Shown] = React.useState(() => Screen);
		return <Suspense fallback={null}><Shown {...props} /></Suspense>;
	};
}

const styles = StyleSheet.create({
	fill: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
	title: { fontFamily: "SilkscreenBold", fontSize: 20, color: "#FFFFFF", textAlign: "center" },
	body: { fontFamily: "Silkscreen", fontSize: 12, color: "#C7D2FE", textAlign: "center", maxWidth: 320 },
});
