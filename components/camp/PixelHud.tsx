import React from "react";
import { Pressable, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import PixelGlyphView from "@/components/PixelGlyphView";
import type { PixelGlyph } from "@/constants/AchievementIcons";
import { useLanguage } from "@/constants/Localization";

// One pixel design for every button and plate of the Siege: a frame with stepped corners, dark slate seen through,
// bronze edging lit from the upper left, our own glyphs and the pixel face. No smooth circles, no system symbols.

/**
 * For a button under a playing thumb. Left alone, the page waits 50 ms before it calls a touch a press, and a shorter tap is
 * lost: here the finger is answered at once. One name for the page, the other for the phone.
 */
export const AT_ONCE: object = { delayPressIn: 0, unstable_pressDelay: 0 };

/** The smallest thing a finger is asked to hit. */
const TOUCH = 40;

/** outline: the sel-out around the edge; lit and shade: the edging; back and down: the face at rest and pressed. */
const tone = (outline: string, lit: string, shade: string, back: string, down: string, text: string, bright: string) =>
	({ outline, lit, shade, back, down, text, bright });
export const HUD_TONES = {
	slate: tone("#171220", "#B39062", "#715638", "#1E2134D9", "#3B3654F2", "#F0E6D2", "#EBCB92"),
	gold: tone("#2A1610", "#FFD469", "#B07A2C", "#3A2418F2", "#67401F", "#FFE08A", "#FFF0BC"),
	pay: tone("#2A1610", "#FFD469", "#B07A2C", "#221928F2", "#67401F", "#FFE08A", "#FFF0BC"),
	short: tone("#24101A", "#EF9079", "#97504A", "#2A1A22F2", "#4A242A", "#FFB7A3", "#FFC9B8"),
	danger: tone("#2A0E14", "#FF9A6B", "#A84A38", "#3A1820F2", "#9B4836", "#FFE3C8", "#FFD2A8"),
	find: tone("#0E2226", "#83E6D9", "#3C8C8A", "#1D2433F2", "#2C4654", "#ACF6DC", "#D4FFF2"),
} as const;
export type HudTone = keyof typeof HUD_TONES;

type Box = Pick<ViewStyle, "top" | "bottom" | "left" | "right" | "width" | "height">;
// behind whatever the plate carries: on the web an absolute view would otherwise be painted over a picture that is not one
const bit = (box: Box, backgroundColor: string, key: string) => <View key={key} pointerEvents="none" style={[box, { position: "absolute", zIndex: -1, backgroundColor }]} />;

/** The frame alone, stretched over whatever it lies in. `u` is one of its pixels. */
function frame(name: HudTone, pressed: boolean, u: number) {
	const c = HUD_TONES[name];
	const lit = pressed ? c.bright : c.lit, shade = pressed ? c.lit : c.shade, back = pressed ? c.down : c.back;
	const u2 = 2 * u, u3 = 3 * u;
	return <>
		{bit({ top: 0, left: u2, right: u2, height: u }, c.outline, "ot")}
		{bit({ bottom: 0, left: u2, right: u2, height: u }, c.outline, "ob")}
		{bit({ left: 0, top: u2, bottom: u2, width: u }, c.outline, "ol")}
		{bit({ right: 0, top: u2, bottom: u2, width: u }, c.outline, "or")}
		{bit({ top: u, left: u, width: u, height: u }, c.outline, "c1")}
		{bit({ top: u, right: u, width: u, height: u }, c.outline, "c2")}
		{bit({ bottom: u, left: u, width: u, height: u }, c.outline, "c3")}
		{bit({ bottom: u, right: u, width: u, height: u }, c.outline, "c4")}
		{bit({ top: u, left: u2, right: u2, height: u }, lit, "et")}
		{bit({ left: u, top: u2, bottom: u2, width: u }, lit, "el")}
		{bit({ bottom: u, left: u2, right: u2, height: u }, shade, "eb")}
		{bit({ right: u, top: u2, bottom: u2, width: u }, shade, "er")}
		{bit({ top: u2, left: u2, width: u, height: u }, lit, "k1")}
		{bit({ top: u2, right: u2, width: u, height: u }, shade, "k2")}
		{bit({ bottom: u2, left: u2, width: u, height: u }, shade, "k3")}
		{bit({ bottom: u2, right: u2, width: u, height: u }, shade, "k4")}
		{bit({ top: u2, left: u3, right: u3, height: u }, back, "ft")}
		{bit({ top: u3, bottom: u3, left: u2, right: u2 }, back, "fm")}
		{bit({ bottom: u2, left: u3, right: u3, height: u }, back, "fb")}
		{/* light on the upper lip; a pressed face is sunk and lies in the shadow of its rim */}
		{bit({ top: u2, left: u3, right: u3, height: u }, pressed ? "#00000040" : "#FFFFFF14", "hi")}
	</>;
}

type FrameProps = {
	w?: number; h?: number; tone?: HudTone; pressed?: boolean; children?: React.ReactNode; style?: StyleProp<ViewStyle>;
	/** one pixel of the frame, dp */ px?: number; testID?: string; pointerEvents?: "none" | "auto" | "box-none";
};

const LAYER = { zIndex: 0 };

/** A plate with stepped corners. What is in it wants a padding of at least three pixels of the frame. */
export function PixelFrame({ w, h, tone: name = "slate", pressed = false, children, style, px = 2, testID, pointerEvents }: FrameProps) {
	return (
		<View testID={testID} pointerEvents={pointerEvents} style={[LAYER, w === undefined ? null : { width: w }, h === undefined ? null : { height: h }, style]}>
			{frame(name, pressed, px)}
			{children}
		</View>
	);
}

const glyph = (rows: string[], a = "#2A1C28", b = "#B89A6E", c = "#F6EBD2", d = "#8C5228"): PixelGlyph => ({ palette: { a, b, c, d }, rows });
const LEFT = [".........", ".....cc..", "....ccc..", "...cccc..", "..ccccc..", "...bccc..", "....bcc..", ".....bb..", "........."];

export const HUD_GLYPHS = {
	coin: glyph(["..aaaaa..", ".accbbba.", "accbaabba", "acbabbdba", "abbabbdba", "abbabbdba", "abbbaadba", ".abbddda.", "..aaaaa.."], "#8A4B16", "#F4B73B", "#FFE58A", "#C97F22"),
	swords: glyph(["aa.....aa", "aba...aba", ".aba.aba.", "..ababa..", "...aba...", "c.ababa.c", ".cba.abc.", ".dcc.ccd.", "dd.c.c.dd"], "#F2F6FA", "#A9B8C8", "#E0A13C", "#8C5228"),
	flame: glyph(["....a....", "...aa.a..", "..aba.aa.", ".aabbaba.", ".abbbbba.", "aabcbcbaa", "abccdccba", ".abcddba.", "..aaaaa.."], "#D8401F", "#FF8A2A", "#FFD65C", "#FFF6C8"),
	chest: glyph([".........", ".aaaaaaa.", "addddddda", "abbbbbbba", "aaaacaaaa", "abbcccbba", "abbbcbbba", "abbbbbbba", "aaaaaaaaa"], "#4A2A18", "#A9662F", "#F4C04A", "#D28B45"),
	gem: glyph([".........", "..aaaaa..", ".accbbda.", "acccbbdda", "aaaaaaaaa", ".acbbdda.", "..acbda..", "...aba...", "....a...."], "#1B6B74", "#35C9BE", "#A8FFF0", "#22908F"),
	ship: glyph(["....d....", "..a.da...", ".aa.daa..", ".aa.daaa.", "aaa.dbbb.", "....d....", "ccccccccc", ".ccccccc.", "..ddddd.."], "#F3E6C4", "#C9B083", "#8C5228", "#5A3420"),
	horse: glyph(["....a.a..", "...caaa..", "..caacaa.", ".ccaaaaaa", ".caaaa.aa", "ccaaaa...", "cbaaaa...", "cbbaaaa..", ".bbbaaaa."], "#C98A54", "#8C5228", "#3A2230", "#F2D2A2"),
	close: glyph([".........", ".cc...cc.", ".bcc.ccb.", "..bcccb..", "...ccc...", "..ccbcc..", ".ccb.bcc.", ".bb...bb.", "........."]),
	rotate: glyph([".........", "..cccc.c.", ".cc..ccc.", ".c...ccc.", ".c.......", ".c.....c.", ".bc...cb.", "..bbbbb..", "........."]),
	expand: glyph(["ccc...ccc", "cbb...bbc", "cb.....bc", ".........", ".........", ".........", "cb.....bc", "cbb...bbc", "ccc...ccc"]),
	left: glyph(LEFT),
	right: glyph(LEFT.map((row) => [...row].reverse().join(""))),
	flag: glyph([".dcccc...", ".dcccccc.", ".dbbbbbbb", ".dbbbbb..", ".d.......", ".d.......", ".d.......", ".d.......", "ddd......"], "#2A1C28", "#C9463C", "#F07A5E", "#C9B083"),
	star: glyph(["....c....", "...ccc...", "...ccc...", "ccccccccc", ".ccbbbcc.", "..cbbbc..", "..bb.bb..", ".bb...bb.", "........."], "#2A1C28", "#E0A13C", "#FFE58A"),
	sail: glyph(["....d....", "....dc...", "...bdcc..", "..bcdccc.", ".bccdcccc", "....d....", "aaaaaaaaa", ".aaaaaaa.", "..aaaaa.."], "#8C5228", "#C9B083", "#F3E6C4", "#C9B083"),
	home: glyph(["....a....", "...aba...", "..abbba..", ".abbbbba.", "aaaaaaaaa", ".ccccccc.", ".ccdddcc.", ".ccdddcc.", ".ccdddcc."], "#8A3A2C", "#C9563C", "#F3E6C4", "#5A3420"),
	horn: glyph([".......cc", "......cbc", "......cbc", ".....cbbc", "dd..cbbc.", "d.ccbbc..", ".cbbbc...", ".cbcc....", "..cc....."], "#2A1C28", "#C9A05E", "#F6E2AE", "#8C5228"),
	bread: glyph([".........", ".........", "..aaaaa..", ".acbcbca.", "abcbcbcba", "abbbbbbba", "addddddda", ".aaaaaaa.", "........."], "#5A3018", "#D28B45", "#F7CE85", "#A9662F"),
	wing: glyph([".......cc", "....ccccc", "..cccccbb", ".ccccbbb.", "ccbbbb...", "cbbcb....", "cb.......", "b........", "........."], "#2A1C28", "#A9B8C8", "#F2F6FA"),
	shield: glyph(["aaaaaaaaa", "acccbbbba", "accbbbdba", "acbbdbbba", "acbdddbba", ".abbdbba.", ".abbdbba.", "..abbba..", "...aaa..."], "#8A4B16", "#F4B73B", "#FFE58A", "#FFF6C8"),
	bow: glyph(["..dd.....", "..c.dd...", "..c...d..", "..c....d.", "bbbbbbbdb", "..c....d.", "..c...d..", "..c.dd...", "..dd....."], "#2A1C28", "#F2F6FA", "#C9B083", "#A9662F"),
	arrow: glyph(["....ccccc", ".....bbcc", "......dbc", ".....d.bc", "....d...c", "...d.....", "b.d......", ".d.......", ".bb......"], "#2A1C28", "#A9B8C8", "#F2F6FA", "#A9662F"),
	crown: glyph([".........", "a...a...a", "ba.aca.ab", "bcacccacb", "bccccccca", "bcdccdcca", "bbbbbbbbb", ".ddddddd.", "........."], "#8A4B16", "#C97F22", "#F4B73B", "#A2362F"),
	frost: glyph(["....c....", "..c.c.c..", "...bcb...", ".cb.c.bc.", "ccccccccc", ".cb.c.bc.", "...bcb...", "..c.c.c..", "....c...."], "#2A1C28", "#6FB4DC", "#E4F8FF"),
	venom: glyph(["....a....", "...aba...", "...aba...", "..abcba..", "..acbba..", ".abcbbba.", ".abbbbba.", ".adbbbda.", "..aaaaa.."], "#2C4A1E", "#86C43E", "#DCF59A", "#5C8A34"),
	shade: glyph(["...ccc...", "..cb.....", ".cbb.....", ".cbb.....", ".cbbb....", ".dcbbb..c", "..dbbbbc.", "...ddbb..", "........."], "#2A1C28", "#8E5AE0", "#D9BCFF", "#4A2A86"),
	sun: glyph(["....c....", ".c.....c.", "...bbb...", "..bcccb..", "c.bcccb.c", "..bcccb..", "...bbb...", ".c.....c.", "....c...."], "#2A1C28", "#F2B63C", "#FFF0A8"),
	firearrow: glyph(["......abb", ".....abcc", "....aabcb", "...d.aba.", "..d...a..", "ed.......".replace("e", "c"), "ccd......", ".cc......", "........."], "#E0501C", "#FF9A2E", "#FFE9A0", "#A9662F"),
	bricks: glyph(["ccccaccca", "bbbbabbba", "aaaaaaaaa", "ccacccacc", "bbabbbabb", "aaaaaaaaa", "ccccaccca", "bbbbabbba", "aaaaaaaaa"], "#3A3440", "#8A8898", "#C9C6D2"),
	barrel: glyph(["....c....", "...cbc...", ".aaaaaaa.", "adddbddda", "aeeeeeeea".replace(/e/g, "c"), "adddddbda", "aeeeeeeea".replace(/e/g, "c"), "adddbddda", ".aaaaaaa."], "#2A1610", "#FF9A2E", "#D9B45A", "#A84A28"),
	dog: glyph([".........", ".a.......", "aba.....a", "cbb.....a", "ccbbbbbb.", "..bbbbbb.", "..bddddb.", "..b.b.b.b", "..a.a.a.a"], "#3A2230", "#B5773F", "#2A1C28", "#E3B978"),
} as const;
export type HudIconName = keyof typeof HUD_GLYPHS;

/** A glyph of nine by nine: ask for a multiple of nine to keep its pixels square. */
export function PixelIcon({ name, size = 18 }: { name: HudIconName; size?: number }) {
	return <PixelGlyphView glyph={HUD_GLYPHS[name]} size={size} />;
}

/** The biggest whole multiple of the glyph that sits inside a square of this side. */
const iconIn = (size: number) => 9 * Math.max(2, Math.floor((size - 14) / 9));
const slop = (size: number) => Math.max(0, Math.ceil((TOUCH - size) / 2));

type ButtonProps = {
	icon?: HudIconName; label: string; /** words beside the picture */ text?: string; /** its height, and its width without words */ size?: number;
	onPress?: () => void; onPressIn?: () => void; onPressOut?: () => void; testID?: string; disabled?: boolean;
	/** where it stands */ style?: StyleProp<ViewStyle>; tone?: HudTone; /** held down for another reason */ active?: boolean;
};

/** A small framed button: a picture, words, or both. It sinks a pixel under the finger and its edge lights up. */
export function PixelButton({ icon, label, text, size = TOUCH, onPress, onPressIn, onPressOut, testID, disabled, style, tone: name = "slate", active }: ButtonProps) {
	return (
		<Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} {...AT_ONCE} {...{ onPress, onPressIn, onPressOut, disabled }} hitSlop={slop(size)} style={style}>
			{({ pressed }) => (
				<PixelFrame tone={name} pressed={pressed || active}
					style={[{ minWidth: size, height: size, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingHorizontal: text ? 10 : 0 }, (pressed || active) && SUNK]}>
					{!!icon && <PixelIcon name={icon} size={iconIn(size)} />}
					{!!text && <Text numberOfLines={1} style={{ color: HUD_TONES[name].text, fontFamily: "SilkscreenBold", fontSize: size >= 44 ? 15 : 13 }}>{text}</Text>}
				</PixelFrame>
			)}
		</Pressable>
	);
}
const SUNK = { transform: [{ translateY: 2 }] };

