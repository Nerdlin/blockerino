import React from "react";
import { Image, View } from "react-native";

const GEMS = require("../../assets/camp/purse-gem.png"), PIXELATED = { imageRendering: "pixelated" } as object;
/** One gem as wide as `size`: the blue one of the purse, seven pixels by six. */
export default function GemArt({ size }: { size: number }) {
	const tall = size * 6 / 7;
	return <View testID="gem-art" style={{ width: size, height: tall, overflow: "hidden" }}>
		<Image source={GEMS} resizeMode="stretch" style={[{ position: "absolute", left: 0, top: 0, width: size * 2, height: tall }, PIXELATED]} />
	</View>;
}
