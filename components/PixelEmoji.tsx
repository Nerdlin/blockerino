import React, { memo } from "react";
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { EMOJI_COLORS, EMOJI_GRID, pixelEmoji, splitEmoji } from "@/constants/PixelEmoji";

const cache = new Map<string, [string, string][]>();

/** One path per colour, made of horizontal runs of pixels. */
function pathsOf(emoji: string, rows: string[]): [string, string][] {
	const known = cache.get(emoji);
	if (known) return known;
	const paths: Record<string, string> = {};
	rows.forEach((row, y) => {
		for (let x = 0; x < row.length;) {
			let end = x + 1;
			while (end < row.length && row[end] === row[x]) end++;
			if (row[x] !== ".") paths[row[x]] = `${paths[row[x]] ?? ""}M${x} ${y}h${end - x}v1h-${end - x}z`;
			x = end;
		}
	});
	const list = Object.entries(paths);
	cache.set(emoji, list);
	return list;
}

/** An emoji as the game draws it. Use a multiple of 12 so that every pixel is whole. */
export const PixelEmoji = memo(function PixelEmoji({ emoji, size = 24 }: { emoji: string; size?: number }) {
	const rows = pixelEmoji(emoji);
	if (!rows) return <Text style={{ fontSize: size * 0.85 }}>{emoji}</Text>;
	return (
		<View style={{ width: size, height: size }}>
			<Svg width={size} height={size} viewBox={`0 0 ${EMOJI_GRID} ${EMOJI_GRID}`}>
				{pathsOf(emoji, rows).map(([color, d]) => <Path key={color} d={d} fill={EMOJI_COLORS[color]} />)}
			</Svg>
		</View>
	);
});

/** A message with the game's emoji set into the line. `big`: only emoji, side by side. */
export function EmojiText({ text, style, big = false, numberOfLines }: { text: string; style?: StyleProp<TextStyle>; big?: boolean; numberOfLines?: number }) {
	const pieces = splitEmoji(text);
	if (big && pieces.every((piece) => "emoji" in piece || piece.text.trim() === "")) {
		return (
			<View style={styles.bigRow} accessible accessibilityLabel={text}>
				{pieces.map((piece, i) => ("emoji" in piece ? <PixelEmoji key={i} emoji={piece.emoji} size={48} /> : null))}
			</View>
		);
	}
	return (
		<Text style={[style, big && styles.bigText]} numberOfLines={numberOfLines}>
			{pieces.map((piece, i) => ("emoji" in piece ? <PixelEmoji key={i} emoji={piece.emoji} size={big ? 48 : 18} /> : piece.text))}
		</Text>
	);
}

const styles = StyleSheet.create({
	bigRow: { flexDirection: "row", gap: 6, paddingVertical: 2 },
	bigText: { fontSize: 36, lineHeight: 50 },
});