/** A button you hold to ride the monarch that way; the scene itself takes no touches, so the page still scrolls over it. */
export function SteerButton({ side, steer, pad = false }: { side: "left" | "right"; steer: (dir: number) => void; pad?: boolean }) {
	const { t } = useLanguage();
	const d = side === "left" ? -1 : 1;
	const size = pad ? 68 : TOUCH;
	// away from the very edge, where the phone listens for its own "back" gesture
	const place = pad ? { bottom: 30, left: side === "left" ? 18 : 98 } : { bottom: 6, [side]: 6 };
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityLabel={t(side === "left" ? "camp.rideLeft" : "camp.rideRight")}
			{...AT_ONCE}
			onPressIn={() => steer(d)}
			onPressOut={() => steer(0)}
			style={({ pressed }) => ({ position: "absolute", ...place, width: size, height: size, opacity: pressed ? 1 : 0.85 })}
		>
			{({ pressed }) => (
				<PixelFrame tone="slate" pressed={pressed} px={pad ? 3 : 2} w={size} h={size} style={[{ alignItems: "center", justifyContent: "center" }, pressed && SUNK]}>
					<PixelIcon name={side} size={pad ? 36 : 18} />
				</PixelFrame>
			)}
		</Pressable>
	);
}

/**
 * A plate that takes the rider somewhere: "to the ship", "to the camp", "to the heart". The arrow written in the
 * translated text is taken out and drawn as a glyph; `icon` picks another picture.
 */
