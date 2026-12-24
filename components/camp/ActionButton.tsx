import React from "react";
import { Pressable, Text, View } from "react-native";
import PixelGlyphView from "@/components/PixelGlyphView";
import type { PixelGlyph } from "@/constants/AchievementIcons";

// The one button at the bottom of the Siege: what can be done here and now. A picture, one short word and, below it, on what.
// It is on the screen only while the action would work: riding through a quiet camp leaves the bottom of the picture empty.

export type ActionIcon = "coin" | "swords" | "flame" | "chest" | "gem" | "ship" | "horse";

/**
 * For a button under a playing thumb. Left alone, the page waits 50 ms before it calls a touch a press, and a shorter tap is
 * lost: here the finger is answered at once. One name for the page, the other for the phone.
 */
export const AT_ONCE: object = { delayPressIn: 0, unstable_pressDelay: 0 };

const palette = (a: string, b: string, c: string, d: string) => ({ a, b, c, d });
export const ACTION_GLYPHS: Record<ActionIcon, PixelGlyph> = {
	coin: { palette: palette("#8A4B16", "#F4B73B", "#FFE58A", "#C97F22"), rows: ["..aaaaa..", ".accbbba.", "accbaabba", "acbabbdba", "abbabbdba", "abbabbdba", "abbbaadba", ".abbddda.", "..aaaaa.."] },
	swords: { palette: palette("#F2F6FA", "#A9B8C8", "#E0A13C", "#8C5228"), rows: ["aa.....aa", "aba...aba", ".aba.aba.", "..ababa..", "...aba...", "c.ababa.c", ".cba.abc.", ".dcc.ccd.", "dd.c.c.dd"] },
	flame: { palette: palette("#D8401F", "#FF8A2A", "#FFD65C", "#FFF6C8"), rows: ["....a....", "...aa.a..", "..aba.aa.", ".aabbaba.", ".abbbbba.", "aabcbcbaa", "abccdccba", ".abcddba.", "..aaaaa.."] },
	chest: { palette: palette("#4A2A18", "#A9662F", "#F4C04A", "#D28B45"), rows: [".........", ".aaaaaaa.", "addddddda", "abbbbbbba", "aaaacaaaa", "abbcccbba", "abbbcbbba", "abbbbbbba", "aaaaaaaaa"] },
	gem: { palette: palette("#1B6B74", "#35C9BE", "#A8FFF0", "#22908F"), rows: [".........", "..aaaaa..", ".accbbda.", "acccbbdda", "aaaaaaaaa", ".acbbdda.", "..acbda..", "...aba...", "....a...."] },
	ship: { palette: palette("#F3E6C4", "#C9B083", "#8C5228", "#5A3420"), rows: ["....d....", "..a.da...", ".aa.daa..", ".aa.daaa.", "aaa.dbbb.", "....d....", "ccccccccc", ".ccccccc.", "..ddddd.."] },
	horse: { palette: palette("#C98A54", "#8C5228", "#3A2230", "#F2D2A2"), rows: ["....a.a..", "...caaa..", "..caacaa.", ".ccaaaaaa", ".caaaa.aa", "ccaaaa...", "cbaaaa...", "cbbaaaa..", ".bbbaaaa."] },
};

const TONES = {
	pay: { edge: "#FFD469", text: "#FFE08A", back: "#221928", down: "#67401F" },
	short: { edge: "#EF9079", text: "#FFB7A3", back: "#2A1A22", down: "#4A242A" },
	fight: { edge: "#FF9A6B", text: "#FFE3C8", back: "#3A1820", down: "#9B4836" },
	find: { edge: "#83E6D9", text: "#ACF6DC", back: "#1D2433", down: "#2C4654" },
} as const;
export type ActionTone = keyof typeof TONES;

type Props = {
	icon: ActionIcon; title: string; /** on what, in small letters */ detail?: string; tone: ActionTone; label: string;
	/** pressed in: held, or the blow is on its way */ active?: boolean; big?: boolean; /** beside another button instead of the middle */ place?: object;
	testID?: string; onPress?: () => void; onPressIn?: () => void; onPressOut?: () => void; children?: React.ReactNode;
};

export function ActionButton({ icon, title, detail, tone, label, active, big, place, testID, onPress, onPressIn, onPressOut, children }: Props) {
	const c = TONES[tone];
	return (
		<Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} {...AT_ONCE} {...{ onPress, onPressIn, onPressOut }}
			style={({ pressed }) => ({
				position: "absolute", ...(place ?? { bottom: 5, alignSelf: "center" as const }), maxWidth: "72%", minHeight: big ? 56 : 44, flexDirection: "row", alignItems: "center", gap: 8,
				paddingHorizontal: big ? 14 : 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1.5, borderColor: c.edge, overflow: "hidden", backgroundColor: pressed || active ? c.down : c.back,
			})}>
			<PixelGlyphView glyph={ACTION_GLYPHS[icon]} size={big ? 36 : 27} />
			<View style={{ flexShrink: 1 }}>
				<Text numberOfLines={1} style={{ color: c.text, fontFamily: "SilkscreenBold", fontSize: big ? 17 : 14 }}>{title}</Text>
				{!!detail && <Text numberOfLines={1} style={{ color: "#D9CFE6", fontSize: big ? 12 : 10.5 }}>{detail}</Text>}
			</View>
			{children}
		</Pressable>
	);
}
