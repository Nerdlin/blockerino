import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import PixelLoop from "@/components/PixelLoop";
import { BotLook, botSprite } from "@/constants/chess/BotSprites";

/** A bot's pixel face. `locked` draws only the dark silhouette, so a closed bot is a shape and not a spoiler. */
export function BotAvatar({ look, color, size = 30, locked = false }: { look: BotLook; color: string; size?: number; locked?: boolean }) {
	const { frames, timing } = useMemo(() => {
		const rest = botSprite(look);
		const breath = botSprite(look, true);
		const delay = 620 + parseInt(color.slice(1, 3), 16);
		return {
			frames: [rest, breath, rest, botSprite(look, false, true), rest, breath],
			timing: [delay, 690, delay, 115, 380, delay],
		};
	}, [look, color]);
	return (
		<View style={[local.frame, { width: size, height: size, backgroundColor: locked ? "#1B1B2B" : `${color}33`, borderColor: locked ? "#2A2A3C" : color }]}>
			<PixelLoop size={size - 4} frames={frames} timing={timing} silhouette={locked ? "#34344e" : undefined} />
		</View>
	);
}

const local = StyleSheet.create({
	frame: { borderRadius: 4, borderWidth: 2, alignItems: "center", justifyContent: "center", overflow: "hidden" },
});