export function HudLink({ text, icon, testID, onPress, style }: { text: string; icon?: HudIconName; testID?: string; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
	const words = text.replace(/[←→]/g, "").trim();
	const onward = text.includes("→");
	const name: HudIconName = icon ?? (onward ? "right" : "left");
	const picture = <PixelIcon name={name} size={18} />;
	return (
		<Pressable testID={testID} accessibilityRole="button" accessibilityLabel={words} {...AT_ONCE} onPress={onPress} hitSlop={5} style={style}>
			{({ pressed }) => (
				<PixelFrame pressed={pressed} style={[{ minHeight: 32, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 9, paddingVertical: 6 }, pressed && SUNK]}>
					{!(onward && !icon) && picture}
					<Text numberOfLines={1} style={{ color: HUD_TONES.slate.text, fontFamily: "SilkscreenBold", fontSize: 13 }}>{words}</Text>
					{onward && !icon && picture}
				</PixelFrame>
			)}
		</Pressable>
	);
}

/** Crystals (and those in the vault), the island, and how many of its five deeds are done. */
export function HudStats({ gems, vault, island, done, small, style }: { gems: number; vault?: number; island: number; done: number; small?: boolean; style?: StyleProp<ViewStyle> }) {
	const size = small ? 11 : 13, art = small ? 9 : 18;
	const item = (icon: HudIconName, value: string, color: string) => (
		<View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
			<PixelIcon name={icon} size={art} />
			<Text style={{ color, fontFamily: "SilkscreenBold", fontSize: size }}>{value}</Text>
		</View>
	);
	return (
		<PixelFrame testID="camp-stats" pointerEvents="none" style={[{ flexDirection: "row", alignItems: "center", gap: small ? 7 : 9, paddingHorizontal: small ? 7 : 9, paddingVertical: small ? 5 : 4 }, style]}>
			{item("gem", gems + (vault ? " +" + vault : ""), "#9DF8E4")}
			{item("flag", String(island), HUD_TONES.slate.text)}
			{item("star", done + "/5", "#FFE08A")}
		</PixelFrame>
	);
}

const PIPS = 10, PIP = 6, GAP = 2;

/** The horse's wind: ten pips, seen only while some of it is gone. */
export function HudStamina<T extends { stamina: number; tired: boolean }>({ ride, style }: { ride: SharedValue<T>; style?: StyleProp<ViewStyle> }) {
	const shown = useAnimatedStyle(() => ({ opacity: ride.value.stamina < 1 ? 1 : 0 }));
	const fill = useAnimatedStyle(() => {
		const lit = Math.ceil(ride.value.stamina * PIPS - 0.001);
		return { width: Math.max(0, lit * (PIP + GAP) - GAP), backgroundColor: ride.value.tired ? "#FF9567" : "#93EDB1" };
	});
	return (
		<Animated.View testID="ride-stamina" pointerEvents="none" style={[{ position: "absolute", top: 6, alignSelf: "center" }, style, shown]}>
			<PixelFrame style={{ padding: 4 }}>
				<View style={{ width: PIPS * (PIP + GAP) - GAP, height: 6, backgroundColor: "#4A4462" }}>
					<Animated.View style={[{ height: 6 }, fill]} />
					<View style={{ position: "absolute", left: 0, top: 4, right: 0, height: 2, backgroundColor: "#00000038" }} />
					{Array.from({ length: PIPS - 1 }, (_, i) => <View key={i} style={{ position: "absolute", left: PIP + i * (PIP + GAP), top: 0, width: GAP, height: 6, backgroundColor: "#171220" }} />)}
				</View>
			</PixelFrame>
		</Animated.View>
	);
}

/** A hold or a fuse, filling along the foot of its button in ten notches. `fill` carries the width. */
export function HudStrip({ fill, testID, color = "#FFD469" }: { fill: object; testID?: string; color?: string }) {
	return (
		<View pointerEvents="none" style={{ position: "absolute", left: 7, right: 7, bottom: 5, height: 4, backgroundColor: "#FFFFFF1F" }}>
			<Animated.View testID={testID} style={[{ height: 4, backgroundColor: color }, fill]} />
			{Array.from({ length: PIPS - 1 }, (_, i) => <View key={i} style={{ position: "absolute", left: `${(i + 1) * 100 / PIPS}%`, top: 0, width: 2, height: 4, backgroundColor: "#171220" }} />)}
		</View>
	);
}

/** What the game has to say: under the rider's eyes, or out of the right thumb's way on glass. */
export function HudHint({ text, big, pad }: { text: string; big?: boolean; pad?: boolean }) {
	return (
		// between the two arrows, never over them
		<View pointerEvents="none" style={{ position: "absolute", bottom: pad ? 34 : 8, ...(pad ? { right: 24, maxWidth: "60%" } : { left: TOUCH + 16, right: TOUCH + 16, alignItems: "center" }) }}>
			<PixelFrame testID="camp-hint" style={{ paddingHorizontal: 12, paddingVertical: 7 }}>
				<Text style={{ color: HUD_TONES.slate.text, fontFamily: "Silkscreen", textAlign: "center", fontSize: big ? 14 : 12, lineHeight: big ? 19 : 16 }}>{text}</Text>
			</PixelFrame>
		</View>
	);
}

/** A short remark under the purse: the island has no more coins today. */
export function HudNote({ text, small, style }: { text: string; small?: boolean; style?: StyleProp<ViewStyle> }) {
	return (
		<PixelFrame testID="camp-pot-empty" pointerEvents="none" style={[{ position: "absolute", right: 6, paddingHorizontal: 8, paddingVertical: 5 }, style]}>
			<Text numberOfLines={3} style={{ color: "#FFE1A0", fontFamily: "Silkscreen", textAlign: "right", fontSize: small ? 8 : 10, lineHeight: small ? 11 : 13 }}>{text}</Text>
		</PixelFrame>
	);
}
