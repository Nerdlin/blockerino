import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AT_ONCE, HUD_TONES, PixelFrame } from "./PixelHud";

/** A shelf of the hub that is shut until it is wanted: its name, a line of what is inside, and an arrow. */
export function Fold({ id, title, note, noteTone, open, onToggle, children }: { id: string; title: string; note?: string; /** the colour of the line, when it says how things stand */ noteTone?: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
	return <View style={styles.wrapper} testID={`fold-${id}`}>
		<Pressable testID={`fold-${id}-head`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={note ? `${title}. ${note}` : title} {...AT_ONCE} onPress={onToggle}>
			{({ pressed }) => <PixelFrame tone={open ? "gold" : "slate"} pressed={pressed} style={styles.head}>
				<View style={styles.words}>
					<Text style={[styles.title, { color: open ? HUD_TONES.gold.text : "#E4DAF0" }]} numberOfLines={1}>{title}</Text>
					{!!note && <Text testID={`fold-${id}-note`} style={[styles.note, { color: noteTone ?? "#B9AFC6" }]} numberOfLines={2}>{note}</Text>}
				</View>
				<Text style={[styles.arrow, { color: open ? HUD_TONES.gold.text : "#B9AFC6" }]}>{open ? "▴" : "▾"}</Text>
			</PixelFrame>}
		</Pressable>
		{open && children}
	</View>;
}

const styles = StyleSheet.create({
	wrapper: { width: "100%", gap: 8 },
	head: { width: "100%", minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 8 },
	words: { flex: 1, gap: 2 },
	title: { fontFamily: "SilkscreenBold", fontSize: 14 },
	note: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 14 },
	arrow: { fontFamily: "SilkscreenBold", fontSize: 16 },
});
